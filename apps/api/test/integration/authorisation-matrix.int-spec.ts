/**
 * Authorisation and tenant isolation (TKT-076): one case for **every** route the API has.
 *
 * Two families live in the database: parent A (the victim) with a child who has played, and
 * parent B (the stranger). The routes are read from the OpenAPI document, so a new endpoint
 * fails the first test until someone writes down, below, who may see what through it.
 *
 * Adding a route? Add one entry to `CASES` with the right kind:
 *  - child:   the address names a child. B gets the same 404 as for a child that does not exist,
 *             nothing changes, and A's identical request succeeds (so the 404 means something).
 *  - account: acts on "me". B's request must neither show nor change anything of A's.
 *  - content: the same for every signed-in parent; must carry nothing about any family.
 *  - public:  needs no login; must never return child data.
 */
import { POLICY_VERSIONS } from "@littlesteps/shared";
import { Controller, Get } from "@nestjs/common";

import { buildOpenApiDocument } from "../../src/openapi/openapi";
import { TEST_PASSWORD } from "../factories";
import { seedMinimalContent } from "../fixtures/minimal-content";
import { cookiesOf } from "../helpers/cookies";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { collectRoutes } from "../helpers/routes";
import { useTestDatabase } from "../helpers/use-test-database";

const NOBODY = "00000000-0000-4000-8000-000000000000";
const SECRET_NICKNAME = "Zebedee Quill";
const NEW_PASSWORD = "another-long-test-only-passphrase";

type Method = "get" | "post" | "patch" | "put" | "delete";

/** What the two families look like when a case runs. */
interface World {
  a: { id: string; email: string };
  b: { id: string; email: string };
  childA: { id: string; nickname: string };
  childB: { id: string; nickname: string };
  attemptA: string;
  lessonId: string;
  activityId: string;
  resetToken: string;
}

interface Call {
  /** The real address, with ids filled in. */
  url: string;
  body?: object;
}

type Case =
  | { kind: "child"; call: (w: World, childId: string) => Call; ok: number }
  | { kind: "account"; call: (w: World) => Call; ok: number }
  | { kind: "content"; call: (w: World) => Call }
  | { kind: "public"; call: (w: World) => Call; ok: number };

const child =
  (path: string, body?: (w: World) => object) =>
  (_: World, childId: string): Call => ({
    url: `/api/v1/children/${childId}${path}`,
    ...(body ? { body: body(_) } : {}),
  });
const at =
  (url: string, body?: (w: World) => object) =>
  (w: World): Call => ({ url: `/api/v1${url}`, ...(body ? { body: body(w) } : {}) });

const password = () => ({ password: TEST_PASSWORD });

