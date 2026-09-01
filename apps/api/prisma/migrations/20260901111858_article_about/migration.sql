-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "isAbout" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Article_isAbout_idx" ON "Article"("isAbout");
