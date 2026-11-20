"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import type { ActivityQuestion } from "../contract";
import { type CardVariant, type FlashcardCardProps, PlainCard } from "./FlashcardRenderer";

const NAME_AND_SOUND = /^(.+?) says "(.+)"$/;

/** The animal's name and written sound from the card's words (`Cow says "Moo"`), or null. */
export function animalOf(question: ActivityQuestion): { name: string; sound: string } | null {
  const match = NAME_AND_SOUND.exec(question.prompt ?? "");
  return match ? { name: match[1] as string, sound: match[2] as string } : null;
}

const LIGHT_MS = 900;
/** One gentle wiggle, played once per tap (never looped). */
const WIGGLE = { rotate: [0, -7, 7, -5, 5, 0], transition: { duration: 0.7 } };

/**
 * The animal card: the animal big, its name, and its sound written as a caption ("Moo!").
 * "Make the sound" says the sound once and gives the animal one gentle wiggle. The caption and
 * name are always on screen, so with the sound muted or unavailable the card still works:
 * the wiggle and the written sound are the feedback. Nothing plays by itself and nothing loops.
 */
export function AnimalCard(props: FlashcardCardProps) {
  const { question, picture } = props;
  const animal = animalOf(question);
  const { play } = useAudio();
  const { level, reduced } = useMotionPreference();
  const [lit, setLit] = useState(false);
  const [taps, setTaps] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (!animal) return <PlainCard {...props} />;

  function makeSound() {
    void play({ text: (animal as { sound: string }).sound });
    setLit(true);
    setTaps((t) => t + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(false), LIGHT_MS);
  }

  const wiggling = level === "full" && taps > 0;

  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`${animal.name}: make the sound`}
        onClick={makeSound}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card px-8 py-3 leading-none ${lit ? "bg-sticker-lemon" : "bg-page"}`}
      >
        <motion.span
          key={taps}
          aria-hidden="true"
          data-wiggle={wiggling}
          className="block text-kid-letter leading-none"
          animate={wiggling ? WIGGLE : undefined}
        >
          {picture?.emoji ?? "🐾"}
        </motion.span>
      </motion.button>
      <p className="font-heading text-kid-title font-bold">{question.prompt}</p>
      <p aria-hidden="true" className="font-heading text-kid-display font-bold">
        {animal.sound}!
      </p>
    </div>
  );
}

export const ANIMAL_VARIANT: CardVariant = { Card: AnimalCard };
