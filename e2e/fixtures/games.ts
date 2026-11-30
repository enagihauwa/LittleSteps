import { type APIRequestContext, expect, type Locator, type Page } from "@playwright/test";

/**
 * Plays any seeded activity through the real screens (TKT-075). The right answers come from the
 * API (the same data the game itself is given), so the helper works for every lesson in the seed
 * and keeps working when content is added.
 *
 * Three ways to play, as the games offer them:
 * - `tap`: click or tap (tap an item, then tap its place);
 * - `keyboard`: focus the control and press Enter (every control is a real button);
 * - `drag`: a mouse drag (desktop only; a touch drag needs a real device).
 */
export type Method = "tap" | "keyboard" | "drag";

export interface ApiOption {
  id: string;
  label: string | null;
  isCorrect: boolean;
  matchGroup: string | null;
}
export interface ApiQuestion {
  id: string;
  prompt: string | null;
  options: ApiOption[];
}
export interface ApiActivity {
  id: string;
  type: string;
  title: string;
  config: Record<string, unknown>;
  questions: ApiQuestion[];
}
export interface ApiLesson {
  id: string;
  title: string;
  category: string;
  activities: { id: string; type: string; title: string }[];
}

const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const exact = (text: string) => new RegExp(`^${escapeForRegExp(text)}$`, "i");
/** A control's visible text may start with a picture (an emoji), so match the word at the end. */
const endsWith = (text: string) => new RegExp(`${escapeForRegExp(text)}$`, "i");

/** Every published lesson the child can see, with its activities, from the API. */
export async function allLessons(
  request: APIRequestContext,
  childId: string,
): Promise<ApiLesson[]> {
  const categories = await (await request.get(`/api/v1/children/${childId}/categories`)).json();
  const lessons: ApiLesson[] = [];
  for (const category of categories as { slug: string }[]) {
    const list = await (
      await request.get(`/api/v1/children/${childId}/categories/${category.slug}/lessons`)
    ).json();
    for (const summary of list as { id: string }[]) {
      const detail = await (await request.get(`/api/v1/lessons/${summary.id}`)).json();
      lessons.push({ ...detail, category: category.slug });
    }
  }
  return lessons;
}

export async function activityOf(request: APIRequestContext, id: string): Promise<ApiActivity> {
  return (await request.get(`/api/v1/activities/${id}`)).json();
}

/** Press a control the way the chosen method says. A drag is not possible here, so it taps. */
async function press(control: Locator, method: Method) {
  if (method === "keyboard") {
    await control.focus();
    await control.page().keyboard.press("Enter");
  } else {
    await control.click();
  }
}

/** Drags with the mouse and lets go only once the game shows the target as the one under it. */
async function drag(page: Page, from: Locator, to: Locator) {
  // Near the edge of the window the page scrolls by itself while dragging. A tall window keeps
  // every piece well inside the view (the games are at most a screen and a half high).
  const size = page.viewportSize();
  if (size && size.height < 1400) await page.setViewportSize({ width: size.width, height: 1400 });
  await from.scrollIntoViewIfNeeded();
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("Nothing to drag, or nowhere to drop it");
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
  await expect(to).toHaveAttribute("data-over", "true");
  await page.mouse.up();
}

/** Place an item: by dragging it onto its place, or by tapping the item and then the place. */
async function place(page: Page, item: Locator, target: Locator, method: Method) {
  if (method === "drag") return drag(page, item, target);
  await press(item, method);
  await press(target, method);
}

async function playFlashcards(page: Page, activity: ApiActivity, method: Method) {
  for (let i = 0; i < activity.questions.length - 1; i += 1) {
    await press(page.getByRole("button", { name: "Next" }), method);
  }
  await press(page.getByRole("button", { name: "All done" }), method);
}

async function playChoice(page: Page, activity: ApiActivity, method: Method) {
  for (const question of activity.questions) {
    if (question.prompt)
      await expect(page.getByRole("heading", { name: question.prompt })).toBeVisible();
    const right = question.options.find((o) => o.isCorrect);
    if (!right?.label) throw new Error(`No right answer to tap for "${question.prompt}"`);
    await press(
      page
        .getByRole("group", { name: "Choose an answer" })
        .getByRole("button", { name: exact(right.label) }),
      method,
    );
  }
}

async function playMatching(page: Page, activity: ApiActivity, method: Method) {
  for (const question of activity.questions) {
    const groups = new Map<string, ApiOption[]>();
    for (const option of question.options) {
      const key = option.matchGroup ?? "";
      groups.set(key, [...(groups.get(key) ?? []), option]);
    }
    for (const [left, right] of groups.values() as IterableIterator<[ApiOption, ApiOption]>) {
      await place(
        page,
        page.locator('[data-side="left"]').filter({ hasText: endsWith(left.label ?? "") }),
        page.locator('[data-side="right"]').filter({ hasText: endsWith(right.label ?? "") }),
        method,
      );
    }
  }
}

