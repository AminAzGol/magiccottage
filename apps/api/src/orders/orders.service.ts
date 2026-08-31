import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { CreateOrderInput, CreateOrderItemInput, computeSellPrice, persianYear } from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { InventoryService } from "../inventory/inventory.service";
import {
  defaultSku,
  inheritedPromos,
  skuLabel,
  type PromoRow,
} from "../catalog/present";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  async create(dto: CreateOrderInput) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.placeOrder(dto);
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code === "P2002" && attempt < 2) continue;
        throw error;
      }
    }
    throw new BadRequestException("ثبت سفارش ممکن نشد، دوباره تلاش کنید");
  }

  private async placeOrder(dto: CreateOrderInput) {
    return this.prisma.$transaction(async (tx) => {
      const shipping = await tx.shippingMethod.findUnique({
        where: { id: dto.shippingMethodId },
      });
      if (!shipping || !shipping.isActive) {
        throw new BadRequestException("روش ارسال نامعتبر است");
      }

      const expanded = await this.inventory.expandLines(tx, dto.items);
      const promos = await tx.promotion.findMany({ where: { isActive: true } });
      const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      let subtotal = 0;

      for (const { line, collectionId } of expanded) {
        await this.inventory.reserve(tx, line);
        const built = await this.buildItem(tx, line, promos, collectionId);
        subtotal += built.lineTotalToman;
        orderItems.push(built);
      }

      const year = persianYear();
      const prefix = `MC-${year}-`;
      const last = await tx.order.findFirst({
        where: { code: { startsWith: prefix } },
        orderBy: { code: "desc" },
      });
      const next = last ? Number(last.code.slice(prefix.length)) + 1 : 1;
      const code = `${prefix}${String(next).padStart(4, "0")}`;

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
        include: { items: true },
      });
    });
  }

  private async buildItem(
    tx: Prisma.TransactionClient,
    line: CreateOrderItemInput,
    promos: PromoRow[],
    collectionId?: string,
  ): Promise<Prisma.OrderItemCreateWithoutOrderInput> {
    if (line.kind === "COLLECTION") {
      throw new BadRequestException("مجموعه باید به قلم‌ها باز شود");
    }
    const product = await this.inventory.loadProduct(tx, line.productId);
    const collection = collectionId
      ? await tx.collection.findUnique({ where: { id: collectionId } })
      : null;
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
      include: { items: true },
    });
    if (!order) throw new NotFoundException("سفارشی با این مشخصات پیدا نشد");
    return order;
  }

  async byCode(code: string) {
    const order = await this.prisma.order.findUnique({
      where: { code },
      include: { items: true },
    });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    return order;
  }

  async updateStatus(id: string, status: Prisma.OrderUpdateInput["status"]) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException("سفارش پیدا نشد");
      if (order.status === "CANCELLED" && status !== "CANCELLED") {
        throw new BadRequestException("سفارش لغو‌شده را نمی‌توان بازگرداند");
      }
      if (status === "CANCELLED" && !order.inventoryReleased) {
        for (const item of order.items) {
          await this.inventory.releaseStored(tx, item);
        }
        return tx.order.update({
          where: { id },
          data: { status: "CANCELLED", inventoryReleased: true },
          include: { items: true },
        });
      }
      return tx.order.update({
        where: { id },
        data: { status: status as never },
        include: { items: true },
      });
    });
  }

  async replaceItems(id: string, items: CreateOrderItemInput[]) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException("سفارش پیدا نشد");
      if (order.status === "CANCELLED" || order.inventoryReleased) {
        throw new BadRequestException("سفارش لغو‌شده قابل ویرایش نیست");
      }
      for (const item of order.items) {
        await this.inventory.releaseStored(tx, item);
      }
      await tx.orderItem.deleteMany({ where: { orderId: id } });

      const expanded = await this.inventory.expandLines(tx, items);
      const promos = await tx.promotion.findMany({ where: { isActive: true } });
      const created: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      let subtotal = 0;
      for (const { line, collectionId } of expanded) {
        await this.inventory.reserve(tx, line);
        const built = await this.buildItem(tx, line, promos, collectionId);
        subtotal += built.lineTotalToman;
        created.push(built);
      }
      return tx.order.update({
        where: { id },
        data: {
          subtotalToman: subtotal,
          totalToman: subtotal + order.shippingToman,
          items: { create: created },
        },
        include: { items: true },
      });
    });
  }
}
