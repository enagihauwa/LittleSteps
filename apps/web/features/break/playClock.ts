/**
 * Counts how long a child has been playing in this visit (TKT-060). Pure: the time is always
 * passed in, so it can be tested without waiting. Time while the page is hidden (another tab, a
 * locked screen) is not counted. It lives only in memory: nothing is stored anywhere.
 */
export class PlayClock {
  private counted = 0;
  private since: number | null;

  /** Starts running at `now` (or paused, if the page is hidden). */
  constructor(now: number, running = true) {
    this.since = running ? now : null;
  }

  /** Stop counting (the page was hidden). */
  pause(now: number): void {
    if (this.since !== null) {
      this.counted += Math.max(0, now - this.since);
      this.since = null;
    }
  }

  /** Carry on counting (the page is visible again). */
  resume(now: number): void {
    if (this.since === null) this.since = now;
  }

  /** Milliseconds of play so far. */
  elapsedMs(now: number): number {
    return this.counted + (this.since === null ? 0 : Math.max(0, now - this.since));
  }

  /** Start again from zero (after a break, when a grown-up lets play carry on). */
  reset(now: number, running = this.since !== null): void {
    this.counted = 0;
    this.since = running ? now : null;
  }
}

/** True when a reminder is set (minutes is a number above 0) and that much play has happened. */
export function breakIsDue(minutes: number | null | undefined, elapsedMs: number): boolean {
  return typeof minutes === "number" && minutes > 0 && elapsedMs >= minutes * 60_000;
}
