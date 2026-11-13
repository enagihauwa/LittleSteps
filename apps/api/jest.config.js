/** @type {import('jest').Config} */
module.exports = {
  rootDir: ".",
  testEnvironment: "node",
  // Globs (not regexes): *.spec.ts = unit tests, *.int-spec.ts = integration tests.
  testMatch: ["<rootDir>/src/**/*.spec.ts", "<rootDir>/test/**/*.int-spec.ts"],
  moduleFileExtensions: ["js", "json", "ts"],
  transform: {
    "[.]ts$": ["ts-jest", { tsconfig: "tsconfig.json" }],
  },
  collectCoverageFrom: ["src/**/*.ts", "!src/main.ts", "!src/**/*.module.ts"],
  coverageDirectory: "coverage",
};
