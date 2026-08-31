import { Controller, Get, Param } from "@nestjs/common";
import { CollectionsService } from "./collections.service";

@Controller("collections")
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  list() {
    return this.collections.list();
  }

  @Get(":slug")
  bySlug(@Param("slug") slug: string) {
    return this.collections.bySlug(slug);
  }
}
