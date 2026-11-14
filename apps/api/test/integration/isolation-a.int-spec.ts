import { runIsolationProbe } from "../helpers/isolation-probe";
import { useTestDatabase } from "../helpers/use-test-database";

// Runs concurrently with isolation-b.int-spec.ts (separate Jest workers).
describe("parallel worker isolation (a)", () => {
  const db = useTestDatabase();

  it("sees only its own rows while another worker writes and resets at the same time", async () => {
    await runIsolationProbe(db);
  });

  it("is isolated again for a second test (the reset happens per test)", async () => {
    await runIsolationProbe(db, 6);
  });
});
