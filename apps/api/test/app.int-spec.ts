import type { INestApplication, Type } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { configureApp } from "../src/app.setup";

const TEST_ENV: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "4000",
  WEB_BASE_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@localhost:5442/littlesteps_test?schema=public",
  JWT_ACCESS_SECRET: "test-only-secret-value-that-is-long-enough-1234",
  COOKIE_SECURE: "false",
  MAIL_HOST: "localhost",
  MAIL_PORT: "1125",
  MAIL_FROM: "Test <test@littlesteps.local>",
};

describe("API bootstrap", () => {
  const original = { ...process.env };
  let app: INestApplication | undefined;

  beforeEach(() => {
    Object.assign(process.env, TEST_ENV);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...original };
  });

  // AppModule validates the environment when its file is first loaded, so load it
  // fresh after each test has set its environment variables.
  function loadAppModule(): Type<unknown> {
    let loaded: Type<unknown> | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = require("../src/app.module").AppModule as Type<unknown>;
    });
    return loaded as Type<unknown>;
  }

  async function createApp(): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({ imports: [loadAppModule()] }).compile();
    const instance = moduleRef.createNestApplication();
    configureApp(instance);
    await instance.init();
    return instance;
  }

  it("starts with valid configuration and answers unknown routes with JSON 404", async () => {
    app = await createApp();
    const res = await request(app.getHttpServer()).get("/api/v1").expect(404);

    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toMatchObject({ statusCode: 404 });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|\.ts:/i);
  });

  it("does not serve anything outside the /api/v1 prefix", async () => {
    app = await createApp();
    await request(app.getHttpServer()).get("/").expect(404);
  });

  it("refuses to start when required configuration is missing", async () => {
    delete process.env.JWT_ACCESS_SECRET;
    await expect(createApp()).rejects.toThrow(/JWT_ACCESS_SECRET/);
  });
});
