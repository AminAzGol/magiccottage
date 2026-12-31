-- Mug listings are the intersection of product type `mugs` and a theme.
-- Old subcategory shelves and subcategory assignments are no longer the source of truth.

UPDATE "Category"
SET "isActive" = false,
    "isIndexable" = false,
    "showInNav" = false
WHERE "kind" = 'SUBCATEGORY';

UPDATE "Product"
SET "subcategoryId" = NULL
WHERE "subcategoryId" IS NOT NULL;

INSERT INTO "UrlRedirect" ("id", "sourcePath", "targetPath", "statusCode", "isActive", "note", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, '/shop/mugs/halloween', '/shop/mugs/halloween-gothic', 301, true, 'Mug listing now uses the theme slug.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, '/shop/mugs/anime', '/shop/mugs/anime-ghibli', 301, true, 'Mug listing now uses the theme slug.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, '/shop/mugs/fantasy-nature', '/shop/mugs/cottagecore-nature', 301, true, 'Mug listing now uses the theme slug.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("sourcePath") DO UPDATE
SET "targetPath" = EXCLUDED."targetPath",
    "statusCode" = 301,
    "isActive" = true,
    "note" = EXCLUDED."note",
    "updatedAt" = CURRENT_TIMESTAMP;
