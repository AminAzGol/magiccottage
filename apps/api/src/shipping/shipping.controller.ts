import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Controller("shipping-methods")
export class ShippingController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.shippingMethod.findMany({
      where: { isActive: true },
      orderBy: { priceToman: "asc" },
    });
  }
}
