import { Injectable, PayloadTooLargeException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { FormSubmissionInput } from "@insurance/contracts";
import { PrismaService } from "../prisma/prisma.service";
import { MAX_FORM_DATA_BYTES, redactFormData } from "./redaction";

@Injectable()
export class FormsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: FormSubmissionInput, visitorId: string) {
    const serialized = JSON.stringify(input.formData);
    if (Buffer.byteLength(serialized, "utf8") > MAX_FORM_DATA_BYTES) {
      throw new PayloadTooLargeException({
        code: "FORM_TOO_LARGE",
        message: "حجم بيانات النموذج أكبر من الحد المسموح"
      });
    }

    const formType = input.formType.trim().toLowerCase();
    const step = input.step?.trim() || null;
    const clientFormId = input.formId?.trim() || null;
    const { formData, redactedFields } = redactFormData(input.formData);

    if (clientFormId) {
      const existing = await this.prisma.formSubmission.findUnique({
        where: { visitorId_clientFormId: { visitorId, clientFormId } }
      });
      if (existing) return this.toResponse(existing);
    }

    await this.prisma.visitor.upsert({
      where: { id: visitorId },
      create: { id: visitorId, lastSeenAt: new Date() },
      update: { lastSeenAt: new Date() }
    });

    try {
      const created = await this.prisma.formSubmission.create({
        data: {
          visitorId,
          formType,
          step,
          formData: formData as Prisma.InputJsonValue,
          redactedFields: redactedFields as Prisma.InputJsonValue,
          source: "client",
          event: input.event?.trim() || null,
          clientFormId,
          clientUuid: input.clientUuid?.trim() || null,
          submittedAt: input.submittedAt ? new Date(input.submittedAt) : null
        }
      });
      return this.toResponse(created);
    } catch (error) {
      if (
        clientFormId &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const existing = await this.prisma.formSubmission.findUnique({
          where: { visitorId_clientFormId: { visitorId, clientFormId } }
        });
        if (existing) return this.toResponse(existing);
      }
      throw error;
    }
  }

  private toResponse(row: {
    id: string;
    visitorId: string;
    formType: string;
    step: string | null;
    createdAt: Date;
    submittedAt: Date | null;
    redactedFields: Prisma.JsonValue | null;
  }) {
    return {
      formSubmission: {
        id: row.id,
        visitorId: row.visitorId,
        formType: row.formType,
        step: row.step,
        createdAt: row.createdAt.toISOString(),
        submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
        redactedFields: Array.isArray(row.redactedFields)
          ? row.redactedFields.filter((item): item is string => typeof item === "string")
          : []
      }
    };
  }
}
