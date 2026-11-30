import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Writable } from "node:stream";

import pino from "pino";
import pinoHttp from "pino-http";

import { buildPinoHttpOptions, REDACT_PATHS } from "./logger.config";

function captureStream(): { stream: Writable; lines: () => Record<string, unknown>[] } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(String(chunk));
      cb();
    },
  });
  return {
    stream,
    lines: () =>
      chunks
        .join("")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Record<string, unknown>),
  };
}

describe("logger configuration", () => {
  async function requestWithLogging(
    path: string,
    headers: Record<string, string>,
    statusCode = 200,
  ): Promise<Record<string, unknown>[]> {
    const { stream, lines } = captureStream();
    const logger = pinoHttp(buildPinoHttpOptions({ level: "info", pretty: false }), stream);

    const server = createServer((req, res) => {
      logger(req, res);
      res.setHeader("Set-Cookie", "ls_rt=super-secret-refresh; HttpOnly");
      res.statusCode = statusCode;
      res.end("{}");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    try {
      await fetch(`http://127.0.0.1:${port}${path}`, { headers });
      await new Promise((resolve) => setTimeout(resolve, 50)); // let pino-http flush on 'finish'
      return lines();
    } finally {
      // Each call owns its server, so nothing is left open between calls or tests.
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }

  // Privacy review (TKT-081): the owner chose to keep nothing that identifies a family or device.
  it("keeps only the action, the path with ids blanked, the result, the time and a request id", async () => {
    const child = "7c1b0c4e-2f6a-4d0b-9a55-0b9d3f1e2a10";
    const lines = await requestWithLogging(
      `/api/v1/children/${child}/attempts/${child.toUpperCase()}/complete?x=1`,
      {
        "User-Agent": "Zorblax tablet",
        "Accept-Language": "yo-NG",
        "X-Forwarded-For": "203.0.113.77",
        Referer: "http://localhost/children?note=private",
      },
    );
    const raw = JSON.stringify(lines);

    expect(lines[0]?.req).toEqual({
      id: expect.any(String),
      method: "GET",
      url: "/api/v1/children/:id/attempts/:id/complete",
    });
    expect(lines[0]?.res).toEqual({ statusCode: 200 });
    expect(lines[0]).toHaveProperty("responseTime");
    for (const secret of [
      child,
      child.toUpperCase(),
      "Zorblax",
      "yo-NG",
      "203.0.113.77",
      "private",
    ]) {
      expect(raw).not.toContain(secret);
    }
  });

  it("never writes credentials from request or response headers", async () => {
    const lines = await requestWithLogging("/api/v1/me", {
      Authorization: "Bearer top-secret-token",
      Cookie: "ls_at=secret-access; ls_rt=secret-refresh",
    });
    const raw = JSON.stringify(lines);

    expect(lines).toHaveLength(1);
    expect(raw).not.toContain("top-secret-token");
    expect(raw).not.toContain("secret-access");
    expect(raw).not.toContain("secret-refresh");
    expect(raw).not.toContain("super-secret-refresh");
  });

  it("logs the path without its query string", async () => {
    const lines = await requestWithLogging("/api/v1/thing?token=abc123&email=a@b.co", {});
    const raw = JSON.stringify(lines);

    expect((lines[0]?.req as { url: string }).url).toBe("/api/v1/thing");
    expect(raw).not.toContain("abc123");
    expect(raw).not.toContain("a@b.co");
  });

  it("includes a request id and uses warn/error levels for 4xx/5xx", async () => {
    const ok = await requestWithLogging("/x", {});
    expect(typeof (ok[0]?.req as { id: string }).id).toBe("string");
    expect(ok[0]?.level).toBe(30); // info

    const bad = await requestWithLogging("/x", {}, 404);
    expect(bad[0]?.level).toBe(40); // warn

    const boom = await requestWithLogging("/x", {}, 500);
    expect(boom[0]?.level).toBe(50); // error
  });

  it("redacts sensitive fields in application log objects", () => {
    const { stream, lines } = captureStream();
    const logger = pino({ redact: { paths: REDACT_PATHS, censor: "[redacted]" } }, stream);

    logger.info(
      {
        user: {
          email: "parent@example.com",
          password: "hunter2",
          newPassword: "hunter3",
          token: "abc",
          attempts: 3,
        },
      },
      "created",
    );
    const raw = JSON.stringify(lines());

    expect(raw).not.toContain("parent@example.com");
    expect(raw).not.toContain("hunter2");
    expect(raw).not.toContain("hunter3");
    expect(raw).toContain('"attempts":3'); // non-sensitive fields are kept
  });
});

describe("logger configuration: request bodies", () => {
  it("never logs the request body, so a registration password cannot reach the logs", async () => {
    const { stream, lines } = captureStream();
    const logger = pinoHttp(buildPinoHttpOptions({ level: "info", pretty: false }), stream);
    const server = createServer((req, res) => {
      logger(req, res);
      req.resume(); // read (and ignore) the body
      req.on("end", () => {
        res.statusCode = 201;
        res.end("{}");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    try {
      await fetch(`http://127.0.0.1:${port}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-LS-Client": "web" },
        body: JSON.stringify({
          email: "parent@example.com",
          password: "hunter2-super-secret",
          displayName: "Ada",
        }),
      });
      await new Promise((resolve) => setTimeout(resolve, 50));
      const raw = JSON.stringify(lines());

      expect(lines()).toHaveLength(1);
      expect(raw).not.toContain("hunter2-super-secret");
      expect(raw).not.toContain("parent@example.com");
      expect(raw).not.toContain('"password"');
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
