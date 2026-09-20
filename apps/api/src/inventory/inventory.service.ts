import { BadRequestException, Injectable } from "@nestjs/common";
import type { CreateOrderItemInput } from "@magic-cottage/shared";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { defaultVariant, effectiveStock, memberInStock, type ProductRecord } from "../catalog/present";

type Tx = PrismaClient | Prisma.TransactionClient;
export type ExpandedOrderLine = Exclude<CreateOrderItemInput, { kind: "COLLECTION" }>;
export type ExpandedCartLine = { line: ExpandedOrderLine; collectionId?: string };
export type StoredOrderItem = {
  productId: string | null;
  variantId: string | null;
  quantity: number;
  collectionId?: string | null;
};

type StockProduct = {
  status: "DRAFT" | "ACTIVE" | "INACTIVE";
  hasVariants: boolean;
  stock: number;
  variants: { id: string; isActive: boolean; stock: number }[];
};

const productForStock = {
  origin: { select: { name: true } },
  shelf: { select: { id: true, slug: true, name: true } },
  collection: { select: { id: true, slug: true, name: true } },
  variants: { orderBy: { sortOrder: "asc" as const } },
} satisfies Prisma.ProductInclude;

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async loadProducts(tx: Tx, productIds: string[]) {
    const ids = [...new Set(productIds)];
    const rows = await tx.product.findMany({
      where: { id: { in: ids } },
      include: productForStock,
    });
    const products = new Map(rows.map((row) => [row.id, row as unknown as ProductRecord]));
    for (const id of ids) {
      const product = products.get(id);
      if (!product || product.status !== "ACTIVE") {
        throw new BadRequestException("یکی از کالاها دیگر در فروشگاه نیست");
      }
    }
    return products;
  }

  async loadCollections(tx: Tx, collectionIds: string[]) {
    const ids = [...new Set(collectionIds)];
    if (!ids.length) return new Map<string, { id: string; discountPercent: number | null }>();
    const rows = await tx.collection.findMany({
      where: { id: { in: ids } },
      select: { id: true, discountPercent: true },
    });
    return new Map(rows.map((row) => [row.id, row]));
  }

  async expandLines(tx: Tx, items: CreateOrderItemInput[]) {
    const expanded: ExpandedCartLine[] = [];
    for (const item of items) {
      if (item.kind === "PRODUCT") {
        expanded.push({
          line: {
            kind: "PRODUCT",
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity ?? 1,
          },
          collectionId: item.collectionId,
        });
        continue;
      }
      const collection = await tx.collection.findUnique({
        where: { id: item.collectionId },
        include: { products: { where: { status: "ACTIVE" }, include: productForStock } },
      });
      if (!collection || !collection.isActive) {
        throw new BadRequestException("این مجموعه در دسترس نیست");
      }
      const members = collection.products as unknown as ProductRecord[];
      if (!members.length || !members.every(memberInStock)) {
        throw new BadRequestException("خرید کل مجموعه فقط وقتی ممکن است که همهٔ قلم‌ها موجود باشند");
      }
      for (const member of members) {
        const variant = defaultVariant(member);
        expanded.push({
          line: {
            kind: "PRODUCT",
            productId: member.id,
            variantId: member.hasVariants ? variant?.id : undefined,
            quantity: 1,
          },
          collectionId: collection.id,
        });
      }
    }
    return expanded;
  }

  inputFromStored(item: StoredOrderItem): CreateOrderItemInput {
    const collectionId = item.collectionId ?? undefined;
    if (item.productId) {
      return {
        kind: "PRODUCT",
        productId: item.productId,
        variantId: item.variantId ?? undefined,
        quantity: item.quantity,
        collectionId,
      };
    }
    throw new BadRequestException("یکی از کالاهای این سفارش دیگر در فروشگاه نیست");
  }

  lineFromStored(item: StoredOrderItem): ExpandedOrderLine {
    if (!item.productId) {
      throw new BadRequestException("یکی از کالاهای این سفارش دیگر در فروشگاه نیست");
    }
    return {
      kind: "PRODUCT",
      productId: item.productId,
      variantId: item.variantId ?? undefined,
      quantity: item.quantity,
    };
  }

  async reserve(tx: Tx, item: CreateOrderItemInput) {
    if (item.kind !== "PRODUCT") return;
    const product = await tx.product.findUnique({
      where: { id: item.productId },
      include: { variants: true },
    });
    if (!product || product.status !== "ACTIVE") {
      throw new BadRequestException("این کالا دیگر در فروشگاه نیست");
    }
    if (product.hasVariants) {
      if (!item.variantId) throw new BadRequestException("تنوع محصول را انتخاب کنید");
      const updated = await tx.productVariant.updateMany({
        where: {
          id: item.variantId,
          productId: item.productId,
          isActive: true,
          stock: { gte: item.quantity ?? 1 },
        },
        data: { stock: { decrement: item.quantity ?? 1 } },
      });
      if (updated.count !== 1) throw new BadRequestException("موجودی این تنوع کافی نیست");
      return;
    }
    const qty = item.quantity ?? 1;
    const updated = await tx.product.updateMany({
      where: { id: item.productId, status: "ACTIVE", stock: { gte: qty } },
      data: { stock: { decrement: qty } },
    });
    if (updated.count !== 1) throw new BadRequestException("موجودی این کالا کافی نیست");
  }

  async stockSnapshot(tx: Tx, items: StoredOrderItem[]) {
    const ids = [...new Set(items.map((item) => item.productId).filter((id): id is string => Boolean(id)))];
    if (!ids.length) return new Map<string, StockProduct>();
    const rows = await tx.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        status: true,
        hasVariants: true,
        stock: true,
        variants: { select: { id: true, isActive: true, stock: true } },
      },
    });
    return new Map(rows.map((row) => [row.id, row]));
  }

  canFulfillFromSnapshot(
    snapshot: Map<string, StockProduct>,
    order: { inventoryReleased: boolean; items: StoredOrderItem[] },
  ) {
    if (!order.items.length) return false;
    return order.items.every((item) => this.itemInStock(snapshot, item, order.inventoryReleased));
  }

  private itemInStock(snapshot: Map<string, StockProduct>, item: StoredOrderItem, released: boolean) {
    if (!item.productId) return false;
    const product = snapshot.get(item.productId);
    if (!product || product.status !== "ACTIVE") return false;
    if (product.hasVariants) {
      if (!item.variantId) return false;
      const variant = product.variants.find((row) => row.id === item.variantId);
      if (!variant || !variant.isActive) return false;
      return released ? variant.stock >= item.quantity : true;
    }
    return released ? product.stock >= item.quantity : effectiveStock(product as unknown as ProductRecord) >= item.quantity;
  }

  async releaseStored(
    tx: Tx,
    item: { productId: string | null; variantId: string | null; quantity: number },
  ) {
    if (item.variantId) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
      return;
    }
    if (item.productId) {
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
  }
}
