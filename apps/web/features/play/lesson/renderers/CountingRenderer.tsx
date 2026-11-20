"use client";

import { MEDIA_ASSETS, NUMBER_WORDS } from "@littlesteps/shared";
import { useRef, useState } from "react";

import { Celebration } from "@/components/delight";
import { BigButton, ProgressDots } from "@/components/ui-child";
import { useAudio } from "@/hooks/useAudio";
import { useCelebration } from "@/hooks/useCelebration";

import type { ActivityQuestion, ActivityRendererProps } from "../contract";

const MAX = NUMBER_WORDS.length;

/** The number a counting question asks for: its correct option's label, from 1 to 20. */
export function countOf(question: ActivityQuestion): number | null {
  const label = question.options.find((o) => o.isCorrect)?.label ?? "";
  const n = /^\d{1,2}$/.test(label) ? Number(label) : Number.NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX ? n : null;
}

const objectSize = (n: number) => (n <= 5 ? 56 : n <= 10 ? 44 : 36);

/**
 * The counting renderer: the child taps each object to count it (the number is spoken and shown,
 * "one, two, three..."), then sees the total and picks the number. An object cannot be counted
 * twice, and the choice only appears once everything has been counted. Wrong choices get a kind
 * "try again" (and after two, the right number is gently highlighted and a hint is reported).
 * Every object is a real button, so Enter and Space count it. Up to 20 objects, in rows of five.
 */
export function CountingRenderer({ activity, onComplete, onHint }: ActivityRendererProps) {
  const questions = activity.questions;
  const { play } = useAudio();
  const { celebration, celebrate, clear } = useCelebration();
  const [index, setIndex] = useState(0);
  const [counted, setCounted] = useState<number[]>([]);
  const [wrongHere, setWrongHere] = useState(0);
  // Mirrors `counted` so even two taps in one frame are both counted, each exactly once.
  const countedNow = useRef<number[]>([]);
  const totalMisses = useRef(0);
  const finished = useRef(false);

  const question = questions[index];
  const n = question ? countOf(question) : null;

  function finish() {
    if (finished.current) return;
    finished.current = true;
    onComplete({ misses: totalMisses.current });
  }
  function next() {
    if (index >= questions.length - 1) finish();
    else {
      setIndex(index + 1);
      countedNow.current = [];
      setCounted([]);
      setWrongHere(0);
    }
  }

  if (!question || n === null) {
    // Nothing countable here: never block the child.
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="font-heading text-kid-title font-bold">
          {question ? "Let us skip this one." : "There is nothing to count here yet."}
        </p>
        <BigButton variant="accent" onClick={question ? next : finish}>
          Next
        </BigButton>
      </div>
    );
  }

  const object = question.mediaKey ? MEDIA_ASSETS[question.mediaKey] : undefined;
  const emoji = object?.emoji ?? "⭐";
  const name = object?.label ?? "thing";
  const allCounted = counted.length === n;

  function count(i: number) {
    if (countedNow.current.includes(i)) return; // no double counting
    countedNow.current = [...countedNow.current, i];
    const total = countedNow.current.length;
    setCounted(countedNow.current);
    void play({ text: NUMBER_WORDS[total - 1] as string }); // inside the tap
  }

  function choose(isCorrect: boolean) {
    if (isCorrect) {
      celebrate(1);
      next();
      return;
    }
    totalMisses.current += 1;
    const wrong = wrongHere + 1;
    setWrongHere(wrong);
    if (wrong === 2) onHint();
    void play({ text: `Nearly! Count again. It is ${NUMBER_WORDS[(n ?? 1) - 1]}.` });
  }

  return (
    <div className="flex flex-col items-center gap-5" data-question={index + 1} data-count={n}>
      <ProgressDots
        total={questions.length}
        current={index}
        label={`Question ${index + 1} of ${questions.length}`}
      />
      <h3 className="text-center font-heading text-kid-title font-bold">{question.prompt}</h3>

      <div
        role="group"
        aria-label={`Tap each ${name} to count it`}
        className="flex max-w-[22rem] flex-wrap justify-center gap-2"
      >
        {Array.from({ length: n }, (_, i) => {
          const order = counted.indexOf(i) + 1;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={order > 0}
              aria-label={order > 0 ? `${name} ${i + 1}, counted as ${order}` : `${name} ${i + 1}`}
              onClick={() => count(i)}
              style={{ fontSize: objectSize(n) }}
              className={`relative flex min-h-touch-child min-w-touch-child cursor-pointer touch-manipulation items-center justify-center rounded-control leading-none ${order > 0 ? "bg-sticker-lemon" : "bg-surface"}`}
            >
              <span aria-hidden="true">{emoji}</span>
              {order > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute right-1 bottom-0 font-heading text-kid-body font-bold text-fg"
                >
                  {order}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <p role="status" className="font-heading text-kid-display font-bold">
        {allCounted ? `That is ${n}!` : counted.length}
      </p>

      {allCounted ? (
        <section aria-label="Which number is it?" className="flex flex-col items-center gap-3">
          <p className="font-heading text-kid-title font-bold">Which number is it?</p>
          <div className="flex flex-wrap justify-center gap-4">
            {question.options.map((option) => (
              <BigButton
                key={option.id}
                variant={wrongHere >= 2 && option.isCorrect ? "positive" : "primary"}
                data-hint={wrongHere >= 2 && option.isCorrect ? "true" : undefined}
                onClick={() => choose(option.isCorrect)}
              >
                {option.label}
              </BigButton>
            ))}
          </div>
          {wrongHere > 0 ? (
            <p role="status" className="font-heading text-kid-body">
              Nearly! Count again, you can do it.
            </p>
          ) : null}
        </section>
      ) : (
        <p className="font-heading text-kid-body">Tap each one to count.</p>
      )}

      {celebration ? (
        <Celebration
          key={celebration.id}
          level={celebration.level}
          caption="Yes!"
          size={120}
          onDone={clear}
        />
      ) : null}
    </div>
  );
}
