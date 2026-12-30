-- CreateTable
CREATE TABLE "FormSubmission" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "formType" TEXT NOT NULL,
    "step" TEXT,
    "formData" JSONB NOT NULL,
    "redactedFields" JSONB,
    "source" TEXT NOT NULL DEFAULT 'client',
    "event" TEXT,
    "clientFormId" TEXT,
    "clientUuid" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FormSubmission_visitorId_clientFormId_key" ON "FormSubmission"("visitorId", "clientFormId");

-- CreateIndex
CREATE INDEX "FormSubmission_visitorId_idx" ON "FormSubmission"("visitorId");

-- CreateIndex
CREATE INDEX "FormSubmission_clientUuid_idx" ON "FormSubmission"("clientUuid");

-- CreateIndex
CREATE INDEX "FormSubmission_formType_idx" ON "FormSubmission"("formType");

-- CreateIndex
CREATE INDEX "FormSubmission_createdAt_idx" ON "FormSubmission"("createdAt");

-- AddForeignKey
ALTER TABLE "FormSubmission" ADD CONSTRAINT "FormSubmission_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "Visitor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
