import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client.js";
import { canonicalMugThemeSlug, normalizeSlug, ProductQuery, toLatinDigits, toPersianDigits } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { presentProduct, productCatalogInclude, type ProductRecord, type PromoRow } from "../catalog/present";
import { craftStyleFromQuery, inStockWhere } from "../catalog/taxonomy";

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
    const and: Prisma.ProductWhereInput[] = [];
    if (query.category) {
      and.push({
        OR: [
          { primaryShelf: { slug: query.category } },
          { subcategory: { slug: query.category } },
          { subcategory: { parent: { slug: query.category } } },
          { shelves: { some: { slug: query.category } } },
        ],
      });
    }
    if (query.subcategory) {
      const mugTheme = canonicalMugThemeSlug(query.subcategory);
      if (mugTheme) {
        and.push({
          primaryShelf: { slug: "mugs" },
          themes: { some: { slug: mugTheme } },
        });
      } else {
        and.push({ subcategory: { slug: query.subcategory } });
      }
    }
    if (query.theme) and.push({ themes: { some: { slug: query.theme } } });
    if (query.collection) and.push({ collections: { some: { slug: query.collection, isActive: true } } });
    const craftStyle = craftStyleFromQuery(query.craft);
    if (craftStyle) and.push({ craftStyle });
    if (query.inStock) and.push(inStockWhere());
    if (query.tag) where.tags = { some: { slug: query.tag } };
    if (and.length) where.AND = and;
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
      select: {
        id: true,
        primaryShelfId: true,
        subcategoryId: true,
        primaryShelf: { select: { slug: true } },
        themes: { select: { slug: true } },
        shelves: { select: { id: true } },
      },
    });
    if (!current) return [];
    const mugTheme = current.primaryShelf?.slug === "mugs"
      ? current.themes.map((theme) => canonicalMugThemeSlug(theme.slug)).find(Boolean)
      : null;
    const relatedWhere: Prisma.ProductWhereInput = mugTheme
      ? { isActive: true, primaryShelf: { slug: "mugs" }, themes: { some: { slug: mugTheme } }, id: { not: current.id } }
      : current.subcategoryId
        ? { isActive: true, subcategoryId: current.subcategoryId, id: { not: current.id } }
        : current.primaryShelfId
          ? { isActive: true, primaryShelfId: current.primaryShelfId, id: { not: current.id } }
          : current.shelves.length
            ? { isActive: true, shelves: { some: { id: { in: current.shelves.map((shelf) => shelf.id) } } }, id: { not: current.id } }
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
