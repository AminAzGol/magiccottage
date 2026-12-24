-- Additive taxonomy: product-type hierarchy, themes, optional collection shelf, redirects.

CREATE TYPE "ShelfKind" AS ENUM ('PRODUCT_TYPE', 'SUBCATEGORY', 'LEGACY_THEME');
CREATE TYPE "ThemeKind" AS ENUM ('FANDOM', 'OCCASION', 'PURPOSE', 'STYLE');
CREATE TYPE "CraftStyle" AS ENUM ('SCULPTED', 'HAND_PAINTED');

ALTER TABLE "Category" ADD COLUMN "kind" "ShelfKind" NOT NULL DEFAULT 'PRODUCT_TYPE';
ALTER TABLE "Category" ADD COLUMN "parentId" TEXT;
ALTER TABLE "Category" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN "isIndexable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN "showInNav" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN "intro" TEXT;
ALTER TABLE "Category" ADD COLUMN "seoContent" TEXT;
ALTER TABLE "Category" ADD COLUMN "faq" JSONB;
ALTER TABLE "Category" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Category" ADD COLUMN "seoDescription" TEXT;

CREATE INDEX "Category_parentId_sortOrder_idx" ON "Category"("parentId", "sortOrder");
CREATE INDEX "Category_kind_isActive_idx" ON "Category"("kind", "isActive");

ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Product" ADD COLUMN "primaryShelfId" TEXT;
ALTER TABLE "Product" ADD COLUMN "subcategoryId" TEXT;
ALTER TABLE "Product" ADD COLUMN "craftStyle" "CraftStyle";

CREATE INDEX "Product_primaryShelfId_idx" ON "Product"("primaryShelfId");
CREATE INDEX "Product_subcategoryId_idx" ON "Product"("subcategoryId");

ALTER TABLE "Product" ADD CONSTRAINT "Product_primaryShelfId_fkey" FOREIGN KEY ("primaryShelfId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Theme" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "ThemeKind" NOT NULL DEFAULT 'FANDOM',
    "intro" TEXT,
    "seoContent" TEXT,
    "faq" JSONB,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isIndexable" BOOLEAN NOT NULL DEFAULT false,
    "showInNav" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Theme_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Theme_slug_key" ON "Theme"("slug");
CREATE INDEX "Theme_isActive_sortOrder_idx" ON "Theme"("isActive", "sortOrder");

CREATE TABLE "ThemeMedia" (
    "id" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "themeId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,

    CONSTRAINT "ThemeMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ThemeMedia_themeId_mediaId_key" ON "ThemeMedia"("themeId", "mediaId");
CREATE INDEX "ThemeMedia_themeId_sortOrder_idx" ON "ThemeMedia"("themeId", "sortOrder");

ALTER TABLE "ThemeMedia" ADD CONSTRAINT "ThemeMedia_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ThemeMedia" ADD CONSTRAINT "ThemeMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ThemeShelfLink" (
    "themeId" TEXT NOT NULL,
    "shelfId" TEXT NOT NULL,

    CONSTRAINT "ThemeShelfLink_pkey" PRIMARY KEY ("themeId","shelfId")
);

ALTER TABLE "ThemeShelfLink" ADD CONSTRAINT "ThemeShelfLink_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ThemeShelfLink" ADD CONSTRAINT "ThemeShelfLink_shelfId_fkey" FOREIGN KEY ("shelfId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "_ProductThemes" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ProductThemes_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "_ProductThemes_B_index" ON "_ProductThemes"("B");

ALTER TABLE "_ProductThemes" ADD CONSTRAINT "_ProductThemes_A_fkey" FOREIGN KEY ("A") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProductThemes" ADD CONSTRAINT "_ProductThemes_B_fkey" FOREIGN KEY ("B") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Collection" ADD COLUMN "isIndexable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Collection" ADD COLUMN "intro" TEXT;
ALTER TABLE "Collection" ADD COLUMN "seoContent" TEXT;
ALTER TABLE "Collection" ALTER COLUMN "shelfId" DROP NOT NULL;

CREATE TABLE "UrlRedirect" (
    "id" TEXT NOT NULL,
    "sourcePath" TEXT NOT NULL,
    "targetPath" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL DEFAULT 301,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UrlRedirect_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UrlRedirect_sourcePath_key" ON "UrlRedirect"("sourcePath");
