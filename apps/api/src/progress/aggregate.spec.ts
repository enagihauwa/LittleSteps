import { aggregateLesson } from "./aggregate";

describe("aggregateLesson", () => {
  it("is IN_PROGRESS while some activity has no finished attempt, and counts it as 0 stars", () => {
    expect(aggregateLesson({ activityStars: [3, undefined, undefined] })).toEqual({
      status: "IN_PROGRESS",
      bestStars: 1, // (3 + 0 + 0) / 3 = 1
      justCompleted: false,
    });
    expect(aggregateLesson({ activityStars: [undefined, undefined] })).toMatchObject({
      status: "IN_PROGRESS",
      bestStars: 0,
    });
  });

  it("is COMPLETED when every published activity is finished, once", () => {
    expect(aggregateLesson({ activityStars: [1, 2, 3] })).toEqual({
      status: "COMPLETED",
      bestStars: 2,
      justCompleted: true,
    });
  });

  it("rounds the average to the nearest whole star", () => {
    expect(aggregateLesson({ activityStars: [3, 3, 1] }).bestStars).toBe(2); // 2.33
    expect(aggregateLesson({ activityStars: [3, 2, 2] }).bestStars).toBe(2); // 2.33
    expect(aggregateLesson({ activityStars: [3, 3, 2] }).bestStars).toBe(3); // 2.67
    expect(aggregateLesson({ activityStars: [1, 2] }).bestStars).toBe(2); // 1.5 rounds up
    expect(aggregateLesson({ activityStars: [3] }).bestStars).toBe(3);
  });

  it("a replay can only improve: stars never go down", () => {
    const before = { status: "COMPLETED", bestStars: 3 };
    // Even if the best stars somehow came out lower, the stored value stays.
    expect(aggregateLesson({ activityStars: [1, 1, 1], previous: before }).bestStars).toBe(3);
    const partial = { status: "IN_PROGRESS", bestStars: 2 };
    expect(aggregateLesson({ activityStars: [1, undefined], previous: partial }).bestStars).toBe(2);
  });

  it("stays COMPLETED, and is not 'just completed' a second time", () => {
    const done = { status: "COMPLETED", bestStars: 2 };
    expect(aggregateLesson({ activityStars: [2, 2], previous: done })).toEqual({
      status: "COMPLETED",
      bestStars: 2,
      justCompleted: false,
    });
    // A new unfinished activity added later does not undo the completion.
    expect(aggregateLesson({ activityStars: [2, 2, undefined], previous: done })).toMatchObject({
      status: "COMPLETED",
      justCompleted: false,
    });
  });

  it("a lesson with no published activities is never completed", () => {
    expect(aggregateLesson({ activityStars: [] })).toEqual({
      status: "IN_PROGRESS",
      bestStars: 0,
      justCompleted: false,
    });
  });

  it("always gives 0 to 3 stars, whatever it is given", () => {
    for (const stars of [
      [9, 9],
      [-4, 1],
      [3, 3, 3, 3],
    ]) {
      const { bestStars } = aggregateLesson({ activityStars: stars });
      expect(bestStars).toBeGreaterThanOrEqual(0);
      expect(bestStars).toBeLessThanOrEqual(3);
    }
  });
});
