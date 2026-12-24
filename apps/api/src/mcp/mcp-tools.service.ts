import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  formatIssueLine,
  formatZodIssues,
  type UpsertArticleInput,
  type UpsertProductInput,
} from "@magic-cottage/shared";
import {
  articleAdminInclude,
  articleAdminListInclude,
  presentAdminArticle,
  presentAdminArticleList,
  writeArticle,
} from "../catalog/article";
import { flattenAdminProduct, flattenGallery, galleryInclude } from "../catalog/media";
import { productWriteInclude, writeProduct } from "../catalog/product-write";
import { OrdersService } from "../orders/orders.service";
import { PrismaService } from "../prisma/prisma.service";
import { DEFAULT_TOROB_SITE_ORIGIN } from "../torob/torob.constants";
import { productPageUrl } from "../torob/torob.mapper";
import { TorobWebhookService } from "../torob/torob.webhook";
import { mcpToolByName } from "./mcp.tools";

const orderInclude = {
  items: { include: { collection: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class McpToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly torob: TorobWebhookService,
    private readonly config: ConfigService,
  ) {}

  async invoke(name: string, args: unknown) {
    const tool = mcpToolByName(name);
    if (!tool) throw new NotFoundException("ابزار پیدا نشد");
    const parsed = tool.input.safeParse(args ?? {});
    if (!parsed.success) {
      const issues = formatZodIssues(parsed.error.issues);
      throw new BadRequestException({
        message: issues.map(formatIssueLine).join("، "),
        issues,
      });
    }
    const input = parsed.data as Record<string, unknown>;
    switch (name) {
      case "list_articles":
        return this.listArticles();
      case "get_article":
        return this.getArticle(String(input.id));
      case "create_article":
        return this.saveArticle(input as UpsertArticleInput);
      case "update_article": {
        const { id, ...dto } = input as UpsertArticleInput & { id: string };
        return this.saveArticle(dto, id);
      }
      case "delete_article":
        return this.deleteArticle(String(input.id));
      case "list_products":
        return this.listProducts(input as { q?: string; page?: number; pageSize?: number });
      case "get_product":
        return this.getProduct(String(input.id));
      case "list_categories":
        return this.listCategories();
      case "create_product":
        return this.saveProduct(input as UpsertProductInput);
      case "update_product": {
        const { id, ...dto } = input as UpsertProductInput & { id: string };
        return this.saveProduct(dto, id);
      }
      case "delete_product":
        return this.deleteProduct(String(input.id));
      case "list_orders":
        return this.listOrders(input as { status?: string; limit?: number });
      case "get_order":
        return this.getOrder(String(input.id));
      case "update_order_status":
        return this.orders.updateStatus(String(input.id), input.status as never);
      case "get_store_summary":
        return this.storeSummary();
      default:
        throw new NotFoundException("ابزار پیدا نشد");
    }
  }

  private async listArticles() {
    const rows = await this.prisma.article.findMany({
      orderBy: { updatedAt: "desc" },
      include: articleAdminListInclude,
    });
    return rows.map(presentAdminArticleList);
  }

  private async getArticle(id: string) {
    const row = await this.prisma.article.findUnique({ where: { id }, include: articleAdminInclude });
    if (!row) throw new NotFoundException("مقاله پیدا نشد");
    return presentAdminArticle(row);
  }

  private async saveArticle(dto: UpsertArticleInput, id?: string) {
    return this.prisma.$transaction(async (tx) => presentAdminArticle(await writeArticle(tx, dto, id)));
  }

  private async deleteArticle(id: string) {
    const existing = await this.prisma.article.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("مقاله پیدا نشد");
    await this.prisma.article.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async listProducts(query: { q?: string; page?: number; pageSize?: number }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const q = query.q?.trim();
    const where = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { slug: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: productWriteInclude,
      }),
      this.prisma.product.count({ where }),
    ]);
    return {
      items: rows.map((row) => flattenAdminProduct(row)),
      total,
      page,
      pageSize,
    };
  }

  private async getProduct(id: string) {
    const row = await this.prisma.product.findUnique({ where: { id }, include: productWriteInclude });
    if (!row) throw new NotFoundException("کالا پیدا نشد");
    return flattenAdminProduct(row);
  }

  private async saveProduct(dto: UpsertProductInput, id?: string) {
    const product = await this.prisma.$transaction(async (tx) => flattenAdminProduct(await writeProduct(tx, dto, id)));
    this.torob.notifyProducts([product.id]);
    return product;
  }

  private async deleteProduct(id: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) throw new NotFoundException("کالا پیدا نشد");
    await this.prisma.product.delete({ where: { id } });
    this.torob.notifyItems([
      {
        page_unique: existing.id,
        page_url: productPageUrl(this.siteOrigin(), existing.slug),
      },
    ]);
    return { id, deleted: true };
  }

  private async listCategories() {
    const rows = await this.prisma.shelf.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        gallery: galleryInclude,
        parent: { select: { id: true, slug: true, name: true } },
      },
    });
    return rows.map(flattenGallery);
  }

  private async listOrders(query: { status?: string; limit?: number }) {
    return this.prisma.order.findMany({
      where: query.status ? { status: query.status as never } : undefined,
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 50,
      include: orderInclude,
    });
  }

  private async getOrder(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) throw new NotFoundException("سفارش پیدا نشد");
    return order;
  }

  private async storeSummary() {
    const [settings, shippingMethods, products, articles, orders, categories] = await Promise.all([
      this.prisma.siteSetting.findMany(),
      this.prisma.shippingMethod.findMany({ orderBy: { priceToman: "asc" } }),
      this.prisma.product.count(),
      this.prisma.article.count(),
      this.prisma.order.count(),
      this.prisma.shelf.count(),
    ]);
    return {
      settings,
      shippingMethods,
      counts: { products, articles, orders, categories },
    };
  }

  private siteOrigin() {
    return (
      this.config.get<string>("TOROB_SITE_ORIGIN")?.trim() ||
      this.config.get<string>("SHOP_ORIGIN")?.trim() ||
      DEFAULT_TOROB_SITE_ORIGIN
    ).replace(/\/$/, "");
  }
}
