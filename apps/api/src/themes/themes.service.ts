import { Injectable, NotFoundException } from "@nestjs/common";
import { normalizeSlug } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { flattenGallery, galleryInclude } from "../catalog/media";

const themeInclude = {
  gallery: galleryInclude,
  _count: { select: { products: { where: { isActive: true } } } },
} as const;

@Injectable()
export class ThemesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.theme.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: themeInclude,
    });
    return rows.map((row) => flattenGallery(row));
  }

  async bySlug(slug: string) {
    const key = normalizeSlug(slug) || slug;
    const theme = await this.prisma.theme.findFirst({
      where: { slug: key, isActive: true },
      include: {
        ...themeInclude,
        shelfLinks: {
          include: {
            shelf: {
              select: {
                id: true,
                slug: true,
                name: true,
                kind: true,
                parentId: true,
                isIndexable: true,
                isActive: true,
                parent: { select: { slug: true, name: true } },
              },
            },
          },
        },
        products: {
          where: { isActive: true },
          select: {
            collections: {
              where: { isActive: true },
              select: { id: true, slug: true, name: true, isIndexable: true },
            },
          },
        },
      },
    });
    if (!theme) throw new NotFoundException("تم پیدا نشد");
    const collections = new Map<string, { id: string; slug: string; name: string; isIndexable: boolean }>();
    for (const product of theme.products) {
      for (const collection of product.collections) collections.set(collection.id, collection);
    }
    const { products: _products, shelfLinks, ...rest } = theme;
    return {
      ...flattenGallery(rest),
      shelves: shelfLinks.map((link) => link.shelf).filter((shelf) => shelf.isActive),
      collections: [...collections.values()],
    };
  }
}
