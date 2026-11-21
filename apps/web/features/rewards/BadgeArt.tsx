import type { ReactNode } from "react";

/** The colours a badge is drawn with: all design tokens, none of them a raw colour value. */
interface Palette {
  ink: string;
  paper: string;
  a: string;
  b: string;
  c: string;
}

const COLOURED: Palette = {
  ink: "var(--color-fg)",
  paper: "var(--color-surface)",
  a: "var(--color-sticker-pink)",
  b: "var(--color-sticker-lemon)",
  c: "var(--color-sticker-aqua)",
};

/** A locked badge is a plain silhouette: every colour becomes the same soft ink. */
const SILHOUETTE: Palette = {
  ink: "var(--color-fg-muted)",
  paper: "var(--color-fg-muted)",
  a: "var(--color-fg-muted)",
  b: "var(--color-fg-muted)",
  c: "var(--color-fg-muted)",
};

interface BadgeDesign {
  /** The colour of the medallion behind the picture. */
  bg: string;
  glyph: (p: Palette) => ReactNode;
}

const stroke = (p: Palette, width = 3) => ({
  stroke: p.ink,
  strokeWidth: width,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

/**
 * Original badge pictures, drawn here from simple shapes (no outside artwork, docs/ASSET_LICENSES.md).
 * The key is the reward's `iconKey` from the server. Each one sits in a 100 by 100 box.
 */
const DESIGNS: Record<string, BadgeDesign> = {
  seedling: {
    bg: "var(--color-sticker-lime)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <path d="M50 72 V47" fill="none" />
        <path d="M50 54 C38 54 32 46 32 38 C42 38 50 44 50 54Z" fill={p.a} />
        <path d="M50 48 C60 48 68 40 68 30 C58 30 50 38 50 48Z" fill={p.b} />
        <path d="M36 72 H64" fill="none" />
      </g>
    ),
  },
  rainbow: {
    bg: "var(--color-sticker-aqua)",
    glyph: (p) => (
      <g fill="none" strokeLinecap="round">
        <path d="M24 68 A26 26 0 0 1 76 68" stroke={p.a} strokeWidth="7" />
        <path d="M31 68 A19 19 0 0 1 69 68" stroke={p.b} strokeWidth="7" />
        <path d="M38 68 A12 12 0 0 1 62 68" stroke={p.paper} strokeWidth="7" />
      </g>
    ),
  },
  rocket: {
    bg: "var(--color-sticker-lilac)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <path d="M44 56 L34 68 L44 64Z" fill={p.a} />
        <path d="M56 56 L66 68 L56 64Z" fill={p.a} />
        <path d="M46 64 Q50 78 54 64Z" fill={p.b} />
        <path d="M50 20 C63 31 63 52 57 62 H43 C37 52 37 31 50 20Z" fill={p.paper} />
        <circle cx="50" cy="42" r="5" fill={p.c} />
      </g>
    ),
  },
  trophy: {
    bg: "var(--color-sticker-lemon)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <path d="M36 32 H28 C28 42 32 46 38 46" fill="none" />
        <path d="M64 32 H72 C72 42 68 46 62 46" fill="none" />
        <path d="M36 28 H64 V42 C64 52 56 58 50 58 C44 58 36 52 36 42Z" fill={p.b} />
        <path d="M50 58 V68" fill="none" />
        <path d="M40 68 H60 V75 H40Z" fill={p.a} />
      </g>
    ),
  },
  abc: {
    bg: "var(--color-sticker-pink)",
    glyph: (p) => (
      <text
        x="50"
        y="61"
        textAnchor="middle"
        fontSize="30"
        fontWeight="700"
        fill={p.ink}
        fontFamily="inherit"
      >
        Aa
      </text>
    ),
  },
  numbers: {
    bg: "var(--color-sticker-aqua)",
    glyph: (p) => (
      <text
        x="50"
        y="60"
        textAnchor="middle"
        fontSize="25"
        fontWeight="700"
        fill={p.ink}
        fontFamily="inherit"
      >
        123
      </text>
    ),
  },
  palette: {
    bg: "var(--color-sticker-peach)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <path
          d="M50 26 C70 26 78 40 74 54 C70 66 58 66 56 60 C54 54 46 56 46 62 C46 72 30 72 26 56 C22 40 32 26 50 26Z"
          fill={p.paper}
        />
        <circle cx="38" cy="40" r="4" fill={p.a} />
        <circle cx="52" cy="34" r="4" fill={p.b} />
        <circle cx="64" cy="44" r="4" fill={p.c} />
        <circle cx="36" cy="54" r="4" fill={p.b} />
      </g>
    ),
  },
  paw: {
    bg: "var(--color-sticker-lime)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <ellipse cx="50" cy="60" rx="14" ry="11" fill={p.a} />
        <circle cx="33" cy="47" r="6" fill={p.a} />
        <circle cx="44" cy="37" r="6" fill={p.a} />
        <circle cx="56" cy="37" r="6" fill={p.a} />
        <circle cx="67" cy="47" r="6" fill={p.a} />
      </g>
    ),
  },
  toybox: {
    bg: "var(--color-sticker-lilac)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <rect x="37" y="27" width="13" height="13" fill={p.c} />
        <circle cx="62" cy="34" r="7" fill={p.a} />
        <rect x="28" y="47" width="44" height="26" fill={p.b} />
        <rect x="26" y="40" width="48" height="8" fill={p.a} />
      </g>
    ),
  },
  compass: {
    bg: "var(--color-sticker-aqua)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <circle cx="50" cy="50" r="24" fill={p.paper} />
        <path d="M50 30 L57 50 L43 50Z" fill={p.a} />
        <path d="M50 70 L57 50 L43 50Z" fill={p.c} />
        <circle cx="50" cy="50" r="2.5" fill={p.ink} />
      </g>
    ),
  },
  sparkle: {
    bg: "var(--color-sticker-lemon)",
    glyph: (p) => (
      <g {...stroke(p)}>
        <path d="M46 24 L52 43 L71 49 L52 55 L46 74 L40 55 L21 49 L40 43Z" fill={p.paper} />
        <path d="M70 22 L72.5 29 L79 31.5 L72.5 34 L70 41 L67.5 34 L61 31.5 L67.5 29Z" fill={p.a} />
      </g>
    ),
  },
};

