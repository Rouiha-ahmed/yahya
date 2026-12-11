ALTER TABLE "StoreSettings"
ALTER COLUMN "storeName" SET DEFAULT 'Glow';

UPDATE "StoreSettings"
SET
  "storeName" = 'Glow',
  "seoMetadata" = jsonb_set(
    COALESCE("seoMetadata", '{}'::jsonb),
    '{title}',
    '"Glow"'::jsonb,
    true
  ),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'default';

UPDATE "Brand"
SET "name" = 'Glow Essentials', "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'atlas-essentials' AND "name" = 'Atlas Essentials';
