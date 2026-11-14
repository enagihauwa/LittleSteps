import type { ReactNode } from "react";

/** Every tone is a declared, contrast-checked pair (neutral uses text on the page colour). */
export const BADGE_TONES = {
  neutral: "bg-page text-fg border-2 border-border-strong",
  success: "bg-success text-on-success border-2 border-transparent",
  hint: "bg-hint text-on-hint border-2 border-transparent",
  danger: "bg-danger text-on-danger border-2 border-transparent",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

/** A small status label. Always carries text, so meaning never depends on colour. Not interactive. */
export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-0.5 text-ui-sm font-semibold ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
