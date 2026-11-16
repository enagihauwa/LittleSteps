import type { Type } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { MailService } from "../../src/mail/mail.service";
import { PrismaService } from "../../src/prisma/prisma.service";
import { TEST_PASSWORD } from "../factories";
import { InMemoryMailer } from "./in-memory-mailer";
import { workerDatabaseUrl } from "./test-database";
import { TEST_ENV } from "./test-env";

export interface TestAppOptions {
  /** Extra controllers (test-only routes). */
  controllers?: Type<unknown>[];
  /** Environment overrides applied on top of the test defaults (and the worker database URL). */
  env?: Record<string, string>;
}

export interface TestApp {
  app: NestExpressApplication;
  /** Captures every email the app sends (no SMTP in tests). */
  mailer: InMemoryMailer;
  /** The application's own Prisma client, connected to this worker's test database. */
  prisma: PrismaService;
  /** A fresh supertest request against the app. */
  request: () => ReturnType<typeof request>;
  /** A supertest agent that keeps cookies between calls and sends the required client header. */
  agent: () => ReturnType<typeof request.agent>;
  /**
   * An agent already logged in as this parent (it holds the session cookies). Factory parents
   * all use `TEST_PASSWORD`; pass `password` for a parent created another way.
   */
  loginAs: (
    parent: { email: string },
    password?: string,
  ) => Promise<ReturnType<typeof request.agent>>;
  close: () => Promise<void>;
}

/**
 * Boots the real application (same configuration as production via `configureApp`) against this
 * worker's database. Use together with `useTestDatabase()`, which creates and resets that
 * database. Call `close()` in `afterEach`/`afterAll`; it also restores `process.env`.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const originalEnv = { ...process.env };
  Object.assign(process.env, TEST_ENV, { DATABASE_URL: workerDatabaseUrl() }, options.env);

  try {
    const mailer = new InMemoryMailer();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register()],
      controllers: options.controllers ?? [],
    })
      .overrideProvider(MailService)
      .useValue(mailer)
      .compile();
    const app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();

    return {
      app,
      mailer,
      prisma: app.get(PrismaService),
      request: () => request(app.getHttpServer()),
      agent: () => request.agent(app.getHttpServer()).set("X-LS-Client", "web"),
      loginAs: async (parent, password = TEST_PASSWORD) => {
        const agent = request.agent(app.getHttpServer()).set("X-LS-Client", "web");
        const res = await agent.post("/api/v1/auth/login").send({ email: parent.email, password });
        if (res.status !== 200) {
          throw new Error(`loginAs failed for ${parent.email}: HTTP ${res.status}`);
        }
        return agent;
      },
      close: async () => {
        await app.close();
        process.env = originalEnv;
      },
    };
  } catch (error) {
    process.env = originalEnv;
    throw error;
  }
}
