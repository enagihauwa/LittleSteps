"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Alert, Button } from "@/components/ui-parent";
import { useKeepFocus } from "@/hooks/useKeepFocus";
import { createChallenge } from "@/lib/parent-gate";
import { ROUTES } from "@/lib/routes";

import { GateButton } from "./GateButton";

/**
 * The door from child mode to the parent area: a grown-up question, then press-and-hold.
 * It is a barrier against accidental exits, not security (docs/SECURITY.md section 5). By default
 * it opens the parent area; `onPassed` lets other grown-up-only moments (like letting play carry
 * on after a break, TKT-060) use the same question and hold.
 */
export function ParentGate({
  onPassed,
  holdLabel = "Hold to continue",
  passedMessage = "Correct. Now press and hold the button to continue.",
}: {
  onPassed?: () => void;
  holdLabel?: string;
  passedMessage?: string;
} = {}) {
  const router = useRouter();
  const [challenge, setChallenge] = useState(() => createChallenge());
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState(false);
  const keepFocus = useKeepFocus<HTMLDivElement>();

  // The outer box stays while the question gives way to the button (the keyboard's place).
  const inBox = (children: ReactNode) => (
    <div ref={keepFocus} tabIndex={-1}>
      {children}
    </div>
  );

  if (solved) {
    return inBox(
      <div className="flex flex-col gap-4">
        <p>{passedMessage}</p>
        <GateButton
          label={holdLabel}
          onDone={() => (onPassed ? onPassed() : router.push(ROUTES.settings))}
        />
      </div>,
    );
  }

  return inBox(
    <form
      aria-label="Grown-ups only"
      onSubmit={(event) => event.preventDefault()}
      className="flex flex-col gap-4"
    >
      {wrong ? (
        <Alert tone="danger" title="That was not right">
          Here is a new question.
        </Alert>
      ) : null}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-semibold">{challenge.question}</legend>
        <div className="flex flex-wrap gap-3">
          {challenge.options.map((option) => (
            <Button
              key={option}
              type="button"
              variant="secondary"
              onClick={() => {
                if (option === challenge.answer) setSolved(true);
                else {
                  setWrong(true);
                  setChallenge(createChallenge());
                }
              }}
            >
              {option}
            </Button>
          ))}
        </div>
      </fieldset>
    </form>,
  );
}
