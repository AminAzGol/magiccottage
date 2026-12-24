import { Controller, Get, NotFoundException, Param, Query } from "@nestjs/common";
import { normalizeSlug } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { flattenGallery, galleryInclude } from "../catalog/media";

const shelfListInclude = {
  gallery: galleryInclude,
  parent: { select: { id: true, slug: true, name: true } },
  _count: {
    select: {
      products: { where: { isActive: true } },
      primaryProducts: { where: { isActive: true } },
      subcategoryProducts: { where: { isActive: true } },
      collections: { where: { isActive: true } },
    },
  },
} as const;

function presentShelf<T extends { gallery: Parameters<typeof flattenGallery>[0]["gallery"]; intro: string | null; description: string | null }>(
  row: T,
) {
  const flat = flattenGallery(row);
  return {
    ...flat,
    intro: row.intro || row.description,
  };
}

@Controller("categories")
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query("tree") tree?: string, @Query("includeLegacy") includeLegacy?: string) {
    const legacy = includeLegacy === "1" || includeLegacy === "true";
    const rows = await this.prisma.shelf.findMany({
      where: tree === "1" || tree === "true" ? { isActive: true, ...(legacy ? {} : { kind: { not: "LEGACY_THEME" } }) } : undefined,
      orderBy: { sortOrder: "asc" },
      include: {
        ...shelfListInclude,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: shelfListInclude,
        },
      },
    });
    if (tree === "1" || tree === "true") {
      return rows
        .filter((row) => row.kind === "PRODUCT_TYPE" && !row.parentId)
        .map((row) => ({
          ...presentShelf(row),
          children: row.children.filter((child) => child.kind === "SUBCATEGORY").map(presentShelf),
        }));
    }
    return rows.map(presentShelf);
  }

  @Get(":parentSlug/:subSlug")
  async subcategory(@Param("parentSlug") parentSlug: string, @Param("subSlug") subSlug: string) {
    const parentKey = normalizeSlug(parentSlug) || parentSlug;
    const subKey = normalizeSlug(subSlug) || subSlug;
    const sub = await this.prisma.shelf.findFirst({
      where: { slug: subKey, isActive: true, kind: "SUBCATEGORY" },
      include: {
        ...shelfListInclude,
        parent: { select: { id: true, slug: true, name: true, kind: true, isActive: true } },
        children: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: shelfListInclude },
        collections: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, slug: true, name: true, isIndexable: true },
        },
        themeLinks: {
          include: { theme: { select: { id: true, slug: true, name: true, isIndexable: true, isActive: true, showInNav: true } } },
        },
      },
    });
    if (!sub || !sub.parent || sub.parent.slug !== parentKey || !sub.parent.isActive) {
      throw new NotFoundException("زیردسته پیدا نشد");
    }
    return {
      ...presentShelf(sub),
      collections: sub.collections,
      themes: sub.themeLinks.map((link) => link.theme).filter((theme) => theme.isActive),
    };
  }

  @Get(":slug")
  async bySlug(@Param("slug") slug: string) {
    const key = normalizeSlug(slug) || slug;
    const shelf = await this.prisma.shelf.findFirst({
      where: { slug: key, isActive: true },
      include: {
        ...shelfListInclude,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: shelfListInclude,
        },
        collections: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, slug: true, name: true, isIndexable: true, shelfId: true },
        },
        themeLinks: {
          include: { theme: { select: { id: true, slug: true, name: true, isIndexable: true, isActive: true, showInNav: true } } },
        },
      },
    });
    if (!shelf) throw new NotFoundException("قفسه پیدا نشد");
    return {
      ...presentShelf(shelf),
      children: shelf.children.map(presentShelf),
      collections: shelf.collections,
      themes: shelf.themeLinks.map((link) => link.theme).filter((theme) => theme.isActive),
    };
  }
}
