"use client";

import { motion } from "framer-motion";

import { Mascot, type MascotSize } from "@/components/ui-child";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { type Reaction, REACTION_CALM, REACTION_FULL, REACTIONS } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";

interface Props {
  reaction: Reaction;
  size?: MascotSize;
  /** Show the words with it (default). They are announced politely. */
  showCaption?: boolean;
  /** Change this number to play the same reaction again. */
  playKey?: number;
  /** Shows it at a chosen motion level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

/**
 * Pip reacts to what happened: cheer (a right answer), think (working it out), encourage (not
 * yet: a soft wiggle and kind words, never a sad face, ADR-010), sleepy (time for a rest). The
 * motion is short (0.4 s, breathing 1.2 s); calm only fades; off keeps Pip still. The words
 * carry the meaning in every case.
 */
export function MascotReaction({
  reaction,
  size = "md",
  showCaption = true,
  playKey = 0,
  previewLevel,
}: Props) {
  const { level: preferred } = useMotionPreference();
  const level = previewLevel ?? preferred;
  const spec = REACTIONS[reaction];
  const variants = (level === "full" ? REACTION_FULL : REACTION_CALM)[spec.variant];

  const pip = <Mascot expression={spec.expression} size={size} />;
  return (
    <figure
      data-reaction={reaction}
      data-motion={level}
      className="inline-flex flex-col items-center gap-2"
    >
      {level === "off" ? (
        <div>{pip}</div>
      ) : (
        <motion.div
          key={`${reaction}-${playKey}`}
          variants={variants}
          initial="rest"
          animate="play"
        >
          {pip}
        </motion.div>
      )}
      {showCaption ? (
        <figcaption className="text-center font-heading text-kid-body font-bold text-fg">
          <span role="status">{spec.caption}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
