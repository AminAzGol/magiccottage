import { Controller, Get, Post, Body, Query, Param, UseGuards } from "@nestjs/common";
import {
  checkDiscountCodeSchema,
  createOrderSchema,
  orderLookupSchema,
  verifyPaymentSchema,
} from "@magic-cottage/shared";
import { CurrentCustomer, type CustomerToken } from "../common/current-user";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { CustomerAuthGuard, OptionalCustomerAuthGuard } from "../customers/customer-auth.guard";
import { CustomersService } from "../customers/customers.service";
import { OrdersService } from "./orders.service";

@Controller("orders")
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly customers: CustomersService,
  ) {}

  @Post()
  @UseGuards(OptionalCustomerAuthGuard)
  async create(
    @Body(new ZodValidationPipe(createOrderSchema)) dto: ReturnType<typeof createOrderSchema.parse>,
    @CurrentCustomer() customer?: CustomerToken,
  ) {
    const payload = customer ? { ...dto, phone: customer.phone } : dto;
    const order = await this.orders.create(payload);
    if (customer) await this.customers.saveContact(customer.sub, payload);
    return order;
  }

  @Post("discount-check")
  checkDiscountCode(
    @Body(new ZodValidationPipe(checkDiscountCodeSchema)) dto: ReturnType<typeof checkDiscountCodeSchema.parse>,
  ) {
    return this.orders.checkDiscountCode(dto);
  }

  @Post(":code/pay")
  startPayment(@Param("code") code: string) {
    return this.orders.startPayment(code);
  }

  @Post(":code/verify-payment")
  settlePayment(
    @Param("code") code: string,
    @Body(new ZodValidationPipe(verifyPaymentSchema)) dto: ReturnType<typeof verifyPaymentSchema.parse>,
  ) {
    return this.orders.settlePayment(code, dto.trackId, dto.success);
  }

  @Get("lookup")
  lookup(@Query(new ZodValidationPipe(orderLookupSchema)) query: ReturnType<typeof orderLookupSchema.parse>) {
    return this.orders.lookup(query.code, query.phone);
  }

  @Get("mine")
  @UseGuards(CustomerAuthGuard)
  mine(@CurrentCustomer() customer: CustomerToken) {
    return this.orders.listByPhone(customer.phone);
  }

  @Get(":code")
  byCode(@Param("code") code: string) {
    return this.orders.byCode(code);
  }
}
