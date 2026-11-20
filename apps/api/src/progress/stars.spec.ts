import { ACTIVITY_TYPES } from "@littlesteps/shared";

import {
  activityUnits,
  calculateStars,
  firstTryCorrect,
  retryAllowance,
  SOME_HELP_MULTIPLIER,
} from "./stars";

const questions = (counts: number[]) => counts.map((optionCount) => ({ optionCount }));

describe("activityUnits (what the child has to get right, from the stored content)", () => {
  it("is one per question for flashcards, quizzes and counting", () => {
    for (const type of [
      "FLASHCARD",
      "MULTIPLE_CHOICE",
      "PICTURE_RECOGNITION",
      "COUNTING",
    ] as const) {
      expect(activityUnits({ type, config: {}, questions: questions([3, 3, 3, 3]) })).toBe(4);
    }
  });

  it("is one per pair for matching and memory", () => {
    expect(activityUnits({ type: "MATCHING", config: {}, questions: questions([8]) })).toBe(4);
    expect(activityUnits({ type: "MEMORY", config: {}, questions: questions([6]) })).toBe(3);
  });

  it("is one per thing for sorting and one per piece for a puzzle", () => {
    expect(activityUnits({ type: "SORTING", config: {}, questions: questions([6]) })).toBe(6);
    expect(
      activityUnits({ type: "PUZZLE", config: { pieces: 6 }, questions: questions([0]) }),
    ).toBe(6);
    expect(activityUnits({ type: "PUZZLE", config: {}, questions: questions([0]) })).toBe(1);
  });

  it("is never less than 1, even for empty content", () => {
    for (const type of ACTIVITY_TYPES) {
      expect(activityUnits({ type, config: {}, questions: [] })).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("retryAllowance", () => {
  it.each([
    [1, 1],
    [3, 1],
    [5, 1],
    [6, 2],
    [9, 3],
    [12, 4],
  ])("%i things allow %i wrong tries", (units, allowed) => {
    expect(retryAllowance(units)).toBe(allowed);
  });
});

describe("calculateStars", () => {
  it("3 stars: no hints and only a few wrong tries (at the limit, but not over it)", () => {
    expect(calculateStars({ units: 6, hintsUsed: 0, retries: 0 })).toBe(3);
    expect(calculateStars({ units: 6, hintsUsed: 0, retries: 2 })).toBe(3); // allowance is 2
    expect(calculateStars({ units: 6, hintsUsed: 0, retries: 3 })).toBe(2);
  });

  it("a hint means at most 2 stars", () => {
    expect(calculateStars({ units: 6, hintsUsed: 1, retries: 0 })).toBe(2);
    expect(calculateStars({ units: 6, hintsUsed: 4, retries: 2 })).toBe(2);
  });

  it("2 stars for a few more tries, and 1 star for a lot of help (never 0)", () => {
    const allowance = retryAllowance(6);
    expect(
      calculateStars({ units: 6, hintsUsed: 2, retries: SOME_HELP_MULTIPLIER * allowance }),
    ).toBe(2);
    expect(
      calculateStars({ units: 6, hintsUsed: 2, retries: SOME_HELP_MULTIPLIER * allowance + 1 }),
    ).toBe(1);
    expect(calculateStars({ units: 1, hintsUsed: 999, retries: 999 })).toBe(1);
  });

  it("more help never gives more stars (monotonic in hints and in retries)", () => {
    for (const units of [1, 3, 6, 9, 16]) {
      let previous = 3;
      for (let retries = 0; retries <= 60; retries++) {
        const stars = calculateStars({ units, hintsUsed: 0, retries });
        expect(stars).toBeLessThanOrEqual(previous);
        expect(stars).toBeGreaterThanOrEqual(1);
        previous = stars;
        expect(calculateStars({ units, hintsUsed: 1, retries })).toBeLessThanOrEqual(stars);
      }
    }
  });

  it("is deterministic: the same input always gives the same stars", () => {
    const input = { units: 5, hintsUsed: 1, retries: 2 };
    expect(calculateStars(input)).toBe(calculateStars({ ...input }));
  });
});

describe("firstTryCorrect", () => {
  it("counts the questions with no wrong tries when the list is given", () => {
    expect(firstTryCorrect(4, 3, [0, 2, 0, 1])).toBe(2);
  });
  it("without a list, assumes the wrong tries were on different questions", () => {
    expect(firstTryCorrect(4, 0)).toBe(4);
    expect(firstTryCorrect(4, 1)).toBe(3);
    expect(firstTryCorrect(4, 9)).toBe(0);
  });
  it("never goes below 0 or above the total", () => {
    expect(firstTryCorrect(2, 5, [3, 3, 3])).toBe(0);
    expect(firstTryCorrect(2, 0, [0, 0, 0, 0])).toBe(2);
  });
});
