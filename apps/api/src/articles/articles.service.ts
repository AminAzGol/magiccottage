import { Injectable, NotFoundException } from "@nestjs/common";
import { normalizeSlug } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import {
  articlePublicInclude,
  presentPublicArticle,
  presentPublicArticleCard,
} from "../catalog/article";
import type { ProductRecord } from "../catalog/present";

@Injectable()
export class ArticlesService {
  constructor(private readonly prisma: PrismaService) {}

  private promos() {
    return this.prisma.promotion.findMany({ where: { isActive: true } });
  }

  async list() {
    const rows = await this.prisma.article.findMany({
      where: { isPublished: true, isAbout: false },
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
      include: { cover: true },
    });
    return rows.map(presentPublicArticleCard);
  }

  async about() {
    const [row, promos] = await Promise.all([
      this.prisma.article.findFirst({
        where: { isAbout: true, isPublished: true },
        include: articlePublicInclude,
      }),
      this.promos(),
    ]);
    if (!row) throw new NotFoundException("صفحهٔ درباره ما پیدا نشد");
    return presentPublicArticle(
      {
        ...row,
        products: row.products.map((join) => ({ product: join.product as unknown as ProductRecord })),
      },
      promos,
    );
  }

  async bySlug(slug: string) {
    const key = normalizeSlug(slug) || slug;
    const [row, promos] = await Promise.all([
      this.prisma.article.findFirst({
        where: { slug: key, isPublished: true },
        include: articlePublicInclude,
      }),
      this.promos(),
    ]);
    if (!row) throw new NotFoundException("مقاله پیدا نشد");
    return presentPublicArticle(
      {
        ...row,
        products: row.products.map((join) => ({ product: join.product as unknown as ProductRecord })),
      },
      promos,
    );
  }
}
