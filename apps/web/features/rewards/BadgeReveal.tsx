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

/*
 * Phones (windows up to 860 px tall) must show the whole celebration without scrolling (TKT-101):
 * less space around things, a smaller picture and star, and shorter words on the buttons. The
 * buttons keep their full touch height. Written out in full so Tailwind finds each class.
 */
const SHORT = {
  panel: "[@media(max-height:860px)]:gap-2 [@media(max-height:860px)]:p-3",
  heading: "[@media(max-height:860px)]:text-kid-title",
  // The star area is the box inside the celebration; its size is set inline, hence "!".
  celebration:
    "[@media(max-height:860px)]:[&>[role=status]>div]:!h-16 [@media(max-height:860px)]:[&>[role=status]>div]:!w-16",
  art: "[@media(max-height:860px)]:[&_svg]:size-28",
  button: "[@media(max-height:860px)]:px-4 [@media(max-height:860px)]:text-kid-body",
} as const;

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
      className={
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center gap-4 overflow-y-auto bg-page p-6 text-center [&>:first-child]:mt-auto [&>:last-child]:mb-auto *:shrink-0 " +
        SHORT.panel
      }
    >
      <h2
        id="badge-title"
        className={`font-heading text-kid-heading font-bold text-fg ${SHORT.heading}`}
      >
        You earned a badge!
      </h2>
      <div className={SHORT.celebration}>
        <Celebration key={reward.code} level={3} caption="Hooray!" size={120} />
      </div>
      <motion.div key={`badge-${reward.code}`} {...pop} data-motion={level} className={SHORT.art}>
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
          className={SHORT.button}
        />
        <BigButton
          data-primary="true"
          variant="positive"
          className={SHORT.button}
          onClick={advance}
        >
          {last ? "Hooray!" : "Next badge"}
        </BigButton>
        <Link href={shelfHref} className={`${LINK} ${SHORT.button}`}>
          See my badges
        </Link>
      </div>
    </div>
  );
}
