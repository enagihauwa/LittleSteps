import { describe, expect, it } from "vitest";

import { NUMBERS } from "../../../prisma/seed-data/numbers";
import { NUMBER_WORDS } from "./media";

const ALL = Array.from({ length: 20 }, (_, i) => i + 1);
const activities = (type: string) =>
  NUMBERS.lessons.flatMap((l) => l.activities).filter((a) => a.type === type);

describe("numbers content", () => {
  it("has four lessons for 1 to 5, 6 to 10, 11 to 15 and 16 to 20, older ages for bigger numbers", () => {
    expect(NUMBERS.lessons.map((l) => l.slug)).toEqual([
      "1-to-5",
      "6-to-10",
      "11-to-15",
      "16-to-20",
    ]);
    expect(NUMBERS.lessons.map((l) => l.minAgeGroup)).toEqual(["AGE_2", "AGE_3", "AGE_4", "AGE_5"]);
    expect(NUMBER_WORDS).toHaveLength(20);
  });

  it("every number 1 to 20 has a flashcard with its word", () => {
    const prompts = activities("FLASHCARD").flatMap((a) => a.questions.map((q) => q.prompt));
    for (const n of ALL) expect(prompts).toContain(`${n} is ${NUMBER_WORDS[n - 1]}`);
    expect(prompts).toHaveLength(20);
  });

  it("every number has a counting question whose right answer is that number", () => {
    const counted = activities("COUNTING").flatMap((a) =>
      a.questions.map((q) => Number((q.options ?? []).find((o) => o.isCorrect)!.label)),
    );
    expect(counted.sort((a, b) => a - b)).toEqual(ALL);
  });

  it("counting choices are distinct, between 1 and the lesson's biggest number, with one right", () => {
    for (const activity of activities("COUNTING")) {
      const max = (activity.config as { max: number }).max;
      for (const q of activity.questions) {
        const values = (q.options ?? []).map((o) => Number(o.label));
        expect(new Set(values).size).toBe(values.length);
        expect(values.every((v) => v >= 1 && v <= max)).toBe(true);
        expect((q.options ?? []).filter((o) => o.isCorrect)).toHaveLength(1);
        expect(q.mediaKey).toMatch(/^numbers\./);
      }
    }
  });

  it("every number is matched to its amount, and amounts never give the digit away", () => {
    const options = activities("MATCHING").flatMap((a) => a.questions[0]!.options ?? []);
    for (const n of ALL) {
      expect(options.filter((o) => o.matchGroup === `n${n}`)).toHaveLength(2);
    }
    for (const o of options.filter((o) => o.mediaKey)) expect(o.label).not.toMatch(/\d/);
  });
});
