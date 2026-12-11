import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import {
  adminNotificationKindSchema,
  upsertAdminNotificationSchema,
  type AdminNotificationKind,
} from "@magic-cottage/shared";
import { AdminAccessGuard } from "../oauth/admin-access.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { NotificationsService } from "./notifications.service";

@Controller("admin/notifications")
@UseGuards(AdminAccessGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list() {
    return this.notifications.list();
  }

  @Patch(":kind")
  update(
    @Param("kind", new ZodValidationPipe(adminNotificationKindSchema)) kind: AdminNotificationKind,
    @Body(new ZodValidationPipe(upsertAdminNotificationSchema)) dto: ReturnType<typeof upsertAdminNotificationSchema.parse>,
  ) {
    return this.notifications.update(kind, dto);
  }
}
