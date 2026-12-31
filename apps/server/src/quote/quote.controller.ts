import { Body, Controller, Post, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { QuoteRequestInputSchema, type QuoteRequestInput } from "@insurance/contracts";
import { Prisma, QuoteRequestStatus } from "@prisma/client";
import { CsrfGuard } from "../session/csrf.guard";
import { ZodValidationPipe } from "../common/zod-validation.pipe";
import { PrismaService } from "../prisma/prisma.service";

type VisitorRequest = FastifyRequest & {
  visitorSession?: { visitorId: string };
};

@Controller("quote-requests")
export class QuoteController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @UseGuards(CsrfGuard)
  async create(
    @Body(new ZodValidationPipe(QuoteRequestInputSchema)) input: QuoteRequestInput,
    @Req() request: VisitorRequest
  ) {
    const visitorId = request.visitorSession?.visitorId;
    if (!visitorId) {
      throw new UnauthorizedException({ code: "SESSION_REQUIRED", message: "جلسة الزائر مطلوبة" });
    }

    const quoteRequest = await this.prisma.quoteRequest.create({
      data: {
        visitorId,
        productType: input.productType,
        inputJson: input as unknown as Prisma.InputJsonValue,
        status: QuoteRequestStatus.NEW
      }
    });

    return {
      quoteRequest: {
        id: quoteRequest.id,
        productType: quoteRequest.productType,
        status: quoteRequest.status.toLowerCase(),
        createdAt: quoteRequest.createdAt.toISOString()
      }
    };
  }
}
