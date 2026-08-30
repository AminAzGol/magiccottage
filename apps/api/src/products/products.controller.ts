import { Controller, Get, Param, Query } from "@nestjs/common";
import { productQuerySchema } from "@magic-cottage/shared";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { ProductsService } from "./products.service";

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(productQuerySchema)) query: ReturnType<typeof productQuerySchema.parse>) {
    return this.products.list(query);
  }

  @Get("price-bounds")
  priceBounds() {
    return this.products.priceBounds();
  }

  @Get(":slug/related")
  related(@Param("slug") slug: string) {
    return this.products.related(slug);
  }

  @Get(":slug")
  bySlug(@Param("slug") slug: string) {
    return this.products.bySlug(slug);
  }
}
