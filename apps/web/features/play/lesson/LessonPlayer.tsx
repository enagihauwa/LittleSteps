"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense, useEffect, useRef, useState } from "react";

import { Celebration, PageTransition } from "@/components/delight";
import { AudioButton } from "@/components/shared/AudioButton";
import { LoadingState } from "@/components/shared/LoadingState";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { BigButton, ProgressDots, StarMeter } from "@/components/ui-child";
import { BIG_BUTTON_SIZES, BIG_BUTTON_VARIANTS } from "@/components/ui-child/BigButton";
import { useBreakReminder } from "@/features/break/BreakReminder";
import { BadgeReveal } from "@/features/rewards/BadgeReveal";
import type { Reward } from "@/features/rewards/rewardsData";
import { useCelebration } from "@/hooks/useCelebration";
import { useHydrated } from "@/hooks/useHydrated";
import { useKeepFocus } from "@/hooks/useKeepFocus";
import { queryKeys } from "@/lib/query/query-keys";
import { categoryHref, childHome, rewardsHref } from "@/lib/routes";
import { isApiError } from "@/services/api-error";

import { useActiveChild } from "../../children/ActiveChildProvider";
import { attemptApi, AttemptRecorder, type LessonProgress } from "./attemptRecorder";
import type { ActivityData, ActivityRenderer, PlayedActivity, RendererRegistry } from "./contract";
import { type LessonData, useActivity, useLesson } from "./lessonData";
import { lessonProgress } from "./progressStore";
import { preloadRenderer, RENDERERS } from "./renderers";

interface PlayerProps {
  lessonId: string;
  /** The category the child came from, for the way back (already checked as a plain slug). */
  categorySlug?: string;
  /** Which renderer plays each activity type. Tests pass stubs; the app uses the real registry. */
  renderers?: RendererRegistry;
  /** Called once with what happened in each activity, when the lesson is finished. */
  onFinish?: (played: PlayedActivity[]) => void;
}

const linkClasses = (variant: keyof typeof BIG_BUTTON_VARIANTS) =>
  [
    "inline-flex cursor-pointer touch-manipulation items-center justify-center gap-3",
    "rounded-control font-heading font-bold shadow-card",
    BIG_BUTTON_VARIANTS[variant],
    BIG_BUTTON_SIZES.md,
  ].join(" ");

/**
 * The lesson player: loads a lesson, plays its activities one after another with a progress
 * indicator, and ends with a completion screen. It knows nothing about how any game works: each
 * activity is handed to the renderer registered for its type (the contract is in contract.ts and
 * docs/ACTIVITY_RENDERERS.md). A type with no renderer is skipped without a screen. Where the child got to is remembered in memory, so leaving and returning
 * in the same visit continues from the same activity. A failed load says so kindly and can be
 * retried.
 */
export function LessonPlayer({
  lessonId,
  categorySlug,
  renderers = RENDERERS,
  onFinish,
}: PlayerProps) {
  const child = useActiveChild();
  const lesson = useLesson(lessonId);

  if (lesson.isError && isApiError(lesson.error) && lesson.error.status === 404) notFound();

  const exitHref = categorySlug ? categoryHref(child.id, categorySlug) : childHome(child.id);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 p-4 md:p-6">
      <QueryBoundary
        query={lesson}
        variant="child"
        isEmpty={(data) => data.activities.length === 0}
        empty={
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="font-heading text-kid-title font-bold">
              This lesson has no games yet. Ask a grown-up to help!
            </p>
            <Link href={exitHref} className={linkClasses("primary")}>
              Back
            </Link>
          </div>
        }
      >
        {(data) => (
          <Player
            lesson={data}
            childId={child.id}
            exitHref={exitHref}
            renderers={renderers}
            onFinish={onFinish}
          />
        )}
      </QueryBoundary>
    </div>
  );
}

