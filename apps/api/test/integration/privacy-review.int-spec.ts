import { REFRESH_COOKIE } from "../../src/auth/auth.constants";
import { TEST_PASSWORD } from "../factories";
import { cookiesOf } from "../helpers/cookies";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

/**
 * The privacy notice says sign-in details "are removed when you log out or they expire"
 * (TKT-081, docs/PRIVACY_REVIEW.md). These check that nothing is merely marked as ended.
 */
describe("sign-in details are removed, as the privacy notice says (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  const count = (parentId: string) => db.prisma.refreshSession.count({ where: { parentId } });
  const refreshWith = (token: string) =>
    t
      .request()
      .post("/api/v1/auth/refresh")
      .set("X-LS-Client", "web")
      .set("Cookie", `${REFRESH_COOKIE}=${token}`);

  async function signIn(email: string) {
    const res = await t.agent().post("/api/v1/auth/login").send({ email, password: TEST_PASSWORD });
    return cookiesOf(res)[REFRESH_COOKIE]!.value;
  }

  it("logging out removes that sign-in, including the retired tokens of its chain", async () => {
    const parent = await db.make.parent();
    const agent = await t.loginAs(parent);
    await signIn(parent.email); // another device, which stays
    await agent.post("/api/v1/auth/refresh");
    expect(await count(parent.id)).toBe(3);

    expect((await agent.post("/api/v1/auth/logout")).status).toBe(204);

    expect(await count(parent.id)).toBe(1);
  });

  it("changing the password removes every other sign-in", async () => {
    const parent = await db.make.parent();
    const other = await signIn(parent.email);
    const agent = await t.loginAs(parent);

    const res = await agent
      .post("/api/v1/me/change-password")
      .send({ currentPassword: TEST_PASSWORD, newPassword: "otters-juggle-green-apples-7" });

    expect(res.status).toBe(204);
    expect(await count(parent.id)).toBe(1);
    expect((await refreshWith(other)).status).toBe(401);
  });

  it("a password reset removes every sign-in", async () => {
    const parent = await db.make.parent();
    await signIn(parent.email);
    await t.agent().post("/api/v1/auth/password-reset/request").send({ email: parent.email });
    const token = t.mailer.lastLinkTo(parent.email)!.split("#token=")[1]!;

    const res = await t
      .agent()
      .post("/api/v1/auth/password-reset/confirm")
      .send({ token, newPassword: "walrus-rides-a-bicycle-9" });

    expect(res.status).toBe(204);
    expect(await count(parent.id)).toBe(0);
  });

  it("a replayed old token removes the whole chain", async () => {
    const parent = await db.make.parent();
    const first = await signIn(parent.email);
    expect((await refreshWith(first)).status).toBe(204);

    expect((await refreshWith(first)).status).toBe(401);

    expect(await count(parent.id)).toBe(0);
  });
});
