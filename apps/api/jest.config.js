/**
 * Two Jest projects:
 *  - "unit": fast tests with no database (*.spec.ts, and HTTP-level *.int-spec.ts that fake Prisma)
 *  - "db":   tests against the real PostgreSQL test database (*.db-spec.ts). Migrations are
 *            applied first by the global setup. Needs `pnpm infra:up` locally.
 * Globs (not regexes) are used on purpose to avoid escaping mistakes.
 */
const common = {
  rootDir: ".",
  testEnvironment: "node",
  moduleFileExtensions: ["js", "json", "ts"],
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
      testMatch: ["<rootDir>/src/**/*.spec.ts", "<rootDir>/test/**/*.int-spec.ts"],
    },
    {
      ...common,
      displayName: "db",
      testMatch: ["<rootDir>/test/**/*.db-spec.ts"],
      globalSetup: "<rootDir>/test/helpers/db-global-setup.ts",
    },
  ],
  collectCoverageFrom: ["src/**/*.ts", "!src/main.ts", "!src/generated/**", "!src/**/*.module.ts"],
  coverageDirectory: "coverage",
};
