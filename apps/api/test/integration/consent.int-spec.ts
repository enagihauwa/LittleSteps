import { POLICY_VERSIONS } from "@littlesteps/shared";

import { UsersService } from "../../src/users/users.service";
import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { useTestDatabase } from "../helpers/use-test-database";

const consent = (over: object = {}) => ({
  privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
  termsVersion: POLICY_VERSIONS.terms,
  parentalConsent: true,
  ...over,
});
const body = (over: object = {}, email = "ada@example.com") => ({
  email,
  password: "purple-giraffe-eats-pancakes",
  displayName: "Ada",
  consent: consent(),
  ...over,
});

describe("consent records and policy versions (real PostgreSQL)", () => {
  const db = useTestDatabase();
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  const register = (payload: object) => t.agent().post("/api/v1/auth/register").send(payload);
  const counts = async () => ({
    parents: await db.prisma.parent.count(),
    consents: await db.prisma.consentRecord.count(),
  });

  it("GET /consent/current is public and returns the current versions", async () => {
    const res = await t.request().get("/api/v1/consent/current"); // no login, no header
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
      termsVersion: POLICY_VERSIONS.terms,
    });
    expect(POLICY_VERSIONS.privacyNotice).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(POLICY_VERSIONS.terms).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("registration stores the three records with the current versions and a timestamp", async () => {
    const before = Date.now();
    const res = await register(body());
    expect(res.status).toBe(201);
    const rows = await db.prisma.consentRecord.findMany({ where: { parentId: res.body.id } });
    expect(rows.map((r) => [r.type, r.version]).sort()).toEqual(
      [
        ["PARENTAL_CONSENT", POLICY_VERSIONS.terms],
        ["PRIVACY_NOTICE", POLICY_VERSIONS.privacyNotice],
        ["TERMS", POLICY_VERSIONS.terms],
      ].sort(),
    );
    for (const row of rows) {
      expect(row.acceptedAt.getTime()).toBeGreaterThanOrEqual(before - 5000);
      expect(row.acceptedAt.getTime()).toBeLessThanOrEqual(Date.now() + 5000);
    }
  });

  it("stores no address or device data (the record has only parent, type, version and time)", () => {
    const fields = Object.keys(db.prisma.consentRecord.fields).sort();
    expect(fields).toEqual(["acceptedAt", "id", "parentId", "type", "version"]);
  });

  it.each([
    [
      "an old privacy notice",
      { privacyNoticeVersion: "2020-01-01" },
      "consent.privacyNoticeVersion",
    ],
    ["an old terms", { termsVersion: "2020-01-01" }, "consent.termsVersion"],
    ["a future version", { termsVersion: "2999-01-01" }, "consent.termsVersion"],
  ])("refuses %s with 400 and stores nothing", async (_name, over, field) => {
    const res = await register(body({ consent: consent(over) }));
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: { field: string }) => d.field)).toContain(field);
    expect(res.body.details[0].message).toMatch(/updated/);
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(await counts()).toEqual({ parents: 0, consents: 0 });
  });

  it("refuses a missing or false parental consent with 400 and stores nothing", async () => {
    expect((await register(body({ consent: undefined }))).status).toBe(400);
    expect((await register(body({ consent: consent({ parentalConsent: false }) }))).status).toBe(
      400,
    );
    expect(await counts()).toEqual({ parents: 0, consents: 0 });
  });

  it("a duplicate email adds no consent records", async () => {
    await register(body());
    expect((await register(body())).status).toBe(409);
    expect(await counts()).toEqual({ parents: 1, consents: 3 });
  });

  it("is all or nothing: if a record cannot be stored the parent is not created either", async () => {
    const users = t.app.get(UsersService);
    await expect(
      users.createParent({
        email: "atomic@example.com",
        passwordHash: "$argon2id$x",
        displayName: "Atomic",
        consents: [
          { type: "TERMS", version: POLICY_VERSIONS.terms },
          { type: "PRIVACY_NOTICE", version: "x".repeat(21) }, // longer than the column allows
        ],
      }),
    ).rejects.toThrow();
    expect(await counts()).toEqual({ parents: 0, consents: 0 });
  });

  it("deleting the account deletes its consent records", async () => {
    const created = await register(body());
    const agent = await t.loginAs({ email: created.body.email }, "purple-giraffe-eats-pancakes");
    await agent.delete("/api/v1/me").send({ password: "purple-giraffe-eats-pancakes" }).expect(204);
    expect(await counts()).toEqual({ parents: 0, consents: 0 });
  });
});
