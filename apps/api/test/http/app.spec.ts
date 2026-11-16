import { Body, Controller, Get, HttpException, Post } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { Throttle } from "@nestjs/throttler";
import { IsString, Length } from "class-validator";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { Public } from "../../src/auth/public.decorator";
import { ReadinessService } from "../../src/health/readiness.service";
import { PrismaService } from "../../src/prisma/prisma.service";
import { fakePrisma } from "../helpers/fake-prisma";
import { TEST_ENV } from "../helpers/test-env";

class EchoDto {
  @IsString()
  @Length(1, 10)
  name!: string;
}

/** Test-only routes exercising the global pipe, filter and rate limiter. */
@Public()
@Controller("test")
class TestController {
  @Post("echo")
  echo(@Body() dto: EchoDto): { name: string } {
    return { name: dto.name };
  }

  @Get("boom")
  boom(): never {
    throw new Error("secret: db password is hunter2");
  }

  @Get("boom-http")
  boomHttp(): never {
    throw new HttpException("internal detail that must not leak", 503);
  }

  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  @Get("limited")
  limited(): { ok: true } {
    return { ok: true };
  }
}

describe("API common infrastructure", () => {
  const original = { ...process.env };
  let app: NestExpressApplication | undefined;

  beforeEach(() => {
    Object.assign(process.env, TEST_ENV);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...original };
  });

  async function createApp(): Promise<NestExpressApplication> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register()],
      controllers: [TestController],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();
    const instance = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(instance);
    await instance.init();
    return instance;
  }

  describe("bootstrap", () => {
    it("refuses to start when required configuration is missing", async () => {
      delete process.env.JWT_ACCESS_SECRET;
      await expect(createApp()).rejects.toThrow(/JWT_ACCESS_SECRET/);
    });

    it("does not serve anything outside the /api/v1 prefix", async () => {
      app = await createApp();
      await request(app.getHttpServer()).get("/").expect(404);
      await request(app.getHttpServer()).get("/test/boom-http").expect(404);
    });
  });

  describe("error format", () => {
    it("answers unknown routes with the uniform error body and no internals", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/nope").expect(404);

      expect(res.headers["content-type"]).toMatch(/application\/json/);
      expect(res.body).toMatchObject({
        statusCode: 404,
        error: "Not Found",
        code: "NOT_FOUND",
      });
      expect(res.body.requestId).toBe(res.headers["x-request-id"]);
      expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|\.ts:/i);
    });

    it("does not echo the request URL or query string in 404 messages", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .get("/api/v1/nope?token=QUERYSECRET")
        .expect(404);
      expect(res.body.message).toBe("Resource not found");
      expect(JSON.stringify(res.body)).not.toContain("QUERYSECRET");
    });

    it("hides the message of unexpected errors and returns a generic 500", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/test/boom").expect(500);

      expect(res.body).toMatchObject({
        statusCode: 500,
        message: "Something went wrong",
        code: "INTERNAL_ERROR",
      });
      expect(JSON.stringify(res.body)).not.toContain("hunter2");
    });

    it("hides messages of deliberate 5xx HttpExceptions too", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/test/boom-http").expect(503);
      expect(res.body.message).toBe("Something went wrong");
      expect(JSON.stringify(res.body)).not.toContain("internal detail");
    });
  });

  describe("request IDs", () => {
    it("generates an ID when the caller sends none", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
      expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("echoes a well-formed caller ID and replaces a malformed one", async () => {
      app = await createApp();
      const good = await request(app.getHttpServer())
        .get("/api/v1/health")
        .set("X-Request-Id", "trace-abc_12345");
      expect(good.headers["x-request-id"]).toBe("trace-abc_12345");

      const bad = await request(app.getHttpServer())
        .get("/api/v1/health")
        .set("X-Request-Id", "bad id with spaces <script>");
      expect(bad.headers["x-request-id"]).not.toContain("script");
      expect(bad.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  describe("input validation", () => {
    it("accepts valid input", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({ name: "Ada" })
        .expect(201);
      expect(res.body).toEqual({ name: "Ada" });
    });

    it("rejects invalid input with per-field details", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({ name: "way-too-long-name" })
        .expect(400);

      expect(res.body).toMatchObject({ statusCode: 400, code: "VALIDATION_FAILED" });
      expect(res.body.details).toEqual([
        { field: "name", message: expect.stringContaining("shorter than or equal to 10") },
      ]);
    });

    it("rejects unknown properties instead of silently dropping them", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({ name: "Ada", isAdmin: true })
        .expect(400);
      expect(res.body.details[0].field).toBe("isAdmin");
    });

    it("rejects wrong types and missing bodies", async () => {
      app = await createApp();
      await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({ name: 42 })
        .expect(400);
      await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({})
        .expect(400);
    });

    it("rejects malformed JSON with a 400 in the uniform format", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .set("Content-Type", "application/json")
        .send('{"name": ')
        .expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, error: "Bad Request" });
    });

    it("rejects oversized request bodies", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .post("/api/v1/test/echo")
        .set("X-LS-Client", "web")
        .send({ name: "x".repeat(200_000) })
        .expect(413);
      expect(res.body).toMatchObject({ statusCode: 413 });
    });
  });

  describe("security headers and CORS", () => {
    it("sets hardened headers and hides the framework", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/health").expect(200);

      expect(res.headers["x-powered-by"]).toBeUndefined();
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["referrer-policy"]).toBe("no-referrer");
      expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
      expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    });

    it("allows the web origin (with credentials) and no other origin", async () => {
      app = await createApp();
      const allowed = await request(app.getHttpServer())
        .get("/api/v1/health")
        .set("Origin", "http://localhost:3000");
      expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
      expect(allowed.headers["access-control-allow-credentials"]).toBe("true");

      const denied = await request(app.getHttpServer())
        .get("/api/v1/health")
        .set("Origin", "https://evil.example");
      expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("answers CORS preflight only for the web origin and allowed methods", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer())
        .options("/api/v1/test/echo")
        .set("Origin", "http://localhost:3000")
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "content-type,x-ls-client")
        .expect(204);
      expect(res.headers["access-control-allow-methods"]).toContain("POST");
      expect(res.headers["access-control-allow-methods"]).not.toContain("PUT");
    });
  });

  describe("rate limiting", () => {
    it("returns 429 in the uniform format with Retry-After once the limit is exceeded", async () => {
      app = await createApp();
      const server = app.getHttpServer();
      await request(server).get("/api/v1/test/limited").expect(200);
      await request(server).get("/api/v1/test/limited").expect(200);
      const res = await request(server).get("/api/v1/test/limited").expect(429);

      expect(res.headers["retry-after"]).toBeDefined();
      expect(res.body).toMatchObject({ statusCode: 429, code: "RATE_LIMITED" });
    });
  });

  describe("health", () => {
    it("reports liveness", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
      expect(res.body).toEqual({ status: "ok" });
    });

    it("reports readiness as ok when there are no failing checks", async () => {
      app = await createApp();
      const res = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(200);
      expect(res.body).toEqual({ status: "ok", ok: true, checks: {} });
    });

    it("reports 503 with up/down only (no error details) when a dependency check fails", async () => {
      app = await createApp();
      const readiness = app.get(ReadinessService);
      readiness.register("db", async () => {
        throw new Error("connection refused: password=hunter2");
      });
      readiness.register("cache", async () => undefined);

      const res = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(503);
      expect(res.body).toEqual({
        status: "unavailable",
        ok: false,
        checks: { db: "down", cache: "up" },
      });
      expect(JSON.stringify(res.body)).not.toContain("hunter2");
    });

    it("is not rate limited (monitors poll it)", async () => {
      app = await createApp();
      for (let i = 0; i < 130; i++) {
        await request(app.getHttpServer()).get("/api/v1/health").expect(200);
      }
    });
  });
});
