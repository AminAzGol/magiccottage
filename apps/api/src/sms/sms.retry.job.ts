import { Injectable } from "@nestjs/common";
import { Interval } from "@nestjs/schedule";
import { SMS_RETRY_INTERVAL_MS } from "./sms.constants";
import { SmsService } from "./sms.service";

@Injectable()
export class SmsRetryJob {
  private running = false;

  constructor(private readonly sms: SmsService) {}

  @Interval(SMS_RETRY_INTERVAL_MS)
  async handle() {
    if (this.running) return;
    this.running = true;
    try {
      await this.sms.retryFailedBatch();
    } finally {
      this.running = false;
    }
  }
}
