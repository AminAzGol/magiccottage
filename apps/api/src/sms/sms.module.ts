import { Global, Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { KavenegarSmsSender } from "./kavenegar.sender";
import { SMS_SENDER } from "./sms-sender";
import { SmsRetryJob } from "./sms.retry.job";
import { SmsService } from "./sms.service";
import { SmsTemplatesService } from "./sms-templates";

@Global()
@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [
    { provide: SMS_SENDER, useClass: KavenegarSmsSender },
    SmsTemplatesService,
    SmsService,
    SmsRetryJob,
  ],
  exports: [SmsService, SMS_SENDER],
})
export class SmsModule {}
