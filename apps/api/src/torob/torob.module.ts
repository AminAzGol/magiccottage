import { Module } from "@nestjs/common";
import { TorobAuthGuard } from "./torob.guard";
import { TorobController } from "./torob.controller";
import { TorobService } from "./torob.service";
import { TorobWebhookService } from "./torob.webhook";

@Module({
  controllers: [TorobController],
  providers: [TorobService, TorobAuthGuard, TorobWebhookService],
  exports: [TorobWebhookService],
})
export class TorobModule {}
