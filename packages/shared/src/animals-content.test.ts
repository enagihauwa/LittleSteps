import { describe, expect, it } from "vitest";

import { ANIMAL_CATEGORY } from "../../../prisma/seed-data/animals";
import { DEFAULT_ASSET_MANIFEST } from "./content";
import { ANIMALS, MEDIA_ASSETS } from "./media";

const lessons = Object.fromEntries(ANIMAL_CATEGORY.lessons.map((l) => [l.slug, l]));
const everyActivity = ANIMAL_CATEGORY.lessons.flatMap((l) => l.activities);
const activities = (type: string) => everyActivity.filter((a) => a.type === type);

describe("animals content", () => {
  it("has farm, pets and wild lessons of four animals each", () => {
    expect(ANIMAL_CATEGORY.lessons.map((l) => l.slug)).toEqual(["farm", "pets", "wild"]);
    expect(ANIMALS).toHaveLength(12);
    for (const l of ANIMAL_CATEGORY.lessons) {
      expect(l.activities[0]!.questions, l.slug).toHaveLength(4);
    }
  });

  it("every animal has a picture, a name and a written sound, and the sounds differ within a lesson", () => {
    for (const a of ANIMALS) {
      expect(MEDIA_ASSETS[a.key]?.emoji, a.name).toBeTruthy();
      expect(a.sound.length, a.name).toBeGreaterThan(1);
    }
    for (const group of ["farm", "pets", "wild"]) {
      const sounds = ANIMALS.filter((a) => a.group === group).map((a) => a.sound);
      expect(new Set(sounds).size).toBe(sounds.length);
    }
  });

  it("every animal is on a flashcard that shows its written sound", () => {
    const prompts = activities("FLASHCARD").flatMap((a) => a.questions.map((q) => q.prompt));
    for (const a of ANIMALS) {
      expect(prompts).toContain(`${a.name[0]!.toUpperCase()}${a.name.slice(1)} says "${a.sound}"`);
    }
  });

  it("each which-animal question has one right animal whose sound is in the question", () => {
    for (const a of activities("PICTURE_RECOGNITION")) {
      for (const q of a.questions) {
        const options = q.options ?? [];
        expect(options.filter((o) => o.isCorrect)).toHaveLength(1);
        const right = ANIMALS.find((x) => x.name === options.find((o) => o.isCorrect)!.label)!;
        expect(q.prompt).toContain(right.sound);
      }
    }
  });

  it("matching pairs each animal with its written sound, and memory has two cards of each", () => {
    for (const l of ANIMAL_CATEGORY.lessons) {
      const matching = l.activities[2]!.questions[0]!.options ?? [];
      const memory = l.activities[3]!.questions[0]!.options ?? [];
      for (const a of ANIMALS.filter((x) => x.group === l.slug)) {
        const pair = matching.filter((o) => o.matchGroup === a.name);
        expect(pair.map((o) => o.label).sort()).toEqual([a.name, a.sound].sort());
        expect(memory.filter((o) => o.matchGroup === a.name)).toHaveLength(2);
      }
      expect((l.activities[3]!.config as { pairs: number }).pairs).toBe(4);
    }
    expect(lessons["wild"]!.minAgeGroup).toBe("AGE_3");
  });

  it("every audioKey the animals use is in the audio manifest (none yet: sounds are written and spoken)", () => {
    const keys = everyActivity.flatMap((a) => [
      a.audioKey,
      ...a.questions.flatMap((q) => [q.audioKey, ...(q.options ?? []).map((o) => o.audioKey)]),
    ]);
    for (const key of keys.filter(Boolean)) {
      expect(DEFAULT_ASSET_MANIFEST.audioKeys.has(key!), String(key)).toBe(true);
    }
  });
});
