-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "isCrafted" BOOLEAN NOT NULL DEFAULT false;

-- Orders placed before items carried their own flag were crafting-only.
UPDATE "OrderItem" SET "isCrafted" = true
WHERE "orderId" IN (SELECT "id" FROM "Order" WHERE "isCrafting" = true);
