import { BadRequestException, Injectable } from "@nestjs/common";
import type { CreateOrderItemInput } from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { defaultSku, memberInStock, productCatalogInclude, type ProductRecord } from "../catalog/present";

type Tx = Prisma.TransactionClient;

const productForStock = {
  ...productCatalogInclude,
} satisfies Prisma.ProductInclude;

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async loadProduct(tx: Tx, productId: string) {
    const product = await tx.product.findUnique({
      where: { id: productId },
      include: productForStock,
    });
    if (!product || !product.isActive) {
      throw new BadRequestException("یکی از کالاها دیگر در فروشگاه نیست");
    }
    return product as unknown as ProductRecord;
  }

  async expandLines(tx: Tx, items: CreateOrderItemInput[]) {
    const expanded: { line: CreateOrderItemInput; collectionId?: string }[] = [];
    for (const item of items) {
      if (item.kind !== "COLLECTION") {
        expanded.push({ line: item });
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

  async reserve(tx: Tx, item: CreateOrderItemInput) {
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

  async releaseStored(
    tx: Tx,
    item: { productId: string | null; skuId: string | null; pieceId: string | null; quantity: number },
  ) {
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
