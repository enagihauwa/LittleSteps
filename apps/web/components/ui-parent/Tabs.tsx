"use client";

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Tabs following the WAI-ARIA tabs pattern: one tab stop in the tab list (roving tabindex),
 * Left/Right arrows move between tabs (wrapping), Home/End jump to first/last, and the focused
 * tab is selected immediately. Inactive panels stay in the page (hidden) so their state is kept.
 * Controlled (`value` + `onChange`) or uncontrolled (`defaultValue`).
 */
export function Tabs({
  label,
  tabs,
  value,
  defaultValue,
  onChange,
}: {
  /** Names the group of tabs for screen readers ("Child progress sections"). */
  label: string;
  tabs: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
}) {
  const baseId = useId();
  const [internal, setInternal] = useState(defaultValue ?? tabs[0]?.id ?? "");
  const selected = value ?? internal;
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(id: string, moveFocus: boolean) {
    if (value === undefined) setInternal(id);
    onChange?.(id);
    if (moveFocus) buttons.current[id]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === selected);
    let next: number | undefined;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    const target = tabs[next];
    if (target) select(target.id, true);
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex flex-wrap gap-1 border-b-2 border-border"
      >
        {tabs.map((tab) => {
          const active = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttons.current[tab.id] = el;
              }}
              role="tab"
              type="button"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={active}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => select(tab.id, false)}
              className={`-mb-0.5 min-h-touch-parent cursor-pointer rounded-t-control border-b-4 px-4 text-ui-base font-semibold ${
                active ? "border-brand text-fg" : "border-transparent text-fg-muted"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== selected}
          className="pt-4"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
