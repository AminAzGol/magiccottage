import { randomInt } from "node:crypto";
import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CreateOrderInput,
  CreateOrderItemInput,
  PaymentMethod,
  UpdateOrderInput,
  computeSellPrice,
  persianYear,
} from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { InventoryService, type ExpandedCartLine } from "../inventory/inventory.service";
import { ZibalService } from "../payments/zibal.service";
import { TorobPayService } from "../payments/torobpay.service";
import { parseTorobMerchantTransactionId } from "../payments/torobpay-cart";
import { PaymentAuditService } from "../payments/payment-audit.service";
import {
  throwShopperPaymentRetry,
  TorobPayProviderError,
  ZibalProviderError,
} from "../payments/payment-errors";
import { orderPlacedTokens } from "../sms/lookup-tokens";
import { SMS_TEMPLATES } from "../sms/sms.constants";
import { SmsService } from "../sms/sms.service";
import { readCraftingDays } from "../settings/crafting";
import {
  defaultSku,
  inheritedPromos,
  skuLabel,
  type ProductRecord,
  type PromoRow,
} from "../catalog/present";

const orderDetail = {
  items: { include: { collection: { select: { id: true, name: true } } } },
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderDetail }>;

function mintOrderCode() {
  const yearDigit = persianYear().slice(-1);
  return `${yearDigit}${String(randomInt(0, 100_000)).padStart(5, "0")}`;
}

