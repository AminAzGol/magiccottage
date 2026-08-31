-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('UNIQUE', 'STANDARD', 'VARIANT');

-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "discountPercent" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "shelfId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOption" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,

    CONSTRAINT "ProductOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOptionValue" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "optionId" TEXT NOT NULL,

    CONSTRAINT "ProductOptionValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductSku" (
    "id" TEXT NOT NULL,
    "skuCode" TEXT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "productId" TEXT NOT NULL,

    CONSTRAINT "ProductSku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPiece" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "attributes" JSONB,
    "imageUrl" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,

    CONSTRAINT "ProductPiece_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Promotion" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "percent" INTEGER,
    "amountToman" INTEGER,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "shelfId" TEXT,
    "collectionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "_ProductOptionValueToProductSku" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ProductOptionValueToProductSku_AB_pkey" PRIMARY KEY ("A","B")
);

-- AlterTable Product
ALTER TABLE "Product" ADD COLUMN "discountPercent" INTEGER;
ALTER TABLE "Product" ADD COLUMN "kind" "ProductKind" NOT NULL DEFAULT 'STANDARD';
ALTER TABLE "Product" ADD COLUMN "uniqueAvailable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN "collectionId" TEXT;

UPDATE "Product"
SET
  "discountPercent" = ROUND((1.0 - "priceToman"::numeric / "compareAtToman") * 100),
  "priceToman" = "compareAtToman"
WHERE "compareAtToman" IS NOT NULL AND "compareAtToman" > "priceToman";

INSERT INTO "ProductSku" ("id", "stock", "isDefault", "isActive", "productId")
SELECT gen_random_uuid()::text, "stock", true, true, "id" FROM "Product";

ALTER TABLE "Product" DROP COLUMN "collectionLine";
ALTER TABLE "Product" DROP COLUMN "stock";
ALTER TABLE "Product" DROP COLUMN "compareAtToman";

-- AlterTable Order
ALTER TABLE "Order" ADD COLUMN "inventoryReleased" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable OrderItem
ALTER TABLE "OrderItem" ADD COLUMN "skuId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "pieceId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "collectionId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "skuLabel" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "pieceName" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "promotionToman" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "OrderItem" ADD COLUMN "lineTotalToman" INTEGER;

UPDATE "OrderItem" SET "lineTotalToman" = "unitPriceToman" * "quantity" WHERE "lineTotalToman" IS NULL;

ALTER TABLE "OrderItem" ALTER COLUMN "lineTotalToman" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Collection_slug_key" ON "Collection"("slug");
CREATE INDEX "Collection_shelfId_idx" ON "Collection"("shelfId");
CREATE INDEX "Product_collectionId_idx" ON "Product"("collectionId");
CREATE INDEX "ProductSku_productId_idx" ON "ProductSku"("productId");
CREATE INDEX "ProductPiece_productId_idx" ON "ProductPiece"("productId");
CREATE INDEX "Promotion_shelfId_idx" ON "Promotion"("shelfId");
CREATE INDEX "Promotion_collectionId_idx" ON "Promotion"("collectionId");
CREATE INDEX "_ProductOptionValueToProductSku_B_index" ON "_ProductOptionValueToProductSku"("B");

-- AddForeignKey
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_shelfId_fkey" FOREIGN KEY ("shelfId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductOption" ADD CONSTRAINT "ProductOption_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductOptionValue" ADD CONSTRAINT "ProductOptionValue_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "ProductOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductSku" ADD CONSTRAINT "ProductSku_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductPiece" ADD CONSTRAINT "ProductPiece_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_shelfId_fkey" FOREIGN KEY ("shelfId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "ProductSku"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "ProductPiece"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "_ProductOptionValueToProductSku" ADD CONSTRAINT "_ProductOptionValueToProductSku_A_fkey" FOREIGN KEY ("A") REFERENCES "ProductOptionValue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProductOptionValueToProductSku" ADD CONSTRAINT "_ProductOptionValueToProductSku_B_fkey" FOREIGN KEY ("B") REFERENCES "ProductSku"("id") ON DELETE CASCADE ON UPDATE CASCADE;
