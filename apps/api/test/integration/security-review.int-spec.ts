import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

/** Regression tests for findings of the security review (TKT-080, docs/SECURITY_REVIEW.md). */
describe("security review regressions (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  it("tells browsers and proxies not to keep API answers, unless a route says otherwise", async () => {
    const api = await t.loginAs(await db.make.parent());
    for (const path of ["/api/v1/me", "/api/v1/children"]) {
      expect((await api.get(path)).headers["cache-control"]).toBe("no-store");
    }
    expect((await t.request().get("/api/v1/nothing-here")).headers["cache-control"]).toBe(
      "no-store",
    );
  });

  it("a token that outlived its account cannot create anything and is told to log in", async () => {
    const parent = await db.make.parent();
    const api = await t.loginAs(parent);
    await db.prisma.parent.delete({ where: { id: parent.id } });

    const res = await api
      .post("/api/v1/children")
      .send({ nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox" });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
    expect(await db.prisma.child.count()).toBe(0);
  });
});
