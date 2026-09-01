import { Controller, Get, Header, Param } from "@nestjs/common";
import { CollectionsService } from "./collections.service";

@Controller("collections")
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list() {
    return this.collections.list();
  }

  @Get(":slug")
  @Header("Cache-Control", "no-store")
  bySlug(@Param("slug") slug: string) {
    return this.collections.bySlug(slug);
  }
}
