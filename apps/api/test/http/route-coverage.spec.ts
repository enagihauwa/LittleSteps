import { Controller, Get, Post, RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants";
import { ModulesContainer } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { IS_PUBLIC_KEY, Public } from "../../src/auth/public.decorator";
import { PrismaService } from "../../src/prisma/prisma.service";
import { fakePrisma } from "../helpers/fake-prisma";
import { TEST_ENV } from "../helpers/test-env";

/**
 * Default-deny, enforced: every route the API registers must be either protected (needs a login,
 * which is the default) or listed here as deliberately public. Adding a public route is a security
 * decision: this list must be changed on purpose, in review.
 */
const EXPECTED_PUBLIC_ROUTES = [
  "GET /api/v1/consent/current",
  "GET /api/v1/health",
  "GET /api/v1/health/ready",
  "POST /api/v1/auth/login",
  "POST /api/v1/auth/logout",
  "POST /api/v1/auth/password-reset/confirm",
  "POST /api/v1/auth/password-reset/request",
  "POST /api/v1/auth/refresh",
  "POST /api/v1/auth/register",
];

interface RouteInfo {
  key: string;
  method: string;
  path: string;
  isPublic: boolean;
  hasThrottleOverride: boolean;
  skipsThrottle: boolean;
}

const METHOD_NAMES: Record<number, string> = {
  [RequestMethod.GET]: "GET",
  [RequestMethod.POST]: "POST",
  [RequestMethod.PUT]: "PUT",
  [RequestMethod.DELETE]: "DELETE",
  [RequestMethod.PATCH]: "PATCH",
  [RequestMethod.OPTIONS]: "OPTIONS",
  [RequestMethod.HEAD]: "HEAD",
  [RequestMethod.ALL]: "ALL",
};

/** Every route of every controller, with the decisions made about it. */
function collectRoutes(app: NestExpressApplication): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const module of app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as (new () => object) | null;
      if (!controller) continue;
      const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? "");
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        if (typeof handler !== "function") continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;
        if (method === undefined) continue;
        const sub = String(Reflect.getMetadata(PATH_METADATA, handler) ?? "");
        const path = `/api/v1/${[base, sub].filter((p) => p && p !== "/").join("/")}`.replace(
          /\/+$/,
          "",
        );
        const meta = (key: string) =>
          Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, controller);
        const methodName = METHOD_NAMES[method] ?? String(method);
        routes.push({
          key: `${methodName} ${path}`,
          method: methodName,
          path,
          isPublic: meta(IS_PUBLIC_KEY) === true,
          hasThrottleOverride: meta("THROTTLER:LIMITdefault") !== undefined,
          skipsThrottle: meta("THROTTLER:SKIPdefault") === true,
        });
      }
    }
  }
  return routes.sort((a, b) => a.key.localeCompare(b.key));
}

@Controller("probe")
class ProbeController {
  @Get("protected")
  protectedRead() {
    return { ok: true };
  }
  @Post("protected-write")
  protectedWrite() {
    return { ok: true };
  }
  @Public()
  @Get("open")
  open() {
    return { ok: true };
  }
}

describe("route coverage: every route is either protected or deliberately public", () => {
  const original = { ...process.env };
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...original };
  });

  async function createApp(
    controllers: (new () => object)[] = [],
  ): Promise<NestExpressApplication> {
    Object.assign(process.env, TEST_ENV);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register()],
      controllers,
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();
    const instance = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(instance);
    await instance.init();
    return instance;
  }

  it("finds the application's routes (so the checks below are not empty)", async () => {
    app = await createApp();
    const keys = collectRoutes(app).map((r) => r.key);
    expect(keys.length).toBeGreaterThanOrEqual(EXPECTED_PUBLIC_ROUTES.length);
    expect(keys).toEqual(expect.arrayContaining(["POST /api/v1/auth/login", "GET /api/v1/health"]));
  });

  it("the public routes are exactly the expected list (a new public route fails until added on purpose)", async () => {
    app = await createApp();
    const publicRoutes = collectRoutes(app)
      .filter((r) => r.isPublic)
      .map((r) => r.key);
    expect(publicRoutes).toEqual([...EXPECTED_PUBLIC_ROUTES].sort());
  });

  it("every other route needs a login: unauthenticated calls get 401", async () => {
    app = await createApp();
    const protectedRoutes = collectRoutes(app).filter((r) => !r.isPublic);
    for (const route of protectedRoutes) {
      const path = route.path.replace(/:[A-Za-z]+/g, "00000000-0000-0000-0000-000000000000");
      const call = request(app.getHttpServer())
        [route.method.toLowerCase() as "get"](path)
        .set("X-LS-Client", "web");
      const res = await call;
      expect([route.key, res.status]).toEqual([route.key, 401]);
      expect(res.body).toMatchObject({ code: "UNAUTHENTICATED" });
    }
  });

  it("every public route that changes something has its own stricter rate limit", async () => {
    app = await createApp();
    const writes = collectRoutes(app).filter((r) => r.isPublic && r.method !== "GET");
    expect(writes.length).toBeGreaterThan(0);
    for (const route of writes)
      expect([route.key, route.hasThrottleOverride]).toEqual([route.key, true]);
  });

  it("the only public routes without a rate limit are the health checks", async () => {
    app = await createApp();
    const unthrottled = collectRoutes(app)
      .filter((r) => r.isPublic && r.skipsThrottle)
      .map((r) => r.key);
    expect(unthrottled).toEqual(["GET /api/v1/health", "GET /api/v1/health/ready"]);
  });

  describe("the checker itself (so a passing result means something)", () => {
    it("sees an unmarked route as protected and a @Public one as public", async () => {
      app = await createApp([ProbeController]);
      const routes = collectRoutes(app);
      const byKey = Object.fromEntries(routes.map((r) => [r.key, r]));
      expect(byKey["GET /api/v1/probe/protected"]?.isPublic).toBe(false);
      expect(byKey["POST /api/v1/probe/protected-write"]?.isPublic).toBe(false);
      expect(byKey["GET /api/v1/probe/open"]?.isPublic).toBe(true);
    });

    it("a newly added public route would break the expected-list check", async () => {
      app = await createApp([ProbeController]);
      const publicRoutes = collectRoutes(app)
        .filter((r) => r.isPublic)
        .map((r) => r.key);
      expect(publicRoutes).not.toEqual([...EXPECTED_PUBLIC_ROUTES].sort());
      expect(publicRoutes).toContain("GET /api/v1/probe/open");
    });

    it("an unmarked route really does answer 401 (default deny works for new routes)", async () => {
      app = await createApp([ProbeController]);
      const read = await request(app.getHttpServer()).get("/api/v1/probe/protected");
      expect(read.status).toBe(401);
      const write = await request(app.getHttpServer())
        .post("/api/v1/probe/protected-write")
        .set("X-LS-Client", "web");
      expect(write.status).toBe(401);
      expect((await request(app.getHttpServer()).get("/api/v1/probe/open")).status).toBe(200);
    });
  });
});
