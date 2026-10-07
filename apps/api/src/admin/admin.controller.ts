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
  type PaymentAuditQuery,
  type SmsAuditQuery,
  type UpsertArticleInput,
  type UpsertCategoryInput,
  type UpsertCollectionInput,
  type UpsertDiscountCodeInput,
  type UpsertProductInput,
  type UpsertPromotionInput,
  type UpsertTagInput,
} from "@magic-cottage/shared";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { paginate, searchWhere } from "../common/paginate";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { productAdminInclude, writeProduct } from "../catalog/product-write";
import { shelfAdminInclude, writeShelf } from "../catalog/shelf-write";
import { collectionAdminInclude, writeCollection } from "../catalog/collection-write";
import { writeTag } from "../catalog/tag-write";
import { promotionAdminInclude, writePromotion } from "../catalog/promotion-write";
import { writeDiscountCode } from "../catalog/discount-code-write";
import { OrdersService } from "../orders/orders.service";
import { parseCraftingDays } from "../settings/crafting";
import { flattenAdminProduct, flattenGallery } from "../catalog/media";
import {
  articleAdminInclude,
  articleAdminListInclude,
  presentAdminArticle,
  presentAdminArticleList,
  writeArticle,
} from "../catalog/article";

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
      include: productAdminInclude,
    });
    return rows.map(flattenAdminProduct);
  }

  @Get("products/:id")
  async product(@Param("id") id: string) {
    const row = await this.prisma.product.findUnique({
      where: { id },
      include: productAdminInclude,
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
      include: shelfAdminInclude,
    });
    return rows.map(flattenGallery);
  }

  @Post("categories")
  async createCategory(@Body(new ZodValidationPipe(upsertCategorySchema)) dto: UpsertCategoryInput) {
    return flattenGallery(await this.prisma.$transaction((tx) => writeShelf(tx, dto)));
  }

  @Patch("categories/:id")
  async updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: UpsertCategoryInput,
  ) {
    return flattenGallery(await this.prisma.$transaction((tx) => writeShelf(tx, dto, id)));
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
      include: collectionAdminInclude,
    });
    return rows.map(flattenGallery);
  }

  @Post("collections")
  async createCollection(@Body(new ZodValidationPipe(upsertCollectionSchema)) dto: UpsertCollectionInput) {
    return flattenGallery(await this.prisma.$transaction((tx) => writeCollection(tx, dto)));
  }

  @Patch("collections/:id")
  async updateCollection(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCollectionSchema)) dto: UpsertCollectionInput,
  ) {
    return flattenGallery(await this.prisma.$transaction((tx) => writeCollection(tx, dto, id)));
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
  createTag(@Body(new ZodValidationPipe(upsertTagSchema)) dto: UpsertTagInput) {
    return writeTag(this.prisma, dto);
  }

  @Patch("tags/:id")
  updateTag(@Param("id") id: string, @Body(new ZodValidationPipe(upsertTagSchema)) dto: UpsertTagInput) {
    return writeTag(this.prisma, dto, id);
  }

  @Delete("tags/:id")
  deleteTag(@Param("id") id: string) {
    return this.prisma.tag.delete({ where: { id } });
  }

  @Get("promotions")
  promotions() {
    return this.prisma.promotion.findMany({
      orderBy: { createdAt: "desc" },
      include: promotionAdminInclude,
    });
  }

  @Post("promotions")
  createPromotion(@Body(new ZodValidationPipe(upsertPromotionSchema)) dto: UpsertPromotionInput) {
    return writePromotion(this.prisma, dto);
  }

  @Patch("promotions/:id")
  updatePromotion(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertPromotionSchema)) dto: UpsertPromotionInput,
  ) {
    return writePromotion(this.prisma, dto, id);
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
  createDiscountCode(@Body(new ZodValidationPipe(upsertDiscountCodeSchema)) dto: UpsertDiscountCodeInput) {
    return writeDiscountCode(this.prisma, dto);
  }

  @Patch("discount-codes/:id")
  updateDiscountCode(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertDiscountCodeSchema)) dto: UpsertDiscountCodeInput,
  ) {
    return writeDiscountCode(this.prisma, dto, id);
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
  smsAudits(@Query(new ZodValidationPipe(smsAuditQuerySchema)) query: SmsAuditQuery) {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...searchWhere(["receptor", "error", "idempotencyKey"], query.q),
    };
    return paginate(
      query,
      (page) => this.prisma.smsAudit.findMany({ where, orderBy: { createdAt: "desc" }, ...page }),
      () => this.prisma.smsAudit.count({ where }),
    );
  }

  @Get("payment-audits")
  paymentAudits(@Query(new ZodValidationPipe(paymentAuditQuerySchema)) query: PaymentAuditQuery) {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...searchWhere(["orderCode", "phone", "trackId", "refNumber", "error"], query.q),
    };
    return paginate(
      query,
      (page) => this.prisma.paymentAudit.findMany({ where, orderBy: { createdAt: "desc" }, ...page }),
      () => this.prisma.paymentAudit.count({ where }),
    );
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
