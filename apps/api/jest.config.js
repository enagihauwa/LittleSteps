/**
 * Two Jest projects:
 *  - "unit":        no database. Pure logic in src/**.spec.ts, helper tests in test/unit, and
 *                   HTTP-level tests of the app with a fake Prisma in test/http.
 *  - "integration": real PostgreSQL. Each Jest worker gets its own database cloned from the
 *                   migrated template and emptied before every test (see test/helpers/
 *                   test-database.ts). Needs `pnpm infra:up` locally.
 * Globs (not regexes) are used on purpose to avoid escaping mistakes.
 */
const common = {
  rootDir: ".",
  testEnvironment: "node",
  moduleFileExtensions: ["js", "json", "ts"],
  // Per-project "testTimeout" is ignored by Jest, so set it from a setup file (hooks included).
  setupFilesAfterEnv: ["<rootDir>/test/helpers/jest-timeout.ts"],
  transform: {
    "[.]ts$": ["ts-jest", { tsconfig: "tsconfig.json" }],
  },
};

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      ...common,
      displayName: "unit",
      testMatch: [
        "<rootDir>/src/**/*.spec.ts",
        "<rootDir>/test/unit/**/*.spec.ts",
        "<rootDir>/test/http/**/*.spec.ts",
      ],
    },
    {
      ...common,
      displayName: "integration",
      testMatch: ["<rootDir>/test/integration/**/*.int-spec.ts"],
      globalSetup: "<rootDir>/test/helpers/db-global-setup.ts",
      globalTeardown: "<rootDir>/test/helpers/db-global-teardown.ts",
    },
  ],
  collectCoverageFrom: ["src/**/*.ts", "!src/main.ts", "!src/generated/**", "!src/**/*.module.ts"],
  coverageDirectory: "coverage",
  coverageReporters: ["text-summary", "lcov"],
};
