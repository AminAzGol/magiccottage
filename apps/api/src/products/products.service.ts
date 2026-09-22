import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import { normalizeSlug, ProductQuery, toLatinDigits, toPersianDigits } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { presentProduct, productCatalogInclude, type ProductRecord, type PromoRow } from "../catalog/present";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async activePromos(): Promise<PromoRow[]> {
    return this.prisma.promotion.findMany({ where: { isActive: true } });
  }

  presentMany(products: ProductRecord[], promos: PromoRow[]) {
    return products.map((product) => presentProduct(product, promos));
  }

  async list(query: ProductQuery) {
    const where: Prisma.ProductWhereInput = { isActive: true };
    if (query.q) {
      const raw = query.q.trim();
      const latin = toLatinDigits(raw);
      const persian = toPersianDigits(latin);
      const variants = [...new Set([raw, latin, persian].filter(Boolean))];
      if (variants.length) {
        const textSearch = variants.flatMap((term) => [
          { name: { contains: term, mode: "insensitive" as const } },
          { description: { contains: term, mode: "insensitive" as const } },
          { origin: { name: { contains: term, mode: "insensitive" as const } } },
        ]);
        where.OR = UUID.test(latin) ? [...textSearch, { id: latin }] : textSearch;
      }
    }
    if (query.category) where.shelves = { some: { slug: query.category } };
    if (query.tag) where.tags = { some: { slug: query.tag } };
    if (query.featured) where.isFeatured = true;
    if (query.ids) {
      where.id = { in: query.ids.split(",").map((id) => id.trim()).filter(Boolean) };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.priceToman = {};
      if (query.minPrice !== undefined) where.priceToman.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.priceToman.lte = query.maxPrice;
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === "price-asc"
        ? { priceToman: "asc" }
        : query.sort === "price-desc"
          ? { priceToman: "desc" }
          : query.sort === "name"
            ? { name: "asc" }
            : { createdAt: "desc" };

    const skip = (query.page - 1) * query.pageSize;
    const [rows, total, promos] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: query.pageSize,
        include: productCatalogInclude,
      }),
      this.prisma.product.count({ where }),
      this.activePromos(),
    ]);

    return {
      items: this.presentMany(rows as unknown as ProductRecord[], promos),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.ceil(total / query.pageSize),
    };
  }

  async priceBounds() {
    const STEP = 10_000;
    const agg = await this.prisma.product.aggregate({
      where: { isActive: true },
      _min: { priceToman: true },
      _max: { priceToman: true },
    });
    const rawMin = agg._min.priceToman ?? 0;
    const rawMax = agg._max.priceToman ?? 1_000_000;
    const min = Math.max(0, Math.floor(rawMin / STEP) * STEP);
    let max = Math.ceil(rawMax / STEP) * STEP;
    if (max <= min) max = min + STEP;
    return { min, max };
  }

  async bySlug(slug: string) {
    const key = normalizeSlug(slug) || slug;
    const [product, promos] = await Promise.all([
      this.prisma.product.findFirst({
        where: { slug: key, isActive: true },
        include: productCatalogInclude,
      }),
      this.activePromos(),
    ]);
    if (!product) throw new NotFoundException("کالا پیدا نشد");
    return presentProduct(product as unknown as ProductRecord, promos);
  }

  async related(slug: string) {
    const key = normalizeSlug(slug) || slug;
    const current = await this.prisma.product.findFirst({
      where: { slug: key, isActive: true },
      select: { id: true, shelves: { select: { id: true } } },
    });
    if (!current) return [];
    const shelfIds = current.shelves.map((shelf) => shelf.id);
    const relatedWhere: Prisma.ProductWhereInput = shelfIds.length
      ? { isActive: true, shelves: { some: { id: { in: shelfIds } } }, id: { not: current.id } }
      : { isActive: true, id: { not: current.id } };
    const [rows, promos] = await Promise.all([
      this.prisma.product.findMany({
        where: relatedWhere,
        take: 4,
        include: productCatalogInclude,
      }),
      this.activePromos(),
    ]);
    return this.presentMany(rows as unknown as ProductRecord[], promos);
  }
}
