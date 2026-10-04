-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'CRAFTING' BEFORE 'PACKING';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "isCrafting" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "craftingDays" INTEGER;

-- CreateIndex
CREATE INDEX "Order_isCrafting_idx" ON "Order"("isCrafting");
