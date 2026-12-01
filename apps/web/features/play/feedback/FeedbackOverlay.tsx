"use client";

import { useLayoutEffect, useRef } from "react";

import { Celebration, MascotReaction } from "@/components/delight";

import type { ActivityFeedback } from "./useActivityFeedback";

/**
 * Shows what the feedback hook says: Pip's soft wiggle and the kind words after a miss, the
 * small celebration after a right answer. The words are in a polite live region, so they are
 * announced as well as shown (sound and motion are never the only way a message arrives). Never
 * a red cross, a score or negative words. With reduced motion Pip only fades; with motion off
 * Pip stays still (MascotReaction handles that).
 *
 * The area grows to fit what it shows and never shrinks again while the game is open (TKT-106).
 * If it did, a screen scrolled to the bottom would slide as the praise left, and a tap that was
 * under way would land on nothing.
 */
export function FeedbackOverlay({ feedback }: { feedback: ActivityFeedback }) {
  const missed =
    feedback.status === "retry" || feedback.status === "hint" || feedback.status === "reveal";
  const area = useRef<HTMLDivElement>(null);
  const tallest = useRef(0);
  useLayoutEffect(() => {
    const box = area.current;
    if (!box || box.offsetHeight <= tallest.current) return;
    tallest.current = box.offsetHeight;
    box.style.minHeight = `${tallest.current}px`;
  });

  return (
    <div ref={area} className="flex min-h-[1.5rem] flex-col items-center gap-2">
      <p
        role="status"
        aria-live="polite"
        data-feedback={feedback.status}
        className="text-center font-heading text-kid-body font-bold text-fg"
      >
        {feedback.status === "idle" ? "" : feedback.message}
      </p>
      {missed ? (
        <MascotReaction
          reaction="encourage"
          size="sm"
          showCaption={false}
          playKey={feedback.pulse}
        />
      ) : null}
      {feedback.celebration ? (
        <Celebration
          key={feedback.celebration.id}
          level={feedback.celebration.level}
          caption={feedback.celebration.level === 1 ? "Yes!" : undefined}
          size={120}
          onDone={feedback.clearCelebration}
        />
      ) : null}
    </div>
  );
}
