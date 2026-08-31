import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import {
  replaceOrderItemsSchema,
  updateOrderStatusSchema,
  upsertCategorySchema,
  upsertCollectionSchema,
  upsertProductSchema,
  upsertPromotionSchema,
  upsertShippingSchema,
  upsertSiteSettingSchema,
  upsertTagSchema,
  type UpsertProductInput,
} from "@magic-cottage/shared";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { saveOptimizedImage } from "../common/optimize-image";
import { writeProduct } from "../catalog/product-write";
import { OrdersService } from "../orders/orders.service";

const productInclude = {
  shelf: true,
  collection: true,
  images: { orderBy: { sortOrder: "asc" as const } },
  tags: true,
  options: { include: { values: true }, orderBy: { sortOrder: "asc" as const } },
  skus: { include: { optionValues: true } },
  pieces: { orderBy: { sortOrder: "asc" as const } },
};

@Controller("admin")
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  @Get("products")
  products() {
    return this.prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: productInclude,
    });
  }

  @Post("products")
  createProduct(
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    return writeProduct(this.prisma, dto);
  }

  @Patch("products/:id")
  updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: UpsertProductInput,
  ) {
    return writeProduct(this.prisma, dto, id);
  }

  @Delete("products/:id")
  deleteProduct(@Param("id") id: string) {
    return this.prisma.product.delete({ where: { id } });
  }

  @Post("products/:id/images")
  attachImage(
    @Param("id") id: string,
    @Body() body: { url: string; alt?: string },
  ) {
    return this.prisma.productImage.create({
      data: {
        productId: id,
        url: body.url,
        alt: body.alt ?? "",
      },
    });
  }

  @Delete("images/:id")
  deleteImage(@Param("id") id: string) {
    return this.prisma.productImage.delete({ where: { id } });
  }

  @Get("categories")
  categories() {
    return this.prisma.shelf.findMany({ orderBy: { sortOrder: "asc" } });
  }

  @Post("categories")
  createCategory(
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    return this.prisma.shelf.create({ data: dto });
  }

  @Patch("categories/:id")
  updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    return this.prisma.shelf.update({ where: { id }, data: dto });
  }

  @Delete("categories/:id")
  deleteCategory(@Param("id") id: string) {
    return this.prisma.shelf.delete({ where: { id } });
  }

  @Get("collections")
  collections() {
    return this.prisma.collection.findMany({
      orderBy: { sortOrder: "asc" },
      include: { shelf: true, products: { select: { id: true, name: true } } },
    });
  }

  @Post("collections")
  createCollection(
    @Body(new ZodValidationPipe(upsertCollectionSchema)) dto: ReturnType<typeof upsertCollectionSchema.parse>,
  ) {
    const { productIds, ...data } = dto;
    return this.prisma.collection.create({
      data: {
        ...data,
        products: productIds?.length ? { connect: productIds.map((id) => ({ id })) } : undefined,
      },
      include: { shelf: true, products: { select: { id: true, name: true } } },
    });
  }

  @Patch("collections/:id")
  async updateCollection(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCollectionSchema)) dto: ReturnType<typeof upsertCollectionSchema.parse>,
  ) {
    const { productIds, ...data } = dto;
    if (productIds) {
      await this.prisma.product.updateMany({ where: { collectionId: id }, data: { collectionId: null } });
    }
    return this.prisma.collection.update({
      where: { id },
      data: {
        ...data,
        products: productIds ? { set: productIds.map((productId) => ({ id: productId })) } : undefined,
      },
      include: { shelf: true, products: { select: { id: true, name: true } } },
    });
  }

  @Delete("collections/:id")
  deleteCollection(@Param("id") id: string) {
    return this.prisma.collection.delete({ where: { id } });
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

  @Get("orders")
  ordersList(@Query("status") status?: string) {
    return this.prisma.order.findMany({
      where: status ? { status: status as never } : undefined,
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });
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

  @Post("uploads")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 8 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
          cb(new Error("فقط تصویر مجاز است"), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer) throw new BadRequestException("فایل ارسال نشد");
    const url = await saveOptimizedImage(file.buffer);
    return { url };
  }
}
