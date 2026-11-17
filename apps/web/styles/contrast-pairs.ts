import type { ThemeName } from "./contrast";

/**
 * Every foreground/background role combination the design system allows, with the WCAG 2.2
 * minimum contrast it must meet. Checked against the real values in tokens.css by
 * styles/tokens.test.ts. To allow a new combination, add it here: it must pass.
 *
 *  - text:          4.5:1 (WCAG 1.4.3, AA, normal text)
 *  - ui:            3:1   (WCAG 1.4.11, AA, UI components and focus indicators)
 */
export interface ContrastPair {
  /** Human-readable name used in test output and the design docs. */
  name: string;
  fg: string;
  bg: string;
  min: 3 | 4.5;
  /** Themes the combination is used in. */
  themes: ThemeName[];
}

const both: ThemeName[] = ["parent", "child"];

const STICKERS = ["pink", "lime", "aqua", "lilac", "peach", "lemon"] as const;

const CATEGORIES = ["alphabet", "numbers", "colours-shapes", "animals", "objects"] as const;

export const CONTRAST_PAIRS: ContrastPair[] = [
  // Body text
  { name: "text on page", fg: "--t-fg", bg: "--t-page", min: 4.5, themes: both },
  { name: "text on surface", fg: "--t-fg", bg: "--t-surface", min: 4.5, themes: both },
  { name: "muted text on page", fg: "--t-fg-muted", bg: "--t-page", min: 4.5, themes: both },
  { name: "muted text on surface", fg: "--t-fg-muted", bg: "--t-surface", min: 4.5, themes: both },
  { name: "link on page", fg: "--t-link", bg: "--t-page", min: 4.5, themes: both },
  { name: "link on surface", fg: "--t-link", bg: "--t-surface", min: 4.5, themes: both },

  // Filled controls
  { name: "text on brand fill", fg: "--t-on-brand", bg: "--t-brand", min: 4.5, themes: both },
  { name: "text on accent fill", fg: "--t-on-accent", bg: "--t-accent", min: 4.5, themes: both },
  {
    name: "text on positive fill",
    fg: "--t-on-positive",
    bg: "--t-positive",
    min: 4.5,
    themes: both,
  },
  {
    name: "text on danger fill",
    fg: "--t-on-danger-solid",
    bg: "--t-danger-solid",
    min: 4.5,
    themes: both,
  },

  // Feedback messages
  { name: "success message", fg: "--t-success-fg", bg: "--t-success-bg", min: 4.5, themes: both },
  { name: "hint message", fg: "--t-hint-fg", bg: "--t-hint-bg", min: 4.5, themes: both },
  { name: "error message", fg: "--t-danger-fg", bg: "--t-danger-bg", min: 4.5, themes: both },
  { name: "error text on surface", fg: "--t-danger-fg", bg: "--t-surface", min: 4.5, themes: both },

  // Non-text UI
  { name: "focus ring on page", fg: "--color-focus", bg: "--t-page", min: 3, themes: both },
  { name: "focus ring on surface", fg: "--color-focus", bg: "--t-surface", min: 3, themes: both },
  {
    name: "control border on surface",
    fg: "--t-border-strong",
    bg: "--t-surface",
    min: 3,
    themes: both,
  },
  { name: "control border on page", fg: "--t-border-strong", bg: "--t-page", min: 3, themes: both },

  // Added in TKT-016 (parent form controls, tabs)
  { name: "error text on page", fg: "--t-danger-fg", bg: "--t-page", min: 4.5, themes: both },
  {
    name: "invalid control border on surface",
    fg: "--t-danger-solid",
    bg: "--t-surface",
    min: 3,
    themes: both,
  },
  {
    name: "invalid control border on page",
    fg: "--t-danger-solid",
    bg: "--t-page",
    min: 3,
    themes: both,
  },
  { name: "selected tab indicator on page", fg: "--t-brand", bg: "--t-page", min: 3, themes: both },
  {
    name: "selected tab indicator on surface",
    fg: "--t-brand",
    bg: "--t-surface",
    min: 3,
    themes: both,
  },

  // Sticker colours carry dark text (TKT-089). Rainbow, bright-category and gradient colours are
  // decoration only: no text is ever placed on them, so they need no text pair.
  ...STICKERS.map((name): ContrastPair => ({
    name: `text on ${name} sticker`,
    fg: "--color-ink-900",
    bg: `--color-sticker-${name}`,
    min: 4.5,
    themes: both,
  })),

  // Category tiles: the label colour on each category fill
  ...CATEGORIES.map((slug): ContrastPair => ({
    name: `${slug} category label`,
    fg: `--t-on-cat-${slug}`,
    bg: `--t-cat-${slug}`,
    min: 4.5,
    themes: both,
  })),
];

/** Roles every theme must resolve (parent defines them; child inherits or overrides). */
export const REQUIRED_ROLES: string[] = [
  ...new Set(
    CONTRAST_PAIRS.flatMap((pair) => [pair.fg, pair.bg]).filter((r) => r.startsWith("--t-")),
  ),
  "--t-border",
  "--t-font-body",
  "--t-font-heading",
  "--t-radius-control",
  "--t-radius-card",
  "--t-shadow-card",
  "--t-touch-target",
];
