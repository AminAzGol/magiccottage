import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { flattenGallery, galleryInclude } from "../catalog/media";

@Controller("categories")
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const rows = await this.prisma.shelf.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        gallery: galleryInclude,
        _count: {
          select: {
            products: { where: { status: "ACTIVE" } },
            collections: { where: { isActive: true } },
          },
        },
      },
    });
    return rows.map(flattenGallery);
  }
}
