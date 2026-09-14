-- CreateEnum
CREATE TYPE "PaymentAuditStatus" AS ENUM ('PENDING', 'REQUESTED', 'PAID', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "PaymentAudit" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderCode" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "amountToman" INTEGER NOT NULL,
    "status" "PaymentAuditStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL DEFAULT 'zibal',
    "trackId" TEXT,
    "refNumber" TEXT,
    "providerResult" INTEGER,
    "providerStatus" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAudit_status_createdAt_idx" ON "PaymentAudit"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentAudit_orderCode_idx" ON "PaymentAudit"("orderCode");

-- CreateIndex
CREATE INDEX "PaymentAudit_phone_idx" ON "PaymentAudit"("phone");

-- CreateIndex
CREATE INDEX "PaymentAudit_trackId_idx" ON "PaymentAudit"("trackId");

-- AddForeignKey
ALTER TABLE "PaymentAudit" ADD CONSTRAINT "PaymentAudit_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
