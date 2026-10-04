import { BadRequestException, Injectable } from "@nestjs/common";
import type { CreateOrderItemInput } from "@magic-cottage/shared";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { defaultSku, memberInStock, type ProductRecord } from "../catalog/present";

type Tx = PrismaClient | Prisma.TransactionClient;
export type ExpandedOrderLine = Exclude<CreateOrderItemInput, { kind: "COLLECTION" }>;
export type ExpandedCartLine = { line: ExpandedOrderLine; collectionId?: string };
export type StoredOrderItem = {
  productId: string | null;
  skuId: string | null;
  pieceId: string | null;
  quantity: number;
  collectionId?: string | null;
  isCrafted?: boolean;
};

type StockProduct = {
  isActive: boolean;
  kind: "UNIQUE" | "STANDARD" | "VARIANT";
  uniqueAvailable: boolean;
  skus: { id: string; isActive: boolean; stock: number }[];
  pieces: { id: string; isAvailable: boolean }[];
};

const productForStock = {
  // shelves/collections are needed by inheritedPromos() when pricing order lines.
  shelves: { select: { id: true } },
  collections: { select: { id: true } },
  skus: { where: { isActive: true }, include: { optionValues: true } },
  pieces: { orderBy: { sortOrder: "asc" as const } },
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
      if (!product || !product.isActive) {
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
      if (item.kind === "UNIQUE") {
        expanded.push({
          line: { kind: "UNIQUE", productId: item.productId, crafting: item.crafting },
          collectionId: item.collectionId,
        });
        continue;
      }
      if (item.kind === "VARIANT") {
        expanded.push({
          line: { kind: "VARIANT", productId: item.productId, pieceId: item.pieceId, crafting: item.crafting },
          collectionId: item.collectionId,
        });
        continue;
      }
      if (item.kind === "STANDARD") {
        expanded.push({
          line: {
            kind: "STANDARD",
            productId: item.productId,
            skuId: item.skuId,
            quantity: item.quantity,
            crafting: item.crafting,
          },
          collectionId: item.collectionId,
        });
        continue;
      }
      const collection = await tx.collection.findUnique({
        where: { id: item.collectionId },
        include: { products: { where: { isActive: true }, include: productForStock } },
      });
      if (!collection || !collection.isActive) {
        throw new BadRequestException("این مجموعه در دسترس نیست");
      }
      const members = collection.products as unknown as ProductRecord[];
      if (!members.length || !members.every(memberInStock)) {
        throw new BadRequestException("خرید کل مجموعه فقط وقتی ممکن است که همهٔ قلم‌ها موجود باشند");
      }
      for (const member of members) {
        if (member.kind === "UNIQUE") {
          expanded.push({ line: { kind: "UNIQUE", productId: member.id }, collectionId: collection.id });
        } else if (member.kind === "VARIANT") {
          for (const piece of member.pieces) {
            expanded.push({
              line: { kind: "VARIANT", productId: member.id, pieceId: piece.id },
              collectionId: collection.id,
            });
          }
        } else {
          const sku = defaultSku(member);
          if (!sku) throw new BadRequestException(`موجودی «${member.name}» مشخص نیست`);
          expanded.push({
            line: { kind: "STANDARD", productId: member.id, skuId: sku.id, quantity: 1 },
            collectionId: collection.id,
          });
        }
      }
    }
    return expanded;
  }

  /** Crafted lines skip reservation, so check here that the chosen SKU or piece really belongs to the product. */
  assertCraftable(products: Map<string, ProductRecord>, expanded: ExpandedCartLine[]) {
    for (const { line, collectionId } of expanded) {
      if (!line.crafting) continue;
      const product = products.get(line.productId);
      const known =
        !collectionId &&
        product?.kind === line.kind &&
        (line.kind === "UNIQUE" ||
          (line.kind === "STANDARD" && product.skus.some((sku) => sku.id === line.skuId)) ||
          (line.kind === "VARIANT" && product.pieces.some((piece) => piece.id === line.pieceId)));
      if (!known) throw new BadRequestException("این کالا را نمی‌توان سفارش ساخت داد");
    }
  }

  inputFromStored(item: StoredOrderItem): CreateOrderItemInput {
    const collectionId = item.collectionId ?? undefined;
    const crafting = item.isCrafted || undefined;
    if (item.pieceId && item.productId) {
      return { kind: "VARIANT", productId: item.productId, pieceId: item.pieceId, collectionId, crafting };
    }
    if (item.skuId && item.productId) {
      return {
        kind: "STANDARD",
        productId: item.productId,
        skuId: item.skuId,
        quantity: item.quantity,
        collectionId,
        crafting,
      };
    }
    if (item.productId) {
      return { kind: "UNIQUE", productId: item.productId, collectionId, crafting };
    }
    throw new BadRequestException("یکی از کالاهای این سفارش دیگر در فروشگاه نیست");
  }

  lineFromStored(item: StoredOrderItem): ExpandedOrderLine {
    const crafting = item.isCrafted || undefined;
    if (item.pieceId && item.productId) {
      return { kind: "VARIANT", productId: item.productId, pieceId: item.pieceId, crafting };
    }
    if (item.skuId && item.productId) {
      return { kind: "STANDARD", productId: item.productId, skuId: item.skuId, quantity: item.quantity, crafting };
    }
    if (item.productId) {
      return { kind: "UNIQUE", productId: item.productId, crafting };
    }
    throw new BadRequestException("یکی از کالاهای این سفارش دیگر در فروشگاه نیست");
  }

  /** Crafted lines are made after payment, so reserving or releasing them is a no-op. */
  async reserve(tx: Tx, item: CreateOrderItemInput) {
    if (item.kind !== "COLLECTION" && item.crafting) return;
    if (item.kind === "UNIQUE") {
      const updated = await tx.product.updateMany({
        where: { id: item.productId, kind: "UNIQUE", uniqueAvailable: true, isActive: true },
        data: { uniqueAvailable: false },
      });
      if (updated.count !== 1) throw new BadRequestException("این قلم تک‌موجودی دیگر در قفسه نیست");
      return;
    }
    if (item.kind === "VARIANT") {
      const updated = await tx.productPiece.updateMany({
        where: { id: item.pieceId, productId: item.productId, isAvailable: true },
        data: { isAvailable: false },
      });
      if (updated.count !== 1) throw new BadRequestException("این گونه دیگر موجود نیست");
      return;
    }
    if (item.kind === "STANDARD") {
      const updated = await tx.productSku.updateMany({
        where: { id: item.skuId, productId: item.productId, isActive: true, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (updated.count !== 1) throw new BadRequestException("موجودی این کالا کافی نیست");
    }
  }

  async stockSnapshot(tx: Tx, items: StoredOrderItem[]) {
    const ids = [...new Set(items.map((item) => item.productId).filter((id): id is string => Boolean(id)))];
    if (!ids.length) return new Map<string, StockProduct>();
    const rows = await tx.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        isActive: true,
        kind: true,
        uniqueAvailable: true,
        skus: { select: { id: true, isActive: true, stock: true } },
        pieces: { select: { id: true, isAvailable: true } },
      },
    });
    return new Map(rows.map((row) => [row.id, row]));
  }

  canFulfillFromSnapshot(
    snapshot: Map<string, StockProduct>,
    order: { inventoryReleased: boolean; items: StoredOrderItem[] },
  ) {
    if (!order.items.length) return false;
    // Crafted items are made after payment, so only the product's existence matters for them, not shelf stock.
    return order.items.every((item) =>
      this.itemInStock(snapshot, item, order.inventoryReleased && !item.isCrafted),
    );
  }

  private itemInStock(snapshot: Map<string, StockProduct>, item: StoredOrderItem, released: boolean) {
    if (!item.productId) return false;
    const product = snapshot.get(item.productId);
    if (!product || !product.isActive) return false;
    if (item.pieceId) {
      const piece = product.pieces.find((row) => row.id === item.pieceId);
      if (!piece) return false;
      return released ? piece.isAvailable : true;
    }
    if (item.skuId) {
      const sku = product.skus.find((row) => row.id === item.skuId);
      if (!sku || !sku.isActive) return false;
      return released ? sku.stock >= item.quantity : true;
    }
    if (product.kind !== "UNIQUE") return false;
    return released ? product.uniqueAvailable : true;
  }

  async releaseStored(tx: Tx, item: StoredOrderItem) {
    if (item.isCrafted) return;
    if (item.pieceId) {
      await tx.productPiece.updateMany({
        where: { id: item.pieceId },
        data: { isAvailable: true },
      });
      return;
    }
    if (item.skuId) {
      await tx.productSku.updateMany({
        where: { id: item.skuId },
        data: { stock: { increment: item.quantity } },
      });
      return;
    }
    if (item.productId) {
      await tx.product.updateMany({
        where: { id: item.productId, kind: "UNIQUE" },
        data: { uniqueAvailable: true },
      });
    }
  }
}
