import type { IncomingMessage, ServerResponse } from "node:http";

import type { Options as PinoHttpOptions } from "pino-http";

import { resolveRequestId } from "../request-id";

/**
 * Anything matching these paths is replaced with "[redacted]" before it reaches the log.
 * Logs must never contain credentials, tokens or parent email addresses (docs/SECURITY.md §7).
 */
export const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
  "*.password",
  "*.newPassword",
  "*.currentPassword",
  "*.passwordHash",
  "*.token",
  "*.refreshToken",
  "*.accessToken",
  "*.email",
];

export interface LoggerSettings {
  level: string;
  pretty: boolean;
}

/** Builds pino-http options. Production logs go to stdout as JSON; dev logs are pretty-printed. */
export function buildPinoHttpOptions(settings: LoggerSettings): PinoHttpOptions {
  const options: PinoHttpOptions = {
    level: settings.level,
    genReqId: (req: IncomingMessage, res: ServerResponse) => resolveRequestId(req, res),
    redact: { paths: REDACT_PATHS, censor: "[redacted]" },
    serializers: {
      // Log the path only: query strings can carry tokens or identifiers.
      req: (req: { id: unknown; method: string; url: string; headers: unknown }) => ({
        id: req.id,
        method: req.method,
        url: req.url.split("?")[0],
        headers: req.headers,
      }),
      res: (res: { statusCode: number; headers?: unknown }) => ({
        statusCode: res.statusCode,
        headers: res.headers,
      }),
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  };

  if (settings.pretty) {
    options.transport = { target: "pino-pretty", options: { singleLine: true } };
  }
  return options;
}
