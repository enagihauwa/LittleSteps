"use client";

import { LETTER_NAMES_SPOKEN } from "@littlesteps/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import type { ActivityQuestion } from "../contract";
import { type CardVariant, type FlashcardCardProps, PlainCard } from "./FlashcardRenderer";

/** The letter a card is about, from its words ("A is for apple" gives "A"), or null. */
export function letterOf(question: ActivityQuestion): string | null {
  const match = /^([A-Za-z]) is for /.exec(question.prompt ?? "");
  return match?.[1]?.toUpperCase() ?? null;
}

/** What is spoken for the card: the letter's name, then the words ("ay. A is for apple"). */
function alphabetSpeech(question: ActivityQuestion): string {
  const letter = letterOf(question);
  const name = letter ? LETTER_NAMES_SPOKEN[letter.toLowerCase()] : undefined;
  const words = question.prompt ?? "";
  return name ? `${name}. ${words}` : words;
}

const LIGHT_MS = 900;

/**
 * The alphabet card: the capital and small letter together, big, in the early-reader font;
 * the object with "A is for apple" under it. Tapping the letters says the letter's name and
 * lights the letters up for a moment (one colour change, not a flash). The card's own Hear it
 * (in the flashcard) says the name and then the words. The words are always on screen.
 */
export function AlphabetCard(props: FlashcardCardProps) {
  const { question, picture } = props;
  const letter = letterOf(question);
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

  if (!letter) return <PlainCard {...props} />;

  function sayLetter() {
    void play({
      text: LETTER_NAMES_SPOKEN[(letter as string).toLowerCase()] ?? (letter as string),
    });
    setLit(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(false), LIGHT_MS);
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`Letter ${letter}: hear its name`}
        onClick={sayLetter}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card px-8 font-letters text-kid-letter leading-none text-fg ${lit ? "bg-sticker-lemon" : "bg-page"}`}
      >
        <span aria-hidden="true">
          {letter}
          {letter.toLowerCase()}
        </span>
      </motion.button>
      {picture ? (
        <span aria-hidden="true" className="text-kid-display leading-none">
          {picture.emoji}
        </span>
      ) : null}
      <p className="font-heading text-kid-title font-bold">{question.prompt}</p>
    </div>
  );
}

export const ALPHABET_VARIANT: CardVariant = { Card: AlphabetCard, speech: alphabetSpeech };
