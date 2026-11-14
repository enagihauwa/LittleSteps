import {
  assertIsTestDatabase,
  assertTestDatabaseName,
  workerDatabaseName,
  workerDatabaseUrl,
} from "../helpers/test-database";

describe("test database safety guard", () => {
  it.each(["littlesteps_test", "littlesteps_test_w1", "littlesteps_test_w12", "littlesteps_e2e"])(
    "accepts the test database name %s",
    (name) => {
      expect(() => assertTestDatabaseName(name)).not.toThrow();
    },
  );

  it.each([
    "littlesteps",
    "postgres",
    "production",
    "test_data",
    "littlesteps_testing",
    "littlesteps_test_wx",
    "littlesteps_test; DROP DATABASE littlesteps",
    "littlesteps_test-w1",
    "",
  ])("refuses the database name %p", (name) => {
    expect(() => assertTestDatabaseName(name)).toThrow(/Refusing to run database tests/);
  });

  it("checks the database in a connection URL, not its host or user", () => {
    expect(() =>
      assertIsTestDatabase("postgresql://test:test@testhost:5432/littlesteps_test"),
    ).not.toThrow();
    expect(() => assertIsTestDatabase("postgresql://u:p@test_host:5432/littlesteps")).toThrow();
    expect(() =>
      assertIsTestDatabase("postgresql://u:p@localhost:5432/littlesteps_test_prod"),
    ).toThrow();
  });
});

describe("per-worker database naming", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("derives a distinct, valid database name from the Jest worker id", () => {
    process.env["TEST_DATABASE_URL"] = "postgresql://u:p@localhost:5432/myapp_test";
    expect(workerDatabaseName("1")).toBe("myapp_test_w1");
    expect(workerDatabaseName("7")).toBe("myapp_test_w7");
    expect(() => assertTestDatabaseName(workerDatabaseName("7"))).not.toThrow();
  });

  it("uses JEST_WORKER_ID and keeps host, credentials and port in the URL", () => {
    process.env["TEST_DATABASE_URL"] = "postgresql://user:secret@db.internal:5999/myapp_test";
    process.env["JEST_WORKER_ID"] = "3";
    const url = new URL(workerDatabaseUrl());
    expect(url.pathname).toBe("/myapp_test_w3");
    expect([url.hostname, url.port, url.username]).toEqual(["db.internal", "5999", "user"]);
  });

  it("refuses to derive worker databases from a non-test base database", () => {
    process.env["TEST_DATABASE_URL"] = "postgresql://u:p@localhost:5432/littlesteps";
    expect(() => workerDatabaseName("1")).toThrow(/Refusing/);
  });
});
