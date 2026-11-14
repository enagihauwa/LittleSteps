import type { ReactNode } from "react";

export const MASCOT_EXPRESSIONS = ["happy", "cheer", "thinking", "sleepy"] as const;
export type MascotExpression = (typeof MASCOT_EXPRESSIONS)[number];

const SIZES = {
  sm: "size-16",
  md: "size-32",
  lg: "size-48",
} as const;

export type MascotSize = keyof typeof SIZES;

/* Pip is original artwork drawn from the design-system palette (no external image files).
   Every outline is dark so each shape keeps contrast against any page colour. */
const OUTLINE = "stroke-ink-900";
const LINE = { strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

/** Arms: down when relaxed, raised when cheering. */
function Arms({ raised }: { raised: boolean }) {
  return raised ? (
    <>
      <ellipse
        cx="34"
        cy="92"
        rx="10"
        ry="22"
        transform="rotate(-28 34 92)"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
      <ellipse
        cx="166"
        cy="92"
        rx="10"
        ry="22"
        transform="rotate(28 166 92)"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
    </>
  ) : (
    <>
      <ellipse
        cx="32"
        cy="130"
        rx="9"
        ry="19"
        transform="rotate(14 32 130)"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
      <ellipse
        cx="168"
        cy="130"
        rx="9"
        ry="19"
        transform="rotate(-14 168 130)"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
    </>
  );
}

function Face({ expression }: { expression: MascotExpression }): ReactNode {
  switch (expression) {
    case "cheer":
      return (
        <>
          {/* happy closed eyes (^ ^) */}
          <path d="M66 104 Q78 88 90 104" className={OUTLINE} strokeWidth="5" {...LINE} />
          <path d="M110 104 Q122 88 134 104" className={OUTLINE} strokeWidth="5" {...LINE} />
          {/* big open smile with tongue */}
          <path
            d="M78 124 Q100 160 122 124 Z"
            className={`fill-ink-900 ${OUTLINE}`}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M91 141 Q100 133 109 141 Q100 152 91 141 Z" className="fill-berry-500" />
        </>
      );
    case "thinking":
      return (
        <>
          <circle cx="78" cy="102" r="9" className="fill-ink-900" />
          <circle cx="122" cy="102" r="9" className="fill-ink-900" />
          <circle cx="74" cy="99" r="3" className="fill-cloud-0" />
          <circle cx="118" cy="99" r="3" className="fill-cloud-0" />
          {/* raised eyebrow */}
          <path d="M108 84 L136 79" className={OUTLINE} strokeWidth="5" {...LINE} />
          {/* small "hmm" mouth */}
          <ellipse cx="113" cy="134" rx="8" ry="6" className="fill-ink-900" />
          {/* thought bubbles */}
          <circle cx="160" cy="46" r="7" className={`fill-cloud-0 ${OUTLINE}`} strokeWidth="4" />
          <circle cx="178" cy="26" r="11" className={`fill-cloud-0 ${OUTLINE}`} strokeWidth="4" />
        </>
      );
    case "sleepy":
      return (
        <>
          {/* closed, drooping eyes */}
          <path d="M66 102 Q78 114 90 102" className={OUTLINE} strokeWidth="5" {...LINE} />
          <path d="M110 102 Q122 114 134 102" className={OUTLINE} strokeWidth="5" {...LINE} />
          {/* tiny content smile */}
          <path d="M91 131 Q100 137 109 131" className={OUTLINE} strokeWidth="5" {...LINE} />
          {/* z z z */}
          <path d="M148 56 h16 l-16 18 h16" className={OUTLINE} strokeWidth="4" {...LINE} />
          <path d="M170 28 h11 l-11 13 h11" className={OUTLINE} strokeWidth="4" {...LINE} />
        </>
      );
    case "happy":
      return (
        <>
          <circle cx="78" cy="102" r="9" className="fill-ink-900" />
          <circle cx="122" cy="102" r="9" className="fill-ink-900" />
          <circle cx="81" cy="99" r="3" className="fill-cloud-0" />
          <circle cx="125" cy="99" r="3" className="fill-cloud-0" />
          <path d="M82 128 Q100 146 118 128" className={OUTLINE} strokeWidth="5" {...LINE} />
        </>
      );
  }
}

/**
 * Pip, the friendly guide. Decorative by default (hidden from assistive technology), because
 * Pip never carries information on its own. Pass `label` only when the picture itself
 * communicates something that is not already in the text next to it.
 */
export function Mascot({
  expression = "happy",
  size = "md",
  label,
  className = "",
}: {
  expression?: MascotExpression;
  size?: MascotSize;
  label?: string;
  className?: string;
}) {
  const accessibility = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);

  return (
    <svg
      viewBox="0 0 200 200"
      data-expression={expression}
      className={`${SIZES[size]} shrink-0 ${className}`}
      {...accessibility}
    >
      {/* feet */}
      <ellipse
        cx="72"
        cy="180"
        rx="20"
        ry="9"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
      <ellipse
        cx="128"
        cy="180"
        rx="20"
        ry="9"
        className={`fill-sun-400 ${OUTLINE}`}
        strokeWidth="5"
      />
      <Arms raised={expression === "cheer"} />
      {/* leaf tuft */}
      <path
        d="M100 42 Q88 14 66 20 Q70 42 100 44 Z"
        className={`fill-leaf-500 ${OUTLINE}`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M100 44 Q114 10 138 18 Q132 42 100 46 Z"
        className={`fill-leaf-500 ${OUTLINE}`}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* body and belly */}
      <circle cx="100" cy="112" r="72" className={`fill-sun-400 ${OUTLINE}`} strokeWidth="5" />
      <ellipse cx="100" cy="146" rx="36" ry="26" className="fill-sun-100" />
      {/* cheeks */}
      <circle cx="58" cy="124" r="10" className="fill-berry-500 opacity-40" />
      <circle cx="142" cy="124" r="10" className="fill-berry-500 opacity-40" />
      <Face expression={expression} />
    </svg>
  );
}
