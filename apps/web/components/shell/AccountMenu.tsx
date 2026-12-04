"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { ChevronDownIcon } from "./icons";

export interface AccountMenuItem {
  href: string;
  label: string;
}

/**
 * The parent account menu: a disclosure button that reveals a short list of links.
 * Esc or a click/tab outside closes it; Esc returns focus to the button. Sign-out is added
 * with route protection (TKT-029).
 */
export function AccountMenu({
  items,
  onLogout,
}: {
  items: readonly AccountMenuItem[];
  onLogout?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          button.current?.focus();
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (open && next instanceof Node && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-touch-parent cursor-pointer items-center gap-2 rounded-control border-2 border-border-strong bg-surface px-4 text-ui-base font-semibold text-fg"
      >
        Account
        <ChevronDownIcon />
      </button>
      <ul
        id={menuId}
        hidden={!open}
        className="absolute right-0 z-20 mt-2 min-w-48 rounded-card border-2 border-border bg-surface p-2 shadow-ui-md"
      >
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex min-h-touch-parent items-center rounded-control px-3 text-ui-base text-fg hover:bg-page"
            >
              {item.label}
            </Link>
          </li>
        ))}
        {onLogout ? (
          <li>
            <button
              type="button"

              onClick={() => {
                setOpen(false);

                onLogout();
              }}

              className="flex min-h-touch-parent w-full cursor-pointer items-center rounded-control px-3 text-left text-ui-base text-fg hover:bg-page"
            >
              Log out
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
