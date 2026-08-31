CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'VIDEO');

CREATE TABLE "Media" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL DEFAULT '',
    "kind" "MediaKind" NOT NULL,
    "mimeType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Media_url_key" ON "Media"("url");
CREATE INDEX "Media_kind_idx" ON "Media"("kind");

CREATE TABLE "ProductMedia" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,

    CONSTRAINT "ProductMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductMedia_productId_mediaId_key" ON "ProductMedia"("productId", "mediaId");
CREATE INDEX "ProductMedia_productId_sortOrder_idx" ON "ProductMedia"("productId", "sortOrder");

CREATE TABLE "CollectionMedia" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "collectionId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,

    CONSTRAINT "CollectionMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CollectionMedia_collectionId_mediaId_key" ON "CollectionMedia"("collectionId", "mediaId");
CREATE INDEX "CollectionMedia_collectionId_sortOrder_idx" ON "CollectionMedia"("collectionId", "sortOrder");

CREATE TABLE "ShelfMedia" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "shelfId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,

    CONSTRAINT "ShelfMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ShelfMedia_shelfId_mediaId_key" ON "ShelfMedia"("shelfId", "mediaId");
CREATE INDEX "ShelfMedia_shelfId_sortOrder_idx" ON "ShelfMedia"("shelfId", "sortOrder");

INSERT INTO "Media" ("id", "url", "alt", "kind", "mimeType", "createdAt")
SELECT DISTINCT ON ("url") "id", "url", "alt", 'IMAGE'::"MediaKind", 'image/webp', CURRENT_TIMESTAMP
FROM "ProductImage"
ORDER BY "url", "sortOrder", "id";

INSERT INTO "Media" ("id", "url", "alt", "kind", "mimeType", "createdAt")
SELECT gen_random_uuid()::text, c."imageUrl", COALESCE(c."name", ''), 'IMAGE'::"MediaKind", 'image/webp', CURRENT_TIMESTAMP
FROM "Collection" c
WHERE c."imageUrl" IS NOT NULL
  AND c."imageUrl" <> ''
  AND NOT EXISTS (SELECT 1 FROM "Media" m WHERE m."url" = c."imageUrl");

INSERT INTO "ProductMedia" ("id", "sortOrder", "productId", "mediaId")
SELECT gen_random_uuid()::text, pi."sortOrder", pi."productId", m."id"
FROM "ProductImage" pi
JOIN "Media" m ON m."url" = pi."url";

INSERT INTO "CollectionMedia" ("id", "sortOrder", "collectionId", "mediaId")
SELECT gen_random_uuid()::text, 0, c."id", m."id"
FROM "Collection" c
JOIN "Media" m ON m."url" = c."imageUrl"
WHERE c."imageUrl" IS NOT NULL AND c."imageUrl" <> '';

ALTER TABLE "ProductMedia" ADD CONSTRAINT "ProductMedia_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductMedia" ADD CONSTRAINT "ProductMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionMedia" ADD CONSTRAINT "CollectionMedia_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionMedia" ADD CONSTRAINT "CollectionMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShelfMedia" ADD CONSTRAINT "ShelfMedia_shelfId_fkey" FOREIGN KEY ("shelfId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShelfMedia" ADD CONSTRAINT "ShelfMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP TABLE "ProductImage";

ALTER TABLE "Collection" DROP COLUMN "imageUrl";
