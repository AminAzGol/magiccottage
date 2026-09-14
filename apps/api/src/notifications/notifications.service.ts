import { Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import {
  ADMIN_NOTIFICATION_KINDS,
  type AdminNotificationKind,
  type UpsertAdminNotificationInput,
} from "@magic-cottage/shared";
import { PrismaService } from "../prisma/prisma.service";
import { DEFAULT_NOTIFICATION_INTERVAL_HOURS, type NotificationHandler } from "./notification-handler";
import { OrderDigestHandler } from "./order-digest.handler";

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly handlers: NotificationHandler[];

  constructor(
    private readonly prisma: PrismaService,
    orderDigest: OrderDigestHandler,
  ) {
    this.handlers = [orderDigest];
  }

  async onModuleInit() {
    await this.ensureDefaults();
  }

  async list() {
    await this.ensureDefaults();
    const rows = await this.prisma.adminNotification.findMany({
      include: { recipients: { orderBy: { createdAt: "asc" } } },
      orderBy: { kind: "asc" },
    });
    return rows.map(presentNotification);
  }

  async update(kind: AdminNotificationKind, dto: UpsertAdminNotificationInput) {
    const channel = await this.prisma.adminNotification.findUnique({ where: { kind } });
    if (!channel) throw new NotFoundException("این نوع اعلان پیدا نشد");

    const row = await this.prisma.$transaction(async (tx) => {
      await tx.adminNotificationRecipient.deleteMany({ where: { notificationId: channel.id } });
      return tx.adminNotification.update({
        where: { id: channel.id },
        data: {
          intervalHours: dto.intervalHours,
          isActive: dto.isActive,
          recipients: {
            create: dto.phones.map((phone) => ({ phone })),
          },
        },
        include: { recipients: { orderBy: { createdAt: "asc" } } },
      });
    });
    return presentNotification(row);
  }

  async tick() {
    await this.ensureDefaults();
    for (const handler of this.handlers) {
      try {
        await this.dispatchKind(handler);
      } catch {
        // Leave lastRunAt unchanged so the next tick can retry this kind.
      }
    }
  }

  private async dispatchKind(handler: NotificationHandler) {
    const channel = await this.prisma.adminNotification.findUnique({
      where: { kind: handler.kind },
      include: { recipients: true },
    });
    if (!channel?.isActive || channel.recipients.length === 0) return;
    if (!isDue(channel.lastRunAt, channel.intervalHours)) return;

    const previousLastRunAt = channel.lastRunAt;
    const claimedAt = new Date();
    await handler.dispatch(
      {
        id: channel.id,
        kind: channel.kind,
        intervalHours: channel.intervalHours,
        lastRunAt: previousLastRunAt,
        recipients: channel.recipients,
      },
      previousLastRunAt,
      claimedAt,
    );
    await this.prisma.adminNotification.update({
      where: { id: channel.id },
      data: { lastRunAt: claimedAt },
    });
  }

  private async ensureDefaults() {
    for (const kind of ADMIN_NOTIFICATION_KINDS) {
      await this.prisma.adminNotification.upsert({
        where: { kind },
        create: {
          kind,
          intervalHours: DEFAULT_NOTIFICATION_INTERVAL_HOURS,
          isActive: true,
          lastRunAt: new Date(),
        },
        update: {},
      });
    }
  }
}

function isDue(lastRunAt: Date | null, intervalHours: number) {
  if (!lastRunAt) return true;
  return Date.now() - lastRunAt.getTime() >= intervalHours * 60 * 60 * 1000;
}

function presentNotification(row: {
  id: string;
  kind: AdminNotificationKind;
  intervalHours: number;
  isActive: boolean;
  lastRunAt: Date | null;
  updatedAt: Date;
  recipients: { id: string; phone: string }[];
}) {
  return {
    id: row.id,
    kind: row.kind,
    intervalHours: row.intervalHours,
    isActive: row.isActive,
    lastRunAt: row.lastRunAt,
    updatedAt: row.updatedAt,
    phones: row.recipients.map((item) => ({ id: item.id, phone: item.phone })),
  };
}
