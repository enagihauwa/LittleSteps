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

const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** The path without its query string and with every id replaced by ":id". */
export function loggablePath(url: string): string {
  return (url.split("?")[0] ?? "").replace(ID, ":id");
}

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
    // A request is logged as what was done and how it went, and nothing about who did it
    // (TKT-081, the owner's decision): no headers, so no device, language, referrer or client
    // address; no query string; and ids in the path are blanked, so no child can be picked out.
    serializers: {
      req: (req: { id: unknown; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        url: loggablePath(req.url),
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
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
