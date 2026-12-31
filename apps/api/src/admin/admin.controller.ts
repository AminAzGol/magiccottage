import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CRAFTING_DAYS_SETTING,
  MAX_CRAFTING_DAYS,
  formatNumberFa,
  replaceOrderItemsSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  upsertArticleSchema,
  upsertCategorySchema,
  upsertCollectionSchema,
  upsertProductSchema,
  upsertRedirectSchema,
  upsertThemeSchema,
  upsertPromotionSchema,
  upsertShippingSchema,
  upsertSiteSettingSchema,
  upsertTagSchema,
  smsAuditQuerySchema,
  paymentAuditQuerySchema,
  type UpsertArticleInput,
  type UpsertProductInput,
  type UpsertPromotionInput,
  type UpsertRedirectInput,
  type UpsertThemeInput,
} from "@magic-cottage/shared";
import { Prisma } from "../generated/prisma/client.js";
import { normalizeSitePath, shelfHierarchyIssues } from "../catalog/taxonomy";
import { AdminAccessGuard } from "../oauth/admin-access.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { writeProduct } from "../catalog/product-write";
import { OrdersService } from "../orders/orders.service";
import { parseCraftingDays } from "../settings/crafting";
import { flattenAdminProduct, flattenGallery, galleryInclude, syncGallery } from "../catalog/media";
import { TorobWebhookService } from "../torob/torob.webhook";
import { productPageUrl } from "../torob/torob.mapper";
import { DEFAULT_TOROB_SITE_ORIGIN } from "../torob/torob.constants";
import {
  articleAdminInclude,
  articleAdminListInclude,
  presentAdminArticle,
  presentAdminArticleList,
  writeArticle,
} from "../catalog/article";
import {
  assertIssues,
  dedupe,
  duplicateNameIssue,
  duplicateSlugIssue,
  missingIdsIssue,
  type FieldIssue,
} from "../catalog/validation";

const productInclude = {
  origin: true,
  shelves: true,
  primaryShelf: true,
  subcategory: true,
  themes: true,
  collections: true,
  gallery: galleryInclude,
  tags: true,
  options: { include: { values: true }, orderBy: { sortOrder: "asc" as const } },
  skus: { include: { optionValues: true, media: true } },
  pieces: { include: { media: true }, orderBy: { sortOrder: "asc" as const } },
};

const collectionInclude = {
  shelf: true,
  gallery: galleryInclude,
  products: { select: { id: true, name: true } },
};

const shelfInclude = {
  gallery: galleryInclude,
  parent: { select: { id: true, slug: true, name: true } },
  children: { select: { id: true, slug: true, name: true, kind: true, sortOrder: true } },
  _count: { select: { products: true, primaryProducts: true, subcategoryProducts: true, collections: true, children: true } },
};

const themeInclude = {
  gallery: galleryInclude,
  products: { select: { id: true, name: true, slug: true } },
  shelfLinks: { include: { shelf: { select: { id: true, slug: true, name: true } } } },
};

function faqValue(faq: UpsertThemeInput["faq"]): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (faq === undefined) return undefined;
  if (faq === null) return Prisma.JsonNull;
  return faq;
}

function collectionWarning(isActive: boolean, count: number) {
  if (!isActive) return null;
  if (count < 3 || count > 7) return "مجموعهٔ فعال بهتر است ۳ تا ۷ قلم داشته باشد";
  return null;
}

