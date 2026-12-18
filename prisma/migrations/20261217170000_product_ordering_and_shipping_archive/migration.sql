-- Add the storefront order without replacing or deleting existing products.
ALTER TABLE "Product" ADD COLUMN "sortOrder" INTEGER;

-- Preserve the previous storefront default (newest first) as the initial order.
WITH ranked_products AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (ORDER BY "createdAt" DESC, "id" ASC) - 1 AS "position"
  FROM "Product"
)
UPDATE "Product" AS product
SET "sortOrder" = ranked_products."position"
FROM ranked_products
WHERE product."id" = ranked_products."id";

ALTER TABLE "Product" ALTER COLUMN "sortOrder" SET NOT NULL;

-- A unique position makes duplicate manual positions impossible at rest.
CREATE UNIQUE INDEX "Product_sortOrder_key" ON "Product"("sortOrder");
CREATE INDEX "Product_status_sortOrder_idx" ON "Product"("status", "sortOrder");

-- Historical shipping zones are retained when an order already references the city snapshot.
ALTER TABLE "ShippingZone" ADD COLUMN "archivedAt" TIMESTAMP(3);
