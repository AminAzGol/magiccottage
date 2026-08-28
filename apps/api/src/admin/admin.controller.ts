import {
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
import { diskStorage } from "multer";
import { extname, join } from "path";
import { randomUUID } from "crypto";
import {
  updateOrderStatusSchema,
  upsertCategorySchema,
  upsertProductSchema,
  upsertShippingSchema,
  upsertTagSchema,
} from "@magic-cottage/shared";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";

@Controller("admin")
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("products")
  products() {
    return this.prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        tags: true,
      },
    });
  }

  @Post("products")
  createProduct(
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: ReturnType<typeof upsertProductSchema.parse>,
  ) {
    const { tagIds, ...data } = dto;
    return this.prisma.product.create({
      data: {
        ...data,
        tags: tagIds?.length ? { connect: tagIds.map((id) => ({ id })) } : undefined,
      },
      include: { category: true, images: true, tags: true },
    });
  }

  @Patch("products/:id")
  updateProduct(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertProductSchema)) dto: ReturnType<typeof upsertProductSchema.parse>,
  ) {
    const { tagIds, ...data } = dto;
    return this.prisma.product.update({
      where: { id },
      data: {
        ...data,
        tags: tagIds ? { set: tagIds.map((tagId) => ({ id: tagId })) } : undefined,
      },
      include: { category: true, images: true, tags: true },
    });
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
    return this.prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
  }

  @Post("categories")
  createCategory(
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    return this.prisma.category.create({ data: dto });
  }

  @Patch("categories/:id")
  updateCategory(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(upsertCategorySchema)) dto: ReturnType<typeof upsertCategorySchema.parse>,
  ) {
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  @Delete("categories/:id")
  deleteCategory(@Param("id") id: string) {
    return this.prisma.category.delete({ where: { id } });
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
  orders(@Query("status") status?: string) {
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
    return this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
      include: { items: true },
    });
  }

  @Post("uploads")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: diskStorage({
        destination: join(process.cwd(), "uploads"),
        filename: (_req, file, cb) => {
          cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
          cb(new Error("فقط تصویر مجاز است"), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    return { url: `/uploads/${file.filename}` };
  }
}
