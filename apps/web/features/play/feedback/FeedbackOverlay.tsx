"use client";

import { Celebration, MascotReaction } from "@/components/delight";

import type { ActivityFeedback } from "./useActivityFeedback";

/**
 * Shows what the feedback hook says: Pip's soft wiggle and the kind words after a miss, the
 * small celebration after a right answer. The words are in a polite live region, so they are
 * announced as well as shown (sound and motion are never the only way a message arrives). Never
 * a red cross, a score or negative words. With reduced motion Pip only fades; with motion off
 * Pip stays still (MascotReaction handles that).
 */
export function FeedbackOverlay({ feedback }: { feedback: ActivityFeedback }) {
  const missed =
    feedback.status === "retry" || feedback.status === "hint" || feedback.status === "reveal";
  return (
    <div className="flex min-h-[1.5rem] flex-col items-center gap-2">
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
