-- Extend categories with SEO metadata and scope slugs to siblings.
ALTER TABLE "Category"
ADD COLUMN "seoTitle" TEXT,
ADD COLUMN "seoDescription" TEXT;

DROP INDEX IF EXISTS "Category_slug_key";

CREATE UNIQUE INDEX "Category_parentId_slug_key"
ON "Category"("parentId", "slug");

-- PostgreSQL considers NULL values distinct in regular unique indexes, so root
-- categories need a partial index to enforce sibling uniqueness as well.
CREATE UNIQUE INDEX "Category_root_slug_key"
ON "Category"("slug")
WHERE "parentId" IS NULL;

CREATE INDEX "Category_slug_idx" ON "Category"("slug");

-- Products retain categoryId as their backward-compatible primary category.
-- ProductCategory enables any number of additional assignments.
CREATE TABLE "ProductCategory" (
  "productId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("productId", "categoryId")
);

CREATE INDEX "ProductCategory_categoryId_productId_idx"
ON "ProductCategory"("categoryId", "productId");

ALTER TABLE "ProductCategory"
ADD CONSTRAINT "ProductCategory_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductCategory"
ADD CONSTRAINT "ProductCategory_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "ProductCategory" ("productId", "categoryId")
SELECT "id", "categoryId"
FROM "Product"
WHERE "categoryId" IS NOT NULL
ON CONFLICT DO NOTHING;
