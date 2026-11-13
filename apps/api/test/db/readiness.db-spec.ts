import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { testDatabaseUrl } from "../helpers/test-database";
import { TEST_ENV } from "../helpers/test-env";

describe("readiness with the real database", () => {
  const original = { ...process.env };
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...original };
  });

  async function createApp(databaseUrl: string): Promise<NestExpressApplication> {
    Object.assign(process.env, TEST_ENV, { DATABASE_URL: databaseUrl });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule.register()] }).compile();
    const instance = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(instance);
    await instance.init();
    return instance;
  }

  it("reports the database as up when it is reachable", async () => {
    app = await createApp(testDatabaseUrl());
    const res = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(200);
    expect(res.body).toEqual({ status: "ok", ok: true, checks: { database: "up" } });
  });

  it("still starts when the database is unreachable, and reports 503 without leaking details", async () => {
    const unreachable = new URL(testDatabaseUrl());
    unreachable.port = "1"; // nothing listens here
    app = await createApp(unreachable.toString());

    const res = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(503);
    expect(res.body).toEqual({ status: "unavailable", ok: false, checks: { database: "down" } });
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|password|littlesteps/i);

    // Liveness is independent of the database.
    await request(app.getHttpServer()).get("/api/v1/health").expect(200);
  });
});
