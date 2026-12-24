import { Controller, Get, Header, Param } from "@nestjs/common";
import { ThemesService } from "./themes.service";

@Controller("themes")
export class ThemesController {
  constructor(private readonly themes: ThemesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list() {
    return this.themes.list();
  }

  @Get(":slug")
  @Header("Cache-Control", "no-store")
  bySlug(@Param("slug") slug: string) {
    return this.themes.bySlug(slug);
  }
}
