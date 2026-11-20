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

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));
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
  get.mockReset().mockImplementation(server);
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

  describe("an activity type with no renderer yet", () => {
    it("shows a friendly 'coming soon' and lets the child carry on, noting it was skipped", async () => {
      const onFinish = vi.fn();
      const user = userEvent.setup();
      renderPlayer({ renderers: { FLASHCARD: Stub }, onFinish });
      await screen.findByText("playing FLASHCARD");
      await finish(user);
      expect(await screen.findByText("This game is coming soon!")).toBeInTheDocument();
      expect(get).not.toHaveBeenCalledWith("/activities/a2", expect.anything()); // nothing to load
      await user.click(screen.getByRole("button", { name: "Next" }));
      await user.click(await screen.findByRole("button", { name: "Next" }));
      await screen.findByRole("heading", { name: "Lesson complete!" });
      expect(onFinish.mock.calls[0]![0].map((p: { skipped: boolean }) => p.skipped)).toEqual([
        false,
        true,
        true,
      ]);
    });

    it("a lesson of only unknown types can still be walked through to the end", async () => {
      const user = userEvent.setup();
      renderPlayer({ renderers: {} });
      for (let i = 0; i < 3; i++)
        await user.click(await screen.findByRole("button", { name: "Next" }));
      expect(await screen.findByRole("heading", { name: "Lesson complete!" })).toBeInTheDocument();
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
      expect(screen.getByRole("status")).toHaveTextContent("Well done!");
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
