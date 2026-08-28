import { Controller, Get, Post, Body, Query, Param } from "@nestjs/common";
import { createOrderSchema, orderLookupSchema } from "@magic-cottage/shared";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { OrdersService } from "./orders.service";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@Body(new ZodValidationPipe(createOrderSchema)) dto: ReturnType<typeof createOrderSchema.parse>) {
    return this.orders.create(dto);
  }

  @Get("lookup")
  lookup(@Query(new ZodValidationPipe(orderLookupSchema)) query: ReturnType<typeof orderLookupSchema.parse>) {
    return this.orders.lookup(query.code, query.phone);
  }

  @Get(":code")
  byCode(@Param("code") code: string) {
    return this.orders.byCode(code);
  }
}
