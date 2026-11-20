"use client";

import { MEDIA_ASSETS } from "@littlesteps/shared";
import { type KeyboardEvent, useMemo, useRef, useState } from "react";

import { AudioButton } from "@/components/shared/AudioButton";
import { BigButton, ProgressDots } from "@/components/ui-child";

import { FeedbackOverlay } from "../../feedback/FeedbackOverlay";
import { useActivityFeedback } from "../../feedback/useActivityFeedback";
import type { ActivityOption, ActivityQuestion, ActivityRendererProps } from "../contract";

/** A small, well-known seeded random number generator (mulberry32): same seed, same numbers. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The items in a new order that depends only on the seed (so a test can pin it). */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const random = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** A question can be played when it has 2 to 4 options and exactly one right one. */
export function isPlayable(question: ActivityQuestion): boolean {
  const n = question.options.length;
  return n >= 2 && n <= 4 && question.options.filter((o) => o.isCorrect).length === 1;
}

const wordOf = (option: ActivityOption) => option.label ?? "";

/**
 * The multiple-choice and picture-recognition renderer ("Which one is the cow?"): the question
 * in words (with a button to hear it again), an optional picture, and two to four big options,
 * each a picture with its name. The order of the options is shuffled once for each play and then
 * stays put, so nothing jumps under a small finger. Wrong choices get the shared gentle feedback
 * (retry, hint, reveal); the right choice moves on. The activity completes after the last question.
 * Options are real buttons in one tab stop: Tab enters the group, the arrow keys move between
 * options, and Enter or Space chooses.
 */
export function ChoiceRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const shuffle = activity.config["shuffleOptions"] !== false;
  // One seed for each play, so the order is stable while the child plays and new next time.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const feedback = useActivityFeedback();
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<string[]>([]);
  const [focused, setFocused] = useState(0);
  const totalMisses = useRef(0);
  const finished = useRef(false);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const question = questions[index];
  const options = useMemo(() => {
    if (!question) return [];
    return shuffle ? seededShuffle(question.options, seed + index) : question.options;
  }, [question, shuffle, index, seed]);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    onComplete({ misses: totalMisses.current });
  }
  function next() {
    if (index >= questions.length - 1) {
      finish();
      return;
    }
    setIndex(index + 1);
    setTried([]);
    setFocused(0);
    feedback.reset();
  }

  if (!question || !isPlayable(question)) {
    // Nothing playable here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There is nothing to choose here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? next : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const picture = question.mediaKey ? MEDIA_ASSETS[question.mediaKey] : undefined;

  function choose(option: ActivityOption) {
    const result = feedback.answer(option.isCorrect);
    if (result.status === "hint") onHint();
    if (option.isCorrect) {
      totalMisses.current += result.misses;
      next();
    } else {
      setTried((t) => (t.includes(option.id) ? t : [...t, option.id]));
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
    if (!forward && !back) return;
    event.preventDefault();
    const nextIndex = (focused + (forward ? 1 : -1) + options.length) % options.length;
    setFocused(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="flex flex-col items-center gap-5" data-question={index + 1}>
      <ProgressDots
        total={questions.length}
        current={index}
        label={`Question ${index + 1} of ${questions.length}`}
      />
      <h3 className="text-center font-heading text-kid-title font-bold">{question.prompt}</h3>
      {picture ? (
        <span aria-hidden="true" className="text-kid-display leading-none">
          {picture.emoji}
        </span>
      ) : null}
      <AudioButton
        caption="Hear the question"
        audioKey={question.audioKey ?? undefined}
        text={question.prompt ?? ""}
        variant="accent"
      />

      <div
        role="group"
        aria-label="Choose an answer"
        onKeyDown={onKeyDown}
        className="grid w-full max-w-md grid-cols-2 gap-4"
      >
        {options.map((option, i) => {
          const media = option.mediaKey ? MEDIA_ASSETS[option.mediaKey] : undefined;
          const glowing = feedback.highlightAnswer && option.isCorrect;
          const tryAgain = tried.includes(option.id) && !glowing;
          return (
            <button
              key={option.id}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              type="button"
              tabIndex={i === focused ? 0 : -1}
              data-hint={glowing ? "true" : undefined}
              data-tried={tryAgain ? "true" : undefined}
              onFocus={() => setFocused(i)}
              onClick={() => choose(option)}
              className={`flex min-h-32 cursor-pointer touch-manipulation flex-col items-center justify-center gap-2 rounded-card p-4 font-heading text-kid-title font-bold text-fg shadow-card transition-opacity ${glowing ? "bg-sticker-lime ring-8 ring-fg" : "bg-surface"} ${tryAgain ? "opacity-60" : ""}`}
            >
              {media ? (
                <span aria-hidden="true" className="text-kid-letter leading-none">
                  {media.emoji}
                </span>
              ) : null}
              <span>{wordOf(option)}</span>
            </button>
          );
        })}
      </div>

      <FeedbackOverlay feedback={feedback} />
    </div>
  );
}
