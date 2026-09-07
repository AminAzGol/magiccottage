-- AlterTable
ALTER TABLE "SmsAudit" ADD COLUMN "retryCount" INTEGER NOT NULL DEFAULT 0;

-- DropIndex
DROP INDEX "SmsAudit_status_idx";

-- CreateIndex
CREATE INDEX "SmsAudit_status_retryCount_idx" ON "SmsAudit"("status", "retryCount");
