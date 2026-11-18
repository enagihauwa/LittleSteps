import { describe, expect, it } from "vitest";

import { COLOURS_SHAPES } from "../../../prisma/seed-data/colours-shapes";
import { COLOURS, SHAPES, SORT_ITEMS } from "./media";

const lessons = Object.fromEntries(COLOURS_SHAPES.lessons.map((l) => [l.slug, l]));
const activities = (type: string) =>
  COLOURS_SHAPES.lessons.flatMap((l) => l.activities).filter((a) => a.type === type);
const allQuestions = COLOURS_SHAPES.lessons.flatMap((l) =>
  l.activities.flatMap((a) => a.questions),
);
const COLOUR_KEYS = new Set<string>(COLOURS.map((c) => c.key));

describe("colours and shapes content", () => {
  it("has the four lessons in order", () => {
    expect(COLOURS_SHAPES.lessons.map((l) => l.slug)).toEqual([
      "primary-colours",
      "more-colours",
      "basic-shapes",
      "sorting",
    ]);
  });

  it("teaches all six colours on flashcards, primary colours first", () => {
    const names = (slug: string) => lessons[slug]!.activities[0]!.questions.map((q) => q.mediaKey);
    expect(names("primary-colours")).toEqual(["colours.red", "colours.blue", "colours.yellow"]);
    expect(names("more-colours")).toEqual(["colours.green", "colours.orange", "colours.purple"]);
    const prompts = lessons["primary-colours"]!.activities[0]!.questions.map((q) => q.prompt);
    expect(prompts).toEqual([
      "Red: an apple is red",
      "Blue: blueberries are blue",
      "Yellow: a banana is yellow",
    ]);
  });

  it("teaches all six shapes on flashcards", () => {
    const prompts = lessons["basic-shapes"]!.activities[0]!.questions.map((q) => q.prompt);
    expect(prompts).toEqual(SHAPES.map((s) => `This is a ${s.name}`));
  });

  it("colour is never the only cue: every colour picture has the colour's word", () => {
    for (const q of allQuestions) {
      if (q.mediaKey && COLOUR_KEYS.has(q.mediaKey)) expect(q.prompt, q.mediaKey).toBeTruthy();
      for (const o of q.options ?? []) {
        if (o.mediaKey && COLOUR_KEYS.has(o.mediaKey)) {
          const name = COLOURS.find((c) => c.key === o.mediaKey)!.name;
          expect(o.label, o.mediaKey).toBe(name);
        }
      }
    }
  });

  it("each find-the-colour and find-the-shape question has exactly one right answer", () => {
    for (const a of activities("PICTURE_RECOGNITION")) {
      for (const q of a.questions) {
        const options = q.options ?? [];
        expect(options.filter((o) => o.isCorrect)).toHaveLength(1);
        expect(new Set(options.map((o) => o.label)).size).toBe(options.length);
        const right = options.find((o) => o.isCorrect)!.label;
        expect(q.prompt).toContain(right);
      }
    }
  });

  it("what-colour questions are right about the object", () => {
    for (const c of COLOURS) {
      const q = activities("MULTIPLE_CHOICE")
        .flatMap((a) => a.questions)
        .find((x) => x.mediaKey === c.object.key)!;
      expect((q.options ?? []).find((o) => o.isCorrect)!.label).toBe(c.name);
    }
  });

  it("reads as proper English (a banana, an apple, blueberries are)", () => {
    const prompts = activities("MULTIPLE_CHOICE").flatMap((a) => a.questions.map((q) => q.prompt));
    expect(prompts).toContain("What colour is an apple?");
    expect(prompts).toContain("What colour are blueberries?");
    expect(prompts).toContain("What colour is a banana?");
    expect(prompts.filter((p) => /\ba [aeiou]/.test(p ?? ""))).toEqual([]);
  });

  it("matching joins every colour and shape to its partner", () => {
    const groups = (slug: string) =>
      (lessons[slug]!.activities[2]!.questions[0]!.options ?? []).map((o) => o.matchGroup);
    expect(new Set(groups("primary-colours"))).toEqual(new Set(["red", "blue", "yellow"]));
    expect(new Set(groups("basic-shapes"))).toEqual(new Set(SHAPES.map((s) => s.name)));
    for (const slug of ["primary-colours", "more-colours", "basic-shapes"]) {
      const g = groups(slug);
      for (const name of new Set(g)) expect(g.filter((x) => x === name)).toHaveLength(2);
    }
  });

  it("sorting has named boxes, each with at least two things, every thing named in words", () => {
    for (const a of activities("SORTING")) {
      const bins = (a.config as { bins: { key: string; label: string }[] }).bins;
      const options = a.questions[0]!.options ?? [];
      for (const bin of bins) {
        expect(bin.label).toBeTruthy();
        expect(options.filter((o) => o.matchGroup === bin.key).length).toBeGreaterThanOrEqual(2);
      }
      for (const o of options) expect(o.label).toBeTruthy();
    }
    expect(Object.keys(SORT_ITEMS)).toEqual([
      "red",
      "blue",
      "yellow",
      "circle",
      "square",
      "triangle",
    ]);
  });
});
