import { describe, expect, it } from "vitest";

import { BANNED_FEEDBACK_WORDS, FEEDBACK_PHRASES, type FeedbackKind, pickPhrase } from "./feedback";

const kinds = Object.keys(FEEDBACK_PHRASES) as FeedbackKind[];
const everyPhrase = kinds.flatMap((k) => FEEDBACK_PHRASES[k].map((text) => ({ kind: k, text })));
const wordsOf = (text: string) => text.toLowerCase().match(/[a-z']+/g) ?? [];

describe("the feedback phrase bank", () => {
  it("has several phrases for every kind, so it does not repeat itself", () => {
    for (const kind of kinds) expect(FEEDBACK_PHRASES[kind].length).toBeGreaterThanOrEqual(3);
  });

  it.each(everyPhrase.map((p) => [p.kind, p.text] as const))(
    "%s: %j has no harsh or negative word",
    (_kind, text) => {
      const words = wordsOf(text);
      for (const banned of BANNED_FEEDBACK_WORDS) expect(words).not.toContain(banned);
    },
  );

  it("is short enough for a small child (at most 8 words, no digits)", () => {
    for (const { text } of everyPhrase) {
      expect(wordsOf(text).length).toBeLessThanOrEqual(8);
      expect(text).not.toMatch(/\d/);
    }
  });

  it("scanner really catches banned words (so the test above is not hollow)", () => {
    for (const bad of ["That is wrong", "No, try again", "Sorry!", "What a silly mistake"]) {
      expect(
        wordsOf(bad).some((w) => (BANNED_FEEDBACK_WORDS as readonly string[]).includes(w)),
      ).toBe(true);
    }
  });

  it("has no duplicate phrases", () => {
    const texts = everyPhrase.map((p) => p.text);
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe("pickPhrase", () => {
  it("is exact for a given roll and covers the whole bank", () => {
    const n = FEEDBACK_PHRASES.success.length;
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) seen.add(pickPhrase("success", i / n).index);
    expect(seen.size).toBe(n);
  });

  it("never repeats the previous phrase", () => {
    for (const kind of kinds) {
      const n = FEEDBACK_PHRASES[kind].length;
      for (let previous = 0; previous < n; previous++) {
        for (let r = 0; r < 20; r++) {
          expect(pickPhrase(kind, r / 20, previous).index).not.toBe(previous);
        }
      }
    }
  });

  it("copes with out-of-range rolls", () => {
    expect(pickPhrase("retry", -1).text).toBe(FEEDBACK_PHRASES.retry[0]);
    expect(pickPhrase("retry", 5).text).toBeTruthy();
  });
});
