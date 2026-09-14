-- AlterTable
ALTER TABLE "Order" ADD COLUMN "paymentTrackId" TEXT,
ADD COLUMN "paymentRefNumber" TEXT,
ADD COLUMN "paidAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Order_paymentTrackId_key" ON "Order"("paymentTrackId");