function Player({
  lesson,
  childId,
  exitHref,
  renderers,
  onFinish,
}: {
  lesson: LessonData;
  childId: string;
  exitHref: string;
  renderers: RendererRegistry;
  onFinish?: (played: PlayedActivity[]) => void;
}) {
  const total = lesson.activities.length;
  const [index, setIndex] = useState(() =>
    Math.min(lessonProgress.get(childId, lesson.id), total - 1),
  );
  const [done, setDone] = useState(false);
  const played = useRef<PlayedActivity[]>([]);
  const hints = useRef(0);
  const { celebration, celebrate, clear } = useCelebration();
  const queryClient = useQueryClient();
  const { atBoundary } = useBreakReminder();
  const keepFocus = useKeepFocus<HTMLDivElement>();
  // One recorder for this play of the lesson: it keeps results that could not be saved yet.
  const [recorder] = useState(
    () =>
      new AttemptRecorder(attemptApi(childId), () => {
        // What the child sees on the home and lesson screens changes as soon as a result is saved.
        void queryClient.invalidateQueries({ queryKey: queryKeys.children.categories(childId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.children.progress(childId) });
      }),
  );
  const [saveState, setSaveState] = useState<"saving" | "saved" | "failed">("saving");
  const [saveProgress, setSaveProgress] = useState<LessonProgress | null>(null);
  const [noticeHidden, setNoticeHidden] = useState(false);
  // Badges the server says were just earned, shown one by one on the completion screen.
  const [reveal, setReveal] = useState<Reward[]>([]);

  const current = lesson.activities[index];
  const hasRenderer = !!current && !!renderers[current.type];
  const currentId = current?.id;

  // An attempt starts when its activity is shown (quietly: a failure is dealt with on saving).
  useEffect(() => {
    if (currentId && hasRenderer) recorder.begin(currentId);
  }, [currentId, hasRenderer, recorder]);

  // When the lesson ends, wait for the saves and show what the server confirmed.
  useEffect(() => {
    if (!done) return;
    let cancelled = false;
    void recorder.flush().then((outcome) => {
      if (cancelled) return;
      setSaveProgress(outcome.progress);
      setSaveState(outcome.failed > 0 ? "failed" : "saved");
      if (outcome.newRewards.length > 0) setReveal((shown) => [...shown, ...outcome.newRewards]);
    });
    return () => {
      cancelled = true;
    };
  }, [done, recorder]);

  function tryToSaveAgain() {
    setSaveState("saving");
    setNoticeHidden(false);
    void recorder.retry().then((outcome) => {
      setSaveProgress(outcome.progress);
      setSaveState(outcome.failed > 0 ? "failed" : "saved");
      if (outcome.newRewards.length > 0) setReveal((shown) => [...shown, ...outcome.newRewards]);
    });
  }

  function finishStep(entry: Omit<PlayedActivity, "hints">) {
    played.current = [
      ...played.current.filter((p) => p.activityId !== entry.activityId),
      { ...entry, hints: hints.current },
    ];
    // Save what the child did; the server works out the stars. A skipped activity has no attempt.
    if (!entry.skipped) {
      void recorder.record(entry.activityId, {
        hintsUsed: hints.current,
        retries: entry.misses,
      });
    }
    hints.current = 0;
    // A natural stopping point: if the parent's play time has passed, the rest screen shows now.
    atBoundary();
    if (index >= total - 1) {
      lessonProgress.clear(childId, lesson.id);
      setDone(true);
      celebrate(2);
      onFinish?.(played.current);
    } else {
      lessonProgress.set(childId, lesson.id, index + 1);
      setIndex(index + 1);
    }
  }

  function playAgain() {
    setSaveState("saving");
    setNoticeHidden(false);
    setReveal([]);
    lessonProgress.clear(childId, lesson.id);
    played.current = [];
    hints.current = 0;
    setIndex(0);
    setDone(false);
  }

  // One box that stays while its contents change, so the keyboard's place is not lost.
  const inBox = (children: ReactNode) => (
    <div
      ref={keepFocus}
      tabIndex={-1}
      role="group"
      aria-label={lesson.title}
      className="flex flex-col gap-5"
    >
      {children}
    </div>
  );

  if (done) {
    return inBox(
      <div className="flex flex-col items-center gap-5 text-center">
        <h1 className="font-heading text-kid-heading font-bold">Lesson complete!</h1>
        {reveal.length > 0 ? (
          <BadgeReveal
            rewards={reveal}
            onClose={() => setReveal([])}
            shelfHref={rewardsHref(childId)}
          />
        ) : null}
        <p className="font-heading text-kid-title">{lesson.title}</p>
        {celebration ? (
          <Celebration
            key={celebration.id}
            level={celebration.level}
            caption="Well done!"
            onDone={clear}
          />
        ) : null}
        {saveState === "saving" ? (
          <p role="status" className="font-heading text-kid-body">
            Saving your stars...
          </p>
        ) : null}
        {saveState === "saved" && saveProgress && saveProgress.bestStars > 0 ? (
          <div className="flex flex-col items-center gap-2" data-stars={saveProgress.bestStars}>
            <StarMeter value={saveProgress.bestStars} size="lg" animate />
            <p role="status" className="font-heading text-kid-title font-bold">
              You earned {saveProgress.bestStars} {saveProgress.bestStars === 1 ? "star" : "stars"}!
            </p>
          </div>
        ) : null}
        {saveState === "failed" && !noticeHidden ? (
          <div
            role="status"
            data-save-failed="true"
            className="flex flex-col items-center gap-3 rounded-card bg-surface p-4 shadow-card"
          >
            <p className="font-heading text-kid-body font-bold">
              We could not save your stars just now. Your game is safe.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <BigButton variant="accent" onClick={tryToSaveAgain}>
                Try again
              </BigButton>
              <BigButton variant="quiet" onClick={() => setNoticeHidden(true)}>
                Keep playing
              </BigButton>
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <BigButton variant="positive" onClick={playAgain}>
            Play again
          </BigButton>
          <Link href={exitHref} className={linkClasses("primary")}>
            Back to lessons
          </Link>
        </div>
      </div>,
    );
  }

  if (!current) return null;
  return inBox(
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-kid-title font-bold">{lesson.title}</h1>
        <ProgressDots total={total} current={index} />
      </div>
      <PageTransition transitionKey={current.id}>
        <Step
          key={current.id}
          summary={current}
          renderer={renderers[current.type]}
          onDone={(misses) =>
            finishStep({ activityId: current.id, type: current.type, skipped: false, misses })
          }
          onSkip={() =>
            finishStep({ activityId: current.id, type: current.type, skipped: true, misses: 0 })
          }
          onHint={() => {
            hints.current += 1;
          }}
        />
      </PageTransition>
      <div>
        <Link href={exitHref} className={linkClasses("quiet")}>
          Stop for now
        </Link>
      </div>
    </>,
  );
}

function Step({
  summary,
  renderer,
  onDone,
  onSkip,
  onHint,
}: {
  summary: LessonData["activities"][number];
  renderer: ActivityRenderer | undefined;
  onDone: (misses: number) => void;
  onSkip: () => void;
  onHint: () => void;
}) {
  if (!renderer) return <SkipAtOnce onSkip={onSkip} />;
  return <KnownStep summary={summary} Renderer={renderer} onDone={onDone} onHint={onHint} />;
}

/**
 * An activity of a type this app has no renderer for (it can only happen if the server serves a
 * type newer than the app): no screen is shown, the lesson just moves on and notes it as skipped.
 */
function SkipAtOnce({ onSkip }: { onSkip: () => void }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    onSkip();
  }, [onSkip]);
  return null;
}

function KnownStep({
  summary,
  Renderer,
  onDone,
  onHint,
}: {
  summary: LessonData["activities"][number];
  Renderer: ActivityRenderer;
  onDone: (misses: number) => void;
  onHint: () => void;
}) {
  const activity = useActivity(summary.id);
  // Games shuffle things by chance, so they are drawn in the browser only. Flashcards do not, so
  // they come in the server's HTML and are seen at once (their buttons wake with the app).
  const hydrated = useHydrated();
  // The game's code comes at the same time as the activity, not after it.
  useEffect(() => preloadRenderer(summary.type), [summary.type]);
  return (
    <QueryBoundary query={activity} variant="child">
      {(data) => (
        <Frame
          activity={data}
          Renderer={Renderer}
          ready={hydrated || data.type === "FLASHCARD"}
          onDone={onDone}
          onHint={onHint}
        />
      )}
    </QueryBoundary>
  );
}

/** The game's place while it is on its way: held open so nothing jumps. */
function GameLoading() {
  return (
    <div className="min-h-96">
      <LoadingState variant="child" />
    </div>
  );
}

/** The activity's title, its instruction in words and spoken, and the game itself. */
function Frame({
  activity,
  Renderer,
  ready,
  onDone,
  onHint,
}: {
  activity: ActivityData;
  Renderer: ActivityRenderer;
  /** False while a game that cannot be drawn on the server waits for the browser. */
  ready: boolean;
  onDone: (misses: number) => void;
  onHint: () => void;
}) {
  return (
    <section aria-labelledby="activity-title" className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 id="activity-title" className="font-heading text-kid-title font-bold">
          {activity.title}
        </h2>
        {activity.instruction ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <p className="font-heading text-kid-body">{activity.instruction}</p>
            <AudioButton
              caption="Hear what to do"
              audioKey={activity.audioKey ?? undefined}
              text={activity.instruction}
            />
          </div>
        ) : null}
      </div>
      {/* The space the game will take is held while its code arrives, so nothing jumps. */}
      <Suspense fallback={<GameLoading />}>
        {ready ? (
          <Renderer
            activity={activity}
            onComplete={(result) => onDone(result.misses)}
            onHint={onHint}
          />
        ) : (
          <GameLoading />
        )}
      </Suspense>
    </section>
  );
}
