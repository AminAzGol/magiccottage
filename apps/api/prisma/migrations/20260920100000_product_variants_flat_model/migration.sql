-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE');

-- AlterTable: add new Product columns before backfill
ALTER TABLE "Product" ADD COLUMN "salePriceToman" INTEGER;
ALTER TABLE "Product" ADD COLUMN "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "Product" ADD COLUMN "skuCode" TEXT;
ALTER TABLE "Product" ADD COLUMN "stock" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN "lowStockThreshold" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "Product" ADD COLUMN "hasVariants" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN "lengthCm" INTEGER;
ALTER TABLE "Product" ADD COLUMN "widthCm" INTEGER;
ALTER TABLE "Product" ADD COLUMN "heightCm" INTEGER;
ALTER TABLE "Product" ADD COLUMN "salesCount" INTEGER NOT NULL DEFAULT 0;

-- Backfill status and sale price from legacy fields
UPDATE "Product"
SET
  "status" = CASE WHEN "isActive" = true THEN 'ACTIVE'::"ProductStatus" ELSE 'INACTIVE'::"ProductStatus" END,
  "salePriceToman" = CASE
    WHEN "discountPercent" IS NOT NULL AND "discountPercent" > 0
    THEN ROUND("priceToman"::numeric * (100 - "discountPercent") / 100)::integer
    ELSE NULL
  END;

-- CreateTable ProductVariant
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "colorHex" TEXT,
    "skuCode" TEXT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "priceToman" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "mediaId" TEXT,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- Migrate ProductSku rows to ProductVariant (preserve ids for OrderItem backfill)
INSERT INTO "ProductVariant" ("id", "productId", "label", "colorHex", "skuCode", "stock", "priceToman", "isActive", "sortOrder", "mediaId")
SELECT
  sku."id",
  sku."productId",
  COALESCE(
    NULLIF(
      (
        SELECT string_agg(ov."label", ' / ' ORDER BY opt."sortOrder", ov."sortOrder")
        FROM "_ProductOptionValueToProductSku" j
        INNER JOIN "ProductOptionValue" ov ON ov."id" = j."A"
        INNER JOIN "ProductOption" opt ON opt."id" = ov."optionId"
        WHERE j."B" = sku."id"
      ),
      ''
    ),
    'پیش‌فرض'
  ),
  NULL,
  sku."skuCode",
  sku."stock",
  NULL,
  sku."isActive",
  0,
  sku."mediaId"
FROM "ProductSku" sku;

-- Migrate ProductPiece rows to ProductVariant (preserve ids)
INSERT INTO "ProductVariant" ("id", "productId", "label", "colorHex", "skuCode", "stock", "priceToman", "isActive", "sortOrder", "mediaId")
SELECT
  piece."id",
  piece."productId",
  piece."name",
  NULL,
  NULL,
  CASE WHEN piece."isAvailable" = true THEN 1 ELSE 0 END,
  NULL,
  piece."isAvailable",
  piece."sortOrder",
  piece."mediaId"
FROM "ProductPiece" piece;

-- UNIQUE: no variants, stock from uniqueAvailable
UPDATE "Product" p
SET
  "hasVariants" = false,
  "stock" = CASE WHEN p."uniqueAvailable" = true THEN 1 ELSE 0 END
WHERE p."kind" = 'UNIQUE';

-- STANDARD with option SKUs: hasVariants true, product stock 0
UPDATE "Product" p
SET
  "hasVariants" = true,
  "stock" = 0
WHERE p."kind" = 'STANDARD'
  AND EXISTS (SELECT 1 FROM "ProductOption" o WHERE o."productId" = p."id");

-- STANDARD without options: single SKU stock on product
UPDATE "Product" p
SET
  "hasVariants" = false,
  "stock" = COALESCE(
    (SELECT sku."stock" FROM "ProductSku" sku WHERE sku."productId" = p."id" ORDER BY sku."isDefault" DESC LIMIT 1),
    0
  )
WHERE p."kind" = 'STANDARD'
  AND NOT EXISTS (SELECT 1 FROM "ProductOption" o WHERE o."productId" = p."id");

-- VARIANT kind: hasVariants true
UPDATE "Product" p
SET
  "hasVariants" = true,
  "stock" = 0
WHERE p."kind" = 'VARIANT';

-- Drop variant rows for products that do not use variants (stock lives on Product)
DELETE FROM "ProductVariant" v
USING "Product" p
WHERE v."productId" = p."id" AND p."hasVariants" = false;

-- OrderItem: add variant columns
ALTER TABLE "OrderItem" ADD COLUMN "variantId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "variantLabel" TEXT;

UPDATE "OrderItem" oi
SET
  "variantId" = oi."skuId",
  "variantLabel" = oi."skuLabel"
WHERE oi."skuId" IS NOT NULL;

UPDATE "OrderItem" oi
SET
  "variantId" = oi."pieceId",
  "variantLabel" = oi."pieceName"
WHERE oi."pieceId" IS NOT NULL;

UPDATE "OrderItem" oi
SET "variantId" = NULL
WHERE oi."variantId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."id" = oi."variantId");

-- salesCount from paid orders
UPDATE "Product" p
SET "salesCount" = COALESCE(
  (
    SELECT SUM(oi."quantity")::integer
    FROM "OrderItem" oi
    INNER JOIN "Order" ord ON ord."id" = oi."orderId"
    WHERE oi."productId" = p."id"
      AND ord."paidAt" IS NOT NULL
      AND ord."status" <> 'CANCELLED'
  ),
  0
);

-- Drop legacy Product columns and relations
ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_skuId_fkey";
ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_pieceId_fkey";
ALTER TABLE "OrderItem" DROP COLUMN "skuId";
ALTER TABLE "OrderItem" DROP COLUMN "pieceId";
ALTER TABLE "OrderItem" DROP COLUMN "skuLabel";
ALTER TABLE "OrderItem" DROP COLUMN "pieceName";

DROP TABLE IF EXISTS "_ProductOptionValueToProductSku";
DROP TABLE IF EXISTS "ProductSku";
DROP TABLE IF EXISTS "ProductOptionValue";
DROP TABLE IF EXISTS "ProductOption";
DROP TABLE IF EXISTS "ProductPiece";

ALTER TABLE "Product" DROP COLUMN "discountPercent";
ALTER TABLE "Product" DROP COLUMN "kind";
ALTER TABLE "Product" DROP COLUMN "uniqueAvailable";
ALTER TABLE "Product" DROP COLUMN "isActive";

DROP TYPE "ProductKind";

DROP INDEX IF EXISTS "Product_isActive_isFeatured_idx";
CREATE INDEX "Product_status_isFeatured_idx" ON "Product"("status", "isFeatured");
CREATE UNIQUE INDEX "Product_skuCode_key" ON "Product"("skuCode");
CREATE INDEX "Product_status_idx" ON "Product"("status");

CREATE INDEX "ProductVariant_productId_sortOrder_idx" ON "ProductVariant"("productId", "sortOrder");
CREATE INDEX "ProductVariant_mediaId_idx" ON "ProductVariant"("mediaId");

ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
