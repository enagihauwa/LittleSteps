"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert, Button } from "@/components/ui-parent";
import { createChallenge } from "@/lib/parent-gate";
import { ROUTES } from "@/lib/routes";

import { GateButton } from "./GateButton";

/**
 * The door from child mode to the parent area: a grown-up question, then press-and-hold.
 * It is a barrier against accidental exits, not security (docs/SECURITY.md section 5).
 */
export function ParentGate() {
  const router = useRouter();
  const [challenge, setChallenge] = useState(() => createChallenge());
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState(false);

  if (solved) {
    return (
      <div className="flex flex-col gap-4">
        <p>Correct. Now press and hold the button to continue.</p>
        <GateButton label="Hold to continue" onDone={() => router.push(ROUTES.settings)} />
      </div>
    );
  }

  return (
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
    </form>
  );
}
