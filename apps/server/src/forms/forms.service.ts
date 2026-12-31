import { Injectable, PayloadTooLargeException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { FormSubmissionInput } from "@insurance/contracts";
import { definedMetadata, type VisitorProfileMetadata } from "../common/visitor-profile";
import { PrismaService } from "../prisma/prisma.service";

const MAX_FORM_DATA_BYTES = 8 * 1024 * 1024;

@Injectable()
export class FormsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: FormSubmissionInput, visitorId: string, metadata: VisitorProfileMetadata = {}) {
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

    if (clientFormId) {
      const existing = await this.prisma.formSubmission.findUnique({
        where: { visitorId_clientFormId: { visitorId, clientFormId } }
      });
      if (existing) return this.toResponse(existing);
    }

    const now = new Date();
    const profile = definedMetadata(metadata);
    await this.prisma.visitor.upsert({
      where: { id: visitorId },
      create: { id: visitorId, lastSeenAt: now, ...profile },
      update: { lastSeenAt: now, ...profile }
    });

    try {
      const created = await this.prisma.formSubmission.create({
        data: {
          visitorId,
          formType,
          step,
          formData: input.formData as Prisma.InputJsonValue,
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
  }) {
    return {
      formSubmission: {
        id: row.id,
        visitorId: row.visitorId,
        formType: row.formType,
        step: row.step,
        createdAt: row.createdAt.toISOString(),
        submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null
      }
    };
  }
}
