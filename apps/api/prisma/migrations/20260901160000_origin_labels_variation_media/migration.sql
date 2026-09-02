-- CreateTable
CREATE TABLE "Origin" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Origin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Origin_name_key" ON "Origin"("name");

INSERT INTO "Origin" ("id", "name", "createdAt")
SELECT gen_random_uuid()::text, src.origin, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "origin" AS origin FROM "Product") src
WHERE src.origin <> '';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "originId" TEXT;

UPDATE "Product" AS product
SET "originId" = origin.id
FROM "Origin" AS origin
WHERE origin.name = product.origin;

INSERT INTO "Origin" ("id", "name")
SELECT gen_random_uuid()::text, 'نامشخص'
WHERE EXISTS (SELECT 1 FROM "Product" WHERE "originId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Origin" WHERE "name" = 'نامشخص');

UPDATE "Product"
SET "originId" = (SELECT "id" FROM "Origin" WHERE "name" = 'نامشخص')
WHERE "originId" IS NULL;

ALTER TABLE "Product" ALTER COLUMN "originId" SET NOT NULL;

DROP INDEX "Product_catalogNo_key";

ALTER TABLE "Product" DROP COLUMN "catalogNo",
DROP COLUMN "origin";

ALTER TABLE "Product" ADD CONSTRAINT "Product_originId_fkey" FOREIGN KEY ("originId") REFERENCES "Origin"("id") ON UPDATE CASCADE ON DELETE RESTRICT;

CREATE INDEX "Product_originId_idx" ON "Product"("originId");

-- AlterTable
ALTER TABLE "ProductSku" ADD COLUMN "mediaId" TEXT;

ALTER TABLE "ProductPiece" ADD COLUMN "mediaId" TEXT;

UPDATE "ProductPiece" AS piece
SET "mediaId" = media.id
FROM "Media" AS media
WHERE piece."imageUrl" = media.url;

ALTER TABLE "ProductSku" ADD CONSTRAINT "ProductSku_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE "ProductPiece" ADD CONSTRAINT "ProductPiece_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON UPDATE CASCADE ON DELETE SET NULL;

CREATE INDEX "ProductSku_mediaId_idx" ON "ProductSku"("mediaId");

CREATE INDEX "ProductPiece_mediaId_idx" ON "ProductPiece"("mediaId");
