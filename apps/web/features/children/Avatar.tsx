import type { AvatarKey } from "@littlesteps/shared";
import type { ReactNode } from "react";

interface AvatarArt {
  background: string;
  fur: string;
  /** Ears, beak and other animal features, drawn behind and on the face in a 100×100 box. */
  features: ReactNode;
  /** Drawn on top of the face, behind the eyes (eye patches, big owl eyes). */
  front?: ReactNode;
}

const dark = "var(--color-avatar-ink)";

// Original, simple illustrations: a round face with a few shapes that make each animal readable.
const ART: Record<AvatarKey, AvatarArt> = {
  fox: {
    background: "var(--color-avatar-fox-bg)",
    fur: "var(--color-avatar-fox)",
    features: (
      <>
        <path d="M18 14 38 30 16 44Z M82 14 62 30 84 44Z" fill="var(--color-avatar-fox)" />
        <path d="M30 62q20 26 40 0q-20 6-40 0Z" fill="var(--color-avatar-white)" />
      </>
    ),
  },
  bear: {
    background: "var(--color-avatar-bear-bg)",
    fur: "var(--color-avatar-bear)",
    features: (
      <path d="M24 22a10 10 0 1 0 0 .1ZM76 22a10 10 0 1 0 0 .1Z" fill="var(--color-avatar-bear)" />
    ),
  },
  bunny: {
    background: "var(--color-avatar-bunny-bg)",
    fur: "var(--color-avatar-bunny)",
    features: (
      <path
        d="M30 40Q26 4 38 6Q46 8 44 40ZM70 40Q74 4 62 6Q54 8 56 40Z"
        fill="var(--color-avatar-bunny)"
        stroke="var(--color-avatar-bunny-line)"
        strokeWidth="3"
      />
    ),
  },
  panda: {
    background: "var(--color-avatar-panda-bg)",
    fur: "var(--color-avatar-white)",
    features: (
      <>
        <circle cx="24" cy="24" r="11" fill={dark} />
        <circle cx="76" cy="24" r="11" fill={dark} />
      </>
    ),
    front: (
      <>
        <ellipse cx="39" cy="51" rx="8" ry="10" fill={dark} />
        <ellipse cx="61" cy="51" rx="8" ry="10" fill={dark} />
      </>
    ),
  },
  lion: {
    background: "var(--color-avatar-lion-bg)",
    fur: "var(--color-avatar-lion)",
    features: <circle cx="50" cy="52" r="42" fill="var(--color-avatar-lion-mane)" />,
  },
  owl: {
    background: "var(--color-avatar-owl-bg)",
    fur: "var(--color-avatar-owl)",
    features: (
      <>
        <path d="M20 12 40 28 18 40Z M80 12 60 28 82 40Z" fill="var(--color-avatar-owl)" />
      </>
    ),
    front: (
      <>
        <circle cx="38" cy="50" r="11" fill="var(--color-avatar-white)" />
        <circle cx="62" cy="50" r="11" fill="var(--color-avatar-white)" />
      </>
    ),
  },
  cat: {
    background: "var(--color-avatar-cat-bg)",
    fur: "var(--color-avatar-cat)",
    features: (
      <>
        <path d="M20 12 40 28 18 42Z M80 12 60 28 82 42Z" fill="var(--color-avatar-cat)" />
        <path d="M14 58h20M14 66h18M86 58H66M86 66H68" stroke={dark} strokeWidth="2" />
      </>
    ),
  },
  frog: {
    background: "var(--color-avatar-frog-bg)",
    fur: "var(--color-avatar-frog)",
    features: (
      <>
        <circle cx="30" cy="26" r="14" fill="var(--color-avatar-frog)" />
        <circle cx="70" cy="26" r="14" fill="var(--color-avatar-frog)" />
        <circle cx="30" cy="26" r="7" fill="var(--color-avatar-white)" />
        <circle cx="70" cy="26" r="7" fill="var(--color-avatar-white)" />
      </>
    ),
  },
  elephant: {
    background: "var(--color-avatar-elephant-bg)",
    fur: "var(--color-avatar-elephant)",
    features: (
      <>
        <ellipse cx="14" cy="50" rx="13" ry="22" fill="var(--color-avatar-elephant)" />
        <ellipse cx="86" cy="50" rx="13" ry="22" fill="var(--color-avatar-elephant)" />
        <path
          d="M44 62q-6 22 6 28q6-8 0-28ZM50 62h6q6 24-6 30Z"
          fill="var(--color-avatar-elephant)"
        />
      </>
    ),
  },
  penguin: {
    background: "var(--color-avatar-penguin-bg)",
    fur: "var(--color-avatar-penguin)",
    features: (
      <>
        <ellipse cx="50" cy="58" rx="28" ry="30" fill="var(--color-avatar-white)" />
        <path d="M42 56h16l-8 12Z" fill="var(--color-avatar-beak)" />
      </>
    ),
  },
};

/**
 * A child's avatar. Decorative: the child's nickname is always shown beside it, so the picture
 * is hidden from screen readers (the picker gives each one a name).
 */
export function Avatar({ avatarKey, size = 64 }: { avatarKey: string; size?: number }) {
  const art = ART[avatarKey as AvatarKey] ?? ART.fox;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="shrink-0 rounded-full"
      style={{ background: art.background }}
    >
      {art.features}
      <circle cx="50" cy="54" r="30" fill={art.fur} />
      {avatarKey === "penguin" ? (
        <ellipse cx="50" cy="62" rx="20" ry="22" fill="var(--color-avatar-white)" />
      ) : null}
      {art.front}
      <circle cx="40" cy="50" r="4" fill={dark} />
      <circle cx="60" cy="50" r="4" fill={dark} />
      <path d="M42 64q8 7 16 0" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
