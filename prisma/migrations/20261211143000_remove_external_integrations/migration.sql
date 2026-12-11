-- Remove the retired external-integration queue without touching commerce data.
DROP TABLE IF EXISTS "SyncLog";
DROP TABLE IF EXISTS "SyncJob";
DROP TABLE IF EXISTS "Integration";

DROP TYPE IF EXISTS "SyncAction";
DROP TYPE IF EXISTS "SyncJobStatus";
DROP TYPE IF EXISTS "IntegrationProvider";

DELETE FROM "Permission" WHERE "key" = 'integrations.manage';
