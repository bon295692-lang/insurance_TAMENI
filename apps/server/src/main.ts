import "reflect-metadata";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { RequestMethod } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { ProblemDetailsFilter } from "./common/problem-details.filter";
import { isVisitorGeoExemptPath } from "./common/geo-policy";
import { configuredOrigins } from "./common/public-origins";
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
    origin: configuredOrigins(),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
    exposedHeaders: ["X-Api-Session-Token"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "cf-turnstile-response",
      "CF-Turnstile-Token",
      "X-Turnstile-Token",
      "X-Recaptcha-Token",
      "g-recaptcha-response",
      "X-It-Cmetkk",
      "X-Signature",
      "X-CSRF-Token",
      "X-User-UUID",
      "X-Form-Nonce",
      "Cookie",
      "Accept",
      "X-Cf-Ax",
      "X-Cf-Nx",
      "X-Landing-Source",
      "X-Nav-Ref",
      "X-Api-Session-Token",
      "x-edge-fx-k",
      "x-edge-fx-e",
      "x-edge-fx-s",
      "X-Lab-Session-Id",
      "X-Client-UUID",
      "X-Client-Country",
      "X-Client-Country-Code",
      "X-Client-City",
      "X-Client-Region",
      "Idempotency-Key",
      "X-Request-Id"
    ]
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
  const rootCompatRoutes = [
    "breinit",
    "api/user/init",
    "api/health",
    "api/chat/enabled",
    "api/iam",
    "api/vicinfomain/captcha",
    "api/vicinfomain/createRequest"
  ];
  app.setGlobalPrefix("api/v1", {
    exclude: [...adminCompatRoutes, ...rootCompatRoutes].map((path) => ({
      path,
      method: RequestMethod.ALL
    }))
  });
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();

  const fastifyInstance = app.getHttpAdapter().getInstance();
  const prisma = app.get(PrismaService);
  const GEO_MESSAGE = "This service is only available from allowed regions.";
  const defaultAllowedCountries = ["SA"];
  const headerCountry = (request: { headers: Record<string, unknown> }): string => {
    const candidates = ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"];
    for (const name of candidates) {
      const raw = request.headers[name];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (typeof value === "string" && value.trim()) {
        const normalized = value.trim().toUpperCase();
        if (/^[A-Z0-9]{2,3}$/.test(normalized)) return normalized;
      }
    }
    // Local health checks and direct backend calls have no CDN geolocation
    // header; treat them as originating from the primary allowed region.
    return "SA";
  };
  const normalizeCountries = (value: unknown): string[] => {
    let candidate: unknown = value;
    if (typeof candidate === "string") {
      const rawText = candidate;
      try {
        candidate = JSON.parse(rawText);
      } catch {
        candidate = rawText.split(",");
      }
    }
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const record = candidate as Record<string, unknown>;
      candidate = record.countries ?? record.allowedCountries ?? record.allowed_country_codes ?? [];
    }
    if (!Array.isArray(candidate)) return [];
    return candidate
      .map((item) => String(item ?? "").trim().toUpperCase())
      .filter((item) => /^[A-Z]{2,3}$/.test(item));
  };
  fastifyInstance.addHook("onRequest", async (request, reply) => {
    if (request.method === "OPTIONS") return;
    const pathname = String(request.url || "").split("?")[0] || "";
    if (isVisitorGeoExemptPath(pathname)) {
      return;
    }
    let allowedCountries = defaultAllowedCountries;
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "allowedCountries" } });
      if (row) allowedCountries = normalizeCountries(row.value);
      else allowedCountries = defaultAllowedCountries;
    } catch {
      allowedCountries = defaultAllowedCountries;
    }
    const country = headerCountry(request);
    if (allowedCountries.length > 0 && !allowedCountries.includes(country)) {
      reply
        .code(403)
        .header("content-type", "application/json; charset=utf-8")
        .header("cache-control", "no-store")
        .send(JSON.stringify({ error: "geo_not_allowed", message: GEO_MESSAGE, country }));
      return reply;
    }
  });
  attachSocketGateway(
    fastifyInstance.server,
    app.get(AdminService),
    prisma,
    app.get(SessionService)
  );

  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
