"use client";

import { COLOURS } from "@littlesteps/shared";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import type { ActivityQuestion } from "../contract";
import { type CardVariant, type FlashcardCardProps, PlainCard } from "./FlashcardRenderer";
import { isShapeName, ShapeIcon } from "./ShapeIcon";

type ColourName = (typeof COLOURS)[number]["name"];

/** Swatch colours, and a different pattern on each so the colour is never the only cue. */
const SWATCHES: Record<
  ColourName,
  { fill: string; pattern: "dots" | "lines" | "waves" | "diag" | "cross" | "check" }
> = {
  red: { fill: "var(--color-swatch-red)", pattern: "dots" },
  blue: { fill: "var(--color-swatch-blue)", pattern: "lines" },
  yellow: { fill: "var(--color-swatch-yellow)", pattern: "waves" },
  green: { fill: "var(--color-swatch-green)", pattern: "diag" },
  orange: { fill: "var(--color-swatch-orange)", pattern: "cross" },
  purple: { fill: "var(--color-swatch-purple)", pattern: "check" },
};

const part = (key: string | null, prefix: string): string | null =>
  key?.startsWith(`${prefix}.`) ? key.slice(prefix.length + 1) : null;

/** The colour a card is about, from its picture key ("colours.red"), or null. */
export function colourOf(question: ActivityQuestion): ColourName | null {
  const name = part(question.mediaKey, "colours");
  return COLOURS.some((c) => c.name === name) ? (name as ColourName) : null;
}

const LIGHT_MS = 900;

/** Tapping the big swatch or shape says its name and gives it a thick ring for a moment. */
function useSayAndLight(text: string) {
  const { play } = useAudio();
  const [lit, setLit] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const say = () => {
    void play({ text });
    setLit(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLit(false), LIGHT_MS);
  };
  return { lit, say };
}

function PatternDefs({ pattern }: { pattern: (typeof SWATCHES)[ColourName]["pattern"] }) {
  const mark = "white";
  const shapes = {
    dots: <circle cx="8" cy="8" r="3.5" fill={mark} fillOpacity={0.75} />,
    lines: <path d="M0 8h16" stroke={mark} strokeOpacity={0.75} strokeWidth="4" />,
    waves: (
      <path d="M0 8q4-6 8 0t8 0" stroke={mark} strokeOpacity={0.75} strokeWidth="3" fill="none" />
    ),
    diag: <path d="M-2 18 18-2" stroke={mark} strokeOpacity={0.75} strokeWidth="4" />,
    cross: <path d="M8 2v12M2 8h12" stroke={mark} strokeOpacity={0.75} strokeWidth="3" />,
    check: <path d="M0 0h8v8H0Z M8 8h8v8H8Z" fill={mark} fillOpacity={0.75} />,
  }[pattern];
  return (
    <defs>
      <pattern id={`mark-${pattern}`} width="16" height="16" patternUnits="userSpaceOnUse">
        {shapes}
      </pattern>
    </defs>
  );
}

function ColourCard(props: FlashcardCardProps) {
  const { question } = props;
  const name = colourOf(question);
  const { reduced } = useMotionPreference();
  const { lit, say } = useSayAndLight(name ?? "");
  if (!name) return <PlainCard {...props} />;
  const { fill, pattern } = SWATCHES[name];
  const example = COLOURS.find((c) => c.name === name)?.object;

  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`Colour ${name}: hear its name`}
        onClick={say}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card p-1 ${lit ? "ring-8 ring-fg" : "ring-4 ring-fg/20"}`}
      >
        <svg viewBox="0 0 200 120" width={200} height={120} aria-hidden="true" focusable="false">
          <PatternDefs pattern={pattern} />
          <rect width="200" height="120" rx="20" style={{ fill }} data-swatch={name} />
          <rect width="200" height="120" rx="20" fill={`url(#mark-${pattern})`} />
        </svg>
      </motion.button>
      {example ? (
        <span aria-hidden="true" className="text-kid-display leading-none">
          {example.emoji}
        </span>
      ) : null}
      <p className="font-heading text-kid-title font-bold">{question.prompt}</p>
    </div>
  );
}

/** The shape a card is about, from its picture key ("shapes.circle"), or null. */
export function shapeOf(question: ActivityQuestion) {
  const name = part(question.mediaKey, "shapes");
  return name && isShapeName(name) ? name : null;
}

function ShapeCard(props: FlashcardCardProps) {
  const { question } = props;
  const name = shapeOf(question);
  const { reduced } = useMotionPreference();
  const { lit, say } = useSayAndLight(name ?? "");
  if (!name) return <PlainCard {...props} />;
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
      <motion.button
        type="button"
        data-lit={lit}
        aria-label={`Shape ${name}: hear its name`}
        onClick={say}
        whileTap={pressFeedback(reduced)}
        transition={PRESS_TRANSITION}
        className={`cursor-pointer touch-manipulation rounded-card p-4 text-fg ${lit ? "bg-sticker-lemon" : "bg-page"}`}
      >
        <ShapeIcon name={name} size={144} />
      </motion.button>
      <p className="font-heading text-kid-title font-bold">{question.prompt}</p>
    </div>
  );
}

export const COLOUR_VARIANT: CardVariant = { Card: ColourCard };
export const SHAPE_VARIANT: CardVariant = { Card: ShapeCard };
