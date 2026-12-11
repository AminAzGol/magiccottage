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
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { updateMediaSchema, type UpdateMediaInput } from "@magic-cottage/shared";
import { AdminAccessGuard } from "../oauth/admin-access.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";
import { removeUpload, saveOptimizedImage, saveVideoFile } from "../common/optimize-image";
import { isS3Url, s3Enabled } from "../common/object-storage";
import { remoteRemove, remoteUpload } from "../common/remote-uploads";
import { listingFromMedia, mediaListingInclude } from "../catalog/media";

const IMAGE_MIME = /^image\/(jpeg|png|webp|gif)$/;
const VIDEO_MIME = /^video\/(mp4|webm|quicktime)$/;
const IMAGE_MAX = 8 * 1024 * 1024;
const VIDEO_MAX = 50 * 1024 * 1024;

type AuthedRequest = { headers: { authorization?: string } };

@Controller("admin")
@UseGuards(AdminAccessGuard)
export class AdminMediaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("media")
  async list(@Query("kind") kind?: string) {
    const rows = await this.prisma.media.findMany({
      where: kind === "IMAGE" || kind === "VIDEO" ? { kind } : undefined,
      orderBy: { createdAt: "desc" },
      include: mediaListingInclude,
    });
    return rows.map((row) => ({
      id: row.id,
      url: row.url,
      alt: row.alt,
      kind: row.kind,
      mimeType: row.mimeType,
      createdAt: row.createdAt,
      listings: listingFromMedia(row),
    }));
  }

  @Patch("media/:id")
  async update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateMediaSchema)) dto: UpdateMediaInput,
  ) {
    const existing = await this.prisma.media.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("پرونده پیدا نشد");
    const media = await this.prisma.media.update({
      where: { id },
      data: { alt: dto.alt ?? existing.alt },
      include: mediaListingInclude,
    });
    return {
      id: media.id,
      url: media.url,
      alt: media.alt,
      kind: media.kind,
      mimeType: media.mimeType,
      createdAt: media.createdAt,
      listings: listingFromMedia(media),
    };
  }

  @Delete("media/:id")
  async remove(@Param("id") id: string, @Req() req: AuthedRequest) {
    const existing = await this.prisma.media.findUnique({
      where: { id },
      include: mediaListingInclude,
    });
    if (!existing) throw new NotFoundException("پرونده پیدا نشد");
    if (!s3Enabled() && !isS3Url(existing.url) && (await remoteRemove(id, req.headers.authorization))) {
      return { ok: true, listings: listingFromMedia(existing) };
    }
    await this.prisma.media.delete({ where: { id } });
    await removeUpload(existing.url);
    return { ok: true, listings: listingFromMedia(existing) };
  }

  @Post("uploads")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: VIDEO_MAX },
      fileFilter: (_req, file, cb) => {
        if (IMAGE_MIME.test(file.mimetype) || VIDEO_MIME.test(file.mimetype)) {
          cb(null, true);
          return;
        }
        cb(new Error("فقط تصویر یا ویدیو مجاز است"), false);
      },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File, @Req() req: AuthedRequest) {
    if (!file?.buffer) throw new BadRequestException("فایل ارسال نشد");
    const isVideo = VIDEO_MIME.test(file.mimetype);
    if (!isVideo && file.size > IMAGE_MAX) {
      throw new BadRequestException("حجم تصویر نباید بیشتر از ۸ مگابایت باشد");
    }
    if (!s3Enabled()) {
      const remote = await remoteUpload(file, req.headers.authorization);
      if (remote) return remote;
    }
    const url = isVideo
      ? await saveVideoFile(file.buffer, file.mimetype)
      : await saveOptimizedImage(file.buffer);
    const media = await this.prisma.media.create({
      data: {
        url,
        alt: "",
        kind: isVideo ? "VIDEO" : "IMAGE",
        mimeType: isVideo ? file.mimetype : "image/webp",
      },
      include: mediaListingInclude,
    });
    return {
      id: media.id,
      url: media.url,
      alt: media.alt,
      kind: media.kind,
      mimeType: media.mimeType,
      createdAt: media.createdAt,
      listings: listingFromMedia(media),
    };
  }
}