/** Keys are "METHOD path" exactly as the OpenAPI document writes them. */
const CASES: Record<string, Case> = {
  // The address names a child.
  "GET /api/v1/children/{childId}": { kind: "child", ok: 200, call: child("") },
  "PATCH /api/v1/children/{childId}": {
    kind: "child",
    ok: 200,
    call: child("", () => ({ nickname: "Renamed" })),
  },
  "DELETE /api/v1/children/{childId}": { kind: "child", ok: 204, call: child("", password) },
  "POST /api/v1/children/{childId}/export": {
    kind: "child",
    ok: 200,
    call: child("/export", password),
  },
  "GET /api/v1/children/{childId}/categories": {
    kind: "child",
    ok: 200,
    call: child("/categories"),
  },
  "GET /api/v1/children/{childId}/categories/{slug}/lessons": {
    kind: "child",
    ok: 200,
    call: child("/categories/alphabet/lessons"),
  },
  "GET /api/v1/children/{childId}/progress": { kind: "child", ok: 200, call: child("/progress") },
  "GET /api/v1/children/{childId}/rewards": { kind: "child", ok: 200, call: child("/rewards") },
  "GET /api/v1/children/{childId}/dashboard/summary": {
    kind: "child",
    ok: 200,
    call: child("/dashboard/summary"),
  },
  "GET /api/v1/children/{childId}/dashboard/history": {
    kind: "child",
    ok: 200,
    call: child("/dashboard/history"),
  },
  "GET /api/v1/children/{childId}/dashboard/practice": {
    kind: "child",
    ok: 200,
    call: child("/dashboard/practice"),
  },
  "POST /api/v1/children/{childId}/attempts": {
    kind: "child",
    ok: 201,
    call: child("/attempts", (w) => ({ activityId: w.activityId })),
  },
  "POST /api/v1/children/{childId}/attempts/{attemptId}/complete": {
    kind: "child",
    ok: 200,
    call: (w, childId) => ({
      url: `/api/v1/children/${childId}/attempts/${w.attemptA}/complete`,
      body: { hintsUsed: 0, retries: 0 },
    }),
  },

  // "Me": the signed-in parent's own account and family.
  "GET /api/v1/me": { kind: "account", ok: 200, call: at("/me") },
  "PATCH /api/v1/me": {
    kind: "account",
    ok: 200,
    call: at("/me", () => ({ displayName: "Changed" })),
  },
  "DELETE /api/v1/me": { kind: "account", ok: 204, call: at("/me", password) },
  "POST /api/v1/me/change-password": {
    kind: "account",
    ok: 204,
    call: at("/me/change-password", () => ({
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    })),
  },
  "POST /api/v1/me/export": { kind: "account", ok: 200, call: at("/me/export", password) },
  "GET /api/v1/children": { kind: "account", ok: 200, call: at("/children") },
  "POST /api/v1/children": {
    kind: "account",
    ok: 201,
    // The same nickname as A's child: names are only unique inside one family.
    call: at("/children", () => ({
      nickname: SECRET_NICKNAME,
      ageGroup: "AGE_3",
      avatarKey: "fox",
    })),
  },

  // Learning content: the same for everyone who is signed in.
  "GET /api/v1/lessons/{lessonId}": {
    kind: "content",
    call: (w) => ({ url: `/api/v1/lessons/${w.lessonId}` }),
  },
  "GET /api/v1/activities/{activityId}": {
    kind: "content",
    call: (w) => ({ url: `/api/v1/activities/${w.activityId}` }),
  },

  // No login needed.
  "GET /api/v1/health": { kind: "public", ok: 200, call: at("/health") },
  "GET /api/v1/health/ready": { kind: "public", ok: 200, call: at("/health/ready") },
  "GET /api/v1/consent/current": { kind: "public", ok: 200, call: at("/consent/current") },
  "POST /api/v1/auth/register": {
    kind: "public",
    ok: 201,
    call: at("/auth/register", () => ({
      email: "newcomer@example.test",
      password: NEW_PASSWORD,
      displayName: "Newcomer",
      consent: {
        privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
        termsVersion: POLICY_VERSIONS.terms,
        parentalConsent: true,
      },
    })),
  },
  "POST /api/v1/auth/login": {
    kind: "public",
    ok: 200,
    call: at("/auth/login", (w) => ({ email: w.a.email, password: TEST_PASSWORD })),
  },
  "POST /api/v1/auth/refresh": { kind: "public", ok: 204, call: at("/auth/refresh") },
  "POST /api/v1/auth/logout": { kind: "public", ok: 204, call: at("/auth/logout") },
  "POST /api/v1/auth/password-reset/request": {
    kind: "public",
    ok: 202,
    call: at("/auth/password-reset/request", (w) => ({ email: w.a.email })),
  },
  "POST /api/v1/auth/password-reset/confirm": {
    kind: "public",
    ok: 204,
    call: at("/auth/password-reset/confirm", (w) => ({
      token: w.resetToken,
      newPassword: NEW_PASSWORD,
    })),
  },
};

const entries = <K extends Case["kind"]>(kind: K) =>
  Object.entries(CASES).filter(
    (e): e is [string, Extract<Case, { kind: K }>] => e[1].kind === kind,
  );
const methodOf = (key: string) => key.split(" ")[0]!.toLowerCase() as Method;

/** "METHOD path" for every operation in the OpenAPI document. */
function documentedRoutes(t: TestApp): string[] {
  return Object.entries(buildOpenApiDocument(t.app).paths)
    .flatMap(([path, item]) => Object.keys(item).map((method) => `${method.toUpperCase()} ${path}`))
    .sort();
}

const withoutCase = (routes: string[]) => routes.filter((route) => !(route in CASES));

@Controller("forgotten")
class ForgottenController {
  @Get()
  read() {
    return {};
  }
}

