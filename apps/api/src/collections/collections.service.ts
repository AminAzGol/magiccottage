import { Injectable, NotFoundException } from "@nestjs/common";
import { computeSellPrice, isPromotionLive, normalizeSlug } from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import {
  memberInStock,
  presentProduct,
  productCatalogInclude,
  type ProductRecord,
} from "../catalog/present";
import { coverUrl, galleryInclude, presentMedia, type GalleryJoin } from "../catalog/media";

@Injectable()
export class CollectionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async promos() {
    return this.prisma.promotion.findMany({ where: { isActive: true } });
  }

  private present(
    collection: {
      id: string;
      slug: string;
      name: string;
      description: string | null;
      discountPercent: number | null;
      shelfId: string | null;
      isIndexable: boolean;
      intro: string | null;
      seoContent: string | null;
      shelf: { id: string; slug: string; name: string } | null;
      gallery: GalleryJoin[];
      products: ProductRecord[];
    },
    promos: Awaited<ReturnType<CollectionsService["promos"]>>,
  ) {
    const members = collection.products;
    const presented = members.map((product) => presentProduct(product, promos));
    const bundleAvailable = members.length > 0 && members.every(memberInStock);
    const baseSum = members.reduce((sum, product) => sum + product.priceToman, 0);
    const collectionPromos = promos
      .filter((promo) => isPromotionLive(promo))
      .filter(
        (promo) => promo.collectionId === collection.id || (collection.shelfId != null && promo.shelfId === collection.shelfId),
      )
      .map((promo) => ({ title: promo.title, percent: promo.percent, amountToman: promo.amountToman }));
    const bundle = computeSellPrice({
      baseToman: baseSum,
      discountPercent: collection.discountPercent,
      promotions: collectionPromos,
    });
    const media = presentMedia(collection.gallery);
    return {
      id: collection.id,
      slug: collection.slug,
      name: collection.name,
      description: collection.description,
      media,
      imageUrl: coverUrl(media),
      discountPercent: collection.discountPercent,
      isIndexable: collection.isIndexable,
      intro: collection.intro || collection.description,
      seoContent: collection.seoContent,
      shelfId: collection.shelfId,
      shelf: collection.shelf,
      products: presented,
      bundleAvailable,
      bundleBaseToman: baseSum,
      bundlePriceToman: bundle.priceToman,
      bundleCompareAtToman: bundle.compareAtToman,
      promotion: bundle.promotion,
      _count: { products: members.length },
    };
  }

  async list() {
    const [collections, promos] = await Promise.all([
      this.prisma.collection.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          shelf: { select: { id: true, slug: true, name: true } },
          gallery: galleryInclude,
          products: { where: { isActive: true }, include: productCatalogInclude },
        },
      }),
      this.promos(),
    ]);
    return collections.map((collection) =>
      this.present(
        {
          ...collection,
          shelf: collection.shelf,
          products: collection.products as unknown as ProductRecord[],
        },
        promos,
      ),
    );
  }

  async bySlug(slug: string) {
    const key = normalizeSlug(slug) || slug;
    const [collection, promos] = await Promise.all([
      this.prisma.collection.findFirst({
        where: { slug: key, isActive: true },
        include: {
          shelf: { select: { id: true, slug: true, name: true } },
          gallery: galleryInclude,
          products: { where: { isActive: true }, include: productCatalogInclude },
        },
      }),
      this.promos(),
    ]);
    if (!collection) throw new NotFoundException("مجموعه پیدا نشد");
    return this.present(
      { ...collection, products: collection.products as unknown as ProductRecord[] },
      promos,
    );
  }
}
