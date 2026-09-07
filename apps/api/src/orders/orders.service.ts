import { randomInt } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CreateOrderInput, CreateOrderItemInput, UpdateOrderInput, computeSellPrice, persianYear } from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { InventoryService, type ExpandedCartLine } from "../inventory/inventory.service";
import { orderPlacedTokens } from "../sms/lookup-tokens";
import { SMS_TEMPLATES } from "../sms/sms.constants";
import { SmsService } from "../sms/sms.service";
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

function mintOrderCode() {
  const yearDigit = persianYear().slice(-1);
  return `${yearDigit}${String(randomInt(0, 100_000)).padStart(5, "0")}`;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly sms: SmsService,
  ) {}

  async create(dto: CreateOrderInput) {
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const order = await this.placeOrder(dto);
        await this.notifyPlaced(order);
        return order;
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === "P2002" && attempt < 7) continue;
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

    const { products, collections } = await this.loadPricing(expanded);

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
          postalCode: dto.postalCode,
          notes: dto.notes,
          shippingMethodId: shipping.id,
          shippingName: shipping.name,
          subtotalToman: subtotal,
          shippingToman: shipping.priceToman,
          totalToman: subtotal + shipping.priceToman,
          items: { create: orderItems },
        },
        include: orderDetail,
      });
    });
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
    };
  }

  async lookup(code: string, phone: string) {
    const order = await this.prisma.order.findFirst({
      where: { code: code.trim(), phone },
      include: orderDetail,
    });
    if (!order) throw new NotFoundException("سفارشی با این مشخصات پیدا نشد");
    return order;
  }

  async listByPhone(phone: string) {
    return this.prisma.order.findMany({
      where: { phone },
      include: orderDetail,
      orderBy: { createdAt: "desc" },
    });
  }

  async byCode(code: string) {
    const order = await this.prisma.order.findUnique({
      where: { code },
      include: orderDetail,
    });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    return order;
  }

  async updateStatus(id: string, status: Prisma.OrderUpdateInput["status"]) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException("سفارش پیدا نشد");
      if (status === "CANCELLED" && order.status !== "CANCELLED") {
        if (!order.inventoryReleased) {
          for (const item of order.items) {
            await this.inventory.releaseStored(tx, item);
          }
        }
        return tx.order.update({
          where: { id },
          data: { status: "CANCELLED", inventoryReleased: true },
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
          data: { status: status as never, inventoryReleased: false },
          include: orderDetail,
        });
      }
      return tx.order.update({
        where: { id },
        data: { status: status as never },
        include: orderDetail,
      });
    });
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
      };
    }
    if (item.kind === "VARIANT") {
      return {
        kind: item.kind,
        productId: item.productId,
        pieceId: item.pieceId,
        collectionId: item.collectionId ?? "",
      };
    }
    return { kind: item.kind, productId: item.productId, collectionId: item.collectionId ?? "" };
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
      postalCode: dto.postalCode,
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
          subtotalToman: subtotal,
          totalToman: subtotal + order.shippingToman,
          items: { create: orderItems },
        },
        include: orderDetail,
      });
    });
  }
}
