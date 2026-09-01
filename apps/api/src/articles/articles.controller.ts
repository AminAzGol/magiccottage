import { Controller, Get, Param } from "@nestjs/common";
import { ArticlesService } from "./articles.service";

@Controller("articles")
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Get()
  list() {
    return this.articles.list();
  }

  @Get("about")
  about() {
    return this.articles.about();
  }

  @Get(":slug")
  bySlug(@Param("slug") slug: string) {
    return this.articles.bySlug(slug);
  }
}
