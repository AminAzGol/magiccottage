import { Module } from "@nestjs/common";
import { OrderDigestHandler } from "./order-digest.handler";
import { NotificationsJob } from "./notifications.job";
import { NotificationsService } from "./notifications.service";

@Module({
  providers: [OrderDigestHandler, NotificationsService, NotificationsJob],
  exports: [NotificationsService],
})
export class NotificationsModule {}
