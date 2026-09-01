import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import { productQuerySchema } from "@magic-cottage/shared";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { ProductsService } from "./products.service";

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Query(new ZodValidationPipe(productQuerySchema)) query: ReturnType<typeof productQuerySchema.parse>) {
    return this.products.list(query);
  }

  @Get("price-bounds")
  priceBounds() {
    return this.products.priceBounds();
  }

  @Get(":slug/related")
  @Header("Cache-Control", "no-store")
  related(@Param("slug") slug: string) {
    return this.products.related(slug);
  }

  @Get(":slug")
  @Header("Cache-Control", "no-store")
  bySlug(@Param("slug") slug: string) {
    return this.products.bySlug(slug);
  }
}