/** Cards are shuffled and face down, so learn where each word is by turning cards, then pair them. */
async function playMemory(page: Page, activity: ApiActivity, method: Method) {
  const cards = page.getByRole("group", { name: "Cards" }).getByRole("button");
  const total = await cards.count();
  const faces = new Map<number, string>();
  const done = new Set<number>();
  const indexes = [...Array(total).keys()];

  const group = page.getByRole("group", { name: "Cards" });
  /**
   * Turn a card face up and remember the word on it. Returns false when the game ended with this
   * turn (the last pair was found, so the cards are gone and the lesson moves on).
   */
  const turn = async (index: number) => {
    await press(cards.nth(index), method);
    await expect
      .poll(async () =>
        (await group.count()) === 0 ? "gone" : await cards.nth(index).getAttribute("data-face"),
      )
      .toMatch(/^(up|gone)$/);
    if ((await group.count()) === 0) return false;
    const text = await cards.nth(index).innerText();
    faces.set(
      index,
      text
        .replace(/matched/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase(),
    );
    return true;
  };
  /** After two cards are up: a pair stays; otherwise wait for both to turn back by themselves. */
  const settle = async (a: number, b: number) => {
    if (faces.get(a) === faces.get(b)) {
      done.add(a);
      done.add(b);
      return;
    }
    await expect(cards.nth(a)).toHaveAttribute("data-face", "down");
    await expect(cards.nth(b)).toHaveAttribute("data-face", "down");
  };

  for (let guard = 0; guard < total * 3 && done.size < total; guard += 1) {
    const first = indexes.find((i) => !done.has(i));
    if (first === undefined) break;
    if (!(await turn(first))) return;
    const known = indexes.find(
      (i) => i !== first && !done.has(i) && faces.get(i) === faces.get(first),
    );
    const second = known ?? indexes.find((i) => i !== first && !done.has(i) && !faces.has(i));
    if (second === undefined) break;
    if (!(await turn(second))) return; // the last pair: the game is over
    await settle(first, second);
  }
  expect(done.size, `every card of "${activity.title}" paired`).toBe(total);
}

async function playPuzzle(page: Page, activity: ApiActivity, method: Method) {
  for (let q = 0; q < activity.questions.length; q += 1) {
    const pieces = await page.locator("[data-piece]").count();
    for (let i = 0; i < pieces; i += 1) {
      await place(
        page,
        page.locator(`[data-piece="${i}"]`),
        page.locator(`[data-slot="${i}"]`),
        method,
      );
    }
    await press(page.getByRole("button", { name: "All done" }), method === "drag" ? "tap" : method);
  }
}

async function playSorting(page: Page, activity: ApiActivity, method: Method) {
  for (const question of activity.questions) {
    for (const option of question.options) {
      await place(
        page,
        page.locator(`[data-item="${option.id}"]`),
        page.locator(`[data-bin="${option.matchGroup}"]`),
        method,
      );
    }
    await press(page.getByRole("button", { name: "All done" }), method === "drag" ? "tap" : method);
  }
}

async function playCounting(page: Page, activity: ApiActivity, method: Method) {
  for (const question of activity.questions) {
    const objects = page
      .getByRole("group", { name: /^Tap each .* to count it$/ })
      .getByRole("button");
    const n = await objects.count();
    for (let i = 0; i < n; i += 1) await press(objects.nth(i), method);
    const right = question.options.find((o) => o.isCorrect);
    await expect(page.getByText(`That is ${right?.label}!`)).toBeVisible();
    await press(
      page
        .getByRole("region", { name: "Which number is it?" })
        .getByRole("button", { name: exact(right?.label ?? "") }),
      method,
    );
  }
}

/** The ways a type can be played, for choosing what to test. */
export const METHODS: Record<string, Method[]> = {
  FLASHCARD: ["tap", "keyboard"],
  MULTIPLE_CHOICE: ["tap", "keyboard"],
  PICTURE_RECOGNITION: ["tap", "keyboard"],
  MATCHING: ["tap", "keyboard", "drag"],
  MEMORY: ["tap", "keyboard"],
  PUZZLE: ["tap", "keyboard", "drag"],
  SORTING: ["tap", "keyboard", "drag"],
  COUNTING: ["tap", "keyboard"],
};

/**
 * A game's code arrives when it is first needed (TKT-079), so its title can show before it does.
 * Wait before counting or looking at anything in the game.
 */
export async function gameReady(page: Page) {
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
}

/** Plays one activity that is on screen, to the end. `method` applies to `onlyType` (others tap). */
export async function playActivity(page: Page, activity: ApiActivity, method: Method) {
  await gameReady(page);
  switch (activity.type) {
    case "FLASHCARD":
      return playFlashcards(page, activity, method);
    case "MULTIPLE_CHOICE":
    case "PICTURE_RECOGNITION":
      return playChoice(page, activity, method);
    case "MATCHING":
      return playMatching(page, activity, method);
    case "MEMORY":
      return playMemory(page, activity, method);
    case "PUZZLE":
      return playPuzzle(page, activity, method);
    case "SORTING":
      return playSorting(page, activity, method);
    case "COUNTING":
      return playCounting(page, activity, method);
    default:
      throw new Error(`No way to play ${activity.type} yet`);
  }
}

/**
 * Opens a lesson from the child's own screens and plays every activity in it. The chosen method
 * is used for activities of `type`; any others in the lesson are tapped.
 */
export async function playLesson(
  page: Page,
  request: APIRequestContext,
  lesson: ApiLesson,
  childId: string,
  type: string,
  method: Method,
) {
  await page.goto(`/play/${childId}/categories/${lesson.category}`);
  await page.getByRole("link", { name: new RegExp(`^${lesson.title}`) }).click();
  for (const summary of lesson.activities) {
    const activity = await activityOf(request, summary.id);
    await expect(page.getByText(activity.title, { exact: true }).first()).toBeVisible();
    if (activity.type !== type) {
      await playActivity(page, activity, "tap");
    } else {
      await playActivity(page, activity, method);
    }
  }
  await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
}
