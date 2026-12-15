import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import {
  createOrderSchema,
  orderLookupSchema,
  startPaymentSchema,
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

  @Post(":code/pay")
  startPayment(@Param("code") code: string, @Body() raw: unknown) {
    const dto = new ZodValidationPipe(startPaymentSchema).transform(raw ?? {}) as ReturnType<
      typeof startPaymentSchema.parse
    >;
    return this.orders.startPayment(code, dto.paymentMethod);
  }

  @Post(":code/verify-payment")
  settlePayment(
    @Param("code") code: string,
    @Body(new ZodValidationPipe(verifyPaymentSchema)) dto: ReturnType<typeof verifyPaymentSchema.parse>,
  ) {
    return this.orders.settlePayment(code, dto.trackId, dto.success, dto.provider);
  }

  @Post(":code/torobpay/callback")
  @Header("X-Robots-Tag", "noindex, nofollow")
  async torobPayCallback(
    @Param("code") code: string,
    @Body() body: { transactionId?: string; state?: string; amount?: string },
    @Res() res: Response,
  ) {
    const target = await this.orders.buildTorobPayRedirect(code, body);
    res.redirect(303, target);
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
