import { Module } from "@nestjs/common";
import { PaymentAuditService } from "./payment-audit.service";
import { PaymentsController } from "./payments.controller";
import { TorobPayService } from "./torobpay.service";
import { ZibalService } from "./zibal.service";

@Module({
  controllers: [PaymentsController],
  providers: [ZibalService, TorobPayService, PaymentAuditService],
  exports: [ZibalService, TorobPayService, PaymentAuditService],
})
export class PaymentsModule {}
