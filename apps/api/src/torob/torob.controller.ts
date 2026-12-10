import { Body, Controller, Header, HttpCode, Post, UseGuards } from "@nestjs/common";
import { TorobAuthGuard } from "./torob.guard";
import { TorobService } from "./torob.service";

@Controller("torob_api/v3")
@UseGuards(TorobAuthGuard)
export class TorobController {
  constructor(private readonly torob: TorobService) {}

  @Post("products")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("X-Robots-Tag", "noindex, nofollow")
  products(@Body() body: unknown) {
    return this.torob.handle(body);
  }
}
