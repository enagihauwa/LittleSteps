import { TEST_PASSWORD } from "../factories";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

/** Regression tests for findings of the security review (TKT-080, docs/SECURITY_REVIEW.md). */
/** Mail is sent in the background: wait (briefly) for it to arrive. */
async function mailArrives(t: TestApp, address: string) {
  for (let i = 0; i < 50 && t.mailer.to(address).length === 0; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  expect(t.mailer.to(address)).toHaveLength(1);
}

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

  // TKT-104.
  it("answers a body that is not valid JSON in our own words, not the parser's", async () => {
    const res = await t
      .request()
      .post("/api/v1/auth/login")
      .set("X-LS-Client", "web")
      .set("Content-Type", "application/json")
      .send('{"email": "secret-person@example.test",}');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("The request could not be read");
    expect(JSON.stringify(res.body)).not.toContain("secret-person");
  });

  it("emails the parent when the password is changed, with no name and no child data", async () => {
    const parent = await db.make.parent();
    const api = await t.loginAs(parent);
    t.mailer.clear();
    const res = await api
      .post("/api/v1/me/change-password")
      .send({ currentPassword: TEST_PASSWORD, newPassword: "otters-juggle-green-apples-7" });
    expect(res.status).toBe(204);
    await mailArrives(t, parent.email);
    const mail = t.mailer.to(parent.email)[0]!;
    expect(mail.subject).toBe("Your LittleSteps password was changed");
    expect(mail.text + (mail.html ?? "")).not.toMatch(/Parent \d|https?:\/\//);
  });

  it("emails the parent after a password reset, and not after a refused one", async () => {
    const parent = await db.make.parent();
    await t.agent().post("/api/v1/auth/password-reset/request").send({ email: parent.email });
    const token = t.mailer.lastLinkTo(parent.email)!.split("#token=")[1]!;
    t.mailer.clear();
    const weak = await t
      .agent()
      .post("/api/v1/auth/password-reset/confirm")
      .send({ token, newPassword: "password123" });
    expect(weak.status).toBe(400);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(t.mailer.to(parent.email)).toHaveLength(0);

    const ok = await t
      .agent()
      .post("/api/v1/auth/password-reset/confirm")
      .send({ token, newPassword: "walrus-rides-a-bicycle-9" });
    expect(ok.status).toBe(204);
    await mailArrives(t, parent.email);
  });
});
