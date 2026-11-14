"use client";

import type { MouseEvent, ReactNode } from "react";

/**
 * "Skip to main content": the first focusable element on every page. Invisible until a keyboard
 * user tabs to it. Activating it moves keyboard focus into the page content (a plain #hash link
 * scrolls but does not reliably move focus). Every page's <main> must have id="main-content".
 */
export function SkipLink({
  targetId = "main-content",
  children = "Skip to main content",
}: {
  targetId?: string;
  children?: ReactNode;
}) {
  function moveFocus(event: MouseEvent<HTMLAnchorElement>) {
    const target = document.getElementById(targetId);
    if (!target) return; // fall back to the browser's own #hash behaviour
    event.preventDefault();
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus();
    target.scrollIntoView?.();
  }

  return (
    <a
      href={`#${targetId}`}
      onClick={moveFocus}
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3 focus:text-fg focus:shadow-card"
    >
      {children}
    </a>
  );
}
