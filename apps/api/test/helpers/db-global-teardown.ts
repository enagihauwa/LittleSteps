import { dropWorkerDatabases } from "./test-database";

/** Removes the per-worker database clones after the run (the next run recreates them). */
export default async function globalTeardown(): Promise<void> {
  try {
    await dropWorkerDatabases();
  } catch {
    // Best effort: leftovers are dropped by the next run's global setup.
  }
}
