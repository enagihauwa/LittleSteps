import { describe, expect, it } from "vitest";

import { OBJECTS } from "../../../prisma/seed-data/objects";
import { BODY_PARTS, FRUIT_VEG, HOUSEHOLD, MEDIA_ASSETS, TRANSPORT } from "./media";

const lesson = (slug: string) => OBJECTS.lessons.find((l) => l.slug === slug)!;
const byType = (slug: string, type: string) =>
  lesson(slug).activities.find((a) => a.type === type)!;
const sortBoxes = (slug: string) => {
  const sorting = byType(slug, "SORTING");
  const options = sorting.questions[0]!.options ?? [];
  const bins = (sorting.config as { bins: { key: string }[] }).bins.map((b) => b.key);
  return { options, bins };
};

describe("everyday objects content", () => {
  it("has the four lessons in order, each with eight items on flashcards", () => {
    expect(OBJECTS.lessons.map((l) => l.slug)).toEqual([
      "fruits-vegetables",
      "around-the-house",
      "my-body",
      "getting-around",
    ]);
    for (const l of OBJECTS.lessons) {
      expect(l.activities[0]!.questions, l.slug).toHaveLength(8);
      for (const q of l.activities[0]!.questions) {
        expect(MEDIA_ASSETS[q.mediaKey!]?.emoji, q.mediaKey).toBeTruthy();
      }
    }
  });

  it("covers exactly the neutral body parts the ticket lists", () => {
    expect(BODY_PARTS.map((b) => b.name)).toEqual([
      "head",
      "hands",
      "feet",
      "eyes",
      "ears",
      "nose",
      "mouth",
      "tummy",
    ]);
    const prompts = byType("my-body", "FLASHCARD").questions.map((q) => q.prompt);
    expect(prompts).toContain("These are your hands");
    expect(prompts).toContain("This is your nose");
  });

  it("body parts are asked as pointing questions with the right grammar", () => {
    const prompts = byType("my-body", "PICTURE_RECOGNITION").questions.map((q) => q.prompt);
    expect(prompts).toContain("Where is your nose?");
    expect(prompts).toContain("Where are your eyes?");
  });

  it("every find-it question has exactly one right answer that matches the question", () => {
    for (const l of OBJECTS.lessons) {
      for (const q of byType(l.slug, "PICTURE_RECOGNITION").questions) {
        const options = q.options ?? [];
        expect(options.filter((o) => o.isCorrect)).toHaveLength(1);
        expect(new Set(options.map((o) => o.label)).size).toBe(options.length);
        expect(q.prompt).toContain(options.find((o) => o.isCorrect)!.label);
      }
    }
  });

  it("fruit and vegetable sorting is right (and avoids botanical muddles like tomato)", () => {
    const { options, bins } = sortBoxes("fruits-vegetables");
    expect(bins).toEqual(["fruit", "vegetable"]);
    for (const o of options) {
      const item = FRUIT_VEG.find((f) => f.name === o.label)!;
      expect(o.matchGroup, o.label).toBe(item.kind);
    }
    expect(options.filter((o) => o.matchGroup === "fruit")).toHaveLength(4);
    expect(FRUIT_VEG.map((f) => f.name)).not.toContain("tomato");
  });

  it("transport sorting puts every vehicle in land, air or water correctly", () => {
    const { options, bins } = sortBoxes("getting-around");
    expect(bins).toEqual(["land", "air", "water"]);
    const where = (name: string) => options.find((o) => o.label === name)!.matchGroup;
    expect(where("car")).toBe("land");
    expect(where("train")).toBe("land");
    expect(where("aeroplane")).toBe("air");
    expect(where("helicopter")).toBe("air");
    expect(where("boat")).toBe("water");
    expect(where("ship")).toBe("water");
    for (const t of TRANSPORT) expect(where(t.name)).toBe(t.where);
    for (const bin of bins) {
      expect(options.filter((o) => o.matchGroup === bin).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("matching pairs a picture with its name", () => {
    for (const slug of ["around-the-house", "my-body"]) {
      const options = byType(slug, "MATCHING").questions[0]!.options ?? [];
      const names = new Set(options.map((o) => o.matchGroup));
      expect(names.size).toBe(4);
      for (const name of names) {
        expect(options.filter((o) => o.matchGroup === name)).toHaveLength(2);
      }
    }
    expect(HOUSEHOLD).toHaveLength(8);
  });

  it("proper English: a or an, plural these are", () => {
    const prompts = OBJECTS.lessons.flatMap((l) =>
      l.activities[0]!.questions.map((q) => q.prompt ?? ""),
    );
    expect(prompts).toContain("This is an apple");
    expect(prompts).toContain("These are grapes");
    expect(prompts).toContain("This is an aeroplane");
    expect(prompts.filter((p) => /\ba [aeiou]/.test(p))).toEqual([]);
  });

  it("transport is for 3-year-olds and up; the rest for everyone", () => {
    expect(OBJECTS.lessons.map((l) => l.minAgeGroup)).toEqual(["AGE_2", "AGE_2", "AGE_2", "AGE_3"]);
  });
});