function torobCancelDetail(error: unknown) {
  if (error instanceof TorobPayProviderError && error.message.trim()) {
    return error.message.trim().slice(0, 500);
  }
  return "ارتباط با ترب‌پی برقرار نشد";
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly sms: SmsService,
    private readonly zibal: ZibalService,
    private readonly torobPay: TorobPayService,
    private readonly paymentAudits: PaymentAuditService,
  ) {}

  async create(dto: CreateOrderInput) {
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const placed = await this.placeOrder(dto);
        const method = this.resolvePaymentMethod(dto.paymentMethod);
        return this.present(await this.beginPayment(placed, method));
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === "P2002") continue;
        throw error;
      }
    }
    throw new BadRequestException("ثبت سفارش ممکن نشد، دوباره تلاش کنید");
  }

  private async placeOrder(dto: CreateOrderInput) {
    const [shipping, expanded, promos] = await Promise.all([
      this.prisma.shippingMethod.findUnique({ where: { id: dto.shippingMethodId } }),
      this.inventory.expandLines(this.prisma, dto.items),
      this.prisma.promotion.findMany({ where: { isActive: true } }),
    ]);
    if (!shipping || !shipping.isActive) {
      throw new BadRequestException("روش ارسال نامعتبر است");
    }

    const [{ products, collections }, crafting] = await Promise.all([
      this.loadPricing(expanded),
      this.craftingFields(expanded),
    ]);
    this.inventory.assertCraftable(products, expanded);

    return this.prisma.$transaction(async (tx) => {
      const { orderItems, subtotal } = await this.reserveAndPrice(tx, expanded, products, collections, promos);
      const code = await this.uniqueOrderCode(tx);

      return tx.order.create({
        data: {
          code,
          fullName: dto.fullName,
          phone: dto.phone,
          province: dto.province,
          city: dto.city,
          addressLine: dto.addressLine,
          postalCode: dto.postalCode ?? "",
          notes: dto.notes,
          shippingMethodId: shipping.id,
          shippingName: shipping.name,
          subtotalToman: subtotal,
          shippingToman: shipping.priceToman,
          totalToman: subtotal + shipping.priceToman,
          status: "AWAITING_PAYMENT",
          ...crafting,
          items: { create: orderItems },
        },
        include: orderDetail,
      });
    });
  }

  /**
   * One crafted line makes the whole order a crafting order: everything ships together once crafting is done.
   * An order that already promised a crafting time keeps it when admins edit its items.
   */
  private async craftingFields(expanded: ExpandedCartLine[], promisedDays?: number | null) {
    const isCrafting = expanded.some((row) => row.line.crafting);
    if (!isCrafting) return { isCrafting, craftingDays: null };
    return { isCrafting, craftingDays: promisedDays ?? (await readCraftingDays(this.prisma)) };
  }

  private async notifyPlaced(order: { id: string; code: string; phone: string; totalToman: number }) {
    try {
      await this.sms.sendTemplate({
        idempotencyKey: `order-placed:${order.id}`,
        receptor: order.phone,
        template: SMS_TEMPLATES.orderPlaced,
        tokens: orderPlacedTokens(order),
      });
    } catch {
      // Order is already stored; failed SMS is retried from the audit log.
    }
  }

  private async uniqueOrderCode(tx: Prisma.TransactionClient) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const code = mintOrderCode();
      const taken = await tx.order.findUnique({ where: { code }, select: { id: true } });
      if (!taken) return code;
    }
    throw new BadRequestException("ثبت سفارش ممکن نشد، دوباره تلاش کنید");
  }

  private async loadPricing(expanded: ExpandedCartLine[]) {
    const [products, collections] = await Promise.all([
      this.inventory.loadProducts(
        this.prisma,
        expanded.map((row) => row.line.productId),
      ),
      this.inventory.loadCollections(
        this.prisma,
        expanded.flatMap((row) => (row.collectionId ? [row.collectionId] : [])),
      ),
    ]);
    return { products, collections };
  }

  private async reserveAndPrice(
    tx: Prisma.TransactionClient,
    expanded: ExpandedCartLine[],
    products: Map<string, ProductRecord>,
    collections: Map<string, { discountPercent: number | null }>,
    promos: PromoRow[],
    reserve = true,
  ) {
    const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    let subtotal = 0;
    for (const { line, collectionId } of expanded) {
      if (reserve) await this.inventory.reserve(tx, line);
      const built = this.buildItem(
        line,
        products.get(line.productId)!,
        promos,
        collectionId,
        collectionId ? collections.get(collectionId) : undefined,
      );
      subtotal += built.lineTotalToman;
      orderItems.push(built);
    }
    return { orderItems, subtotal };
  }

  private buildItem(
    line: ExpandedCartLine["line"],
    product: ProductRecord,
    promos: PromoRow[],
    collectionId?: string,
    collection?: { discountPercent: number | null } | null,
  ): Prisma.OrderItemCreateWithoutOrderInput {
    const discountPercent = collection ? collection.discountPercent : product.discountPercent;
    const priced = computeSellPrice({
      baseToman: product.priceToman,
      discountPercent,
      promotions: inheritedPromos(product, promos),
    });
    const quantity = line.kind === "STANDARD" ? line.quantity : 1;
    const promotionToman = Math.max(0, (priced.afterDiscount - priced.priceToman) * quantity);
    const unitPriceToman = priced.afterDiscount;
    const lineTotalToman = priced.priceToman * quantity;

    let skuLabelText: string | null = null;
    let pieceName: string | null = null;
    let skuId: string | undefined;
    let pieceId: string | undefined;

    if (line.kind === "STANDARD") {
      const sku = product.skus.find((row) => row.id === line.skuId) ?? defaultSku(product);
      skuId = line.skuId;
      skuLabelText = sku ? skuLabel(sku) : null;
    }
    if (line.kind === "VARIANT") {
      pieceId = line.pieceId;
      pieceName = product.pieces.find((piece) => piece.id === line.pieceId)?.name ?? null;
    }

    return {
      product: { connect: { id: product.id } },
      sku: skuId ? { connect: { id: skuId } } : undefined,
      piece: pieceId ? { connect: { id: pieceId } } : undefined,
      collection: collectionId ? { connect: { id: collectionId } } : undefined,
      productName: product.name,
      skuLabel: skuLabelText,
      pieceName,
      unitPriceToman,
      promotionToman,
      lineTotalToman,
      quantity,
      isCrafted: Boolean(line.crafting),
    };
  }

  async startPayment(code: string, paymentMethod?: PaymentMethod) {
    const order = await this.requireByCode(code);
    if (order.paidAt || order.status !== "AWAITING_PAYMENT") {
      throwShopperPaymentRetry();
    }
    const payable = await this.present(order);
    if (!payable.canPay) {
      throw new BadRequestException(
        order.isCrafting
          ? "یکی از کالاهای این سفارش دیگر در فروشگاه نیست"
          : "یکی از کالاهای این سفارش دیگر در انبار موجود نیست",
      );
    }
    const method = this.resolvePaymentMethod(paymentMethod ?? "zibal");
    return this.present(await this.beginPayment(order, method));
  }

  async settlePayment(code: string, trackId: string, success = true, providerHint?: PaymentMethod) {
    const order = await this.requireByCode(code);
    const audit =
      (await this.paymentAudits.findByTrackId(trackId)) ?? (await this.paymentAudits.findOpenForOrder(order.id));
    const provider = providerHint ?? (audit?.provider as PaymentMethod | undefined) ?? "zibal";
    if (provider === "torobpay") {
      return this.settleTorobPayment(code, order, audit, trackId, success);
    }
    return this.settleZibalPayment(code, order, audit, trackId, success);
  }

  async buildTorobPayRedirect(code: string, body: { transactionId?: string; state?: string }) {
    const transactionId = body.transactionId?.trim() ?? "";
    const ok = body.state === "OK";
    const origin = this.torobPay.shopOrigin();
    const fallback = `${origin}/order/${encodeURIComponent(code)}/callback?provider=torobpay&success=${ok ? "1" : "0"}`;
    if (!transactionId) return fallback;
    try {
      return await this.resolveTorobPayRedirect(code, transactionId, ok);
    } catch {
      return fallback;
    }
  }

  private async resolveTorobPayRedirect(code: string, transactionId: string, ok: boolean) {
    const order = await this.requireByCode(code);
    const auditId = parseTorobMerchantTransactionId(transactionId, order.code);
    const origin = this.torobPay.shopOrigin();
    if (!auditId) {
      return `${origin}/order/${encodeURIComponent(code)}/callback?provider=torobpay&success=${ok ? "1" : "0"}`;
    }
    const audit = await this.paymentAudits.findById(auditId);
    if (!audit || audit.orderId !== order.id || audit.provider !== "torobpay") {
      return `${origin}/order/${encodeURIComponent(code)}/callback?provider=torobpay&success=${ok ? "1" : "0"}`;
    }
    const token = audit.trackId ?? "";
    const qs = new URLSearchParams({
      provider: "torobpay",
      success: ok ? "1" : "0",
    });
    if (token) qs.set("trackId", token);
    return `${origin}/order/${encodeURIComponent(code)}/callback?${qs.toString()}`;
  }

  private async settleZibalPayment(
    code: string,
    order: OrderRecord,
    audit: Awaited<ReturnType<PaymentAuditService["findByTrackId"]>>,
    trackId: string,
    success: boolean,
  ) {
    if (!success) {
      if (audit && audit.status !== "PAID") {
        await this.paymentAudits.markCancelled(audit.id, { trackId });
      }
      return this.present(order);
    }

    if (order.paidAt) {
      if (audit && audit.status !== "PAID") {
        await this.paymentAudits.markPaid(audit.id, { trackId, refNumber: order.paymentRefNumber });
      }
      return this.present(order);
    }
    if (order.status !== "AWAITING_PAYMENT") {
      if (audit) await this.paymentAudits.markFailed(audit.id, { error: "سفارش در وضعیت قابل تایید نیست", trackId });
      throwShopperPaymentRetry();
    }
    if (!order.paymentTrackId || order.paymentTrackId !== trackId) {
      if (audit) {
        await this.paymentAudits.markFailed(audit.id, {
          error: "شناسه پیگیری پرداخت با این سفارش هم‌خوانی ندارد",
          trackId,
        });
      }
      throwShopperPaymentRetry();
    }

    try {
      const result = await this.zibal.verify(trackId);
      if (!result.ok) {
        if (audit) {
          await this.paymentAudits.markFailed(audit.id, {
            error: result.message,
            trackId,
            providerResult: result.result,
            providerStatus: result.providerStatus,
          });
        }
        throwShopperPaymentRetry();
      }
      if (audit) {
        await this.paymentAudits.markPaid(audit.id, {
          trackId,
          refNumber: result.refNumber,
          providerResult: result.result,
          providerStatus: result.providerStatus,
        });
      }
      const marked = await this.prisma.order.updateMany({
        where: { id: order.id, paidAt: null },
        data: {
          status: "PENDING_REVIEW",
          paidAt: new Date(),
          paymentRefNumber: result.refNumber,
        },
      });
      const paid = await this.requireByCode(code);
      if (marked.count > 0) await this.notifyPlaced(paid);
      return this.present(paid);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      const detail = this.paymentFailure(error);
      if (audit) {
        await this.paymentAudits.markFailed(audit.id, {
          error: detail.message,
          trackId,
          providerResult: detail.result,
          providerStatus: detail.providerStatus,
        });
      }
      throwShopperPaymentRetry();
    }
  }

  private async settleTorobPayment(
    code: string,
    order: OrderRecord,
    audit: Awaited<ReturnType<PaymentAuditService["findByTrackId"]>>,
    paymentToken: string,
    success: boolean,
  ) {
    if (!success) {
      if (paymentToken) {
        try {
          await this.torobPay.revert(paymentToken);
        } catch {
          /* ignore revert errors on user-cancel */
        }
      }
      if (audit && audit.status !== "PAID") {
        await this.paymentAudits.markCancelled(audit.id, { trackId: paymentToken });
      }
      return this.present(order);
    }

    if (order.paidAt) {
      if (audit && audit.status !== "PAID") {
        await this.paymentAudits.markPaid(audit.id, { trackId: paymentToken, refNumber: order.paymentRefNumber });
      }
      return this.present(order);
    }
    if (order.status !== "AWAITING_PAYMENT") {
      if (audit) {
        await this.paymentAudits.markFailed(audit.id, {
          error: "سفارش در وضعیت قابل تایید نیست",
          trackId: paymentToken,
        });
      }
      throwShopperPaymentRetry();
    }
    if (!order.paymentTrackId || order.paymentTrackId !== paymentToken) {
      if (audit) {
        await this.paymentAudits.markFailed(audit.id, {
          error: "توکن پرداخت با این سفارش هم‌خوانی ندارد",
          trackId: paymentToken,
        });
      }
      throwShopperPaymentRetry();
    }

    try {
      const verified = await this.torobPay.verify(paymentToken);
      const settled = await this.torobPay.settle(paymentToken);
      const refNumber = settled.transactionId ?? verified.transactionId;
      if (audit) {
        await this.paymentAudits.markPaid(audit.id, {
          trackId: paymentToken,
          refNumber,
        });
      }
      const marked = await this.prisma.order.updateMany({
        where: { id: order.id, paidAt: null },
        data: {
          status: "PENDING_REVIEW",
          paidAt: new Date(),
          paymentRefNumber: refNumber,
        },
      });
      const paid = await this.requireByCode(code);
      if (marked.count > 0) await this.notifyPlaced(paid);
      return this.present(paid);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      try {
        await this.torobPay.revert(paymentToken);
      } catch {
        /* best effort */
      }
      const detail = this.paymentFailure(error);
      if (audit) {
        await this.paymentAudits.markFailed(audit.id, {
          error: detail.message,
          trackId: paymentToken,
          providerResult: detail.result,
        });
      }
      throwShopperPaymentRetry();
    }
  }

  private async beginPayment(order: OrderRecord, method: PaymentMethod) {
    if (method === "torobpay") return this.beginTorobPayment(order);
    return this.beginZibalPayment(order);
  }

  private async beginZibalPayment(order: OrderRecord) {
    const audit = await this.paymentAudits.start(order, "zibal");
    try {
      const requested = await this.zibal.requestPayment({
        amountRial: order.totalToman * 10,
        callbackUrl: this.zibal.callbackUrl(order.code),
        orderId: order.code,
        mobile: order.phone,
        description: `سفارش ${order.code}`,
      });
      await this.paymentAudits.markRequested(audit.id, requested.trackId, requested.result);
      const updated = await this.prisma.order.update({
        where: { id: order.id },
        data: { paymentTrackId: requested.trackId },
        include: orderDetail,
      });
      return { ...updated, paymentUrl: this.zibal.startUrl(requested.trackId) };
    } catch (error) {
      const detail = this.paymentFailure(error);
      await this.paymentAudits.markFailed(audit.id, {
        error: detail.message,
        providerResult: detail.result,
        providerStatus: detail.providerStatus,
      });
      throwShopperPaymentRetry();
    }
  }

  private async beginTorobPayment(order: OrderRecord) {
    const eligibility = await this.torobPay.checkEligibility(order.totalToman * 10);
    if (!eligibility.eligible) {
      throw new BadRequestException("پرداخت اقساطی ترب‌پی برای این مبلغ در دسترس نیست");
    }
    const audit = await this.paymentAudits.start(order, "torobpay");
    const transactionId = `${order.code}-${audit.id}`;
    try {
      const requested = await this.torobPay.requestPayment({
        order: {
          code: order.code,
          phone: order.phone,
          fullName: order.fullName,
          province: order.province,
          city: order.city,
          addressLine: order.addressLine,
          postalCode: order.postalCode,
          subtotalToman: order.subtotalToman,
          shippingToman: order.shippingToman,
          totalToman: order.totalToman,
          items: order.items.map((item) => ({
            id: item.id,
            productName: item.productName,
            skuLabel: item.skuLabel,
            pieceName: item.pieceName,
            quantity: item.quantity,
            lineTotalToman: item.lineTotalToman,
          })),
        },
        transactionId,
      });
      await this.paymentAudits.markRequested(audit.id, requested.paymentToken);
      const updated = await this.prisma.order.update({
        where: { id: order.id },
        data: { paymentTrackId: requested.paymentToken },
        include: orderDetail,
      });
      return { ...updated, paymentUrl: requested.paymentPageUrl };
    } catch (error) {
      const detail = this.paymentFailure(error);
      await this.paymentAudits.markFailed(audit.id, {
        error: detail.message,
        providerResult: detail.result,
      });
      throwShopperPaymentRetry();
    }
  }

  private resolvePaymentMethod(method: PaymentMethod) {
    if (method === "torobpay") {
      if (!this.torobPay.enabled()) {
        throw new BadRequestException("پرداخت اقساطی ترب‌پی در حال حاضر فعال نیست");
      }
    }
    return method;
  }

  private paymentFailure(error: unknown) {
    if (error instanceof ZibalProviderError) {
      return { message: error.message, result: error.result, providerStatus: error.providerStatus };
    }
    if (error instanceof TorobPayProviderError) {
      return { message: error.message, result: error.code };
    }
    if (error instanceof Error) {
      return { message: error.message || "درخواست پرداخت ناموفق بود" };
    }
    return { message: "درخواست پرداخت ناموفق بود" };
  }

  async lookup(code: string, phone: string) {
    const order = await this.prisma.order.findFirst({
      where: { code: code.trim(), phone },
      include: orderDetail,
    });
    if (!order) throw new NotFoundException("سفارشی با این مشخصات پیدا نشد");
    return this.present(order);
  }

  async listByPhone(phone: string) {
    const orders = await this.prisma.order.findMany({
      where: { phone },
      include: orderDetail,
      orderBy: { createdAt: "desc" },
    });
    return this.presentMany(orders);
  }

  async byCode(code: string) {
    return this.present(await this.requireByCode(code));
  }

  private async requireByCode(code: string) {
    const order = await this.prisma.order.findUnique({
      where: { code },
      include: orderDetail,
    });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    return order;
  }

  private async present<T extends OrderRecord & { paymentUrl?: string }>(order: T) {
    const [row] = await this.presentMany([order]);
    return order.paymentUrl ? { ...row, paymentUrl: order.paymentUrl } : row;
  }

  private async presentMany<T extends OrderRecord>(orders: T[]) {
    const snapshot = await this.inventory.stockSnapshot(
      this.prisma,
      orders.flatMap((order) => order.items),
    );
    return orders.map((order) => ({
      ...order,
      canPay:
        order.status === "AWAITING_PAYMENT" &&
        !order.paidAt &&
        this.inventory.canFulfillFromSnapshot(snapshot, order),
    }));
  }

  async updateStatus(id: string, status: Prisma.OrderUpdateInput["status"]) {
    const orderBefore = await this.prisma.order.findUnique({ where: { id } });
    if (!orderBefore) throw new NotFoundException("سفارش پیدا نشد");
    // A repeat cancel must not call Torob again. Retry only after the order leaves CANCELLED.
    const torobCancel =
      status === "CANCELLED" && orderBefore.status !== "CANCELLED"
        ? await this.prepareTorobCancel(orderBefore)
        : null;

    const updated = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException("سفارش پیدا نشد");
      if (status === "CANCELLED" && order.status !== "CANCELLED") {
        if (!order.inventoryReleased) {
          for (const item of order.items) {
            await this.inventory.releaseStored(tx, item);
          }
        }
        if (torobCancel) {
          await tx.paymentAudit.update({
            where: { id: torobCancel.auditId },
            data:
              torobCancel.outcome === "cancelled"
                ? { status: "CANCELLED", error: torobCancel.auditError }
                : { error: torobCancel.auditError },
          });
        }
        return tx.order.update({
          where: { id },
          data: { status: "CANCELLED", inventoryReleased: true, cancelledAt: new Date() },
          include: orderDetail,
        });
      }
      if (order.status === "CANCELLED" && status !== "CANCELLED") {
        if (order.inventoryReleased) {
          for (const item of order.items) {
            await this.inventory.reserve(tx, this.inventory.lineFromStored(item));
          }
        }
        return tx.order.update({
          where: { id },
          data: { status: status as never, inventoryReleased: false, cancelledAt: null },
          include: orderDetail,
        });
      }
      return tx.order.update({
        where: { id },
        data: { status: status as never },
        include: orderDetail,
      });
    });

    if (!torobCancel?.warning) return updated;
    return { ...updated, torobPayWarning: torobCancel.warning };
  }

  /**
   * Cancels the latest paid Torob Pay audit before the order is cancelled locally.
   * A gateway failure does not block the shop cancel: the audit stays PAID and the
   * caller returns torobPayWarning so the admin can settle it in Torob Pay.
   */
  private async prepareTorobCancel(order: { id: string; paidAt: Date | null }) {
    if (!order.paidAt) return null;
    const torobPaid = await this.prisma.paymentAudit.findFirst({
      where: { orderId: order.id, status: "PAID", provider: "torobpay" },
      orderBy: { createdAt: "desc" },
    });
    if (!torobPaid?.trackId) return null;
    try {
      await this.torobPay.cancel(torobPaid.trackId);
      return {
        auditId: torobPaid.id,
        outcome: "cancelled" as const,
        warning: null,
        auditError: "پرداخت ترب‌پی با لغو سفارش توسط مدیر لغو شد",
      };
    } catch (error) {
      const detail = torobCancelDetail(error);
      return {
        auditId: torobPaid.id,
        outcome: "failed" as const,
        warning: `سفارش در فروشگاه لغو شد، اما لغو پرداخت ترب‌پی انجام نشد: ${detail}`,
        auditError: detail.slice(0, 2000),
      };
    }
  }

  async update(id: string, dto: UpdateOrderInput) {
    const shipping = await this.prisma.shippingMethod.findUnique({ where: { id: dto.shippingMethodId } });
    if (!shipping) throw new BadRequestException("روش ارسال نامعتبر است");

    const itemsChanged = await this.itemsChanged(id, dto.items);
    const expanded = itemsChanged ? await this.inventory.expandLines(this.prisma, dto.items) : [];
    const [promos, pricing] = itemsChanged
      ? await Promise.all([
          this.prisma.promotion.findMany({ where: { isActive: true } }),
          this.loadPricing(expanded),
        ])
      : [[] as PromoRow[], { products: new Map<string, ProductRecord>(), collections: new Map() }];

    return this.prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
        if (!order) throw new NotFoundException("سفارش پیدا نشد");

        const wasHolding = !order.inventoryReleased;
        const willHold = order.status !== "CANCELLED";

        if (itemsChanged) {
          if (wasHolding) {
            for (const item of order.items) {
              await this.inventory.releaseStored(tx, item);
            }
          }
          await tx.orderItem.deleteMany({ where: { orderId: id } });
          const { orderItems, subtotal } = await this.reserveAndPrice(
            tx,
            expanded,
            pricing.products,
            pricing.collections,
            promos,
            willHold,
          );
          return tx.order.update({
            where: { id },
            data: {
              ...this.orderFields(dto, shipping, subtotal),
              ...(await this.craftingFields(expanded, order.craftingDays)),
              inventoryReleased: !willHold,
              items: { create: orderItems },
            },
            include: orderDetail,
          });
        }

        if (wasHolding && !willHold) {
          for (const item of order.items) {
            await this.inventory.releaseStored(tx, item);
          }
        }
        if (!wasHolding && willHold) {
          for (const item of order.items) {
            await this.inventory.reserve(tx, this.inventory.lineFromStored(item));
          }
        }

        return tx.order.update({
          where: { id },
          data: {
            ...this.orderFields(dto, shipping, order.subtotalToman),
            inventoryReleased: !willHold,
          },
          include: orderDetail,
        });
      });
  }

  private async itemsChanged(id: string, items: CreateOrderItemInput[]) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    const current = order.items.map((item) => this.canonItem(this.inventory.inputFromStored(item)));
    const next = items.map((item) => this.canonItem(item));
    return JSON.stringify(current) !== JSON.stringify(next);
  }

  private canonItem(item: CreateOrderItemInput) {
    if (item.kind === "COLLECTION") return { kind: item.kind, collectionId: item.collectionId };
    if (item.kind === "STANDARD") {
      return {
        kind: item.kind,
        productId: item.productId,
        skuId: item.skuId,
        quantity: item.quantity,
        collectionId: item.collectionId ?? "",
        crafting: Boolean(item.crafting),
      };
    }
    if (item.kind === "VARIANT") {
      return {
        kind: item.kind,
        productId: item.productId,
        pieceId: item.pieceId,
        collectionId: item.collectionId ?? "",
        crafting: Boolean(item.crafting),
      };
    }
    return {
      kind: item.kind,
      productId: item.productId,
      collectionId: item.collectionId ?? "",
      crafting: Boolean(item.crafting),
    };
  }

  private orderFields(
    dto: UpdateOrderInput,
    shipping: { id: string; name: string; priceToman: number },
    subtotal: number,
  ) {
    return {
      fullName: dto.fullName,
      phone: dto.phone,
      province: dto.province,
      city: dto.city,
      addressLine: dto.addressLine,
      postalCode: dto.postalCode ?? "",
      notes: dto.notes || null,
      shippingMethodId: shipping.id,
      shippingName: shipping.name,
      shippingToman: shipping.priceToman,
      subtotalToman: subtotal,
      totalToman: subtotal + shipping.priceToman,
    };
  }

  async replaceItems(id: string, items: CreateOrderItemInput[]) {
    const expanded = await this.inventory.expandLines(this.prisma, items);
    const [promos, pricing] = await Promise.all([
      this.prisma.promotion.findMany({ where: { isActive: true } }),
      this.loadPricing(expanded),
    ]);

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: orderDetail });
      if (!order) throw new NotFoundException("سفارش پیدا نشد");
      if (order.status === "CANCELLED" || order.inventoryReleased) {
        throw new BadRequestException("سفارش لغو‌شده قابل ویرایش نیست");
      }
      for (const item of order.items) {
        await this.inventory.releaseStored(tx, item);
      }
      await tx.orderItem.deleteMany({ where: { orderId: id } });

      const { orderItems, subtotal } = await this.reserveAndPrice(
        tx,
        expanded,
        pricing.products,
        pricing.collections,
        promos,
      );
      return tx.order.update({
        where: { id },
        data: {
          ...(await this.craftingFields(expanded, order.craftingDays)),
          subtotalToman: subtotal,
          totalToman: subtotal + order.shippingToman,
          items: { create: orderItems },
        },
        include: orderDetail,
      });
    });
  }
}
