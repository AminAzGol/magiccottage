import { Injectable } from "@nestjs/common";
import { Interval } from "@nestjs/schedule";
import { NOTIFICATION_TICK_MS } from "./notification-handler";
import { NotificationsService } from "./notifications.service";

@Injectable()
export class NotificationsJob {
  private running = false;

  constructor(private readonly notifications: NotificationsService) {}

  @Interval(NOTIFICATION_TICK_MS)
  async handle() {
    if (this.running) return;
    this.running = true;
    try {
      await this.notifications.tick();
    } finally {
      this.running = false;
    }
  }
}
