import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service";
import { productCatalogInclude, type PromoRow } from "../catalog/present";
import {
  DEFAULT_TOROB_SITE_ORIGIN,
  TOROB_PAGE_SIZE,
  TOROB_SORTS,
  type TorobSort,
} from "./torob.constants";
import {
  parseTorobRequest,
  productPageUrl,
  slugFromPageUrl,
  toTorobProduct,
  type TorobListResponse,
  type TorobProductSource,
} from "./torob.mapper";

const feedInclude = productCatalogInclude;

@Injectable()
export class TorobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private siteOrigin() {
    return (
      this.config.get<string>("TOROB_SITE_ORIGIN")?.trim() ||
      this.config.get<string>("SHOP_ORIGIN")?.trim() ||
      DEFAULT_TOROB_SITE_ORIGIN
    ).replace(/\/$/, "");
  }

  private activeWhere(): Prisma.ProductWhereInput {
    return {
      isActive: true,
      gallery: { some: { media: { kind: "IMAGE" } } },
    };
  }

  private async activePromos(): Promise<PromoRow[]> {
    return this.prisma.promotion.findMany({ where: { isActive: true } });
  }

  private mapProducts(rows: TorobProductSource[], promos: PromoRow[]) {
    const origin = this.siteOrigin();
    return rows
      .map((row) => toTorobProduct(row, promos, origin))
      .filter((row): row is NonNullable<typeof row> => row != null);
  }

  private assertSort(sort: string): TorobSort {
    if (!(TOROB_SORTS as readonly string[]).includes(sort)) {
      throw new HttpException({ error: "sort parameter is invalid" }, HttpStatus.BAD_REQUEST);
    }
    return sort as TorobSort;
  }

  private orderBy(sort: TorobSort): Prisma.ProductOrderByWithRelationInput[] {
    if (sort === "date_updated_desc") return [{ updatedAt: "desc" }, { id: "desc" }];
    if (sort === "product_id_desc") return [{ id: "desc" }];
    return [{ createdAt: "desc" }, { id: "desc" }];
  }

  async handle(body: unknown): Promise<TorobListResponse> {
    const parsed = parseTorobRequest(body);
    if (!parsed.ok) {
      throw new HttpException({ error: parsed.error }, HttpStatus.BAD_REQUEST);
    }

    const request = parsed.value;
    if (request.mode === "urls") return this.byUrls(request.page_urls);
    if (request.mode === "uniques") return this.byUniques(request.page_uniques);
    if (request.mode === "page") {
      const sort = this.assertSort(request.sort);
      return this.byPage(request.page, sort);
    }
    const sort = this.assertSort(request.sort);
    return this.byCursor(request.cursor, sort);
  }

  private emptyLookup(): TorobListResponse {
    return {
      api_version: "torob_api_v3",
      current_page: 1,
      total: 0,
      max_pages: 1,
      next_cursor: null,
      products: [],
    };
  }

  private async byUrls(pageUrls: string[]): Promise<TorobListResponse> {
    const slugs = [...new Set(pageUrls.map(slugFromPageUrl).filter((s): s is string => Boolean(s)))];
    if (!slugs.length) return this.emptyLookup();

    const [rows, promos] = await Promise.all([
      this.prisma.product.findMany({
        where: { ...this.activeWhere(), slug: { in: slugs } },
        include: feedInclude,
      }),
      this.activePromos(),
    ]);
    const products = this.mapProducts(rows as unknown as TorobProductSource[], promos);
    return {
      api_version: "torob_api_v3",
      current_page: 1,
      total: products.length,
      max_pages: 1,
      next_cursor: null,
      products,
    };
  }

  private async byUniques(pageUniques: string[]): Promise<TorobListResponse> {
    const ids = [...new Set(pageUniques.map((id) => id.trim()).filter(Boolean))];
    if (!ids.length) return this.emptyLookup();

    const [rows, promos] = await Promise.all([
      this.prisma.product.findMany({
        where: { ...this.activeWhere(), id: { in: ids } },
        include: feedInclude,
      }),
      this.activePromos(),
    ]);
    const products = this.mapProducts(rows as unknown as TorobProductSource[], promos);
    return {
      api_version: "torob_api_v3",
      current_page: 1,
      total: products.length,
      max_pages: 1,
      next_cursor: null,
      products,
    };
  }

  private async byPage(page: number, sort: TorobSort): Promise<TorobListResponse> {
    const where = this.activeWhere();
    const [total, rows, promos] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: this.orderBy(sort),
        skip: (page - 1) * TOROB_PAGE_SIZE,
        take: TOROB_PAGE_SIZE,
        include: feedInclude,
      }),
      this.activePromos(),
    ]);
    const maxPages = Math.max(1, Math.ceil(total / TOROB_PAGE_SIZE));
    const products = this.mapProducts(rows as unknown as TorobProductSource[], promos);
    return {
      api_version: "torob_api_v3",
      current_page: page,
      total,
      max_pages: maxPages,
      next_cursor: null,
      products,
    };
  }

  private async byCursor(cursor: string | null, sort: TorobSort): Promise<TorobListResponse> {
    if (sort !== "product_id_desc") {
      throw new HttpException(
        { error: "cursor pagination requires sort product_id_desc" },
        HttpStatus.BAD_REQUEST,
      );
    }
    const where: Prisma.ProductWhereInput = {
      ...this.activeWhere(),
      ...(cursor ? { id: { lt: cursor } } : {}),
    };
    const [rows, promos] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: [{ id: "desc" }],
        take: TOROB_PAGE_SIZE,
        include: feedInclude,
      }),
      this.activePromos(),
    ]);
    const products = this.mapProducts(rows as unknown as TorobProductSource[], promos);
    const last = rows[rows.length - 1] as { id: string } | undefined;
    const next_cursor = rows.length === TOROB_PAGE_SIZE && last ? last.id : null;
    return {
      api_version: "torob_api_v3",
      current_page: null,
      total: null,
      max_pages: null,
      next_cursor,
      products,
    };
  }

  /** Resolve page_url + page_unique for webhook notify (active or not). */
  async webhookItems(productIds: string[]) {
    const origin = this.siteOrigin();
    const rows = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, slug: true },
    });
    return rows.map((row) => ({
      page_unique: row.id,
      page_url: productPageUrl(origin, row.slug),
    }));
  }
}
