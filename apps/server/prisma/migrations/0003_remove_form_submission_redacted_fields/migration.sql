-- Remove redaction metadata column after removing server-side recursive redaction.
ALTER TABLE "FormSubmission" DROP COLUMN "redactedFields";
