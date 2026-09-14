-- AlterTable
ALTER TABLE "SmsAudit" ADD COLUMN "lookupTemplate" TEXT;
ALTER TABLE "SmsAudit" ADD COLUMN "lookupTokens" JSONB;
ALTER TABLE "SmsAudit" ADD COLUMN "requireLookup" BOOLEAN NOT NULL DEFAULT false;