async function redirectIssues(prisma: PrismaService, dto: UpsertRedirectInput, exceptId?: string): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  const sourcePath = normalizeSitePath(dto.sourcePath);
  const targetPath = normalizeSitePath(dto.targetPath);
  if (sourcePath === targetPath) issues.push({ field: "targetPath", message: "مبدأ و مقصد نباید یکی باشند" });
  const duplicate = await prisma.urlRedirect.findUnique({ where: { sourcePath }, select: { id: true } });
  if (duplicate && duplicate.id !== exceptId) issues.push({ field: "sourcePath", message: "این مبدأ قبلاً ثبت شده" });
  const targetIsSource = await prisma.urlRedirect.findFirst({
    where: { sourcePath: targetPath, isActive: true, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  if (targetIsSource) issues.push({ field: "targetPath", message: "مقصد نباید خودش مبدأ تغییرمسیر باشد" });
  const sourceIsTarget = await prisma.urlRedirect.findFirst({
    where: { targetPath: sourcePath, isActive: true, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  if (sourceIsTarget) issues.push({ field: "sourcePath", message: "این مسیر مقصد تغییرمسیر دیگری است" });
  if (!(await redirectTargetResolves(prisma, targetPath))) {
    issues.push({ field: "targetPath", message: "مقصد باید یک صفحهٔ موجود باشد" });
  }
  return issues;
}

async function redirectTargetResolves(prisma: PrismaService, path: string) {
  if (["/", "/shop", "/about", "/articles", "/cart", "/track"].includes(path)) return true;
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "shop" && parts.length === 2) {
    return Boolean(await prisma.shelf.findFirst({ where: { slug: parts[1], isActive: true }, select: { id: true } }));
  }
  if (parts[0] === "shop" && parts.length === 3) {
    const sub = await prisma.shelf.findFirst({
      where: { slug: parts[2], isActive: true, kind: "SUBCATEGORY", parent: { slug: parts[1] } },
      select: { id: true },
    });
    return Boolean(sub);
  }
  if (parts[0] === "theme" && parts.length === 2) {
    return Boolean(await prisma.theme.findFirst({ where: { slug: parts[1], isActive: true }, select: { id: true } }));
  }
  if (parts[0] === "collection" && parts.length === 2) {
    return Boolean(await prisma.collection.findFirst({ where: { slug: parts[1], isActive: true }, select: { id: true } }));
  }
  if (parts[0] === "product" && parts.length === 2) {
    return Boolean(await prisma.product.findFirst({ where: { slug: parts[1], isActive: true }, select: { id: true } }));
  }
  if (parts[0] === "articles" && parts.length === 2) {
    return Boolean(await prisma.article.findFirst({ where: { slug: parts[1], isPublished: true }, select: { id: true } }));
  }
  return false;
}

async function promotionIssues(prisma: PrismaService, dto: UpsertPromotionInput): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  if (dto.startsAt && dto.endsAt && new Date(dto.endsAt).getTime() <= new Date(dto.startsAt).getTime()) {
    issues.push({ field: "endsAt", message: "پایان باید بعد از شروع باشد" });
  }
  if (dto.shelfId) {
    const shelf = await prisma.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
    if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
  }
  if (dto.collectionId) {
    const collection = await prisma.collection.findUnique({ where: { id: dto.collectionId }, select: { id: true } });
    if (!collection) issues.push({ field: "collectionId", message: "مجموعه پیدا نشد" });
  }
  return issues;
}

@Controller("admin")
@UseGuards(AdminAccessGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly torobWebhook: TorobWebhookService,
    private readonly config: ConfigService,
  ) {}

  private torobSiteOrigin() {
    return (
      this.config.get<string>("TOROB_SITE_ORIGIN")?.trim() ||
      this.config.get<string>("SHOP_ORIGIN")?.trim() ||
      DEFAULT_TOROB_SITE_ORIGIN
    ).replace(/\/$/, "");
  }

  @Get("products")
  async products() {
    const rows = await this.prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: productInclude,
    });
    return rows.map(flattenAdminProduct);
  }

  @Get("products/:id")
  async product(@Param("id") id: string) {
    const row = await this.prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });
    if (!row) throw new NotFoundException("کالا پیدا نشد");
    return flattenAdminProduct(row);
  }

  @Post("products")
  async createProduct(
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    const product = await this.prisma.$transaction(async (tx) =>
      flattenAdminProduct(await writeProduct(tx, dto)),
    );
    this.torobWebhook.notifyProducts([product.id]);
    return product;
  }

  @Patch("products/:id")
  async updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    const product = await this.prisma.$transaction(async (tx) =>
      flattenAdminProduct(await writeProduct(tx, dto, id)),
    );
    this.torobWebhook.notifyProducts([product.id]);
    return product;
  }

  @Delete("products/:id")
  async deleteProduct(@Param("id") id: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) throw new NotFoundException("کالا پیدا نشد");
    const deleted = await this.prisma.product.delete({ where: { id } });
    this.torobWebhook.notifyItems([
      {
        page_unique: existing.id,
        page_url: productPageUrl(this.torobSiteOrigin(), existing.slug),
      },
    ]);
    return deleted;
  }

  @Get("categories")
  async categories() {
    const rows = await this.prisma.shelf.findMany({
      orderBy: { sortOrder: "asc" },
      include: shelfInclude,
    });
    return rows.map(flattenGallery);
  }

  @Post("categories")
  async createCategory(
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    const { mediaIds, faq, kind, parentId, isActive, isIndexable, showInNav, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.shelf.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
      );
      if (slugIssue) issues.push(slugIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      const resolvedKind = kind ?? (parentId ? "SUBCATEGORY" : "PRODUCT_TYPE");
      issues.push(...(await shelfHierarchyIssues(tx, { kind: resolvedKind, parentId: parentId ?? null })));
      assertIssues(issues);
      const shelf = await tx.shelf.create({
        data: {
          ...data,
          kind: resolvedKind,
          parentId: resolvedKind === "SUBCATEGORY" ? parentId ?? null : null,
          isActive: isActive ?? true,
          isIndexable: isIndexable ?? true,
          showInNav: showInNav ?? true,
          faq: faqValue(faq),
        },
      });
      await syncGallery(tx, { shelfId: shelf.id }, mediaIds);
      return tx.shelf.findUniqueOrThrow({ where: { id: shelf.id }, include: shelfInclude });
    });
    return flattenGallery(row);
  }

  @Patch("categories/:id")
  async updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    const { mediaIds, faq, kind, parentId, isActive, isIndexable, showInNav, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.shelf.findUnique({
        where: { id },
        select: { id: true, kind: true, parentId: true },
      });
      if (!existing) throw new NotFoundException("قفسه پیدا نشد");
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.shelf.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
        id,
      );
      if (slugIssue) issues.push(slugIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      const resolvedKind = kind ?? existing.kind;
      const resolvedParent = parentId === undefined ? existing.parentId : parentId;
      issues.push(...(await shelfHierarchyIssues(tx, { id, kind: resolvedKind, parentId: resolvedParent })));
      assertIssues(issues);
      await tx.shelf.update({
        where: { id },
        data: {
          ...data,
          kind: resolvedKind,
          parentId: resolvedKind === "SUBCATEGORY" ? resolvedParent : null,
          ...(isActive !== undefined ? { isActive } : {}),
          ...(isIndexable !== undefined ? { isIndexable } : {}),
          ...(showInNav !== undefined ? { showInNav } : {}),
          ...(faq !== undefined ? { faq: faqValue(faq) } : {}),
        },
      });
      await syncGallery(tx, { shelfId: id }, mediaIds);
      return tx.shelf.findUniqueOrThrow({ where: { id }, include: shelfInclude });
    });
    return flattenGallery(row);
  }

  @Delete("categories/:id")
  async deleteCategory(@Param("id") id: string) {
    const shelf = await this.prisma.shelf.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { collections: true, children: true, primaryProducts: true, subcategoryProducts: true } },
      },
    });
    if (!shelf) throw new NotFoundException("قفسه پیدا نشد");
    if (shelf._count.collections > 0) {
      throw new BadRequestException("این قفسه مجموعه دارد. اول مجموعه‌ها را جابه‌جا یا حذف کنید");
    }
    if (shelf._count.children > 0) {
      throw new BadRequestException("این قفسه زیردسته دارد. اول زیردسته‌ها را جابه‌جا یا حذف کنید");
    }
    if (shelf._count.primaryProducts > 0 || shelf._count.subcategoryProducts > 0) {
      throw new BadRequestException("این قفسه نوع اصلی یا زیردستهٔ کالا است. اول کالاها را جابه‌جا کنید");
    }
    return this.prisma.shelf.delete({ where: { id } });
  }

  @Get("collections")
  async collections() {
    const rows = await this.prisma.collection.findMany({
      orderBy: { sortOrder: "asc" },
      include: collectionInclude,
    });
    return rows.map(flattenGallery);
  }

  @Post("collections")
  async createCollection(
    @Body(new ZodValidationPipe(upsertCollectionSchema)) dto: ReturnType<typeof upsertCollectionSchema.parse>,
  ) {
    const { productIds, mediaIds, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const uniqueProductIds = dedupe(productIds);
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.collection.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
      );
      if (slugIssue) issues.push(slugIssue);
      if (dto.shelfId) {
        const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
        if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
      }
      const productIssue = await missingIdsIssue(
        (ids) => tx.product.count({ where: { id: { in: ids } } }),
        uniqueProductIds,
        "productIds",
        "یکی از کالاها پیدا نشد",
      );
      if (productIssue) issues.push(productIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      assertIssues(issues);
      const collection = await tx.collection.create({
        data: {
          ...data,
          shelfId: dto.shelfId ?? null,
          isIndexable: dto.isIndexable ?? true,
          products: uniqueProductIds.length ? { connect: uniqueProductIds.map((id) => ({ id })) } : undefined,
        },
      });
      await syncGallery(tx, { collectionId: collection.id }, mediaIds);
      return tx.collection.findUniqueOrThrow({ where: { id: collection.id }, include: collectionInclude });
    });
    const flat = flattenGallery(row);
    return { ...flat, warning: collectionWarning(flat.isActive, flat.products.length) };
  }

  @Patch("collections/:id")
  async updateCollection(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCollectionSchema)) dto: ReturnType<typeof upsertCollectionSchema.parse>,
  ) {
    const { productIds, mediaIds, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.collection.findUnique({ where: { id }, select: { id: true } });
      if (!existing) throw new NotFoundException("مجموعه پیدا نشد");
      const uniqueProductIds = productIds ? dedupe(productIds) : undefined;
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.collection.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
        id,
      );
      if (slugIssue) issues.push(slugIssue);
      if (dto.shelfId) {
        const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
        if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
      }
      const productIssue = await missingIdsIssue(
        (ids) => tx.product.count({ where: { id: { in: ids } } }),
        uniqueProductIds,
        "productIds",
        "یکی از کالاها پیدا نشد",
      );
      if (productIssue) issues.push(productIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      assertIssues(issues);
      await tx.collection.update({
        where: { id },
        data: {
          ...data,
          shelfId: dto.shelfId === undefined ? undefined : dto.shelfId,
          products: uniqueProductIds ? { set: uniqueProductIds.map((productId) => ({ id: productId })) } : undefined,
        },
      });
      await syncGallery(tx, { collectionId: id }, mediaIds);
      return tx.collection.findUniqueOrThrow({ where: { id }, include: collectionInclude });
    });
    const flat = flattenGallery(row);
    return { ...flat, warning: collectionWarning(flat.isActive, flat.products.length) };
  }

  @Delete("collections/:id")
  deleteCollection(@Param("id") id: string) {
    return this.prisma.collection.delete({ where: { id } });
  }

  @Get("articles")
  async articles() {
    const rows = await this.prisma.article.findMany({
      orderBy: { updatedAt: "desc" },
      include: articleAdminListInclude,
    });
    return rows.map(presentAdminArticleList);
  }

  @Get("articles/:id")
  async article(@Param("id") id: string) {
    const row = await this.prisma.article.findUnique({ where: { id }, include: articleAdminInclude });
    if (!row) throw new NotFoundException("مقاله پیدا نشد");
    return presentAdminArticle(row);
  }

  @Post("articles")
  createArticle(@Body(new ZodValidationPipe(upsertArticleSchema)) dto: UpsertArticleInput) {
    return this.prisma.$transaction(async (tx) => presentAdminArticle(await writeArticle(tx, dto)));
  }

  @Patch("articles/:id")
  updateArticle(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertArticleSchema)) dto: UpsertArticleInput,
  ) {
    return this.prisma.$transaction(async (tx) => presentAdminArticle(await writeArticle(tx, dto, id)));
  }

  @Delete("articles/:id")
  deleteArticle(@Param("id") id: string) {
    return this.prisma.article.delete({ where: { id } });
  }

  @Get("themes")
  async themes() {
    const rows = await this.prisma.theme.findMany({
      orderBy: { sortOrder: "asc" },
      include: themeInclude,
    });
    return rows.map(flattenGallery);
  }

  @Post("themes")
  async createTheme(@Body(new ZodValidationPipe(upsertThemeSchema)) dto: UpsertThemeInput) {
    const { mediaIds, productIds, shelfIds, faq, kind, isActive, isIndexable, showInNav, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.theme.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
      );
      if (slugIssue) issues.push(slugIssue);
      const productIssue = await missingIdsIssue(
        (ids) => tx.product.count({ where: { id: { in: ids } } }),
        productIds,
        "productIds",
        "یکی از کالاها پیدا نشد",
      );
      if (productIssue) issues.push(productIssue);
      const shelfIssue = await missingIdsIssue(
        (ids) => tx.shelf.count({ where: { id: { in: ids } } }),
        shelfIds,
        "shelfIds",
        "یکی از قفسه‌ها پیدا نشد",
      );
      if (shelfIssue) issues.push(shelfIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      assertIssues(issues);
      const theme = await tx.theme.create({
        data: {
          ...data,
          kind: kind ?? "FANDOM",
          isActive: isActive ?? true,
          isIndexable: isIndexable ?? false,
          showInNav: showInNav ?? true,
          faq: faqValue(faq),
          products: productIds?.length ? { connect: productIds.map((id) => ({ id })) } : undefined,
        },
      });
      if (shelfIds?.length) {
        await tx.themeShelfLink.createMany({ data: shelfIds.map((shelfId) => ({ themeId: theme.id, shelfId })) });
      }
      await syncGallery(tx, { themeId: theme.id }, mediaIds);
      return tx.theme.findUniqueOrThrow({ where: { id: theme.id }, include: themeInclude });
    });
    return flattenGallery(row);
  }

  @Patch("themes/:id")
  async updateTheme(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertThemeSchema)) dto: UpsertThemeInput,
  ) {
    const { mediaIds, productIds, shelfIds, faq, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.theme.findUnique({ where: { id }, select: { id: true } });
      if (!existing) throw new NotFoundException("تم پیدا نشد");
      const issues: FieldIssue[] = [];
      const slugIssue = await duplicateSlugIssue(
        (slug) => tx.theme.findUnique({ where: { slug }, select: { id: true } }),
        dto.slug,
        id,
      );
      if (slugIssue) issues.push(slugIssue);
      const productIssue = await missingIdsIssue(
        (ids) => tx.product.count({ where: { id: { in: ids } } }),
        productIds,
        "productIds",
        "یکی از کالاها پیدا نشد",
      );
      if (productIssue) issues.push(productIssue);
      const shelfIssue = await missingIdsIssue(
        (ids) => tx.shelf.count({ where: { id: { in: ids } } }),
        shelfIds,
        "shelfIds",
        "یکی از قفسه‌ها پیدا نشد",
      );
      if (shelfIssue) issues.push(shelfIssue);
      const mediaIssue = await missingIdsIssue(
        (ids) => tx.media.count({ where: { id: { in: ids } } }),
        mediaIds,
        "mediaIds",
        "یکی از پرونده‌های رسانه پیدا نشد",
      );
      if (mediaIssue) issues.push(mediaIssue);
      assertIssues(issues);
      await tx.theme.update({
        where: { id },
        data: {
          ...data,
          ...(faq !== undefined ? { faq: faqValue(faq) } : {}),
          products: productIds ? { set: productIds.map((productId) => ({ id: productId })) } : undefined,
        },
      });
      if (shelfIds) {
        await tx.themeShelfLink.deleteMany({ where: { themeId: id } });
        if (shelfIds.length) {
          await tx.themeShelfLink.createMany({ data: shelfIds.map((shelfId) => ({ themeId: id, shelfId })) });
        }
      }
      await syncGallery(tx, { themeId: id }, mediaIds);
      return tx.theme.findUniqueOrThrow({ where: { id }, include: themeInclude });
    });
    return flattenGallery(row);
  }

  @Delete("themes/:id")
  async deleteTheme(@Param("id") id: string) {
    const existing = await this.prisma.theme.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("تم پیدا نشد");
    return this.prisma.theme.delete({ where: { id } });
  }

  @Get("redirects")
  redirects() {
    return this.prisma.urlRedirect.findMany({ orderBy: { sourcePath: "asc" } });
  }

  @Post("redirects")
  async createRedirect(@Body(new ZodValidationPipe(upsertRedirectSchema)) dto: UpsertRedirectInput) {
    assertIssues(await redirectIssues(this.prisma, dto));
    return this.prisma.urlRedirect.create({
      data: {
        sourcePath: normalizeSitePath(dto.sourcePath),
        targetPath: normalizeSitePath(dto.targetPath),
        statusCode: dto.statusCode ?? 301,
        isActive: dto.isActive ?? false,
        note: dto.note ?? null,
      },
    });
  }

  @Patch("redirects/:id")
  async updateRedirect(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertRedirectSchema)) dto: UpsertRedirectInput,
  ) {
    const existing = await this.prisma.urlRedirect.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("تغییرمسیر پیدا نشد");
    assertIssues(await redirectIssues(this.prisma, dto, id));
    return this.prisma.urlRedirect.update({
      where: { id },
      data: {
        sourcePath: normalizeSitePath(dto.sourcePath),
        targetPath: normalizeSitePath(dto.targetPath),
        statusCode: dto.statusCode ?? 301,
        isActive: dto.isActive ?? false,
        note: dto.note ?? null,
      },
    });
  }

  @Delete("redirects/:id")
  async deleteRedirect(@Param("id") id: string) {
    const existing = await this.prisma.urlRedirect.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("تغییرمسیر پیدا نشد");
    return this.prisma.urlRedirect.delete({ where: { id } });
  }

  @Get("origins")
  origins() {
    return this.prisma.origin.findMany({ orderBy: { name: "asc" } });
  }

  @Get("tags")
  tags() {
    return this.prisma.tag.findMany({ orderBy: { name: "asc" } });
  }

  @Post("tags")
  async createTag(@Body(new ZodValidationPipe(upsertTagSchema)) dto: ReturnType<typeof upsertTagSchema.parse>) {
    const issues: FieldIssue[] = [];
    const slugIssue = await duplicateSlugIssue(
      (slug) => this.prisma.tag.findUnique({ where: { slug }, select: { id: true } }),
      dto.slug,
    );
    if (slugIssue) issues.push(slugIssue);
    const nameIssue = await duplicateNameIssue(
      (name) => this.prisma.tag.findFirst({ where: { name }, select: { id: true } }),
      dto.name,
    );
    if (nameIssue) issues.push(nameIssue);
    assertIssues(issues);
    return this.prisma.tag.create({ data: dto });
  }

  @Patch("tags/:id")
  async updateTag(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertTagSchema)) dto: ReturnType<typeof upsertTagSchema.parse>,
  ) {
    const existing = await this.prisma.tag.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("برچسب پیدا نشد");
    const issues: FieldIssue[] = [];
    const slugIssue = await duplicateSlugIssue(
      (slug) => this.prisma.tag.findUnique({ where: { slug }, select: { id: true } }),
      dto.slug,
      id,
    );
    if (slugIssue) issues.push(slugIssue);
    const nameIssue = await duplicateNameIssue(
      (name) => this.prisma.tag.findFirst({ where: { name }, select: { id: true } }),
      dto.name,
      id,
    );
    if (nameIssue) issues.push(nameIssue);
    assertIssues(issues);
    return this.prisma.tag.update({ where: { id }, data: dto });
  }

  @Delete("tags/:id")
  deleteTag(@Param("id") id: string) {
    return this.prisma.tag.delete({ where: { id } });
  }

  @Get("promotions")
  promotions() {
    return this.prisma.promotion.findMany({
      orderBy: { createdAt: "desc" },
      include: { shelf: true, collection: true },
    });
  }

  @Post("promotions")
  async createPromotion(
    @Body(new ZodValidationPipe(upsertPromotionSchema)) dto: UpsertPromotionInput,
  ) {
    assertIssues(await promotionIssues(this.prisma, dto));
    return this.prisma.promotion.create({
      data: {
        title: dto.title,
        percent: dto.percent ?? null,
        amountToman: dto.amountToman ?? null,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        isActive: dto.isActive,
        shelfId: dto.shelfId ?? null,
        collectionId: dto.collectionId ?? null,
      },
      include: { shelf: true, collection: true },
    });
  }

  @Patch("promotions/:id")
  async updatePromotion(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertPromotionSchema)) dto: UpsertPromotionInput,
  ) {
    const existing = await this.prisma.promotion.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("پروموشن پیدا نشد");
    assertIssues(await promotionIssues(this.prisma, dto));
    return this.prisma.promotion.update({
      where: { id },
      data: {
        title: dto.title,
        percent: dto.percent ?? null,
        amountToman: dto.amountToman ?? null,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        isActive: dto.isActive,
        shelfId: dto.shelfId ?? null,
        collectionId: dto.collectionId ?? null,
      },
      include: { shelf: true, collection: true },
    });
  }

  @Delete("promotions/:id")
  deletePromotion(@Param("id") id: string) {
    return this.prisma.promotion.delete({ where: { id } });
  }

  @Get("settings")
  settings() {
    return this.prisma.siteSetting.findMany();
  }

  @Patch("settings")
  upsertSetting(
    @Body(new ZodValidationPipe(upsertSiteSettingSchema)) dto: ReturnType<typeof upsertSiteSettingSchema.parse>,
  ) {
    if (dto.key === CRAFTING_DAYS_SETTING && parseCraftingDays(dto.value) === null) {
      throw new BadRequestException(`زمان ساخت باید عددی بین ۱ تا ${formatNumberFa(MAX_CRAFTING_DAYS)} روز باشد`);
    }
    return this.prisma.siteSetting.upsert({
      where: { key: dto.key },
      create: dto,
      update: { value: dto.value },
    });
  }

  @Get("shipping")
  shipping() {
    return this.prisma.shippingMethod.findMany({ orderBy: { priceToman: "asc" } });
  }

  @Post("shipping")
  createShipping(
    @Body(new ZodValidationPipe(upsertShippingSchema)) dto: ReturnType<typeof upsertShippingSchema.parse>,
  ) {
    return this.prisma.shippingMethod.create({ data: dto });
  }

  @Patch("shipping/:id")
  async updateShipping(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertShippingSchema)) dto: ReturnType<typeof upsertShippingSchema.parse>,
  ) {
    const existing = await this.prisma.shippingMethod.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("روش ارسال پیدا نشد");
    return this.prisma.shippingMethod.update({ where: { id }, data: dto });
  }

  @Delete("shipping/:id")
  deleteShipping(@Param("id") id: string) {
    return this.prisma.shippingMethod.delete({ where: { id } });
  }

  @Get("sms-audits")
  async smsAudits(@Query(new ZodValidationPipe(smsAuditQuerySchema)) query: ReturnType<typeof smsAuditQuerySchema.parse>) {
    const needle = query.q?.trim();
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(needle
        ? {
            OR: [
              { receptor: { contains: needle } },
              { error: { contains: needle } },
              { idempotencyKey: { contains: needle } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.smsAudit.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.smsAudit.count({ where }),
    ]);
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  @Get("payment-audits")
  async paymentAudits(
    @Query(new ZodValidationPipe(paymentAuditQuerySchema)) query: ReturnType<typeof paymentAuditQuerySchema.parse>,
  ) {
    const needle = query.q?.trim();
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(needle
        ? {
            OR: [
              { orderCode: { contains: needle } },
              { phone: { contains: needle } },
              { trackId: { contains: needle } },
              { refNumber: { contains: needle } },
              { error: { contains: needle } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.paymentAudit.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.paymentAudit.count({ where }),
    ]);
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  @Get("orders")
  async ordersList(@Query("status") status?: string) {
    const orders = await this.prisma.order.findMany({
      where: status ? { status: status as never } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        items: { include: { collection: { select: { id: true, name: true } } } },
        paymentAudits: {
          select: { provider: true, status: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    return orders.map(({ paymentAudits, ...order }) => ({
      ...order,
      paymentProvider: paymentProviderOf(paymentAudits),
    }));
  }

  @Patch("orders/:id")
  updateOrder(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateOrderSchema)) dto: ReturnType<typeof updateOrderSchema.parse>,
  ) {
    return this.orders.update(id, dto);
  }

  @Patch("orders/:id/status")
  updateStatus(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateOrderStatusSchema)) dto: ReturnType<typeof updateOrderStatusSchema.parse>,
  ) {
    return this.orders.updateStatus(id, dto.status);
  }

  @Patch("orders/:id/items")
  replaceItems(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(replaceOrderItemsSchema)) dto: ReturnType<typeof replaceOrderItemsSchema.parse>,
  ) {
    return this.orders.replaceItems(id, dto.items);
  }
}

function paymentProviderOf(audits: { provider: string; status: string }[]) {
  return audits.find((audit) => audit.status === "PAID")?.provider ?? audits[0]?.provider ?? null;
}
