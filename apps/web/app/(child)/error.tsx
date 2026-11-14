"use client";

import { StatusMessage } from "@/components/shell/StatusMessage";

/** Child mode error: gentle wording, big buttons; Home and Back stay in the header. */
export default function ChildError({ reset }: { error: Error; reset: () => void }) {
  return (
    <StatusMessage
      title="Oops! Let's try again"
      variant="child"
      actions={
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-touch-child cursor-pointer items-center rounded-control bg-accent px-6 font-heading text-kid-title font-bold text-on-accent shadow-card"
        >
          Try again
        </button>
      }
    >
      Something got mixed up.
    </StatusMessage>
  );
}
