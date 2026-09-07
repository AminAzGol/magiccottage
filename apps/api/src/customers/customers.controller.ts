import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { requestOtpSchema, verifyOtpSchema } from "@magic-cottage/shared";
import { CurrentCustomer, type CustomerToken } from "../common/current-user";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { CustomerAuthGuard } from "./customer-auth.guard";
import { CustomersService } from "./customers.service";

@Controller("auth")
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Post("otp/request")
  requestOtp(@Body(new ZodValidationPipe(requestOtpSchema)) dto: ReturnType<typeof requestOtpSchema.parse>) {
    return this.customers.requestOtp(dto);
  }

  @Post("otp/verify")
  verifyOtp(@Body(new ZodValidationPipe(verifyOtpSchema)) dto: ReturnType<typeof verifyOtpSchema.parse>) {
    return this.customers.verifyOtp(dto);
  }

  @Get("me")
  @UseGuards(CustomerAuthGuard)
  me(@CurrentCustomer() customer: CustomerToken) {
    return this.customers.me(customer.sub);
  }
}
