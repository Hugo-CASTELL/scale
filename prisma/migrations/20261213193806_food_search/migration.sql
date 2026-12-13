-- Trigram indexes for partial, multilingual name search (part of PostgreSQL's contrib modules).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- DropIndex
DROP INDEX "Food_brand_idx";

-- DropIndex
DROP INDEX "Food_name_idx";

-- AlterTable
ALTER TABLE "Food" ADD COLUMN     "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "completeness" DOUBLE PRECISION,
ADD COLUMN     "ingredients" JSONB,
ADD COLUMN     "lang" TEXT,
ADD COLUMN     "novaGroup" INTEGER,
ADD COLUMN     "nutrientCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "nutriscore" TEXT,
ADD COLUMN     "packageLabel" TEXT,
ADD COLUMN     "pendingRunId" UUID,
ADD COLUMN     "popularity" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "retiredAt" TIMESTAMP(3),
ADD COLUMN     "sourceRevision" INTEGER,
ADD COLUMN     "syncRunId" UUID,
ADD COLUMN     "syncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "FoodName" (
    "foodId" UUID NOT NULL,
    "lang" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "norm" TEXT NOT NULL,
    "search" TEXT NOT NULL,

    CONSTRAINT "FoodName_pkey" PRIMARY KEY ("foodId","lang")
);

-- CreateTable
CREATE TABLE "FoodCategoryName" (
    "tag" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "norm" TEXT NOT NULL,

    CONSTRAINT "FoodCategoryName_pkey" PRIMARY KEY ("tag","lang")
);

-- CreateTable
CREATE TABLE "FoodSyncRun" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceTime" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "checkpoint" INTEGER NOT NULL DEFAULT 0,
    "added" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "retired" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "heartbeatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "FoodSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FoodName_search_idx" ON "FoodName" USING GIN ("search" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "FoodName_norm_idx" ON "FoodName"("norm");

-- CreateIndex
CREATE INDEX "Food_popularity_idx" ON "Food"("popularity");

-- CreateIndex
CREATE INDEX "FoodCategoryName_norm_idx" ON "FoodCategoryName"("norm");

-- CreateIndex
CREATE INDEX "FoodSyncRun_kind_status_startedAt_idx" ON "FoodSyncRun"("kind", "status", "startedAt");

-- CreateIndex
CREATE INDEX "Food_categories_idx" ON "Food" USING GIN ("categories");

-- CreateIndex
CREATE INDEX "Food_pendingRunId_idx" ON "Food"("pendingRunId");

-- CreateIndex
CREATE INDEX "Food_syncRunId_idx" ON "Food"("syncRunId");

-- AddForeignKey
ALTER TABLE "FoodName" ADD CONSTRAINT "FoodName_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Make the foods imported so far searchable at once (lowercased; the next sync normalizes them fully).
INSERT INTO "FoodName" ("foodId", "lang", "name", "norm", "search")
SELECT "id", 'und', "name", lower("name"), lower("name" || ' ' || coalesce("brand", ''))
FROM "Food";
