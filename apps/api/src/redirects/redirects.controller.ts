import { Controller, Get, NotFoundException, Query } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { normalizeSitePath } from "../catalog/taxonomy";

@Controller("redirects")
export class RedirectsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("lookup")
  async lookup(@Query("path") path?: string) {
    if (!path) throw new NotFoundException("مسیر پیدا نشد");
    const sourcePath = normalizeSitePath(path.split("?")[0] ?? path);
    const row = await this.prisma.urlRedirect.findFirst({
      where: { sourcePath, isActive: true },
    });
    if (!row) throw new NotFoundException("تغییرمسیر پیدا نشد");
    const chained = await this.prisma.urlRedirect.findFirst({
      where: { sourcePath: row.targetPath, isActive: true },
      select: { id: true },
    });
    if (chained) throw new NotFoundException("تغییرمسیر پیدا نشد");
    return {
      sourcePath: row.sourcePath,
      targetPath: row.targetPath,
      statusCode: row.statusCode,
    };
  }
}
