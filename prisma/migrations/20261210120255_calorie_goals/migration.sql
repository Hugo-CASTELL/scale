-- CreateTable
CREATE TABLE "CalorieGoal" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kcal" INTEGER NOT NULL,
    "maintenance" INTEGER NOT NULL,
    "bmr" INTEGER NOT NULL,
    "goalPreset" TEXT NOT NULL,
    "ratePct" DOUBLE PRECISION NOT NULL,
    "mode" TEXT NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "inputs" JSONB NOT NULL,
    "pinnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replacedAt" TIMESTAMP(3),

    CONSTRAINT "CalorieGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalorieGoal_userId_pinnedAt_idx" ON "CalorieGoal"("userId", "pinnedAt");

-- AddForeignKey
ALTER TABLE "CalorieGoal" ADD CONSTRAINT "CalorieGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
