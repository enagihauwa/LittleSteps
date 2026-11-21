import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { ActiveChildProvider } from "../../children/ActiveChildProvider";
import type { ActivityRendererProps, RendererRegistry } from "./contract";
import { LessonPlayer } from "./LessonPlayer";
import { lessonProgress } from "./progressStore";
import { FlashcardRenderer } from "./renderers/FlashcardRenderer";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
const atBoundary = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/features/break/BreakReminder", () => ({ useBreakReminder: () => ({ atBoundary }) }));
const notFound = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({ childId: "c1" }),
  notFound: () => notFound(),
}));
const play = vi.fn(() => Promise.resolve({ kind: "speech", ended: Promise.resolve() }));
vi.mock("@/hooks/useAudio", () => ({
  useAudio: () => ({ play, muted: false, setMuted: vi.fn() }),
}));
vi.mock("@/components/shared/LottieAnimation", () => ({ LottieAnimation: () => <span /> }));
vi.mock("@/lib/animation/preload", () => ({ preloadAnimations: () => undefined }));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);

const CHILD = { id: "c1", nickname: "Mia", ageGroup: "AGE_3", avatarKey: "fox", createdAt: "x" };
const LESSON = {
  id: "l1",
  slug: "a-to-c",
  title: "Letters A to C",
  iconKey: null,
  minAgeGroup: "AGE_2",
  activities: [
    { id: "a1", type: "FLASHCARD", title: "Meet the letters" },
    { id: "a2", type: "MULTIPLE_CHOICE", title: "Find the picture" },
    { id: "a3", type: "MATCHING", title: "Match them up" },
  ],
};
const activity = (id: string, type: string, title: string, instruction: string | null) => ({
  id,
  lessonId: "l1",
  type,
  title,
  instruction,
  audioKey: null,
  config: {},
  questions: [],
});
const ACTIVITIES: Record<string, unknown> = {
  a1: activity("a1", "FLASHCARD", "Meet the letters", "Tap a card to hear it"),
  a2: activity("a2", "MULTIPLE_CHOICE", "Find the picture", null),
  a3: activity("a3", "MATCHING", "Match them up", "Join each pair"),
};

/** A stand-in game: a hint button, and a finish button that reports two wrong tries. */
function Stub({ activity: a, onComplete, onHint }: ActivityRendererProps) {
  return (
    <div>
      <p>{`playing ${a.type}`}</p>
      <button onClick={onHint}>hint</button>
      <button onClick={() => onComplete({ misses: 2 })}>finish</button>
    </div>
  );
}
const ALL: RendererRegistry = { FLASHCARD: Stub, MULTIPLE_CHOICE: Stub, MATCHING: Stub };

/** A stand-in for the attempts API: starts give ids, completes give stars and lesson progress. */
let attemptCount = 0;
/** Badges the fake server reports as just earned, one list for each finished activity in turn. */
let earned: Record<string, unknown>[][] = [];
let finishedActivities: string[] = [];
let postFailures: ApiError[] = [];
const attemptServer = (path: string, body: unknown) => {
  const queued = postFailures.shift();
  if (queued) return Promise.reject(queued);
  if (path === "/children/c1/attempts") {
    attemptCount += 1;
    return Promise.resolve({
      id: `att${attemptCount}`,
      activityId: (body as { activityId: string }).activityId,
    });
  }
  if (/^\/children\/c1\/attempts\/att\d+\/complete$/.test(path)) {
    finishedActivities.push(path);
    const done = finishedActivities.length;
    return Promise.resolve({
      id: path.split("/")[4],
      stars: 3,
      newRewards: earned.shift() ?? [],
      lessonProgress: {
        lessonId: "l1",
        status: done >= 3 ? "COMPLETED" : "IN_PROGRESS",
        bestStars: done >= 3 ? 3 : 1,
      },
    });
  }
  return Promise.reject(
    new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
  );
};

