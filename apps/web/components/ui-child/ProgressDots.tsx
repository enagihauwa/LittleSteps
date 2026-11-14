export const MAX_DOTS = 20;

/** Keeps the dot count a whole number from 1 to 20 and the position inside it. */
export function normaliseProgress(
  total: number,
  current: number,
): { total: number; current: number } {
  const safeTotal = Number.isFinite(total) ? Math.min(MAX_DOTS, Math.max(1, Math.floor(total))) : 1;
  const safeCurrent = Number.isFinite(current)
    ? Math.min(safeTotal - 1, Math.max(0, Math.floor(current)))
    : 0;
  return { total: safeTotal, current: safeCurrent };
}

/**
 * "Where am I in this lesson?" as a row of dots. Done dots are solid, the current dot is big
 * with a ring, and upcoming dots are hollow, so position never depends on colour alone.
 * Announced as one progress indicator ("Activity 2 of 5"); the dots themselves are decorative.
 * Not interactive, so it has no target size requirement.
 */
export function ProgressDots({
  total,
  current,
  label,
  className = "",
}: {
  total: number;
  /** Zero-based index of the current step. */
  current: number;
  /** Replaces the default spoken text. */
  label?: string;
  className?: string;
}) {
  const progress = normaliseProgress(total, current);
  const position = progress.current + 1;

  return (
    <div
      role="progressbar"
      aria-label={label ?? `Activity ${position} of ${progress.total}`}
      aria-valuemin={1}
      aria-valuemax={progress.total}
      aria-valuenow={position}
      aria-valuetext={`${position} of ${progress.total}`}
      className={`inline-flex items-center gap-2 ${className}`}
    >
      {Array.from({ length: progress.total }, (_, index) => {
        const state =
          index < progress.current ? "done" : index === progress.current ? "current" : "todo";
        const classes = {
          done: "size-4 bg-brand border-4 border-brand",
          current: "size-6 bg-surface border-4 border-brand ring-4 ring-border",
          todo: "size-4 bg-surface border-4 border-border-strong",
        }[state];
        return (
          <span
            key={index}
            aria-hidden="true"
            data-state={state}
            className={`inline-block rounded-full ${classes}`}
          />
        );
      })}
    </div>
  );
}
