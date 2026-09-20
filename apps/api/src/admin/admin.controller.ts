import {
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
  replaceOrderItemsSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  upsertArticleSchema,
  upsertCategorySchema,
  upsertCollectionSchema,
  adminProductQuerySchema,
  bulkProductActionSchema,
  upsertProductSchema,
  upsertPromotionSchema,
  upsertShippingSchema,
  upsertSiteSettingSchema,
  upsertTagSchema,
  smsAuditQuerySchema,
  paymentAuditQuerySchema,
  type UpsertArticleInput,
  type UpsertProductInput,
} from "@magic-cottage/shared";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { AdminProductsService } from "./admin-products.service";
import { OrdersService } from "../orders/orders.service";
import { flattenGallery, galleryInclude, syncGallery } from "../catalog/media";
import {
  articleAdminInclude,
  articleAdminListInclude,
  presentAdminArticle,
  presentAdminArticleList,
  writeArticle,
} from "../catalog/article";

const collectionInclude = {
  shelf: true,
  gallery: galleryInclude,
  products: { select: { id: true, name: true } },
};

const shelfInclude = { gallery: galleryInclude };

@Controller("admin")
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly adminProducts: AdminProductsService,
  ) {}

  @Get("products/stats")
  productStats() {
    return this.adminProducts.stats();
  }

  @Get("products/options")
  productOptions() {
    return this.adminProducts.options();
  }

  @Get("products")
  products(@Query(new ZodValidationPipe(adminProductQuerySchema)) query: ReturnType<typeof adminProductQuerySchema.parse>) {
    return this.adminProducts.list(query);
  }

  @Get("products/:id")
  productById(@Param("id") id: string) {
    return this.adminProducts.getById(id);
  }

  @Post("products")
  createProduct(@Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput) {
    return this.adminProducts.create(dto);
  }

  @Post("products/bulk")
  bulkProducts(@Body(new ZodValidationPipe(bulkProductActionSchema)) body: ReturnType<typeof bulkProductActionSchema.parse>) {
    return this.adminProducts.bulk(body);
  }

  @Post("products/:id/duplicate")
  duplicateProduct(@Param("id") id: string) {
    return this.adminProducts.duplicate(id);
  }

  @Patch("products/:id")
  updateProduct(@Param("id") id: string, @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput) {
    return this.adminProducts.update(id, dto);
  }

  @Delete("products/:id")
  deleteProduct(@Param("id") id: string) {
    return this.adminProducts.remove(id);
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
      await tx.shelf.update({ where: { id }, data });
      await syncGallery(tx, { shelfId: id }, mediaIds);
      return tx.shelf.findUniqueOrThrow({ where: { id }, include: shelfInclude });
    });
    return flattenGallery(row);
  }

  @Delete("categories/:id")
  deleteCategory(@Param("id") id: string) {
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
      const collection = await tx.collection.create({
        data: {
          ...data,
          products: productIds?.length ? { connect: productIds.map((id) => ({ id })) } : undefined,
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
      if (productIds) {
        await tx.product.updateMany({ where: { collectionId: id }, data: { collectionId: null } });
      }
      await tx.collection.update({
        where: { id },
        data: {
          ...data,
          products: productIds ? { set: productIds.map((productId) => ({ id: productId })) } : undefined,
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
  createTag(@Body(new ZodValidationPipe(upsertTagSchema)) dto: ReturnType<typeof upsertTagSchema.parse>) {
    return this.prisma.tag.create({ data: dto });
  }

  @Patch("tags/:id")
  updateTag(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertTagSchema)) dto: ReturnType<typeof upsertTagSchema.parse>,
  ) {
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
  createPromotion(
    @Body(new ZodValidationPipe(upsertPromotionSchema)) dto: ReturnType<typeof upsertPromotionSchema.parse>,
  ) {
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
  updatePromotion(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertPromotionSchema)) dto: ReturnType<typeof upsertPromotionSchema.parse>,
  ) {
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
  updateShipping(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertShippingSchema)) dto: ReturnType<typeof upsertShippingSchema.parse>,
  ) {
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
