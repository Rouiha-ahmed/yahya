-- CreateEnum
CREATE TYPE "PixelPlatform" AS ENUM ('FACEBOOK', 'TIKTOK');

-- CreateTable
CREATE TABLE "TrackingPixel" (
    "id" TEXT NOT NULL,
    "platform" "PixelPlatform" NOT NULL,
    "pixelId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackingPixel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TrackingPixel_platform_pixelId_key" ON "TrackingPixel"("platform", "pixelId");

-- CreateIndex
CREATE INDEX "TrackingPixel_platform_isActive_idx" ON "TrackingPixel"("platform", "isActive");
