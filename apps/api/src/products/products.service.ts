import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import { ProductQuery, toLatinDigits, toPersianDigits } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const publicSelect = {
  id: true,
  slug: true,
  name: true,
  collectionLine: true,
  subtitle: true,
  description: true,
  catalogNo: true,
  origin: true,
  property: true,
  weightGram: true,
  priceToman: true,
  compareAtToman: true,
  stock: true,
  isFeatured: true,
  category: { select: { id: true, slug: true, name: true } },
  images: { orderBy: { sortOrder: "asc" as const } },
  tags: { select: { id: true, slug: true, name: true } },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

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
          { origin: { contains: term, mode: "insensitive" as const } },
          { catalogNo: { contains: term, mode: "insensitive" as const } },
        ]);
        where.OR = UUID.test(latin) ? [...textSearch, { id: latin }] : textSearch;
      }
    }
    if (query.category) where.category = { slug: query.category };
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
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: query.pageSize,
        select: publicSelect,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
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
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: publicSelect,
    });
    if (!product) throw new NotFoundException("کالا پیدا نشد");
    return product;
  }

  async related(slug: string) {
    const current = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true, categoryId: true },
    });
    if (!current) return [];
    return this.prisma.product.findMany({
      where: { isActive: true, categoryId: current.categoryId, id: { not: current.id } },
      take: 4,
      select: publicSelect,
    });
  }
}
