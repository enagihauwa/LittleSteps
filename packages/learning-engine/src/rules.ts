/**
 * Every number the engine uses, in one place (documented in docs/ARCHITECTURE.md). They were
 * chosen by reasoning and then checked by the simulation tests (src/simulation.test.ts), which
 * fail if a change makes learners stall, forget items or see the same item back to back.
 */
export interface EngineRules {
  /** Questions in a normal session. */
  sessionLength: number;
  /** A session is never longer than this, whatever is asked for. */
  maxLength: number;
  /**
   * When little is due, a session is topped up with the items nearest to being due, but only up
   * to this many questions: a child who knows things well is not drilled for the sake of length.
   */
  minLength: number;

  /** Hours until an item is due again, by confidence 0 to 4: 0, about a day, 3 days, a week, 3 weeks. */
  intervalHours: readonly [number, number, number, number, number];
  /** Minutes before an item that was struggled with comes back. */
  retryMinutes: number;

  /** New items per session: when recent success is high, middling, or low. */
  newWhenHigh: number;
  newWhenMiddling: number;
  newWhenLow: number;
  /** Recent success at or above this is "high"; at or above `middling` is "middling". */
  highSuccess: number;
  middlingSuccess: number;
  /** How many recent first-try results the pace looks at. */
  paceWindow: number;

  /** No more than this many questions of the same activity type in a row. */
  maxSameTypeRun: number;
  /** Never put the same item in two questions in a row. */
  avoidImmediateRepeat: boolean;
  /** How many recent question variants are remembered per item. */
  recentVariants: number;

  /**
   * From this confidence upwards, one perfect answer is not enough to move up: two in a row are
   * needed, so luck (or guessing) cannot make an item look secure.
   */
  confirmFromConfidence: number;
  /** An item at or above this confidence can be an easy win. */
  confidentLevel: number;
  /** In a session: this many misses in a row brings an easy item next. */
  easyAfterMisses: number;
  /** In a session: this many struggles in all ends it early, on an easy item. */
  finishEarlyAfterMisses: number;
}

export const ENGINE_RULES: EngineRules = {
  sessionLength: 8,
  maxLength: 12,
  minLength: 4,
  intervalHours: [0, 20, 72, 168, 504],
  retryMinutes: 10,
  newWhenHigh: 2,
  newWhenMiddling: 1,
  newWhenLow: 0,
  highSuccess: 0.8,
  middlingSuccess: 0.5,
  paceWindow: 10,
  maxSameTypeRun: 2,
  avoidImmediateRepeat: true,
  recentVariants: 3,
  confirmFromConfidence: 2,
  confidentLevel: 3,
  easyAfterMisses: 2,
  finishEarlyAfterMisses: 3,
};

export const HOUR_MS = 3_600_000;
export const MINUTE_MS = 60_000;
