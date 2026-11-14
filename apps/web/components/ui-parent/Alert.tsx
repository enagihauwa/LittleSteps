import type { ReactNode } from "react";

/** Every tone is a declared, contrast-checked pair. */
export const ALERT_TONES = {
  success: "bg-success text-on-success",
  hint: "bg-hint text-on-hint",
  danger: "bg-danger text-on-danger",
} as const;

export type AlertTone = keyof typeof ALERT_TONES;

/** Different SHAPES per tone, so meaning never depends on colour alone. */
const ICONS: Record<AlertTone, string> = {
  success:
    "M10 1a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-1.2 12.6-3.4-3.4 1.4-1.4 2 2 4.6-4.6 1.4 1.4-6 6Z",
  hint: "M10 1a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-1 4h2v2H9V5Zm0 4h2v6H9V9Z",
  danger: "M10 1.5 19 17.5H1L10 1.5Zm-1 6v5h2v-5H9Zm0 6.5v2h2v-2H9Z",
};

/**
 * A message box. Errors (`danger`) use role="alert" so they are announced at once; success and
 * hints use role="status" (announced politely). Each tone has its own icon. Optionally dismissable.
 */
export function Alert({
  tone,
  title,
  children,
  onDismiss,
  className = "",
}: {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-card p-4 text-ui-base ${ALERT_TONES[tone]} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 fill-current">
        <path d={ICONS[tone]} />
      </svg>
      <div className="flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="-m-2 inline-flex min-h-touch-parent min-w-touch-parent cursor-pointer items-center justify-center rounded-control"
        >
          <span className="sr-only">Dismiss</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-current">
            <path d="m4.3 4.3 11.4 11.4-1.4 1.4L2.9 5.7l1.4-1.4Zm11.4 1.4L5.7 17.1 4.3 15.7 14.3 4.3l1.4 1.4Z" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
