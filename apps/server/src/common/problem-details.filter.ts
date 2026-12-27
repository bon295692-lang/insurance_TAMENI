import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import { randomUUID } from "node:crypto";

type ErrorPayload = {
  code?: string;
  message?: string;
  details?: unknown;
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest<{ id?: string; headers?: Record<string, string | string[] | undefined> }>();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;

    let code = status === HttpStatus.INTERNAL_SERVER_ERROR ? "INTERNAL_ERROR" : "REQUEST_ERROR";
    let message = status === HttpStatus.INTERNAL_SERVER_ERROR ? "حدث خطأ غير متوقع" : "تعذر تنفيذ الطلب";
    let details: unknown;

    if (typeof payload === "string") {
      message = payload;
    } else if (payload && typeof payload === "object") {
      const candidate = payload as ErrorPayload;
      if (candidate.code) code = candidate.code;
      if (candidate.message) message = candidate.message;
      if (candidate.details !== undefined) details = candidate.details;
    }

    const headerRequestId = request?.headers?.["x-request-id"];
    const requestId =
      request?.id ??
      (typeof headerRequestId === "string" ? headerRequestId : undefined) ??
      randomUUID();

    if (request?.id && response?.header) {
      response.header("x-request-id", request.id);
    }

    response.status(status).send({
      error: {
        code,
        message,
        requestId,
        ...(details !== undefined ? { details } : {})
      }
    });
  }
}
