"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";

import { useMotionPreference } from "@/hooks/useMotionPreference";
import { PRESS_TRANSITION, pressFeedback } from "@/lib/motion-variants";

import { StarMeter } from "./StarMeter";

/** Category colours are role tokens with contrast-checked label colours (tokens.css). */
export const TILE_TONES = {
  alphabet: "bg-cat-alphabet text-on-cat-alphabet",
  numbers: "bg-cat-numbers text-on-cat-numbers",
  "colours-shapes": "bg-cat-colours-shapes text-on-cat-colours-shapes",
  animals: "bg-cat-animals text-on-cat-animals",
  objects: "bg-cat-objects text-on-cat-objects",
  neutral: "bg-surface text-fg",
} as const;

export type TileTone = keyof typeof TILE_TONES;

interface TileBase {
  /** Short visible name (this is also the accessible name). */
  title: string;
  /** A big decorative picture or emoji-like illustration; hidden from assistive technology. */
  icon: ReactNode;
  tone?: TileTone;
  /** Stars earned (0 to 3). Omit to show no stars. */
  stars?: number;
  className?: string;
}

/** A tile that goes to another page. */
interface LinkTile extends TileBase {
  href: string;
  onClick?: never;
}

/** A tile that does something on this page. */
interface ButtonTile extends TileBase {
  onClick: MouseEventHandler<HTMLButtonElement>;
  href?: never;
}

export type TileCardProps = LinkTile | ButtonTile;

const MotionLink = motion.create(Link);

/**
 * A big tappable card for a category or lesson. At least 64 px tall (in practice much more), a
 * large picture, a short title, and optional stars. Renders a real link for navigation or a real
 * button for actions, so keyboard and screen-reader behaviour are native.
 */
export function TileCard(props: TileCardProps) {
  const { title, icon, tone = "neutral", stars, className = "" } = props;
  const { reduced } = useMotionPreference();
  const press = pressFeedback(reduced);

  const classes = [
    "flex min-h-40 min-w-touch-child touch-manipulation select-none flex-col items-center justify-center gap-3",
    "cursor-pointer rounded-xl border-4 border-surface p-5 text-center font-heading text-kid-title font-bold shadow-card",
    "active:shadow-pillow-pressed",
    TILE_TONES[tone],
    className,
  ].join(" ");

  const content = (
    <>
      <span
        aria-hidden="true"
        className="flex size-28 items-center justify-center rounded-full bg-surface/90 text-kid-display leading-none shadow-ui-md"
      >
        {icon}
      </span>
      <span>{title}</span>
      {/* A real space: without it the accessible name reads "Alphabet2 of 3 stars". Whitespace is
          not rendered in this flex layout, but it IS part of the computed name. */}{" "}
      {stars === undefined ? null : (
        <span className="rounded-full bg-surface px-3 py-1">
          <StarMeter value={stars} size="sm" />
        </span>
      )}
    </>
  );

  if (props.href !== undefined) {
    return (
      <MotionLink
        href={props.href}
        className={classes}
        whileTap={press}
        transition={PRESS_TRANSITION}
      >
        {content}
      </MotionLink>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={props.onClick}
      className={classes}
      whileTap={press}
      transition={PRESS_TRANSITION}
    >
      {content}
    </motion.button>
  );
}
