"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { useRef, useState } from "react";

import { Celebration, PageTransition } from "@/components/delight";
import { AudioButton } from "@/components/shared/AudioButton";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { BigButton, ProgressDots } from "@/components/ui-child";
import { BIG_BUTTON_SIZES, BIG_BUTTON_VARIANTS } from "@/components/ui-child/BigButton";
import { useCelebration } from "@/hooks/useCelebration";
import { categoryHref, childHome } from "@/lib/routes";
import { isApiError } from "@/services/api-error";

import { useActiveChild } from "../../children/ActiveChildProvider";
import type { ActivityData, ActivityRenderer, PlayedActivity, RendererRegistry } from "./contract";
import { type LessonData, useActivity, useLesson } from "./lessonData";
import { lessonProgress } from "./progressStore";
import { RENDERERS } from "./renderers";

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
 * docs/ACTIVITY_RENDERERS.md). A type with no renderer yet shows a kind "coming soon" and lets
 * the child carry on. Where the child got to is remembered in memory, so leaving and returning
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

  const current = lesson.activities[index];

  function finishStep(entry: Omit<PlayedActivity, "hints">) {
    played.current = [
      ...played.current.filter((p) => p.activityId !== entry.activityId),
      { ...entry, hints: hints.current },
    ];
    hints.current = 0;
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
    lessonProgress.clear(childId, lesson.id);
    played.current = [];
    hints.current = 0;
    setIndex(0);
    setDone(false);
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <h1 className="font-heading text-kid-heading font-bold">Lesson complete!</h1>
        <p className="font-heading text-kid-title">{lesson.title}</p>
        {celebration ? (
          <Celebration
            key={celebration.id}
            level={celebration.level}
            caption="Well done!"
            onDone={clear}
          />
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <BigButton variant="positive" onClick={playAgain}>
            Play again
          </BigButton>
          <Link href={exitHref} className={linkClasses("primary")}>
            Back to lessons
          </Link>
        </div>
      </div>
    );
  }

  if (!current) return null;
  return (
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
    </>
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
  if (!renderer) {
    return (
      <section
        aria-labelledby="activity-title"
        className="flex flex-col items-center gap-4 text-center"
      >
        <h2 id="activity-title" className="font-heading text-kid-title font-bold">
          {summary.title}
        </h2>
        <p className="font-heading text-kid-body">This game is coming soon!</p>
        <BigButton variant="accent" onClick={onSkip}>
          Next
        </BigButton>
      </section>
    );
  }
  return <KnownStep summary={summary} Renderer={renderer} onDone={onDone} onHint={onHint} />;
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
  return (
    <QueryBoundary query={activity} variant="child">
      {(data) => <Frame activity={data} Renderer={Renderer} onDone={onDone} onHint={onHint} />}
    </QueryBoundary>
  );
}

/** The activity's title, its instruction in words and spoken, and the game itself. */
function Frame({
  activity,
  Renderer,
  onDone,
  onHint,
}: {
  activity: ActivityData;
  Renderer: ActivityRenderer;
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
      <Renderer
        activity={activity}
        onComplete={(result) => onDone(result.misses)}
        onHint={onHint}
      />
    </section>
  );
}
