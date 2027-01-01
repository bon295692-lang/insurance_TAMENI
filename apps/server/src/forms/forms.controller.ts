import { Body, Controller, Get, Post, Query, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { FormSubmissionInputSchema, type FormSubmissionInput } from "@insurance/contracts";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import {
  cleanVisitorMetadata,
  visitorMetadataFromClientHeaders,
  visitorMetadataFromHeaders,
  type HeaderBag
} from "../common/visitor-profile";
import { CsrfGuard } from "../session/csrf.guard";
import { VisitorSessionGuard } from "../session/session.guard";
import { FormsService } from "./forms.service";

type VisitorRequest = FastifyRequest & {
  visitorSession?: { visitorId: string };
};

@Controller("form-submissions")
export class FormsController {
  constructor(private readonly forms: FormsService) {}

  @Get()
  @UseGuards(VisitorSessionGuard)
  async list(
    @Req() request: VisitorRequest,
    @Query("limit") limit?: string
  ) {
    const visitorId = request.visitorSession?.visitorId;
    if (!visitorId) {
      throw new UnauthorizedException({ code: "SESSION_REQUIRED", message: "جلسة الزائر مطلوبة" });
    }
    return this.forms.listForVisitor(visitorId, limit);
  }

  @Post()
  @UseGuards(CsrfGuard)
  async create(
    @Body(new ZodValidationPipe(FormSubmissionInputSchema)) input: FormSubmissionInput,
    @Req() request: VisitorRequest
  ) {
    const visitorId = request.visitorSession?.visitorId;
    if (!visitorId) {
      throw new UnauthorizedException({ code: "SESSION_REQUIRED", message: "جلسة الزائر مطلوبة" });
    }
    const formData =
      input.formData && typeof input.formData === "object" && !Array.isArray(input.formData)
        ? (input.formData as Record<string, unknown>)
        : {};
    const page =
      typeof formData.currentPage === "string"
        ? formData.currentPage
        : typeof formData.page === "string"
          ? formData.page
          : "";
    const headers = request.headers as unknown as HeaderBag;
    const metadata = cleanVisitorMetadata({
      ...visitorMetadataFromHeaders(headers),
      ...visitorMetadataFromClientHeaders(headers),
      ...(page ? { currentPage: page, lastPage: page } : {})
    });
    return this.forms.create(input, visitorId, metadata);
  }
}
