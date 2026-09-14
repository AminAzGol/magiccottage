import type { AdminNotificationKind } from "@magic-cottage/shared";

export const NOTIFICATION_TICK_MS = 60_000;

export const DEFAULT_NOTIFICATION_INTERVAL_HOURS = 12;

export type NotificationChannel = {
  id: string;
  kind: AdminNotificationKind;
  intervalHours: number;
  lastRunAt: Date | null;
  recipients: { phone: string }[];
};

export interface NotificationHandler {
  readonly kind: AdminNotificationKind;
  dispatch(channel: NotificationChannel, previousLastRunAt: Date | null, claimedAt: Date): Promise<void>;
}
