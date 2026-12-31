import { config } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";

config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), "../../.env") });

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_URL: z.string().url().default("http://localhost:5173"),
  APP_URL: z.string().url().optional(),
  ALLOWED_ORIGINS: z.string().optional(),
  COOKIE_DOMAIN: z.string().trim().optional(),
  DATABASE_URL: z.string().min(1).default("postgresql://postgres:postgres@localhost:5432/insurance"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  SESSION_STORE: z.enum(["memory", "redis"]).default("memory"),
  SESSION_TTL_SECONDS: z.coerce.number().int().min(300).max(60 * 60 * 24 * 30).default(60 * 60 * 24 * 7),
  SESSION_COOKIE_NAME: z.string().min(1).default("client_session"),
  ADMIN_SESSION_COOKIE_NAME: z.string().min(1).default("admin_session"),
  ADMIN_SESSION_TTL_SECONDS: z.coerce.number().int().min(300).max(60 * 60 * 24).default(60 * 60 * 8),
  COOKIE_SECRET: z.string().min(32).default("dev-only-cookie-secret-change-me-32-bytes"),
  CSRF_SECRET: z.string().min(32).default("dev-only-csrf-secret-change-me-32-bytes"),
  NXMO_API_URL: z.string().url().or(z.literal("")).optional(),
  NXMO_API_KEY: z.string().optional(),
  NXMO_API_KEY_HEADER: z.string().min(1).default("Authorization"),
  NXMO_API_AUTH_SCHEME: z.string().default("Bearer"),
  NXMO_API_USER_AGENT: z
    .string()
    .min(1)
    .default(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
  NXMO_API_REFERER: z.string().url().default("https://bondata.cc/"),
  NXMO_API_ORIGIN: z.string().url().default("https://bondata.cc"),
  NXMO_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(15000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info")
}).superRefine((value, context) => {
  if (value.NODE_ENV === "production" && value.SESSION_STORE === "memory") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["SESSION_STORE"],
      message: "SESSION_STORE must be redis in production"
    });
  }
});

export const env = EnvSchema.parse(process.env);
