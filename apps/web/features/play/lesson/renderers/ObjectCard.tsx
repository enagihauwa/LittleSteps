"use client";

import { BODY_PARTS, FRUIT_VEG, HOUSEHOLD, TRANSPORT } from "@littlesteps/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import type { ActivityQuestion } from "../contract";
import { type CardVariant, type FlashcardCardProps, PlainCard } from "./FlashcardRenderer";

/** The four themes of everyday things, each with a small icon and a name shown above the card. */
const THEMES = {
  food: { icon: "🍎", label: "Fruit and vegetables" },
  home: { icon: "🏠", label: "Around the house" },
  body: { icon: "🙋", label: "My body" },
  transport: { icon: "🚗", label: "Things that go" },
} as const;
type Theme = keyof typeof THEMES;

const THEME_OF_KEY = new Map<string, Theme>([
  ...FRUIT_VEG.map((o) => [o.key, "food"] as const),
  ...HOUSEHOLD.map((o) => [o.key, "home"] as const),
  ...BODY_PARTS.map((o) => [o.key, "body"] as const),
  ...TRANSPORT.map((o) => [o.key, "transport"] as const),
]);

/** The theme a card belongs to, from its picture key, or null. */
export function themeOf(question: ActivityQuestion): Theme | null {
  return (question.mediaKey && THEME_OF_KEY.get(question.mediaKey)) || null;
}

const LIGHT_MS = 900;

/**
 * The everyday-object card: the theme's icon and name, the picture big, and the words
 * ("This is an apple"). Tapping the picture says the words and lights the panel for a moment.
 * The picture is decoration; the words carry the meaning. Used for fruit and vegetables, things
 * around the house, body parts and transport.
 */
export function ObjectCard(props: FlashcardCardProps) {
  const { question, picture } = props;
  const theme = themeOf(question);
  const words = question.prompt ?? picture?.label ?? "";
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

  if (!theme || !picture) return <PlainCard {...props} />;

  function say() {
    void play({ audioKey: question.audioKey ?? undefined, text: words });
    setLit(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(false), LIGHT_MS);
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <p
        data-card-theme={theme}
        className="flex items-center gap-2 font-heading text-kid-body font-bold text-fg-muted"
      >
        <span aria-hidden="true">{THEMES[theme].icon}</span>
        {THEMES[theme].label}
      </p>
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`${picture.label}: hear its name`}
        onClick={say}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card px-8 py-3 leading-none ${lit ? "bg-sticker-lemon" : "bg-page"}`}
      >
        <span aria-hidden="true" className="block text-kid-letter leading-none">
          {picture.emoji}
        </span>
      </motion.button>
      <p className="font-heading text-kid-title font-bold">{words}</p>
    </div>
  );
}

export const OBJECT_VARIANT: CardVariant = { Card: ObjectCard };
