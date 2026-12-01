import type { ReactNode } from "react";

/** Small decorative icons (hidden from assistive technology; the text beside them is the name). */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6 shrink-0"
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

export const HomeIcon = () => (
  <Icon>
    <path d="M3 11 12 3l9 8" />
    <path d="M5 10v10h14V10" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M15 5 8 12l7 7" />
  </Icon>
);

export const LockIcon = () => (
  <Icon>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
);

export const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);

export const ChevronDownIcon = () => (
  <Icon>
    <path d="m6 9 6 6 6-6" />
  </Icon>
);

/** A baby's footprint around (0,0): a soft sole with an arch, and five toes. */
function Footprint({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0-7C6-7 9-3.5 8 1.5C7.3 4.5 4.5 5.5 4.5 9C4.5 15 2 18-1.5 18C-5 18-7 15-7 11C-7 6-8.5 3-8-1.5C-7.5-5.5-4.5-7 0-7Z" />
      <circle cx="5.2" cy="-12.8" r="3.7" />
      <circle cx="-0.6" cy="-13.6" r="2.5" />
      <circle cx="-4.8" cy="-12" r="2.2" />
      <circle cx="-8" cy="-9.2" r="1.9" />
      <circle cx="-10" cy="-5.6" r="1.6" />
    </g>
  );
}

/**
 * The LittleSteps mark: two little footprints, one a step ahead of the other, on a rounded blue
 * square (original drawing, docs/ASSET_LICENSES.md). `app/icon.svg` is the same picture for the
 * browser tab: change them together.
 */
export function FeetMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="size-10 shrink-0">
      <rect width="64" height="64" rx="14" className="fill-logo-square" />
      <g className="fill-logo-feet">
        <Footprint transform="translate(20 39) rotate(-12)" />
        <Footprint transform="translate(44 26) rotate(12) scale(-1 1)" />
      </g>
    </svg>
  );
}
