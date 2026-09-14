import { Module } from "@nestjs/common";
import { PaymentAuditService } from "./payment-audit.service";
import { ZibalService } from "./zibal.service";

@Module({
  providers: [ZibalService, PaymentAuditService],
  exports: [ZibalService, PaymentAuditService],
})
export class PaymentsModule {}
