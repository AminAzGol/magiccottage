-- AlterTable
ALTER TABLE "_ProductCollections" ADD CONSTRAINT "_ProductCollections_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_ProductCollections_AB_unique";

-- AlterTable
ALTER TABLE "_ProductShelves" ADD CONSTRAINT "_ProductShelves_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_ProductShelves_AB_unique";
