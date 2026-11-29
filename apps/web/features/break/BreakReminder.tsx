"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { MascotReaction } from "@/components/delight";
import { BigButton } from "@/components/ui-child";
import { useParent } from "@/features/auth/useParent";
import { ParentGate } from "@/features/gate/ParentGate";

import { breakIsDue, PlayClock } from "./playClock";

interface BreakReminder {
  /**
   * Call at a natural stopping point (an activity just finished, or a screen was opened), never
   * in the middle of a game. If the parent's play time has passed, the rest screen appears.
   * Returns true when it did.
   */
  atBoundary: () => boolean;
}

const NONE: BreakReminder = { atBoundary: () => false };
const Context = createContext<BreakReminder>(NONE);

/** Used by the lesson player and the child's screens. Outside child mode it does nothing. */
export function useBreakReminder(): BreakReminder {
  return useContext(Context);
}

const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/**
 * The parent's break reminder for child mode (FR-R5). It counts play in this visit, in memory
 * only, and leaves when child mode is left. When the minutes the parent chose have passed, the
 * next stopping point shows a calm "Time for a rest" screen with Pip; only a grown-up (the
 * parent gate) can carry on. It never appears in the middle of a game, shows no scores or
 * warnings, and does nothing when the parent has turned it off.
 */
export function BreakReminderProvider({ children }: { children: ReactNode }) {
  const parent = useParent();
  const minutes = parent.data?.breakReminderMinutes ?? null;
  const [clock] = useState(() => new PlayClock(Date.now(), !hidden()));
  const [resting, setResting] = useState(false);

  // Time with the page hidden does not count as play.
  useEffect(() => {
    const onChange = () => (hidden() ? clock.pause(Date.now()) : clock.resume(Date.now()));
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [clock]);

  const atBoundary = useCallback(() => {
    if (!breakIsDue(minutes, clock.elapsedMs(Date.now()))) return false;
    setResting(true);
    return true;
  }, [minutes, clock]);

  const value = useMemo(() => ({ atBoundary }), [atBoundary]);

  function carryOn() {
    clock.reset(Date.now());
    setResting(false);
  }

  return (
    <Context.Provider value={value}>
      {/* While resting, the game behind cannot be reached by touch, keyboard or screen reader. */}
      <div inert={resting}>{children}</div>
      {resting ? <RestScreen onCarryOn={carryOn} /> : null}
    </Context.Provider>
  );
}

function RestScreen({ onCarryOn }: { onCarryOn: () => void }) {
  const [grownUp, setGrownUp] = useState(false);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rest-title"
      data-rest="true"
      className="fixed inset-0 z-50 flex flex-col items-center gap-6 overflow-y-auto bg-page p-6 text-center [&>:first-child]:mt-auto [&>:last-child]:mb-auto *:shrink-0"
    >
      <h2 id="rest-title" className="font-heading text-kid-heading font-bold text-fg">
        Time for a rest
      </h2>
      <MascotReaction reaction="sleepy" size="lg" showCaption={false} />
      <p className="max-w-sm font-heading text-kid-title text-fg">
        You played so well! Pip is sleepy. Let us rest our eyes and have a stretch.
      </p>
      {grownUp ? (
        <section
          aria-label="For a grown-up"
          className="w-full max-w-md rounded-card bg-surface p-5 text-left shadow-card"
        >
          <ParentGate
            onPassed={onCarryOn}
            holdLabel="Hold to keep playing"
            passedMessage="Correct. Press and hold the button to let play carry on."
          />
        </section>
      ) : (
        <BigButton variant="quiet" onClick={() => setGrownUp(true)}>
          I am a grown-up
        </BigButton>
      )}
    </div>
  );
}
