-- CreateEnum
CREATE TYPE "AdminNotificationKind" AS ENUM ('ORDER_DIGEST');

-- CreateEnum
CREATE TYPE "OrderNotificationEvent" AS ENUM ('PLACED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "cancelledAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "Order_cancelledAt_idx" ON "Order"("cancelledAt");

UPDATE "Order" SET "cancelledAt" = "updatedAt" WHERE "status" = 'CANCELLED' AND "cancelledAt" IS NULL;

-- CreateTable
CREATE TABLE "AdminNotification" (
    "id" TEXT NOT NULL,
    "kind" "AdminNotificationKind" NOT NULL,
    "intervalHours" INTEGER NOT NULL DEFAULT 12,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminNotificationRecipient" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminNotificationRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderNotification" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" "AdminNotificationKind" NOT NULL,
    "event" "OrderNotificationEvent" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminNotification_kind_key" ON "AdminNotification"("kind");

-- CreateIndex
CREATE INDEX "AdminNotificationRecipient_notificationId_idx" ON "AdminNotificationRecipient"("notificationId");

-- CreateIndex
CREATE UNIQUE INDEX "AdminNotificationRecipient_notificationId_phone_key" ON "AdminNotificationRecipient"("notificationId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "OrderNotification_orderId_kind_event_key" ON "OrderNotification"("orderId", "kind", "event");

-- CreateIndex
CREATE INDEX "OrderNotification_kind_event_createdAt_idx" ON "OrderNotification"("kind", "event", "createdAt");

-- AddForeignKey
ALTER TABLE "AdminNotificationRecipient" ADD CONSTRAINT "AdminNotificationRecipient_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "AdminNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderNotification" ADD CONSTRAINT "OrderNotification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "AdminNotification" ("id", "kind", "intervalHours", "isActive", "lastRunAt", "createdAt", "updatedAt")
VALUES (gen_random_uuid()::text, 'ORDER_DIGEST', 12, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
