import {
  BANNED_CLAIM_WORDS,
  type CategoryFacts,
  HIGH_HELP_PER_ATTEMPT,
  type LessonFacts,
  MAX_SUGGESTIONS,
  MIN_ATTEMPTS_OVERALL,
  MIN_LESSON_ATTEMPTS,
  PRACTICE_DISCLAIMER,
  suggestPractice,
} from "./practice-rules";

const lesson = (over: Partial<LessonFacts> = {}): LessonFacts => ({
  lessonId: "l1",
  lessonTitle: "Letters A to C",
  categorySlug: "alphabet",
  categoryTitle: "Alphabet",
  status: "COMPLETED",
  attempts: 3,
  helpTotal: 0,
  activitiesFinished: 3,
  activitiesTotal: 3,
  ...over,
});
const category = (over: Partial<CategoryFacts> = {}): CategoryFacts => ({
  slug: "alphabet",
  title: "Alphabet",
  lessonCount: 9,
  attempts: 5,
  ...over,
});
const facts = (
  over: { totalAttempts?: number; lessons?: LessonFacts[]; categories?: CategoryFacts[] } = {},
) => ({
  totalAttempts: 10,
  lessons: [lesson()],
  categories: [category()],
  ...over,
});

describe("practice suggestions (rule engine)", () => {
  it("gives nothing when there is too little data (fewer than the minimum finished attempts overall)", () => {
    const needy = lesson({ attempts: 3, helpTotal: 30 });
    expect(
      suggestPractice(facts({ totalAttempts: MIN_ATTEMPTS_OVERALL - 1, lessons: [needy] })),
    ).toEqual([]);
    expect(
      suggestPractice(
        facts({ totalAttempts: 0, lessons: [], categories: [category({ attempts: 0 })] }),
      ),
    ).toEqual([]);
    expect(
      suggestPractice(facts({ totalAttempts: MIN_ATTEMPTS_OVERALL, lessons: [needy] })),
    ).toHaveLength(1);
  });

  it("PLAY_AGAIN: a lesson with enough attempts and a high average of second tries and hints", () => {
    const l = lesson({ attempts: 4, helpTotal: 4 * HIGH_HELP_PER_ATTEMPT });
    const [s] = suggestPractice(facts({ lessons: [l] }));
    expect(s).toMatchObject({
      kind: "PLAY_AGAIN",
      lessonId: "l1",
      categorySlug: "alphabet",
      basedOn: { attempts: 4, helpPerAttempt: 2 },
    });
  });

  it("PLAY_AGAIN needs the attempts and the average: just below either gives nothing", () => {
    const few = lesson({ attempts: MIN_LESSON_ATTEMPTS - 1, helpTotal: 99 });
    const calm = lesson({ attempts: 5, helpTotal: 5 * HIGH_HELP_PER_ATTEMPT - 1 });
    expect(suggestPractice(facts({ lessons: [few, calm], categories: [] }))).toEqual([]);
  });

  it("FINISH_LESSON: a lesson that was started but not finished, most finished first, at most two", () => {
    const lessons = [
      lesson({
        lessonId: "a",
        lessonTitle: "A",
        status: "IN_PROGRESS",
        activitiesFinished: 1,
        attempts: 1,
      }),
      lesson({
        lessonId: "b",
        lessonTitle: "B",
        status: "IN_PROGRESS",
        activitiesFinished: 3,
        attempts: 3,
      }),
      lesson({
        lessonId: "c",
        lessonTitle: "C",
        status: "IN_PROGRESS",
        activitiesFinished: 2,
        attempts: 2,
      }),
      lesson({ lessonId: "d", lessonTitle: "D", status: "NOT_STARTED", attempts: 0 }),
    ];
    const out = suggestPractice(facts({ lessons, categories: [] }));
    expect(out.map((s) => [s.kind, s.lessonId])).toEqual([
      ["FINISH_LESSON", "b"],
      ["FINISH_LESSON", "c"],
    ]);
    expect(out[0]!.basedOn).toEqual({ activitiesFinished: 3, activitiesTotal: 3 });
  });

  it("TRY_CATEGORY: a category with lessons for the child and no finished attempts, at most two", () => {
    const categories = [
      category({ slug: "a", title: "A", attempts: 0 }),
      category({ slug: "b", title: "B", attempts: 0 }),
      category({ slug: "c", title: "C", attempts: 0 }),
      category({ slug: "d", title: "D", attempts: 4 }),
      category({ slug: "e", title: "E", attempts: 0, lessonCount: 0 }), // nothing for this child
    ];
    const out = suggestPractice(facts({ lessons: [], categories }));
    expect(out.map((s) => s.categorySlug)).toEqual(["a", "b"]);
    expect(out[0]).toMatchObject({
      kind: "TRY_CATEGORY",
      lessonId: null,
      basedOn: { attempts: 0, lessons: 9 },
    });
  });

  it("shows ideas in a fixed order: play again, then finish, then try, and never the same lesson twice", () => {
    const lessons = [
      lesson({
        lessonId: "x",
        lessonTitle: "X",
        status: "IN_PROGRESS",
        attempts: 3,
        helpTotal: 9,
        activitiesFinished: 2,
      }),
      lesson({
        lessonId: "y",
        lessonTitle: "Y",
        status: "IN_PROGRESS",
        attempts: 1,
        activitiesFinished: 1,
      }),
    ];
    const out = suggestPractice(
      facts({ lessons, categories: [category({ slug: "z", title: "Z", attempts: 0 })] }),
    );
    expect(out.map((s) => [s.kind, s.lessonId ?? s.categorySlug])).toEqual([
      ["PLAY_AGAIN", "x"],
      ["FINISH_LESSON", "y"],
      ["TRY_CATEGORY", "z"],
    ]);
  });

  it("is capped at the maximum, with the highest average first", () => {
    const lessons = Array.from({ length: 9 }, (_, i) =>
      lesson({ lessonId: `l${i}`, lessonTitle: `Lesson ${i}`, attempts: 3, helpTotal: 6 + i }),
    );
    const out = suggestPractice(facts({ lessons }));
    expect(out).toHaveLength(MAX_SUGGESTIONS);
    expect(out[0]!.lessonId).toBe("l8");
  });

  it("is reproducible: the same facts always give the same answer, and the input is not changed", () => {
    const input = facts({
      lessons: [lesson({ attempts: 3, helpTotal: 9 })],
      categories: [category({ slug: "n", title: "N", attempts: 0 })],
    });
    const copy = structuredClone(input);
    expect(suggestPractice(input)).toEqual(suggestPractice(input));
    expect(input).toEqual(copy);
  });

  it("never uses claims about development or ability, in any kind of idea, or in the disclaimer", () => {
    const out = suggestPractice(
      facts({
        lessons: [
          lesson({ attempts: 3, helpTotal: 30 }),
          lesson({ lessonId: "u", lessonTitle: "Unfinished", status: "IN_PROGRESS", attempts: 1 }),
        ],
        categories: [category({ slug: "t", title: "Tried not", attempts: 0 })],
      }),
    );
    expect(out.map((s) => s.kind).sort()).toEqual(["FINISH_LESSON", "PLAY_AGAIN", "TRY_CATEGORY"]);
    const texts = [...out.map((s) => s.reason), PRACTICE_DISCLAIMER];
    for (const text of texts) {
      const words: string[] = text.toLowerCase().match(/[a-z']+/g) ?? [];
      for (const banned of BANNED_CLAIM_WORDS) expect(words).not.toContain(banned);
      expect(text).not.toMatch(/\d/); // no scores or numbers in the words
    }
  });

  it("the banned-word check really catches such claims (so the test above is not hollow)", () => {
    const bad = "Your child is behind and weak at this.";
    const words: string[] = bad.toLowerCase().match(/[a-z']+/g) ?? [];
    expect(BANNED_CLAIM_WORDS.filter((w) => words.includes(w))).toEqual(["behind", "weak"]);
  });

  it("the disclaimer says it is not an assessment", () => {
    expect(PRACTICE_DISCLAIMER).toMatch(/not an assessment/);
    expect(PRACTICE_DISCLAIMER).toMatch(/own pace/);
  });
});
