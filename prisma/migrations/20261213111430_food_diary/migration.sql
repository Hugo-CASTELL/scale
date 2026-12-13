-- AlterTable
ALTER TABLE "WeightEntry" ADD COLUMN     "measuredAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Food" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "barcode" TEXT,
    "imageUrl" TEXT,
    "basis" TEXT NOT NULL,
    "servingSize" DOUBLE PRECISION,
    "servingLabel" TEXT,
    "kcal" DOUBLE PRECISION,
    "protein" DOUBLE PRECISION,
    "carbs" DOUBLE PRECISION,
    "fat" DOUBLE PRECISION,
    "fiber" DOUBLE PRECISION,
    "sugars" DOUBLE PRECISION,
    "saturatedFat" DOUBLE PRECISION,
    "sodium" DOUBLE PRECISION,
    "salt" DOUBLE PRECISION,
    "micros" JSONB,
    "source" TEXT NOT NULL,
    "sourceId" TEXT,
    "sourceUrl" TEXT,
    "sourceUpdatedAt" TIMESTAMP(3),
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" UUID,

    CONSTRAINT "Food_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodEntry" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "minute" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "foodId" UUID,
    "name" TEXT,
    "brand" TEXT,
    "imageUrl" TEXT,
    "basis" TEXT,
    "per100" JSONB,
    "quantity" DOUBLE PRECISION,
    "unit" TEXT,
    "amount" DOUBLE PRECISION,
    "servingSize" DOUBLE PRECISION,
    "kcal" DOUBLE PRECISION,
    "protein" DOUBLE PRECISION,
    "carbs" DOUBLE PRECISION,
    "fat" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Food_barcode_key" ON "Food"("barcode");

-- CreateIndex
CREATE INDEX "Food_name_idx" ON "Food"("name");

-- CreateIndex
CREATE INDEX "Food_brand_idx" ON "Food"("brand");

-- CreateIndex
CREATE UNIQUE INDEX "Food_source_sourceId_key" ON "Food"("source", "sourceId");

-- CreateIndex
CREATE INDEX "FoodEntry_userId_day_idx" ON "FoodEntry"("userId", "day");

-- CreateIndex
CREATE INDEX "FoodEntry_userId_createdAt_idx" ON "FoodEntry"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FoodEntry_userId_clientId_key" ON "FoodEntry"("userId", "clientId");

-- AddForeignKey
ALTER TABLE "Food" ADD CONSTRAINT "Food_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodEntry" ADD CONSTRAINT "FoodEntry_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food"("id") ON DELETE SET NULL ON UPDATE CASCADE;
