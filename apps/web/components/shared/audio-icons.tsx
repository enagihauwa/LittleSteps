import type { ReactNode } from "react";

/** Decorative speaker icons (the visible text beside them carries the meaning). */
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-7 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const CONE = <path d="M4 9h4l5-4v14l-5-4H4z" />;

export const SpeakerIcon = () => (
  <Svg>
    {CONE}
    <path d="M16.5 9.5a3.5 3.5 0 0 1 0 5" />
  </Svg>
);

export const SpeakerWavesIcon = () => (
  <Svg>
    {CONE}
    <path d="M16.5 9.5a3.5 3.5 0 0 1 0 5" />
    <path d="M19 6.5a7.5 7.5 0 0 1 0 11" />
  </Svg>
);

export const SpeakerOffIcon = () => (
  <Svg>
    {CONE}
    <path d="m17 9.5 4 5m0-5-4 5" />
  </Svg>
);
