-- Add the manual damaged-stock movement without replacing existing movement types.
ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'DAMAGE';

-- Preserve existing movement history. Historical before/after values remain unknown;
-- every new movement writes both values transactionally.
ALTER TABLE "InventoryMovement"
  ADD COLUMN "quantityBefore" INTEGER,
  ADD COLUMN "quantityAfter" INTEGER,
  ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "InventoryMovement_idempotencyKey_key"
  ON "InventoryMovement"("idempotencyKey");
CREATE INDEX "InventoryMovement_createdById_createdAt_idx"
  ON "InventoryMovement"("createdById", "createdAt");

-- The legacy scalar was not constrained. Null only invalid legacy references before
-- adding the optional actor relation; valid administrator references are preserved.
UPDATE "InventoryMovement" AS movement
SET "createdById" = NULL
WHERE "createdById" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "User" AS actor WHERE actor."id" = movement."createdById"
  );

ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT "InventoryMovement_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- One persistent alert per stock target/status prevents notification spam.
ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");
