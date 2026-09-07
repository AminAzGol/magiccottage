-- CreateEnum
CREATE TYPE "SmsAuditStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "SmsAudit" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "receptor" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "sender" TEXT,
    "status" "SmsAuditStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL DEFAULT 'kavenegar',
    "providerMessageId" TEXT,
    "providerStatus" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SmsAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SmsAudit_idempotencyKey_key" ON "SmsAudit"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SmsAudit_receptor_idx" ON "SmsAudit"("receptor");

-- CreateIndex
CREATE INDEX "SmsAudit_status_idx" ON "SmsAudit"("status");
