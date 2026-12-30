-- Raw-data parity migration.
-- Existing message rows are preserved verbatim; remove the legacy redaction flag column.
ALTER TABLE "Message" DROP COLUMN IF EXISTS "redacted";
