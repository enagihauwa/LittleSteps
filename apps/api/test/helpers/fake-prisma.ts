/**
 * Stand-in for PrismaService in tests that must not touch a database (HTTP behaviour,
 * headers, OpenAPI). Overriding the provider also skips the "database" readiness check,
 * which is only registered by the real PrismaService constructor.
 */
export const fakePrisma = {
  $queryRaw: async () => [{ "?column?": 1 }],
  $disconnect: async () => undefined,
};
