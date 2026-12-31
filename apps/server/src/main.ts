import "reflect-metadata";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { RequestMethod } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { ProblemDetailsFilter } from "./common/problem-details.filter";
import { env } from "./config/env";
import { AppModule } from "./app.module";
import { AdminService } from "./admin/admin.service";
import { PrismaService } from "./prisma/prisma.service";
import { attachSocketGateway } from "./realtime/socket.gateway";
import { SessionService } from "./session/session.service";

async function bootstrap(): Promise<void> {
  const adapter = new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 10 * 1024 * 1024,
    logger: {
      level: env.LOG_LEVEL,
      redact: ["req.headers.cookie", "req.headers.authorization", "res.headers['set-cookie']"]
    }
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter);

  await app.register(cookie, {
    secret: env.COOKIE_SECRET
  });
  await app.register(helmet, {
    contentSecurityPolicy: false
  });
  await app.register(cors, {
    origin: [env.CLIENT_URL, env.ADMIN_URL],
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type", "authorization", "x-csrf-token", "idempotency-key", "x-request-id"]
  });

  // Reference-compatible `/api/admin/*` aliases are registered without the
  // versioned prefix so the decompiled admin bundle contracts remain callable.
  const adminCompatRoutes = [
    "api/admin/login",
    "api/admin/logout",
    "api/admin/verify-session",
    "api/admin/form-submissions",
    "api/admin/search-forms",
    "api/admin/admins",
    "api/admin/admins/:username",
    "api/admin/sessions",
    "api/admin/sessions/:id",
    "api/admin/change-password",
    "api/admin/export-cards",
    "api/admin/export-data-csv",
    "api/admin/import-data-csv",
    "api/admin/settings/:key"
  ];
  app.setGlobalPrefix("api/v1", {
    exclude: adminCompatRoutes.map((path) => ({
      path,
      method: RequestMethod.ALL
    }))
  });
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();

  const fastifyInstance = app.getHttpAdapter().getInstance();
  attachSocketGateway(
    fastifyInstance.server,
    app.get(AdminService),
    app.get(PrismaService),
    app.get(SessionService)
  );

  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
