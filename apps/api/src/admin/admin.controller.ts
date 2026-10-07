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
  upsertDiscountCodeSchema,
  upsertProductSchema,
  upsertPromotionSchema,
  upsertShippingSchema,
  upsertSiteSettingSchema,
  upsertTagSchema,
  smsAuditQuerySchema,
  paymentAuditQuerySchema,
  type UpsertArticleInput,
  type UpsertDiscountCodeInput,
  type UpsertProductInput,
  type UpsertPromotionInput,
} from "@magic-cottage/shared";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { writeProduct } from "../catalog/product-write";
import { OrdersService } from "../orders/orders.service";
import { parseCraftingDays } from "../settings/crafting";
import { flattenAdminProduct, flattenGallery, galleryInclude, syncGallery } from "../catalog/media";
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

const shelfInclude = { gallery: galleryInclude };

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

function discountCodeData(dto: UpsertDiscountCodeInput) {
  return {
    code: dto.code,
    percent: dto.percent ?? null,
    amountToman: dto.amountToman ?? null,
    maxDiscountToman: dto.percent ? (dto.maxDiscountToman ?? null) : null,
    minSubtotalToman: dto.minSubtotalToman,
    startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
    endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
    usageLimit: dto.usageLimit ?? null,
    isActive: dto.isActive,
  };
}

@Controller("admin")
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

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
  createProduct(
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    return this.prisma.$transaction(async (tx) => flattenAdminProduct(await writeProduct(tx, dto)));
  }

  @Patch("products/:id")
  updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    return this.prisma.$transaction(async (tx) => flattenAdminProduct(await writeProduct(tx, dto, id)));
  }

  @Delete("products/:id")
  deleteProduct(@Param("id") id: string) {
    return this.prisma.product.delete({ where: { id } });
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
    const { mediaIds, ...data } = dto;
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
      assertIssues(issues);
      const shelf = await tx.shelf.create({ data });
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
    const { mediaIds, ...data } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.shelf.findUnique({ where: { id }, select: { id: true } });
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
      assertIssues(issues);
      await tx.shelf.update({ where: { id }, data });
      await syncGallery(tx, { shelfId: id }, mediaIds);
      return tx.shelf.findUniqueOrThrow({ where: { id }, include: shelfInclude });
    });
    return flattenGallery(row);
  }

  @Delete("categories/:id")
  async deleteCategory(@Param("id") id: string) {
    const shelf = await this.prisma.shelf.findUnique({
      where: { id },
      select: { id: true, _count: { select: { collections: true } } },
    });
    if (!shelf) throw new NotFoundException("قفسه پیدا نشد");
    if (shelf._count.collections > 0) {
      throw new BadRequestException("این قفسه مجموعه دارد. اول مجموعه‌ها را جابه‌جا یا حذف کنید");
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
      const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
      if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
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
          products: uniqueProductIds.length ? { connect: uniqueProductIds.map((id) => ({ id })) } : undefined,
        },
      });
      await syncGallery(tx, { collectionId: collection.id }, mediaIds);
      return tx.collection.findUniqueOrThrow({ where: { id: collection.id }, include: collectionInclude });
    });
    return flattenGallery(row);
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
      const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
      if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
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
          products: uniqueProductIds ? { set: uniqueProductIds.map((productId) => ({ id: productId })) } : undefined,
        },
      });
      await syncGallery(tx, { collectionId: id }, mediaIds);
      return tx.collection.findUniqueOrThrow({ where: { id }, include: collectionInclude });
    });
    return flattenGallery(row);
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

  @Get("discount-codes")
  discountCodes() {
    return this.prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } });
  }

  @Post("discount-codes")
  async createDiscountCode(
    @Body(new ZodValidationPipe(upsertDiscountCodeSchema)) dto: UpsertDiscountCodeInput,
  ) {
    const codeIssue = await duplicateNameIssue(
      (code) => this.prisma.discountCode.findUnique({ where: { code }, select: { id: true } }),
      dto.code,
    );
    if (codeIssue) assertIssues([{ field: "code", message: "این کد قبلاً ساخته شده" }]);
    return this.prisma.discountCode.create({ data: discountCodeData(dto) });
  }

  @Patch("discount-codes/:id")
  async updateDiscountCode(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertDiscountCodeSchema)) dto: UpsertDiscountCodeInput,
  ) {
    const existing = await this.prisma.discountCode.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("کد تخفیف پیدا نشد");
    const codeIssue = await duplicateNameIssue(
      (code) => this.prisma.discountCode.findUnique({ where: { code }, select: { id: true } }),
      dto.code,
      id,
    );
    if (codeIssue) assertIssues([{ field: "code", message: "این کد قبلاً ساخته شده" }]);
    return this.prisma.discountCode.update({ where: { id }, data: discountCodeData(dto) });
  }

  @Delete("discount-codes/:id")
  deleteDiscountCode(@Param("id") id: string) {
    return this.prisma.discountCode.delete({ where: { id } });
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
  ordersList(@Query("status") status?: string) {
    return this.prisma.order.findMany({
      where: status ? { status: status as never } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        items: { include: { collection: { select: { id: true, name: true } } } },
      },
    });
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
