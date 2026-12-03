const CLOUD = (
  <>
    <circle cx="22" cy="40" r="22" />
    <circle cx="52" cy="28" r="28" />
    <circle cx="86" cy="40" r="22" />
    <rect x="0" y="40" width="108" height="22" rx="11" />
  </>
);

/**
 * The picture behind every child screen: a sunny sky, a sun, soft clouds and rolling hills. It is
 * pure decoration (hidden from assistive technology, ignores the pointer, never moves), so it adds
 * no motion to check. Text never sits on it directly: the hills are the palest greens and the tiles,
 * panels and buttons that hold text are solid. Colours come from tokens only.
 */
export function ChildScenery({
  calm = false,
  sunOnWideOnly = false,
}: {
  calm?: boolean;
  /** On busy grown-up screens the sun shows only where there is room beside the content. */
  sunOnWideOnly?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="child-scenery"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-sky"
    >
      <svg
        viewBox="-70 -70 140 140"
        focusable="false"
        className={
          calm
            ? `absolute top-20 right-8 hidden size-32 ${sunOnWideOnly ? "2xl:block" : "sm:block"}`
            : "absolute top-24 -left-8 hidden size-28 sm:top-24 sm:left-[3%] sm:block sm:size-40"
        }
      >
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x="-4"
            y="-64"
            width="8"
            height="22"
            rx="4"
            className="fill-rainbow-yellow"
            transform={`rotate(${i * 30})`}
          />
        ))}
        <circle r="36" className="fill-sun-400" />
      </svg>
      {calm ? null : (
        <>
          <svg
            viewBox="0 0 108 62"
            focusable="false"
            className="absolute top-[34%] -right-6 w-32 fill-cloud-0 sm:right-[6%] sm:w-48"
          >
            {CLOUD}
          </svg>
          <svg
            viewBox="0 0 108 62"
            focusable="false"
            className="absolute top-[60%] -left-6 w-28 fill-cloud-0 sm:left-[10%] sm:w-40"
          >
            {CLOUD}
          </svg>
        </>
      )}
      <svg
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        focusable="false"
        className="absolute bottom-0 h-28 w-full sm:h-40"
      >
        <path
          d="M0 40 C 80 0 160 0 240 36 C 300 62 360 44 400 14 L400 120 L0 120 Z"
          className="fill-leaf-100"
        />
        <path
          d="M0 80 C 90 50 190 76 270 92 C 330 104 370 92 400 80 L400 120 L0 120 Z"
          className={calm ? "hidden" : "fill-sticker-lime opacity-60"}
        />
      </svg>
    </div>
  );
}
