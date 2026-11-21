import { describe, expect, it } from "vitest";

import { breakIsDue, PlayClock } from "./playClock";

const MIN = 60_000;

describe("PlayClock", () => {
  it("counts time while running", () => {
    const clock = new PlayClock(1000);
    expect(clock.elapsedMs(1000)).toBe(0);
    expect(clock.elapsedMs(1000 + 5 * MIN)).toBe(5 * MIN);
  });

  it("does not count time while paused, and carries on after resume", () => {
    const clock = new PlayClock(0);
    clock.pause(2 * MIN);
    expect(clock.elapsedMs(10 * MIN)).toBe(2 * MIN); // hidden for 8 minutes: not counted
    clock.resume(10 * MIN);
    expect(clock.elapsedMs(13 * MIN)).toBe(5 * MIN);
  });

  it("pausing twice or resuming twice changes nothing", () => {
    const clock = new PlayClock(0);
    clock.pause(MIN);
    clock.pause(5 * MIN);
    clock.resume(6 * MIN);
    clock.resume(9 * MIN);
    expect(clock.elapsedMs(10 * MIN)).toBe(5 * MIN);
  });

  it("can start paused (the page is hidden when child mode opens)", () => {
    const clock = new PlayClock(0, false);
    expect(clock.elapsedMs(30 * MIN)).toBe(0);
    clock.resume(30 * MIN);
    expect(clock.elapsedMs(32 * MIN)).toBe(2 * MIN);
  });

  it("reset starts again from zero, keeping running or paused", () => {
    const clock = new PlayClock(0);
    clock.reset(20 * MIN);
    expect(clock.elapsedMs(23 * MIN)).toBe(3 * MIN);
    clock.pause(24 * MIN);
    clock.reset(25 * MIN);
    expect(clock.elapsedMs(40 * MIN)).toBe(0); // was paused, so still paused
  });

  it("never goes backwards if the clock does", () => {
    const clock = new PlayClock(1000);
    expect(clock.elapsedMs(500)).toBe(0);
  });
});

describe("breakIsDue", () => {
  it("is due when the minutes have passed", () => {
    expect(breakIsDue(20, 20 * MIN)).toBe(true);
    expect(breakIsDue(20, 20 * MIN - 1)).toBe(false);
    expect(breakIsDue(5, 90 * MIN)).toBe(true);
  });

  it("is never due when the reminder is off or not set", () => {
    expect(breakIsDue(null, 999 * MIN)).toBe(false);
    expect(breakIsDue(undefined, 999 * MIN)).toBe(false);
    expect(breakIsDue(0, 999 * MIN)).toBe(false);
  });
});
