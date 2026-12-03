"use client";

import { type MouseEvent, type ReactNode, useEffect, useId, useRef } from "react";

/**
 * A modal dialog built on the native <dialog> element, so the browser provides the hard parts:
 * focus moves into the dialog, Tab stays inside it (everything behind is inert), Esc closes it,
 * and focus returns to whatever opened it. We add the label (title), an optional description,
 * a close button, backdrop-click to close, and page scroll locking.
 *
 * Children are only rendered while open, so a form inside starts fresh every time. To choose
 * where focus starts (for example "Cancel" on a destructive confirmation) put `autoFocus` on
 * that element; otherwise the first control in the content gets focus.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  /** Called when the user dismisses the dialog (Esc, close button, backdrop). Set `open` to false. */
  onClose: () => void;
  /** Required: it is the dialog's accessible name. */
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const openRef = useRef(open);

  // Must run BEFORE the effect below: that effect's dialog.close() fires the native close event
  // synchronously, and the handler has to see the new value to know the parent closed it.
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Stop the page behind from scrolling while the dialog is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  function handleNativeClose() {
    // Fires for Esc and for dialog.close(). Only report a dismissal the parent has not made itself.
    if (openRef.current) onClose();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    // Clicks on the backdrop land on the <dialog> element itself, not on its content.
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={handleNativeClose}
      onClick={handleBackdropClick}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border-4 border-rainbow-yellow bg-surface p-0 text-fg shadow-ui-md backdrop:bg-ink-900/60"
    >
      {open ? (
        <div className="relative flex flex-col gap-4 p-6">
          <h2 id={titleId} className="pr-10 font-heading text-ui-xl font-bold">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="text-fg-muted">
              {description}
            </p>
          ) : null}
          {children ? <div>{children}</div> : null}
          {footer ? <div className="flex flex-wrap justify-end gap-3 pt-2">{footer}</div> : null}
          {/* After the content in the DOM so the first control (not this button) gets initial
              focus; placed at the top right visually. */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 inline-flex min-h-touch-parent min-w-touch-parent cursor-pointer items-center justify-center rounded-control text-fg"
          >
            <span className="sr-only">Close</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-current">
              <path d="m4.3 4.3 11.4 11.4-1.4 1.4L2.9 5.7l1.4-1.4Zm11.4 1.4L5.7 17.1 4.3 15.7 14.3 4.3l1.4 1.4Z" />
            </svg>
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