describe("authorisation and tenant isolation, route by route (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  /** Both families, with something of A's behind every child route. */
  async function world(): Promise<World> {
    const content = await seedMinimalContent(db.prisma);
    const a = await db.make.parent({ displayName: "Aurelia Victim" });
    const b = await db.make.parent();
    const childA = await db.make.child({ parentId: a.id, nickname: SECRET_NICKNAME });
    const childB = await db.make.child({ parentId: b.id });
    const attempt = await db.make.attempt({ childId: childA.id, activityId: content.quiz.id });
    await db.make.progress({ childId: childA.id, lessonId: content.lesson.id });
    await db.make.childReward({ childId: childA.id, rewardId: content.firstLessonReward.id });
    return {
      a,
      b,
      childA,
      childB,
      attemptA: attempt.id,
      lessonId: content.lesson.id,
      activityId: content.quiz.id,
      resetToken: "",
    };
  }

  const send = (agent: ReturnType<TestApp["agent"]>, key: string, call: Call) =>
    agent[methodOf(key)](call.url).send(call.body);

  /** Everything stored about parent A and their family, to prove nothing moved. */
  const familyA = (w: World) =>
    db.prisma.parent.findUnique({
      where: { id: w.a.id },
      include: {
        consents: true,
        children: { include: { progress: true, attempts: true, rewards: true } },
      },
    });

  /** Strings that only appear in an answer if something of A's family leaked into it. */
  const tracesOfA = (w: World) => [
    w.a.id,
    w.a.email,
    "Aurelia",
    w.childA.id,
    w.childA.nickname,
    w.attemptA,
  ];
  const tracesOfChildren = (w: World) => [
    w.childA.id,
    w.childA.nickname,
    w.childB.id,
    w.childB.nickname,
    w.attemptA,
  ];
  const leaked = (body: unknown, traces: string[]) => {
    const text = JSON.stringify(body ?? "");
    return traces.filter((trace) => text.includes(trace));
  };

  describe("the matrix is complete", () => {
    it("every documented route has a case, and no case is left over", () => {
      const routes = documentedRoutes(t);
      expect(withoutCase(routes)).toEqual([]);
      expect(Object.keys(CASES).sort()).toEqual(routes);
    });

    it("the document lists every route the controllers register (none is hidden)", () => {
      const registered = collectRoutes(t.app)
        .map((r) => r.key.replace(/:([A-Za-z]+)/g, "{$1}"))
        .sort();
      expect(documentedRoutes(t)).toEqual(registered);
    });

    it("the kinds agree with the guards: public cases are exactly the @Public routes", () => {
      const marked = collectRoutes(t.app)
        .filter((r) => r.isPublic)
        .map((r) => r.key.replace(/:([A-Za-z]+)/g, "{$1}"))
        .sort();
      expect(
        entries("public")
          .map(([key]) => key)
          .sort(),
      ).toEqual(marked);
    });

    it("every route with a child in its address is treated as a child route", () => {
      const named = Object.keys(CASES).filter((key) => key.includes("{childId}"));
      expect(
        entries("child")
          .map(([key]) => key)
          .sort(),
      ).toEqual(named.sort());
    });

    it("a route added without a case is reported (so the first test can fail)", async () => {
      const extended = await createTestApp({ controllers: [ForgottenController] });
      try {
        expect(withoutCase(documentedRoutes(extended))).toEqual(["GET /api/v1/forgotten"]);
      } finally {
        await extended.close();
      }
    });
  });

  describe("without a login", () => {
    it.each(Object.keys(CASES).filter((key) => CASES[key]!.kind !== "public"))(
      "%s answers 401 and changes nothing",
      async (key) => {
        const w = await world();
        const c = CASES[key]!;
        const call = c.kind === "child" ? c.call(w, w.childA.id) : c.call(w);
        const before = await familyA(w);

        const res = await send(t.agent(), key, call);

        expect(res.status).toBe(401);
        expect(leaked(res.body, tracesOfA(w))).toEqual([]);
        expect(await familyA(w)).toEqual(before);
      },
    );
  });

  describe("parent B asks for parent A's child", () => {
    it.each(entries("child"))("%s is a 404, like a child that does not exist", async (key, c) => {
      const w = await world();
      const stranger = await t.loginAs(w.b);
      const before = await familyA(w);

      const theirs = await send(stranger, key, c.call(w, w.childA.id));
      const nothing = await send(stranger, key, c.call(w, NOBODY));

      expect(theirs.status).toBe(404);
      expect(nothing.status).toBe(404);
      const { requestId: _1, ...theirBody } = theirs.body as Record<string, unknown>;
      const { requestId: _2, ...nothingBody } = nothing.body as Record<string, unknown>;
      expect(theirBody).toEqual(nothingBody);
      expect(await familyA(w)).toEqual(before);

      // The control: the very same request from the owner works.
      const owner = await t.loginAs(w.a);
      expect((await send(owner, key, c.call(w, w.childA.id))).status).toBe(c.ok);
    });

    it("cannot reach A's attempt through B's own child either", async () => {
      const w = await world();
      const stranger = await t.loginAs(w.b);
      const before = await familyA(w);

      const res = await stranger
        .post(`/api/v1/children/${w.childB.id}/attempts/${w.attemptA}/complete`)
        .send({ hintsUsed: 0, retries: 0 });

      expect(res.status).toBe(404);
      expect(await familyA(w)).toEqual(before);
    });
  });

  describe("parent B uses their own account", () => {
    it.each(entries("account"))("%s shows and changes nothing of A's", async (key, c) => {
      const w = await world();
      const stranger = await t.loginAs(w.b);
      const before = await familyA(w);

      const res = await send(stranger, key, c.call(w));

      expect(res.status).toBe(c.ok);
      // B's new child may share A's child's nickname, so that one word is not a leak there.
      const traces = tracesOfA(w).filter(
        (trace) => !(key === "POST /api/v1/children" && trace === SECRET_NICKNAME),
      );
      expect(leaked(res.body, traces)).toEqual([]);
      expect(await familyA(w)).toEqual(before);
      // A can still log in with the same password.
      await t.loginAs(w.a);
    });
  });

  describe("learning content is the same for everyone", () => {
    it.each(entries("content"))("%s carries nothing about any family", async (key, c) => {
      const w = await world();
      const owner = await send(await t.loginAs(w.a), key, c.call(w));
      const stranger = await send(await t.loginAs(w.b), key, c.call(w));

      expect(owner.status).toBe(200);
      expect(stranger.body).toEqual(owner.body);
      expect(leaked(owner.body, [...tracesOfA(w), ...tracesOfChildren(w)])).toEqual([]);
    });
  });

  describe("public routes", () => {
    it.each(entries("public"))("%s returns no child data", async (key, c) => {
      const w = await world();
      // Real session cookies and a real reset token, so the routes do their full work.
      const agent = t.agent();
      const login = await agent
        .post("/api/v1/auth/login")
        .send({ email: w.a.email, password: TEST_PASSWORD });
      expect(Object.keys(cookiesOf(login))).toHaveLength(2);
      if (key.endsWith("password-reset/confirm")) {
        t.mailer.clear();
        await agent.post("/api/v1/auth/password-reset/request").send({ email: w.a.email });
        w.resetToken = /#token=([A-Za-z0-9_-]+)/.exec(t.mailer.sent.at(-1)!.text)![1]!;
      }

      const res = await send(agent, key, c.call(w));

      expect(res.status).toBe(c.ok);
      const answer = [res.body, res.text, res.headers];
      expect(leaked(answer, tracesOfChildren(w))).toEqual([]);
    });
  });

  describe("a change needs the X-LS-Client header", () => {
    it.each(Object.keys(CASES).filter((key) => methodOf(key) !== "get"))(
      "%s is refused without it, and changes nothing",
      async (key) => {
        const w = await world();
        const c = CASES[key]!;
        const call = c.kind === "child" ? c.call(w, w.childA.id) : c.call(w);
        // Signed in as the owner, so the header is the only thing missing.
        const login = await t
          .agent()
          .post("/api/v1/auth/login")
          .send({ email: w.a.email, password: TEST_PASSWORD });
        const cookie = Object.entries(cookiesOf(login))
          .map(([name, { value }]) => `${name}=${value}`)
          .join("; ");
        const before = await familyA(w);

        const res = await t
          .request()
          [methodOf(key)](call.url)
          .set("Cookie", cookie)
          .send(call.body);

        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({ code: "FORBIDDEN" });
        expect(await familyA(w)).toEqual(before);
      },
    );
  });
});
