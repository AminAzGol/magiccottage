import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Controller("settings")
export class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("home")
  async home() {
    const setting = await this.prisma.siteSetting.findUnique({ where: { key: "home.promoText" } });
    return { promoText: setting?.value ?? "" };
  }
}
