import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import { TorobPayService } from "./torobpay.service";

@Controller("payments")
export class PaymentsController {
  constructor(private readonly torobPay: TorobPayService) {}

  @Get("torobpay/eligible")
  async torobPayEligible(@Query("amountRial") raw: string) {
    const amountRial = Number(raw);
    if (!Number.isFinite(amountRial) || amountRial < 1) {
      throw new BadRequestException("amountRial نامعتبر است");
    }
    if (!this.torobPay.enabled()) {
      return { enabled: false, eligible: false, messageTitle: "", description: "" };
    }
    const result = await this.torobPay.checkEligibility(Math.round(amountRial));
    return { enabled: true, ...result };
  }
}