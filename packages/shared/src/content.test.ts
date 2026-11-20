/* eslint-disable @typescript-eslint/no-explicit-any -- these tests deliberately corrupt content */
import { describe, expect, it } from "vitest";

import {
  ACTIVITY_CONFIG_SCHEMAS,
  type AssetManifest,
  parseActivityConfig,
  type SeedContent,
  validateContent,
} from "./content";
import { ACTIVITY_TYPES } from "./enums";

const manifest: AssetManifest = {
  mediaKeys: new Set(["letter.a", "apple"]),
  audioKeys: new Set(["chime"]),
};

const option = (over: object = {}) => ({ label: "Apple", sortOrder: 0, isCorrect: false, ...over });

/** A small, valid piece of content that tests then break one thing at a time. */
function good(): SeedContent {
  return {
    categories: [
      {
        slug: "alphabet",
        title: "Alphabet",
        iconKey: "alphabet",
        colorToken: "alphabet",
        sortOrder: 1,
        lessons: [
          {
            slug: "a-to-c",
            title: "A to C",
            sortOrder: 1,
            minAgeGroup: "AGE_2",
            activities: [
              {
                type: "PICTURE_RECOGNITION",
                title: "Find the apple",
                audioKey: "chime",
                config: { shuffleOptions: true },
                sortOrder: 1,
                questions: [
                  {
                    prompt: "Which one is the apple?",
                    mediaKey: "apple",
                    sortOrder: 1,
                    options: [
                      option({ isCorrect: true, mediaKey: "apple" }),
                      option({ label: "Ball", sortOrder: 1 }),
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

function withFirstActivity(change: (a: Record<string, any>) => void): SeedContent {
  const content = good();
  change(content.categories[0]!.lessons[0]!.activities[0] as Record<string, any>);
  return content;
}

const problemsOf = (content: unknown) => validateContent(content, manifest);

describe("validateContent", () => {
  it("accepts good content, and an empty library", () => {
    expect(problemsOf(good())).toEqual([]);
    expect(problemsOf({ categories: [] })).toEqual([]);
  });

  it("rejects unknown keys anywhere", () => {
    const content = good() as any;
    content.categories[0].lessons[0].activities[0].questions[0].extra = 1;
    expect(problemsOf(content).join("\n")).toMatch(/extra|unrecognized/i);
    expect(problemsOf({ categories: [], other: 1 }).length).toBeGreaterThan(0);
  });

  it("rejects unknown media and audio keys", () => {
    const badMedia = withFirstActivity((a) => (a.questions[0].mediaKey = "unknown-art"));
    expect(problemsOf(badMedia).join("\n")).toMatch(/unknown mediaKey "unknown-art"/);
    const badAudio = withFirstActivity((a) => (a.audioKey = "not-a-sound"));
    expect(problemsOf(badAudio).join("\n")).toMatch(/unknown audioKey "not-a-sound"/);
  });

  it("rejects a picture with no words that say what it shows", () => {
    const question = withFirstActivity((a) => delete a.questions[0].prompt);
    expect(problemsOf(question).join("\n")).toMatch(/picture needs a prompt/);
    const opt = withFirstActivity((a) => delete a.questions[0].options[0].label);
    expect(problemsOf(opt).join("\n")).toMatch(/picture needs a label/);
  });

  it("rejects addresses instead of keys, and bad key shapes", () => {
    const url = withFirstActivity((a) => (a.questions[0].mediaKey = "https://x.test/a.png"));
    expect(problemsOf(url).length).toBeGreaterThan(0);
    const text = withFirstActivity((a) => (a.questions[0].prompt = "https://x.test"));
    expect(problemsOf(text).join("\n")).toMatch(/looks like an address/);
    const upper = withFirstActivity((a) => (a.questions[0].mediaKey = "Apple"));
    expect(problemsOf(upper).length).toBeGreaterThan(0);
  });

  it("rejects repeated sort orders and slugs", () => {
    const orders = withFirstActivity((a) => a.questions.push({ ...a.questions[0] }));
    expect(problemsOf(orders).join("\n")).toMatch(/sortOrder is repeated/);
    const content = good();
    content.categories.push({ ...content.categories[0]!, sortOrder: 2 });
    expect(problemsOf(content).join("\n")).toMatch(/slug is repeated/);
  });

  it("choice activities need 2 to 4 options with exactly one correct", () => {
    const none = withFirstActivity((a) => (a.questions[0].options[0].isCorrect = false));
    expect(problemsOf(none).join("\n")).toMatch(/exactly one correct/);
    const two = withFirstActivity((a) => (a.questions[0].options[1].isCorrect = true));
    expect(problemsOf(two).join("\n")).toMatch(/exactly one correct/);
    const single = withFirstActivity((a) => a.questions[0].options.pop());
    expect(problemsOf(single).join("\n")).toMatch(/2 to 4 options/);
  });

  it("matching and sorting options need a matchGroup; sorting groups must be bins", () => {
    const matching = withFirstActivity((a) => {
      a.type = "MATCHING";
      a.config = { pairs: 2 };
    });
    expect(problemsOf(matching).join("\n")).toMatch(/every option needs a matchGroup/);
    const sorting = withFirstActivity((a) => {
      a.type = "SORTING";
      a.config = {
        bins: [
          { key: "big", label: "Big" },
          { key: "small", label: "Small" },
        ],
      };
      for (const o of a.questions[0].options) o.matchGroup = "huge";
    });
    expect(problemsOf(sorting).join("\n")).toMatch(/not one of the bins/);
  });

  it("reports where each problem is", () => {
    const [first] = problemsOf(withFirstActivity((a) => (a.audioKey = "nope")));
    expect(first).toContain('category "alphabet" lesson "a-to-c" activity "Find the apple"');
  });
});

describe("activity config schemas", () => {
  it("has one schema for every activity type", () => {
    expect(Object.keys(ACTIVITY_CONFIG_SCHEMAS).sort()).toEqual([...ACTIVITY_TYPES].sort());
  });

  it("fills defaults and rejects unknown keys and bad values", () => {
    expect(parseActivityConfig("MULTIPLE_CHOICE", {})).toEqual({ shuffleOptions: true });
    expect(parseActivityConfig("FLASHCARD", undefined)).toEqual({ autoSpeak: false });
    expect(() => parseActivityConfig("FLASHCARD", { speed: 3 })).toThrow();
    expect(() => parseActivityConfig("MATCHING", { pairs: 1 })).toThrow();
    expect(() => parseActivityConfig("MATCHING", {})).toThrow();
    expect(() => parseActivityConfig("PUZZLE", { pieces: 5 })).toThrow();
    expect(parseActivityConfig("PUZZLE", { pieces: 6 })).toEqual({ pieces: 6 });
    expect(parseActivityConfig("PUZZLE", { pieces: 2 })).toEqual({ pieces: 2 });
    expect(() => parseActivityConfig("PUZZLE", { pieces: 3 })).toThrow();
    expect(() => parseActivityConfig("COUNTING", { max: 21 })).toThrow();
    expect(() => parseActivityConfig("SORTING", { bins: [{ key: "a", label: "A" }] })).toThrow();
  });
});
