import { describe, expect, it } from "vitest";

import { ALPHABET } from "../../../prisma/seed-data/alphabet";
import { ALPHABET_WORDS, MEDIA_ASSETS } from "./media";

const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const activities = (type: string) =>
  ALPHABET.lessons.flatMap((l) => l.activities).filter((a) => a.type === type);

describe("alphabet content", () => {
  it("has nine lessons in order, with Y and Z last", () => {
    expect(ALPHABET.lessons.map((l) => l.slug)).toEqual([
      "a-to-c",
      "d-to-f",
      "g-to-i",
      "j-to-l",
      "m-to-o",
      "p-to-r",
      "s-to-u",
      "v-to-x",
      "y-to-z",
    ]);
  });

  it("has a word, a picture and a caption for every letter A to Z", () => {
    expect(Object.keys(ALPHABET_WORDS)).toEqual(LETTERS);
    for (const letter of LETTERS) {
      const entry = ALPHABET_WORDS[letter]!;
      expect(entry.word.toLowerCase().startsWith(letter), `${letter}: ${entry.word}`).toBe(true);
      expect(MEDIA_ASSETS[entry.key]?.emoji).toBeTruthy();
    }
  });

  it('teaches every letter once on a flashcard ("A is for apple", X is for X-ray)', () => {
    const prompts = activities("FLASHCARD").flatMap((a) => a.questions.map((q) => q.prompt));
    expect(prompts).toHaveLength(26);
    for (const letter of LETTERS) {
      expect(prompts).toContain(`${letter.toUpperCase()} is for ${ALPHABET_WORDS[letter]!.word}`);
    }
    expect(prompts).toContain("X is for X-ray");
  });

  it("every picture question has exactly one picture that starts with the letter", () => {
    const questions = activities("PICTURE_RECOGNITION").flatMap((a) => a.questions);
    expect(questions).toHaveLength(26);
    for (const q of questions) {
      const letter = /starts with ([A-Z])/.exec(q.prompt ?? "")![1]!.toLowerCase();
      const starting = (q.options ?? []).filter((o) => o.label!.toLowerCase().startsWith(letter));
      expect(
        starting.map((o) => o.isCorrect),
        `letter ${letter}`,
      ).toEqual([true]);
      expect(q.options ?? []).toHaveLength(3);
    }
  });

  it("every letter is also matched to its picture", () => {
    const groups = activities("MATCHING").flatMap((a) =>
      (a.questions[0]!.options ?? []).map((o) => o.matchGroup),
    );
    for (const letter of LETTERS) expect(groups.filter((g) => g === letter)).toHaveLength(2);
  });
});
