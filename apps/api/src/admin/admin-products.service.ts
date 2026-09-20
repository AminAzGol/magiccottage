import { Injectable, NotFoundException } from "@nestjs/common";
import type { AdminProductQuery, BulkProductActionInput, UpsertProductInput } from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { flattenAdminProduct } from "../catalog/media";
import { productAdminInclude } from "../catalog/present";
import { writeProduct } from "../catalog/product-write";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private matchesStockFilter(
    listedStock: number,
    threshold: number,
    stock: AdminProductQuery["stock"],
  ) {
    if (stock === "all") return true;
    if (stock === "out") return listedStock === 0;
    if (stock === "low") return listedStock > 0 && listedStock <= threshold;
    return listedStock > threshold;
  }

  private buildWhere(query: AdminProductQuery): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = {};
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { skuCode: { contains: q, mode: "insensitive" } },
        { variants: { some: { skuCode: { contains: q, mode: "insensitive" } } } },
      ];
    }
    if (query.shelfId) where.shelfId = query.shelfId;
    if (query.status) where.status = query.status;
    const searchOr = where.OR;
    const andParts: Prisma.ProductWhereInput[] = [];
    if (searchOr) {
      andParts.push({ OR: searchOr });
      delete where.OR;
    }
    if (query.stock === "out") {
      andParts.push({
        OR: [
          { hasVariants: false, stock: 0 },
          { hasVariants: true, NOT: { variants: { some: { isActive: true, stock: { gt: 0 } } } } },
        ],
      });
    }
    if (andParts.length) where.AND = andParts;
    return where;
  }

  private orderBy(sort: AdminProductQuery["sort"]): Prisma.ProductOrderByWithRelationInput {
    if (sort === "oldest") return { createdAt: "asc" };
    if (sort === "best-selling") return { salesCount: "desc" };
    if (sort === "most-expensive") return { priceToman: "desc" };
    return { createdAt: "desc" };
  }

  async list(query: AdminProductQuery) {
    const where = this.buildWhere(query);
    const needsStockPostFilter = query.stock === "low" || query.stock === "in";
    if (needsStockPostFilter) {
      const rows = await this.prisma.product.findMany({
        where,
        orderBy: this.orderBy(query.sort),
        include: productAdminInclude,
      });
      const filtered = rows
        .map(flattenAdminProduct)
        .filter((row) =>
          this.matchesStockFilter(row.listedStock as number, row.lowStockThreshold as number, query.stock),
        );
      const total = filtered.length;
      const start = (query.page - 1) * query.pageSize;
      const items = filtered.slice(start, start + query.pageSize);
      return {
        items,
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      };
    }
    const skip = (query.page - 1) * query.pageSize;
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: this.orderBy(query.sort),
        skip,
        take: query.pageSize,
        include: productAdminInclude,
      }),
      this.prisma.product.count({ where }),
    ]);
    return {
      items: rows.map(flattenAdminProduct),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async stats() {
    const products = await this.prisma.product.findMany({
      select: {
        status: true,
        hasVariants: true,
        stock: true,
        lowStockThreshold: true,
        variants: { where: { isActive: true }, select: { stock: true } },
      },
    });
    let active = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const p of products) {
      const stock = p.hasVariants ? p.variants.reduce((s, v) => s + v.stock, 0) : p.stock;
      if (p.status === "ACTIVE") active += 1;
      if (stock === 0) outOfStock += 1;
      else if (stock <= p.lowStockThreshold) lowStock += 1;
    }
    const total = products.length;
    return { total, active, lowStock, outOfStock };
  }

  async getById(id: string) {
    const row = await this.prisma.product.findUnique({ where: { id }, include: productAdminInclude });
    if (!row) throw new NotFoundException("محصول پیدا نشد");
    return flattenAdminProduct(row);
  }

  async options() {
    return this.prisma.product.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  async create(dto: UpsertProductInput) {
    return this.prisma.$transaction(async (tx) => flattenAdminProduct(await writeProduct(tx, dto)));
  }

  async update(id: string, dto: UpsertProductInput) {
    return this.prisma.$transaction(async (tx) => flattenAdminProduct(await writeProduct(tx, dto, id)));
  }

  async remove(id: string) {
    return this.prisma.product.delete({ where: { id } });
  }

  async bulk(input: BulkProductActionInput) {
    if (input.action === "DELETE") {
      await this.prisma.product.deleteMany({ where: { id: { in: input.ids } } });
      return { ok: true };
    }
    const status = input.action === "ACTIVATE" ? "ACTIVE" : "INACTIVE";
    await this.prisma.product.updateMany({
      where: { id: { in: input.ids } },
      data: { status },
    });
    return { ok: true };
  }

  async duplicate(id: string) {
    const source = await this.prisma.product.findUnique({
      where: { id },
      include: {
        tags: true,
        gallery: true,
        variants: true,
      },
    });
    if (!source) throw new NotFoundException("محصول پیدا نشد");
    const suffix = Date.now().toString(36);
    const dto: UpsertProductInput = {
      slug: `${source.slug}-copy-${suffix}`.slice(0, 80),
      name: `${source.name} (کپی)`,
      subtitle: source.subtitle,
      description: source.description,
      origin: "",
      property: source.property,
      weightGram: source.weightGram,
      priceToman: source.priceToman,
      salePriceToman: source.salePriceToman,
      status: "DRAFT",
      skuCode: null,
      stock: source.stock,
      lowStockThreshold: source.lowStockThreshold,
      hasVariants: source.hasVariants,
      lengthCm: source.lengthCm,
      widthCm: source.widthCm,
      heightCm: source.heightCm,
      isFeatured: false,
      shelfId: source.shelfId,
      collectionId: source.collectionId,
      tagIds: source.tags.map((t) => t.id),
      mediaIds: source.gallery.sort((a, b) => a.sortOrder - b.sortOrder).map((g) => g.mediaId),
      variants: source.variants.map((v) => ({
        label: v.label,
        colorHex: v.colorHex,
        skuCode: null,
        stock: v.stock,
        priceToman: v.priceToman,
        isActive: v.isActive,
        mediaId: v.mediaId,
      })),
    };
    const originRow = await this.prisma.origin.findUnique({ where: { id: source.originId } });
    dto.origin = originRow?.name ?? "نامشخص";
    return this.create(dto);
  }
}
