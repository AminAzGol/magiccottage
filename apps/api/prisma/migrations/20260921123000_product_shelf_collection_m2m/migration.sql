CREATE TABLE "_ProductShelves" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

CREATE TABLE "_ProductCollections" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

INSERT INTO "_ProductShelves" ("A", "B")
SELECT "id", "categoryId" FROM "Product" WHERE "categoryId" IS NOT NULL;

INSERT INTO "_ProductCollections" ("A", "B")
SELECT "collectionId", "id" FROM "Product" WHERE "collectionId" IS NOT NULL;

CREATE UNIQUE INDEX "_ProductShelves_AB_unique" ON "_ProductShelves"("A", "B");
CREATE INDEX "_ProductShelves_B_index" ON "_ProductShelves"("B");
CREATE UNIQUE INDEX "_ProductCollections_AB_unique" ON "_ProductCollections"("A", "B");
CREATE INDEX "_ProductCollections_B_index" ON "_ProductCollections"("B");

ALTER TABLE "_ProductShelves" ADD CONSTRAINT "_ProductShelves_A_fkey" FOREIGN KEY ("A") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProductShelves" ADD CONSTRAINT "_ProductShelves_B_fkey" FOREIGN KEY ("B") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProductCollections" ADD CONSTRAINT "_ProductCollections_A_fkey" FOREIGN KEY ("A") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProductCollections" ADD CONSTRAINT "_ProductCollections_B_fkey" FOREIGN KEY ("B") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Product" DROP CONSTRAINT "Product_categoryId_fkey";
ALTER TABLE "Product" DROP CONSTRAINT IF EXISTS "Product_collectionId_fkey";
DROP INDEX IF EXISTS "Product_categoryId_idx";
DROP INDEX IF EXISTS "Product_collectionId_idx";
ALTER TABLE "Product" DROP COLUMN "categoryId";
ALTER TABLE "Product" DROP COLUMN "collectionId";