let failures: Record<string, ApiError[]> = {};
const server = (path: string) => {
  const queued = failures[path]?.shift();
  if (queued) return Promise.reject(queued);
  if (path === "/children/c1") return Promise.resolve(CHILD);
  if (path === "/lessons/l1") return Promise.resolve(LESSON);
  const match = /^\/activities\/(\w+)$/.exec(path);
  if (match && ACTIVITIES[match[1]!]) return Promise.resolve(ACTIVITIES[match[1]!]);
  return Promise.reject(
    new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" }),
  );
};

beforeEach(() => {
  failures = {};
  lessonProgress.clearAll();
  notFound.mockClear();
  play.mockClear();
  atBoundary.mockClear();
  get.mockReset().mockImplementation(server);
  attemptCount = 0;
  earned = [];
  finishedActivities = [];
  postFailures = [];
  post.mockReset().mockImplementation(attemptServer as never);
});

function renderPlayer(props: Partial<React.ComponentProps<typeof LessonPlayer>> = {}) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } })}
    >
      <ActiveChildProvider>
        <LessonPlayer lessonId="l1" renderers={ALL} {...props} />
      </ActiveChildProvider>
    </QueryClientProvider>,
  );
}

const finish = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole("button", { name: "finish" }));

describe("LessonPlayer", () => {
  it("plays the activities in order, with the progress shown, and ends with the completion screen", async () => {
    const user = userEvent.setup();
    renderPlayer();
    expect(await screen.findByRole("heading", { name: "Meet the letters" })).toBeInTheDocument();
    expect(screen.getByText("playing FLASHCARD")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Activity 1 of 3" })).toBeInTheDocument();
    await finish(user);
    expect(await screen.findByRole("heading", { name: "Find the picture" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Activity 2 of 3" })).toBeInTheDocument();
    await finish(user);
    expect(await screen.findByRole("heading", { name: "Match them up" })).toBeInTheDocument();
    await finish(user);
    expect(await screen.findByRole("heading", { name: "Lesson complete!" })).toBeInTheDocument();
  });

  it("shows the instruction in words and can speak it", async () => {
    const user = userEvent.setup();
    renderPlayer();
    expect(await screen.findByText("Tap a card to hear it")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hear what to do" }));
    expect(play).toHaveBeenCalledWith({ audioKey: undefined, text: "Tap a card to hear it" });
  });

  it("with the real flashcard renderer inside the player, the two sound buttons have different names", async () => {
    get.mockImplementation((path: string) =>
      path === "/activities/a1"
        ? Promise.resolve({
            ...(ACTIVITIES["a1"] as object),
            questions: [
              {
                id: "q1",
                prompt: "A is for apple",
                audioKey: null,
                mediaKey: "alphabet.apple",
                options: [],
              },
            ],
          })
        : server(path),
    );
    const user = userEvent.setup();
    renderPlayer({ renderers: { FLASHCARD: FlashcardRenderer } });
    expect(await screen.findByText("A is for apple")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Hear it" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Hear what to do" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Hear it" }));
    expect(play).toHaveBeenLastCalledWith({ audioKey: undefined, text: "A is for apple" });
    await user.click(screen.getByRole("button", { name: "Hear what to do" }));
    expect(play).toHaveBeenLastCalledWith({ audioKey: undefined, text: "Tap a card to hear it" });
  });

  it("only loads each activity when its turn comes", async () => {
    const user = userEvent.setup();
    renderPlayer();
    await screen.findByText("playing FLASHCARD");
    expect(get).toHaveBeenCalledWith("/activities/a1", expect.anything());
    expect(get).not.toHaveBeenCalledWith("/activities/a2", expect.anything());
    await finish(user);
    await screen.findByText("playing MULTIPLE_CHOICE");
    expect(get).toHaveBeenCalledWith("/activities/a2", expect.anything());
  });

  it("tells the finish callback what happened in each activity, including misses and hints", async () => {
    const onFinish = vi.fn();
    const user = userEvent.setup();
    renderPlayer({ onFinish });
    await screen.findByText("playing FLASHCARD");
    await user.click(screen.getByRole("button", { name: "hint" }));
    await user.click(screen.getByRole("button", { name: "hint" }));
    await finish(user);
    await screen.findByText("playing MULTIPLE_CHOICE");
    await finish(user);
    await screen.findByText("playing MATCHING");
    await finish(user);
    await screen.findByRole("heading", { name: "Lesson complete!" });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith([
      { activityId: "a1", type: "FLASHCARD", skipped: false, misses: 2, hints: 2 },
      { activityId: "a2", type: "MULTIPLE_CHOICE", skipped: false, misses: 2, hints: 0 },
      { activityId: "a3", type: "MATCHING", skipped: false, misses: 2, hints: 0 },
    ]);
  });

  describe("an activity type with no renderer", () => {
    it("is skipped without a screen, noting it was skipped, and the lesson still ends", async () => {
      const onFinish = vi.fn();
      const user = userEvent.setup();
      renderPlayer({ renderers: { FLASHCARD: Stub }, onFinish });
      await screen.findByText("playing FLASHCARD");
      await finish(user);
      await screen.findByRole("heading", { name: "Lesson complete!" });
      expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
      expect(get).not.toHaveBeenCalledWith("/activities/a2", expect.anything()); // nothing to load
      expect(onFinish.mock.calls[0]![0].map((p: { skipped: boolean }) => p.skipped)).toEqual([
        false,
        true,
        true,
      ]);
    });

    it("a lesson of only unknown types goes straight to the end", async () => {
      renderPlayer({ renderers: {} });
      expect(await screen.findByRole("heading", { name: "Lesson complete!" })).toBeInTheDocument();
      expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    });
  });

  describe("saving what the child did (TKT-059)", () => {
    const posted = () => post.mock.calls.map((c) => [c[0], c[1]]);
    const networkError = () => new ApiError({ kind: "network", status: 0, message: "boom" });

    it("starts an attempt when an activity is shown, and sends hints and wrong tries when it is finished", async () => {
      const user = userEvent.setup();
      renderPlayer();
      await screen.findByText("playing FLASHCARD");
      await waitFor(() =>
        expect(posted()).toContainEqual(["/children/c1/attempts", { activityId: "a1" }]),
      );
      await user.click(screen.getByRole("button", { name: "hint" }));
      await finish(user); // a1: one hint, two wrong tries
      await waitFor(() =>
        expect(posted()).toContainEqual([
          "/children/c1/attempts/att1/complete",
          { hintsUsed: 1, retries: 2 },
        ]),
      );
      await screen.findByText("playing MULTIPLE_CHOICE");
      expect(posted()).toContainEqual(["/children/c1/attempts", { activityId: "a2" }]);
      expect(posted()).not.toContainEqual(["/children/c1/attempts", { activityId: "a3" }]); // not before its turn
    });

    it("never sends stars, only what the child did", async () => {
      const user = userEvent.setup();
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByRole("heading", { name: "Lesson complete!" });
      for (const [, body] of posted()) expect(JSON.stringify(body)).not.toMatch(/stars/);
    });

    it("shows the stars the server confirmed on the completion screen", async () => {
      const user = userEvent.setup();
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      expect(await screen.findByText("You earned 3 stars!")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "3 of 3 stars" })).toBeInTheDocument();
    });

    it("refreshes the home and lesson screens' data once results are saved", async () => {
      const user = userEvent.setup();
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const invalidate = vi.spyOn(client, "invalidateQueries");
      render(
        <QueryClientProvider client={client}>
          <ActiveChildProvider>
            <LessonPlayer lessonId="l1" renderers={ALL} />
          </ActiveChildProvider>
        </QueryClientProvider>,
      );
      await finish(user);
      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ["children", "c1", "categories"] }),
      );
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["children", "c1", "progress"] });
    });

    it("a failed save never stops the child: a friendly message, Try again saves it, and nothing is lost", async () => {
      const user = userEvent.setup();
      renderPlayer();
      let failedOnce = false;
      post.mockImplementation(((path: string, body: unknown) => {
        if (!failedOnce && path.endsWith("/att1/complete")) {
          failedOnce = true;
          return Promise.reject(networkError());
        }
        return attemptServer(path, body);
      }) as never);
      for (let i = 0; i < 3; i++) await finish(user);
      expect(await screen.findByText(/We could not save your stars just now/)).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/boom|error|failed|network/i);
      expect(screen.queryByText(/You earned/)).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Lesson complete!" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText(/You earned/)).toBeInTheDocument();
      expect(screen.queryByText(/We could not save/)).not.toBeInTheDocument();
    });

    it("Keep playing hides the message and leaves the lesson usable", async () => {
      const user = userEvent.setup();
      renderPlayer();
      post.mockImplementation(((path: string, body: unknown) =>
        path.endsWith("/complete")
          ? Promise.reject(networkError())
          : attemptServer(path, body)) as never);
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByText(/We could not save your stars just now/);
      await user.click(screen.getByRole("button", { name: "Keep playing" }));
      expect(screen.queryByText(/We could not save/)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Play again" })).toBeInTheDocument();
    });

    it("an attempt that could not be started is started again when saving", async () => {
      const user = userEvent.setup();
      renderPlayer();
      postFailures = [networkError()]; // the first start fails
      for (let i = 0; i < 3; i++) await finish(user);
      expect(await screen.findByText("You earned 3 stars!")).toBeInTheDocument();
      expect(
        posted().filter(([path]) => path === "/children/c1/attempts").length,
      ).toBeGreaterThanOrEqual(4);
    });

    it("an attempt the server has expired (409) is started again and the same result is saved", async () => {
      const user = userEvent.setup();
      renderPlayer();
      let expired = false;
      post.mockImplementation(((path: string, body: unknown) => {
        if (!expired && path.endsWith("/att1/complete")) {
          expired = true;
          return Promise.reject(
            new ApiError({ kind: "http", status: 409, code: "CONFLICT", message: "x" }),
          );
        }
        return attemptServer(path, body);
      }) as never);
      for (let i = 0; i < 3; i++) await finish(user);
      expect(await screen.findByText(/You earned/)).toBeInTheDocument();
      const completes = posted().filter(([path]) => String(path).endsWith("/complete"));
      const same = completes.filter(
        ([, body]) => JSON.stringify(body) === JSON.stringify({ hintsUsed: 0, retries: 2 }),
      );
      expect(same.length).toBeGreaterThanOrEqual(4); // a1 twice (409, then the new attempt), a2, a3
    });

    it("an activity with no renderer is skipped and has no attempt", async () => {
      renderPlayer({ renderers: { FLASHCARD: Stub } });
      await screen.findByText("playing FLASHCARD");
      expect(posted()).not.toContainEqual(["/children/c1/attempts", { activityId: "a2" }]);
    });

    it("Play again starts new attempts", async () => {
      const user = userEvent.setup();
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByText("You earned 3 stars!");
      const before = posted().filter(([path]) => path === "/children/c1/attempts").length;
      await user.click(screen.getByRole("button", { name: "Play again" }));
      await screen.findByText("playing FLASHCARD");
      await waitFor(() =>
        expect(posted().filter(([path]) => path === "/children/c1/attempts").length).toBe(
          before + 1,
        ),
      );
    });
  });

  describe("the parent's break reminder (TKT-060)", () => {
    it("is asked at each stopping point (an activity finished), and never during a game", async () => {
      const user = userEvent.setup();
      renderPlayer();
      await screen.findByText("playing FLASHCARD");
      await user.click(screen.getByRole("button", { name: "hint" }));
      expect(atBoundary).not.toHaveBeenCalled(); // not on opening, not on a hint, not mid-game
      await finish(user);
      expect(atBoundary).toHaveBeenCalledTimes(1);
      await screen.findByText("playing MULTIPLE_CHOICE");
      expect(atBoundary).toHaveBeenCalledTimes(1);
      await finish(user);
      await finish(user);
      expect(atBoundary).toHaveBeenCalledTimes(3);
    });
  });

  describe("badges earned (TKT-063)", () => {
    const BADGE = {
      code: "first-lesson",
      title: "First lesson!",
      description: "You finished your very first lesson.",
      type: "MILESTONE",
      iconKey: "seedling",
    };

    it("shows nothing extra when no badge was earned", async () => {
      const user = userEvent.setup();
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByText("You earned 3 stars!");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("reveals a newly earned badge once the lesson ends, with its name, words and art", async () => {
      const user = userEvent.setup();
      earned = [[], [BADGE], []];
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      const dialog = await screen.findByRole("dialog", { name: "You earned a badge!" });
      expect(dialog).toHaveTextContent("First lesson!");
      expect(dialog).toHaveTextContent("You finished your very first lesson.");
      expect(dialog.querySelector('[data-badge="seedling"]')).not.toBeNull();
      // The completion screen is behind it, and the stars are there when it is dismissed.
      await user.click(screen.getByRole("button", { name: "Hooray!" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByText("You earned 3 stars!")).toBeInTheDocument();
    });

    it("shows each badge once: Play again and finishing again does not show it again", async () => {
      const user = userEvent.setup();
      earned = [[], [BADGE], []];
      renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      await user.click(await screen.findByRole("button", { name: "Hooray!" }));
      await user.click(screen.getByRole("button", { name: "Play again" }));
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByText("You earned 3 stars!");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("a badge from a save that had to be retried is still revealed, once", async () => {
      const user = userEvent.setup();
      earned = [[BADGE], [], []];
      renderPlayer();
      let failing = true;
      const normal = post.getMockImplementation()!;
      post.mockImplementation(((path: string, body: unknown) =>
        failing && path.endsWith("/complete")
          ? Promise.reject(new ApiError({ kind: "network", status: 0, message: "x" }))
          : normal(path, body)) as never);
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByText(/We could not save your stars just now/);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      failing = false;
      await user.click(screen.getByRole("button", { name: "Try again" }));
      const dialog = await screen.findByRole("dialog", { name: "You earned a badge!" });
      expect(dialog).toHaveTextContent("First lesson!");
    });

    it("has no accessibility violations with the reveal open", async () => {
      const user = userEvent.setup();
      earned = [[BADGE], [], []];
      const { container } = renderPlayer();
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByRole("dialog", { name: "You earned a badge!" });
      await expectNoA11yViolations(container);
    });
  });

  describe("the completion screen", () => {
    async function complete(user: ReturnType<typeof userEvent.setup>) {
      for (let i = 0; i < 3; i++) await finish(user);
      await screen.findByRole("heading", { name: "Lesson complete!" });
    }

    it("celebrates with words and a sound, and offers to play again or go back to the category", async () => {
      const user = userEvent.setup();
      renderPlayer({ categorySlug: "alphabet" });
      await complete(user);
      expect(
        screen.getAllByRole("status").some((el) => el.textContent?.includes("Well done!")),
      ).toBe(true);
      expect(play).toHaveBeenCalledWith({ audioKey: "pop", text: "Well done!" });
      expect(screen.getByRole("link", { name: "Back to lessons" })).toHaveAttribute(
        "href",
        "/play/c1/categories/alphabet",
      );
    });

    it("Play again starts from the first activity", async () => {
      const user = userEvent.setup();
      renderPlayer();
      await complete(user);
      await user.click(screen.getByRole("button", { name: "Play again" }));
      expect(await screen.findByRole("heading", { name: "Meet the letters" })).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Activity 1 of 3" })).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
      const user = userEvent.setup();
      const { container } = renderPlayer({ categorySlug: "alphabet" });
      await complete(user);
      await expectNoA11yViolations(container);
    });
  });

  describe("the way out", () => {
    it("Stop for now goes back to the category the child came from", async () => {
      renderPlayer({ categorySlug: "animals" });
      expect(await screen.findByRole("link", { name: "Stop for now" })).toHaveAttribute(
        "href",
        "/play/c1/categories/animals",
      );
    });

    it("without a category, it goes to the child's home", async () => {
      renderPlayer();
      expect(await screen.findByRole("link", { name: "Stop for now" })).toHaveAttribute(
        "href",
        "/play/c1",
      );
    });
  });

  describe("resume in memory", () => {
    it("carries on from the same activity after leaving and coming back, and starts over once finished", async () => {
      const user = userEvent.setup();
      const first = renderPlayer();
      await finish(user);
      await screen.findByRole("heading", { name: "Find the picture" });
      first.unmount();

      const second = renderPlayer();
      expect(await screen.findByRole("heading", { name: "Find the picture" })).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Activity 2 of 3" })).toBeInTheDocument();
      await finish(user);
      await finish(user);
      await screen.findByRole("heading", { name: "Lesson complete!" });
      second.unmount();

      renderPlayer();
      expect(await screen.findByRole("heading", { name: "Meet the letters" })).toBeInTheDocument();
    });

    it("keeps each child and each lesson apart", () => {
      lessonProgress.set("c1", "l1", 2);
      expect(lessonProgress.get("c1", "l1")).toBe(2);
      expect(lessonProgress.get("c2", "l1")).toBe(0);
      expect(lessonProgress.get("c1", "l2")).toBe(0);
    });
  });

  describe("when something goes wrong", () => {
    const network = () => new ApiError({ kind: "network", status: 0, message: "x" });

    it("a lesson that cannot be loaded says so kindly and can be retried", async () => {
      // The app retries a failed load twice by itself, so it takes three failures to reach the error screen.
      failures["/lessons/l1"] = [network(), network(), network()];
      const user = userEvent.setup();
      renderPlayer();
      await user.click(await screen.findByRole("button", { name: /try again/i }));
      expect(await screen.findByRole("heading", { name: "Meet the letters" })).toBeInTheDocument();
    });

    it("an activity that cannot be loaded says so kindly and can be retried, keeping the place", async () => {
      failures["/activities/a2"] = [network(), network(), network()];
      const user = userEvent.setup();
      renderPlayer();
      await finish(user);
      const retry = await screen.findByRole("button", { name: /try again/i });
      expect(document.body.textContent).not.toMatch(/status|error code|stack/i);
      await user.click(retry);
      expect(await screen.findByText("playing MULTIPLE_CHOICE")).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Activity 2 of 3" })).toBeInTheDocument();
    });

    it("a lesson that does not exist shows the child-friendly not-found page", async () => {
      renderPlayer({ lessonId: "missing" });
      await waitFor(() => expect(notFound).toHaveBeenCalled());
    });

    it("a lesson with no activities says so and goes back", async () => {
      get.mockImplementation((path: string) =>
        path === "/lessons/l1" ? Promise.resolve({ ...LESSON, activities: [] }) : server(path),
      );
      renderPlayer({ categorySlug: "alphabet" });
      expect(await screen.findByText(/no games yet/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
        "href",
        "/play/c1/categories/alphabet",
      );
    });
  });

  it("has no accessibility violations while playing", async () => {
    const { container } = renderPlayer({ categorySlug: "alphabet" });
    await screen.findByText("playing FLASHCARD");
    await expectNoA11yViolations(container);
  });
});
