"use client";

import { useEffect, useId, useRef, useState } from "react";

import { GATE_HOLD_MS } from "@/lib/parent-gate";

/**
 * A button that must be held down (finger, mouse, or the Space/Enter key) for a moment.
 * Screen-reader users, whose "click" cannot be held, can activate it normally: the grown-up
 * question above it is what keeps small children out. The text says so (`hint`).
 */
export function GateButton({ onDone, label }: { onDone: () => void; label: string }) {
  const hintId = useId();
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyHeld = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = () => {
    if (timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onDone();
    }, GATE_HOLD_MS);
  };
  useEffect(() => stop, []);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-describedby={hintId}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.key === " " || event.key === "Enter") && !event.repeat) {
            keyHeld.current = true;
            start();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") stop();
        }}
        onBlur={stop}
        onClick={(event) => {
          // A click with no pointer and no key pressed is an assistive-technology activation.
          if (event.detail === 0 && !keyHeld.current) onDone();
          keyHeld.current = false;
        }}
        className="relative min-h-touch-parent overflow-hidden rounded-control border-2 border-border-strong bg-surface px-4 py-3 text-ui-base font-semibold text-fg"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-brand/30 transition-[width] ease-linear"
          style={{
            width: holding ? "100%" : "0%",
            transitionDuration: holding ? `${GATE_HOLD_MS}ms` : "0ms",
          }}
        />
        <span className="relative">{holding ? "Keep holding…" : label}</span>
      </button>
      <p id={hintId} className="text-ui-sm text-fg-muted">
        Press and hold for a moment. With a keyboard, hold Space or Enter. With a screen reader,
        activate the button as usual.
      </p>
    </div>
  );
}
