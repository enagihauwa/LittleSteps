import SwaggerParser from "@apidevtools/swagger-parser";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { PrismaService } from "../../src/prisma/prisma.service";
import { fakePrisma } from "../helpers/fake-prisma";
import { PRODUCTION_TEST_ENV, TEST_ENV } from "../helpers/test-env";

interface Operation {
  responses?: Record<string, unknown>;
  tags?: string[];
}

describe("OpenAPI documentation", () => {
  const original = { ...process.env };
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...original };
  });

  async function createApp(env: Record<string, string>): Promise<NestExpressApplication> {
    Object.assign(process.env, env);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.register()] })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();
    const instance = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(instance);
    await instance.init();
    return instance;
  }

  describe("outside production", () => {
    it("serves a valid OpenAPI 3 document describing the API", async () => {
      app = await createApp(TEST_ENV);
      const res = await request(app.getHttpServer()).get("/api/docs-json").expect(200);
      const doc = res.body;

      expect(doc.openapi).toMatch(/^3\./);
      expect(doc.info.title).toBe("LittleSteps API");
      expect(Object.keys(doc.paths)).toEqual(
        expect.arrayContaining(["/api/v1/health", "/api/v1/health/ready"]),
      );
      // Every operation documents at least one response and belongs to a tag.
      for (const [path, item] of Object.entries<Record<string, Operation>>(doc.paths)) {
        for (const [method, op] of Object.entries(item)) {
          expect(Object.keys(op.responses ?? {}).length).toBeGreaterThan(0);
          expect([path, method, op.tags?.length]).toEqual([path, method, 1]);
        }
      }
      expect(doc.paths["/api/v1/health/ready"].get.responses["503"]).toBeDefined();
    });

    it("documents POST /auth/register without any secret field in its responses", async () => {
      app = await createApp(TEST_ENV);
      const doc = (await request(app.getHttpServer()).get("/api/docs-json").expect(200)).body;
      const op = doc.paths["/api/v1/auth/register"].post;

      expect(op.tags).toEqual(["Auth"]);
      for (const status of ["201", "400", "409", "429"]) expect(op.responses[status]).toBeDefined();

      const parent = doc.components.schemas.ParentDto;
      expect(Object.keys(parent.properties).sort()).toEqual([
        "breakReminderMinutes",
        "createdAt",
        "displayName",
        "email",
        "id",
      ]);
      expect(JSON.stringify(parent)).not.toMatch(/password|hash/i);

      const register = doc.components.schemas.RegisterDto;
      expect(register.required).toEqual(
        expect.arrayContaining(["email", "password", "displayName", "consent"]),
      );
      expect(register.properties.password).toMatchObject({
        minLength: 10,
        maxLength: 128,
        format: "password",
      });
    });

    it("documents login, refresh and logout, and the cookie contract", async () => {
      app = await createApp(TEST_ENV);
      const doc = (await request(app.getHttpServer()).get("/api/docs-json").expect(200)).body;

      const login = doc.paths["/api/v1/auth/login"].post;
      for (const status of ["200", "400", "401", "403", "429"])
        expect(login.responses[status]).toBeDefined();
      expect(login.responses["401"].description).toMatch(/INVALID_CREDENTIALS/);

      const refresh = doc.paths["/api/v1/auth/refresh"].post;
      expect(refresh.responses["204"]).toBeDefined();
      expect(refresh.responses["401"]).toBeDefined();
      expect(refresh.description).toMatch(/already used|reuse|stolen/i);

      const logout = doc.paths["/api/v1/auth/logout"].post;
      expect(logout.responses["204"]).toBeDefined();

      // Nothing in the login response schema is a token or a hash.
      const parent = doc.components.schemas.ParentDto;
      expect(JSON.stringify(parent)).not.toMatch(/token|hash|password/i);
      expect(doc.components.schemas.LoginDto.properties.password).toMatchObject({
        format: "password",
      });
    });

    it("passes strict OpenAPI schema validation (checked on every API change)", async () => {
      app = await createApp(TEST_ENV);
      const { body } = await request(app.getHttpServer()).get("/api/docs-json").expect(200);
      // validate() rejects invalid specs (bad $refs, schema violations); it throws on failure.
      await expect(SwaggerParser.validate(body)).resolves.toBeDefined();
    });

    it("documents the cookie authentication scheme and the X-LS-Client requirement", async () => {
      app = await createApp(TEST_ENV);
      const { body } = await request(app.getHttpServer()).get("/api/docs-json").expect(200);

      expect(body.components.securitySchemes.cookie).toEqual({
        type: "apiKey",
        in: "cookie",
        name: "ls_at",
      });
      expect(body.info.description).toContain("X-LS-Client: web");
    });

    it("serves Swagger UI with a same-origin policy, and the YAML document", async () => {
      app = await createApp(TEST_ENV);
      const ui = await request(app.getHttpServer()).get("/api/docs").expect(200);
      expect(ui.headers["content-type"]).toMatch(/text\/html/);
      expect(ui.headers["content-security-policy"]).toContain("script-src 'self'");
      expect(ui.headers["content-security-policy"]).not.toContain("default-src 'none'");
      expect(ui.headers["content-security-policy"]).toContain("frame-ancestors 'none'");

      const yaml = await request(app.getHttpServer()).get("/api/docs-yaml").expect(200);
      expect(yaml.text).toContain("LittleSteps API");
    });

    it("keeps the strict default-src 'none' policy on every non-docs route", async () => {
      app = await createApp(TEST_ENV);
      const res = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
      expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    });
  });

  describe("in production", () => {
    it("does not expose the interactive docs or the raw document", async () => {
      app = await createApp(PRODUCTION_TEST_ENV);
      for (const path of ["/api/docs", "/api/docs-json", "/api/docs-yaml"]) {
        await request(app.getHttpServer()).get(path).expect(404);
      }
      // The API itself still works.
      await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    });
  });
});
