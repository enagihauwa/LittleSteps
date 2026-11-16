import { z } from "zod";

/**
 * Environment variables the API needs, validated once at boot.
 * Documented in apps/api/.env.example. Secrets come from the environment only.
 */

const PLACEHOLDER_PATTERN = /change[_-]?me|example|placeholder|dev[_-]only/i;
const MIN_SECRET_LENGTH = 32;

const baseSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4800),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  WEB_BASE_URL: z.url(),

  DATABASE_URL: z
    .string()
    .min(1)
    .refine((v) => /^postgres(ql)?:\/\//.test(v), "must be a postgresql:// URL"),
  TEST_DATABASE_URL: z.string().optional(),

  JWT_ACCESS_SECRET: z
    .string()
    .min(MIN_SECRET_LENGTH, `must be at least ${MIN_SECRET_LENGTH} characters`),
  COOKIE_SECURE: z.stringbool().default(false),

  /** Multiplies every rate limit. 1 in real use; test suites raise it. Must be 1 in production. */
  RATE_LIMIT_SCALE: z.coerce.number().min(1).max(10_000).default(1),
  /**
   * How many reverse proxies that ADD the client's address to X-Forwarded-For sit in front of the
   * API (0 = none: use the connection's address, and ignore the header).
   * The Next.js rewrite does NOT add it (checked in TKT-024: it passes the client's own header
   * through), so with only Next in front this must stay 0; a larger number would let any client
   * dodge the per-IP limits by faking the header. Use 1 only when a platform proxy that appends
   * the real address (and a deployment that does not let clients reach the API directly) is
   * in front of the API. See docs/SECURITY.md.
   */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),

  MAIL_HOST: z.string().min(1),
  MAIL_PORT: z.coerce.number().int().min(1).max(65535),
  MAIL_FROM: z.string().min(3),
  /** SMTP login and TLS, only for a real mail server (Mailpit needs none). Both or neither. */
  MAIL_USER: z.string().min(1).optional(),
  MAIL_PASSWORD: z.string().min(1).optional(),
  MAIL_SECURE: z.stringbool().default(false),

  SEED_DEMO_PASSWORD: z.string().optional(),
});

export const envSchema = baseSchema.superRefine((env, ctx) => {
  const issue = (path: string, message: string) =>
    ctx.addIssue({ code: "custom", path: [path], message });

  // Applies everywhere: a login without a password (or the reverse) is always a mistake.
  if (Boolean(env.MAIL_USER) !== Boolean(env.MAIL_PASSWORD)) {
    issue("MAIL_USER", "MAIL_USER and MAIL_PASSWORD must be set together");
  }

  if (env.NODE_ENV !== "production") return;

  if (PLACEHOLDER_PATTERN.test(env.JWT_ACCESS_SECRET)) {
    issue("JWT_ACCESS_SECRET", "placeholder secret is not allowed in production");
  }
  if (PLACEHOLDER_PATTERN.test(env.DATABASE_URL)) {
    issue("DATABASE_URL", "development credentials are not allowed in production");
  }
  if (env.RATE_LIMIT_SCALE !== 1) {
    issue("RATE_LIMIT_SCALE", "must be 1 in production");
  }
  if (!env.COOKIE_SECURE) {
    issue("COOKIE_SECURE", "must be true in production");
  }
  if (!env.WEB_BASE_URL.startsWith("https://")) {
    issue("WEB_BASE_URL", "must use https in production");
  }
  if (env.SEED_DEMO_PASSWORD) {
    issue("SEED_DEMO_PASSWORD", "demo account seeding must not be configured in production");
  }
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates raw environment values. Throws one readable error listing every problem.
 * Values themselves are never included in the message (they may be secrets).
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;

  const lines = result.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
}
