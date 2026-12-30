import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { FormSubmissionInputSchema, type FormSubmissionInput } from "@insurance/contracts";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { CsrfGuard } from "../session/csrf.guard";
import { FormsService } from "./forms.service";

type VisitorRequest = FastifyRequest & {
  visitorSession?: { visitorId: string };
};

@Controller("form-submissions")
export class FormsController {
  constructor(private readonly forms: FormsService) {}

  @Post()
  @UseGuards(CsrfGuard)
  async create(
    @Body(new ZodValidationPipe(FormSubmissionInputSchema)) input: FormSubmissionInput,
    @Req() request: VisitorRequest
  ) {
    const visitorId = request.visitorSession?.visitorId;
    if (!visitorId) {
      throw new Error("Visitor session was not attached by CsrfGuard");
    }
    return this.forms.create(input, visitorId);
  }
}
