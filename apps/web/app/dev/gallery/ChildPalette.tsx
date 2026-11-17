"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import {
  allowsFades,
  allowsLooping,
  allowsMovement,
  maxCelebrationLevel,
  type MotionLevel,
} from "@/lib/motion-level";
import { DURATION_MS, EASE } from "@/lib/motion-tokens";

// Class names are written out in full so Tailwind finds them.
const RAINBOW = [
  ["coral", "bg-rainbow-coral"],
  ["orange", "bg-rainbow-orange"],
  ["yellow", "bg-rainbow-yellow"],
  ["green", "bg-rainbow-green"],
  ["blue", "bg-rainbow-blue"],
  ["violet", "bg-rainbow-violet"],
] as const;

const BRIGHT = [
  ["alphabet", "bg-cat-bright-alphabet"],
  ["numbers", "bg-cat-bright-numbers"],
  ["colours-shapes", "bg-cat-bright-colours-shapes"],
  ["animals", "bg-cat-bright-animals"],
  ["objects", "bg-cat-bright-objects"],
] as const;

const STICKERS = [
  ["pink", "bg-sticker-pink"],
  ["lime", "bg-sticker-lime"],
  ["aqua", "bg-sticker-aqua"],
  ["lilac", "bg-sticker-lilac"],
  ["peach", "bg-sticker-peach"],
  ["lemon", "bg-sticker-lemon"],
] as const;

const GRADIENTS = [
  ["sky", "bg-gradient-sky"],
  ["meadow", "bg-gradient-meadow"],
  ["sunrise", "bg-gradient-sunrise"],
] as const;

const LEVELS: { level: MotionLevel; shows: string }[] = [
  { level: "full", shows: "Squash, bounce and an idle bob" },
  { level: "calm", shows: "A soft fade only, one time" },
  { level: "off", shows: "A still picture, nothing moves" },
];

/** One sample per motion level. The page's own calm mode (toggle above) still freezes them. */
function LevelSample({
  level,
  shows,
  replay,
}: {
  level: MotionLevel;
  shows: string;
  replay: number;
}) {
  const animate = allowsMovement(level)
    ? { y: [0, -14, 0, 0], scaleY: [1, 1.08, 0.92, 1], scaleX: [1, 0.94, 1.06, 1] }
    : allowsFades(level)
      ? { opacity: [1, 0.55, 1] }
      : {};
  const seconds = (allowsMovement(level) ? DURATION_MS.idleBob : DURATION_MS.transition * 2) / 1000;
  return (
    <figure className="flex flex-col items-center gap-2 rounded-card bg-surface p-4 text-center shadow-card">
      <motion.div
        key={replay}
        aria-hidden="true"
        className="size-16 rounded-full bg-rainbow-orange"
        animate={animate}
        transition={{
          duration: seconds,
          ease: [...EASE.bounce] as [number, number, number, number],
          // Samples play twice at most, so nothing loops without a way to stop it.
          repeat: allowsLooping(level) ? 1 : 0,
        }}
      />
      <figcaption className="text-kid-body">
        <strong className="block">{level}</strong>
        {shows}
        <span className="block text-ui-sm text-fg-muted">
          Biggest celebration: {maxCelebrationLevel(level) || "none (still star)"}
        </span>
      </figcaption>
    </figure>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-heading text-kid-body font-bold">{title}</h3>
      {children}
    </div>
  );
}

/** The child colour and motion direction (docs/DESIGN_SYSTEM.md section 17). */
export function ChildPalette() {
  const [replay, setReplay] = useState(0);
  return (
    <div className="flex flex-col gap-6">
      <Group title="Rainbow accents (decoration only)">
        <div className="flex flex-wrap gap-3">
          {RAINBOW.map(([name, cls]) => (
            <figure key={name} className="flex flex-col items-center gap-1">
              <span aria-hidden="true" className={`size-14 rounded-full ${cls}`} />
              <figcaption className="text-ui-sm">{name}</figcaption>
            </figure>
          ))}
        </div>
      </Group>
      <Group title="Bright category colours (decoration only)">
        <div className="flex flex-wrap gap-3">
          {BRIGHT.map(([name, cls]) => (
            <figure key={name} className="flex flex-col items-center gap-1">
              <span aria-hidden="true" className={`size-14 rounded-card ${cls}`} />
              <figcaption className="text-ui-sm">{name}</figcaption>
            </figure>
          ))}
        </div>
      </Group>
      <Group title="Stickers (dark text, contrast-checked)">
        <div className="flex flex-wrap gap-3">
          {STICKERS.map(([name, cls]) => (
            <span
              key={name}
              className={`rounded-full px-5 py-2 font-heading text-kid-body font-bold text-fg ${cls}`}
            >
              {name}
            </span>
          ))}
        </div>
      </Group>
      <Group title="Background gradients (behind decoration, never text)">
        <div className="flex flex-wrap gap-3">
          {GRADIENTS.map(([name, cls]) => (
            <figure key={name} className="flex flex-col gap-1">
              <span aria-hidden="true" className={`block h-20 w-40 rounded-card ${cls}`} />
              <figcaption className="text-ui-sm">{name}</figcaption>
            </figure>
          ))}
        </div>
      </Group>
      <Group title="Motion levels">
        <button
          type="button"
          onClick={() => setReplay((n) => n + 1)}
          className="min-h-touch-child w-fit rounded-control bg-brand px-5 font-heading text-kid-body font-bold text-on-brand"
        >
          Play the samples
        </button>
        <div className="grid gap-4 sm:grid-cols-3">
          {LEVELS.map((l) => (
            <LevelSample key={l.level} {...l} replay={replay} />
          ))}
        </div>
      </Group>
    </div>
  );
}
