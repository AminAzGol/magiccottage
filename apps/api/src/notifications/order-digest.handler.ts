import { Injectable } from "@nestjs/common";
import { adminOrderDigestTokens } from "../sms/lookup-tokens";
import { SMS_TEMPLATES } from "../sms/sms.constants";
import { SmsService } from "../sms/sms.service";
import { PrismaService } from "../prisma/prisma.service";
import type { NotificationChannel, NotificationHandler } from "./notification-handler";

@Injectable()
export class OrderDigestHandler implements NotificationHandler {
  readonly kind = "ORDER_DIGEST" as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  async dispatch(channel: NotificationChannel, previousLastRunAt: Date | null, claimedAt: Date) {
    const since =
      previousLastRunAt ?? new Date(claimedAt.getTime() - channel.intervalHours * 60 * 60 * 1000);

    const [placed, cancelled] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where: {
          createdAt: { gte: since },
          notifications: { none: { kind: this.kind, event: "PLACED" } },
        },
        select: { id: true },
      }),
      this.prisma.order.findMany({
        where: {
          cancelledAt: { gte: since },
          notifications: { none: { kind: this.kind, event: "CANCELLED" } },
        },
        select: { id: true },
      }),
    ]);

    if (placed.length === 0 && cancelled.length === 0) return;

    await this.prisma.orderNotification.createMany({
      data: [
        ...placed.map((order) => ({ orderId: order.id, kind: this.kind, event: "PLACED" as const })),
        ...cancelled.map((order) => ({ orderId: order.id, kind: this.kind, event: "CANCELLED" as const })),
      ],
      skipDuplicates: true,
    });

    const tokens = adminOrderDigestTokens({
      intervalHours: channel.intervalHours,
      placedCount: placed.length,
      cancelledCount: cancelled.length,
    });
    const runKey = claimedAt.toISOString();

    await Promise.all(
      channel.recipients.map((recipient) =>
        this.sms.sendTemplate({
          idempotencyKey: `notify:${this.kind}:${runKey}:${recipient.phone}`,
          receptor: recipient.phone,
          template: SMS_TEMPLATES.adminOrderDigest,
          tokens,
          requireLookup: true,
        }),
      ),
    );
  }
}
