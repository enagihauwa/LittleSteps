"use client";

import { motion } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

/**
 * Every colour pairing here is a declared, contrast-checked pair (styles/contrast-pairs.ts).
 * Class names are written out in full so Tailwind can find them.
 */
export const BIG_BUTTON_VARIANTS = {
  primary: "bg-brand text-on-brand",
  accent: "bg-accent text-on-accent",
  positive: "bg-positive text-on-positive",
  quiet: "bg-surface text-fg border-4 border-border-strong",
} as const;

/** `md` is the default 64 px target; `lg` is for the single main action on a screen. */
export const BIG_BUTTON_SIZES = {
  md: "min-h-touch-child min-w-touch-child px-6 text-kid-title",
  lg: "min-h-20 min-w-20 px-8 text-kid-heading",
} as const;

export type BigButtonVariant = keyof typeof BIG_BUTTON_VARIANTS;
export type BigButtonSize = keyof typeof BIG_BUTTON_SIZES;

interface Common {
  variant?: BigButtonVariant;
  size?: BigButtonSize;
}

/** A button with a visible text label, and optionally a decorative icon beside it. */
interface WithText extends Common {
  children: ReactNode;
  icon?: ReactNode;
  label?: never;
}

/** An icon-only button. The accessible name is REQUIRED so it can never be unlabelled. */
interface IconOnly extends Common {
  label: string;
  icon: ReactNode;
  children?: never;
}

export type BigButtonProps = (WithText | IconOnly) &
  Omit<
    ComponentPropsWithoutRef<"button">,
    "children" | "aria-label" | "type" | "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart"
  > & {
    type?: "button" | "submit";
  };

/**
 * The main child-facing button: big, rounded, chunky, and satisfying to press.
 * - Minimum 64 px target (never less, even outside the child theme).
 * - Visible keyboard focus comes from the global focus ring.
 * - Press feedback squashes the button; in calm/reduced motion it only dims.
 */
export function BigButton({
  variant = "primary",
  size = "md",
  icon,
  label,
  children,
  type = "button",
  className = "",
  disabled,
  ...rest
}: BigButtonProps) {
  const { reduced } = useMotionPreference();
  const iconOnly = label !== undefined;

  const classes = [
    "inline-flex cursor-pointer touch-manipulation select-none items-center justify-center gap-3",
    "rounded-control font-heading font-bold shadow-card active:shadow-pillow-pressed",
    "disabled:cursor-not-allowed disabled:opacity-60",
    BIG_BUTTON_VARIANTS[variant],
    BIG_BUTTON_SIZES[size],
    iconOnly ? "aspect-square px-0" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <motion.button
      type={type}
      disabled={disabled}
      aria-label={iconOnly ? label : undefined}
      className={classes}
      whileTap={disabled ? undefined : pressFeedback(reduced)}
      transition={PRESS_TRANSITION}
      {...rest}
    >
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      {iconOnly ? null : children}
    </motion.button>
  );
}
