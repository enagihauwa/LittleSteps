import { createTestApp, type TestApp } from "../helpers/create-test-app";
import { baseTestDatabaseUrl, workerDatabaseUrl } from "../helpers/test-database";
import { useTestDatabase } from "../helpers/use-test-database";

describe("readiness with the real database", () => {
  useTestDatabase();
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.close();
    testApp = undefined;
  });

  it("reports the database as up when it is reachable", async () => {
    testApp = await createTestApp();
    const res = await testApp.request().get("/api/v1/health/ready").expect(200);
    expect(res.body).toEqual({ status: "ok", ok: true, checks: { database: "up" } });
  });

  it("uses this worker's own database, never the shared template", async () => {
    testApp = await createTestApp();
    const rows = await testApp.prisma.$queryRaw<{ name: string }[]>`
      SELECT current_database() AS name`;
    const name = rows[0]?.name;
    expect(name).toBe(new URL(workerDatabaseUrl()).pathname.slice(1));
    expect(name).not.toBe(new URL(baseTestDatabaseUrl()).pathname.slice(1));
  });

  it("still starts when the database is unreachable, and reports 503 without leaking details", async () => {
    const unreachable = new URL(workerDatabaseUrl());
    unreachable.port = "1"; // nothing listens here
    testApp = await createTestApp({ env: { DATABASE_URL: unreachable.toString() } });

    const res = await testApp.request().get("/api/v1/health/ready").expect(503);
    expect(res.body).toEqual({ status: "unavailable", ok: false, checks: { database: "down" } });
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|password|littlesteps/i);

    // Liveness is independent of the database.
    await testApp.request().get("/api/v1/health").expect(200);
  });
});
