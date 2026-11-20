"use client";

import { NUMBER_WORDS } from "@littlesteps/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import type { ActivityQuestion } from "../contract";
import { type CardVariant, type FlashcardCardProps, PlainCard } from "./FlashcardRenderer";

/** The number a card is about, from its words ("7 is seven" gives 7), from 1 to 20, or null. */
export function numberOf(question: ActivityQuestion): number | null {
  const match = /^(\d{1,2}) is /.exec(question.prompt ?? "");
  const n = match ? Number(match[1]) : Number.NaN;
  return Number.isInteger(n) && n >= 1 && n <= NUMBER_WORDS.length ? n : null;
}

const LIGHT_MS = 900;

/** How big each object is, so a group of 1 is large and a group of 20 still fits (rows of 5). */
const objectSize = (n: number) => (n <= 5 ? 56 : n <= 10 ? 44 : 36);

/**
 * The number card: the numeral big, its word, and a group of that many objects (in rows of five,
 * up to twenty) so a child can see how much the number is. Tapping the numeral says the number
 * and lights it for a moment. The words ("7 is seven") are always on screen; the group is
 * decoration.
 */
export function NumberCard(props: FlashcardCardProps) {
  const { question, picture } = props;
  const n = numberOf(question);
  const { play } = useAudio();
  const { reduced } = useMotionPreference();
  const [lit, setLit] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (n === null) return <PlainCard {...props} />;
  const word = NUMBER_WORDS[n - 1] as string;

  function sayNumber() {
    void play({ text: word });
    setLit(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(false), LIGHT_MS);
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`Number ${n}: hear its name`}
        onClick={sayNumber}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card px-10 font-heading text-kid-letter leading-none font-bold text-fg ${lit ? "bg-sticker-lemon" : "bg-page"}`}
      >
        <span aria-hidden="true">{n}</span>
      </motion.button>
      {picture ? (
        <div
          aria-hidden="true"
          data-group={n}
          className="flex max-w-[20rem] flex-wrap justify-center gap-2"
        >
          {Array.from({ length: n }, (_, i) => (
            <span
              key={i}
              className="w-14 text-center leading-none"
              style={{ fontSize: objectSize(n) }}
            >
              {picture.emoji}
            </span>
          ))}
        </div>
      ) : null}
      <p className="font-heading text-kid-title font-bold">{question.prompt}</p>
    </div>
  );
}

export const NUMBER_VARIANT: CardVariant = { Card: NumberCard };
