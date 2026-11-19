"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { Mascot, type MascotSize } from "@/components/ui-child";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { REACTION_CALM, REACTION_FULL } from "@/lib/delight";
import type { MotionLevel } from "@/lib/motion-level";

interface Props {
  /** The mascot's name, used in the button's label. */
  name?: string;
  size?: MascotSize;
  /** Called when the child taps Pip. */
  onTap?: () => void;
  /** Shows it at a chosen motion level instead of the person's setting. Gallery and tests only. */
  previewLevel?: MotionLevel;
}

/**
 * A friendly Pip who floats a little and cheers when touched. It floats for about 5 seconds
 * when it appears (two gentle bobs) and then rests, so nothing keeps moving by itself; a tap
 * gives a happy bounce. Calm mode fades instead of moving and off keeps Pip still. It is a real
 * button with a name, so it works with a keyboard and a screen reader.
 */
export function IdleMascot({ name = "Pip", size = "md", onTap, previewLevel }: Props) {
  const { level: preferred } = useMotionPreference();
  const level = previewLevel ?? preferred;
  const [taps, setTaps] = useState(0);

  const reaction = (level === "full" ? REACTION_FULL : REACTION_CALM).bounce;
  return (
    <button
      type="button"
      aria-label={`${name}, tap to say hello`}
      data-motion={level}
      data-taps={taps}
      onClick={() => {
        setTaps((n) => n + 1);
        onTap?.();
      }}
      className="inline-flex min-h-touch-child min-w-touch-child cursor-pointer touch-manipulation items-center justify-center rounded-full"
    >
      <motion.span
        data-idle=""
        className="inline-flex"
        animate={level === "full" ? { y: [0, -10, 0] } : { y: 0 }}
        transition={{ duration: 2.5, repeat: level === "full" ? 1 : 0, ease: "easeInOut" }}
      >
        {level === "off" || taps === 0 ? (
          <Mascot expression={taps > 0 ? "cheer" : "happy"} size={size} />
        ) : (
          <motion.span
            key={taps}
            data-reaction=""
            className="inline-flex"
            variants={reaction}
            initial="rest"
            animate="play"
          >
            <Mascot expression="cheer" size={size} />
          </motion.span>
        )}
      </motion.span>
    </button>
  );
}
