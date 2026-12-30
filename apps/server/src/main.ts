import "reflect-metadata";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { ProblemDetailsFilter } from "./common/problem-details.filter";
import { env } from "./config/env";
import { AppModule } from "./app.module";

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
    allowedHeaders: ["content-type", "x-csrf-token", "idempotency-key", "x-request-id"]
  });

  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();

  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