/** A plain star for any picture key the app does not know yet, so a new reward still shows. */
const FALLBACK: BadgeDesign = {
  bg: "var(--color-sticker-lemon)",
  glyph: (p) => (
    <path
      d="M50 24 L57 42 L76 43 L61 55 L66 74 L50 63 L34 74 L39 55 L24 43 L43 42Z"
      fill={p.b}
      {...stroke(p)}
    />
  ),
};

/** The picture keys that have their own art. */
export const BADGE_KEYS = Object.keys(DESIGNS);

/**
 * A badge picture. Decoration only (aria-hidden): the badge's name and words are always written
 * next to it. `locked` draws a plain silhouette in one soft ink; `glow` adds a still halo (the
 * only "animation" a reduced-motion child gets).
 */
export function BadgeArt({
  iconKey,
  size = 96,
  locked = false,
  glow = false,
}: {
  iconKey: string;
  size?: number;
  locked?: boolean;
  glow?: boolean;
}) {
  const design = DESIGNS[iconKey] ?? FALLBACK;
  const palette = locked ? SILHOUETTE : COLOURED;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-badge={DESIGNS[iconKey] ? iconKey : "fallback"}
      data-locked={locked ? "true" : undefined}
      style={
        glow && !locked ? { filter: "drop-shadow(0 0 8px var(--color-sticker-lemon))" } : undefined
      }
    >
      <circle
        cx="50"
        cy="50"
        r="46"
        fill={locked ? "var(--color-surface)" : design.bg}
        stroke={palette.ink}
        strokeWidth="4"
        strokeDasharray={locked ? "6 5" : undefined}
      />
      {locked ? null : (
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke={palette.paper}
          strokeWidth="2"
          opacity="0.6"
        />
      )}
      <g opacity={locked ? 0.3 : 1}>{design.glyph(palette)}</g>
    </svg>
  );
}
