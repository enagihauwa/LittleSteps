/** Valid environment for tests (NODE_ENV=test). Fake values only. */
export const TEST_ENV: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "4000",
  LOG_LEVEL: "silent",
  WEB_BASE_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@localhost:5442/littlesteps_test?schema=public",
  JWT_ACCESS_SECRET: "test-only-secret-value-that-is-long-enough-1234",
  COOKIE_SECURE: "false",
  // Raises every rate limit so a suite sending hundreds of requests from one address is not
  // throttled; the throttling tests set it back to "1".
  RATE_LIMIT_SCALE: "1000",
  MAIL_HOST: "localhost",
  MAIL_PORT: "1125",
  MAIL_FROM: "Test <test@littlesteps.local>",
};

/** A configuration that passes the stricter production checks. Fake values only. */
export const PRODUCTION_TEST_ENV: Record<string, string> = {
  ...TEST_ENV,
  NODE_ENV: "production",
  WEB_BASE_URL: "https://app.example.org",
  DATABASE_URL: "postgresql://app:s3cure-Pr0d-value@db.internal:5432/ls?sslmode=require",
  JWT_ACCESS_SECRET: "q8Zr2vVbX1nKp7TtYw4LfGhJd9SaUeMc3RoNxIiBkAyP",
  COOKIE_SECURE: "true",
  RATE_LIMIT_SCALE: "1",
};
