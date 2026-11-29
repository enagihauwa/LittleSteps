"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Celebration } from "@/components/delight";
import { AudioButton } from "@/components/shared/AudioButton";
import { BigButton } from "@/components/ui-child";
import { BIG_BUTTON_SIZES, BIG_BUTTON_VARIANTS } from "@/components/ui-child/BigButton";
import { useAudio } from "@/hooks/useAudio";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { CELEBRATIONS } from "@/lib/delight";

import { BadgeArt } from "./BadgeArt";
import type { Reward } from "./rewardsData";

const LINK = [
  "inline-flex cursor-pointer touch-manipulation items-center justify-center gap-3",
  "rounded-control font-heading font-bold shadow-card",
  BIG_BUTTON_VARIANTS.quiet,
  BIG_BUTTON_SIZES.md,
].join(" ");

/**
 * The moment a badge is earned: a full-screen reveal with the badge, its name and words, a
 * celebration (full: pieces fly out; calm: a soft fade; off: still) and a button to hear it. Each
 * new badge is shown once, one after another. A tap anywhere, the button, or Escape moves on
 * (nothing is ever stuck on screen), and it never lasts longer than the child wants.
 */
export function BadgeReveal({
  rewards,
  onClose,
  shelfHref,
}: {
  rewards: Reward[];
  onClose: () => void;
  shelfHref: string;
}) {
  const [index, setIndex] = useState(0);
  const { level } = useMotionPreference();
  const { play } = useAudio();
  const reward = rewards[index];
  const last = index >= rewards.length - 1;
  const dialog = useRef<HTMLDivElement>(null);

  function advance() {
    if (last) onClose();
    else setIndex(index + 1);
  }

  // `play` and `onClose` are new functions on every render (and playing a sound re-renders), so
  // the effects below read them through refs: depending on them would play the chime in a loop.
  const playRef = useRef(play);
  const closeRef = useRef(onClose);
  useEffect(() => {
    playRef.current = play;
    closeRef.current = onClose;
  });

  useEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>("button[data-primary]")?.focus();
    // The chime for a new badge, once for each badge (a browser may keep it quiet until a tap).
    void playRef.current({ audioKey: CELEBRATIONS[3].sound, text: CELEBRATIONS[3].caption });
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (!reward) return null;
  const pop =
    level === "full"
      ? {
          initial: { scale: 0.2, rotate: -12, opacity: 0 },
          animate: { scale: 1, rotate: 0, opacity: 1 },
          transition: { type: "spring" as const, stiffness: 220, damping: 14 },
        }
      : level === "calm"
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4 } }
        : { initial: false as const, animate: { opacity: 1 }, transition: { duration: 0 } };

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-title"
      data-reveal={reward.code}
      onClick={advance}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center gap-4 overflow-y-auto bg-page p-6 text-center [&>:first-child]:mt-auto [&>:last-child]:mb-auto *:shrink-0"
    >
      <h2 id="badge-title" className="font-heading text-kid-heading font-bold text-fg">
        You earned a badge!
      </h2>
      <Celebration key={reward.code} level={3} caption="Hooray!" size={120} />
      <motion.div key={`badge-${reward.code}`} {...pop} data-motion={level}>
        <BadgeArt iconKey={reward.iconKey} size={160} glow />
      </motion.div>
      <p className="font-heading text-kid-title font-bold text-fg">{reward.title}</p>
      <p className="max-w-sm font-heading text-kid-body text-fg">{reward.description}</p>
      {rewards.length > 1 ? (
        <p className="font-heading text-kid-body text-fg-muted">
          Badge {index + 1} of {rewards.length}
        </p>
      ) : null}
      <div
        className="flex flex-wrap items-center justify-center gap-3"
        onClick={(event) => event.stopPropagation()}
      >
        <AudioButton
          caption="Hear it"
          text={`Hooray! You earned ${reward.title}. ${reward.description}`}
        />
        <BigButton data-primary="true" variant="positive" onClick={advance}>
          {last ? "Hooray!" : "Next badge"}
        </BigButton>
        <Link href={shelfHref} className={LINK}>
          See my badges
        </Link>
      </div>
    </div>
  );
}
