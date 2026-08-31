import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Controller("categories")
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.shelf.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: {
          select: {
            products: { where: { isActive: true } },
            collections: { where: { isActive: true } },
          },
        },
      },
    });
  }
}
