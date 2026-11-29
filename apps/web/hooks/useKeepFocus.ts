import { useCallback, useRef } from "react";

/**
 * Keeps the keyboard's place when the control that had the focus goes away (TKT-077). Games
 * remove or switch off a button as soon as it has been used; the browser then drops the focus to
 * the top of the page, so a keyboard or switch user would have to Tab through everything again.
 *
 * Put the returned callback ref on a container with `tabIndex={-1}` that outlives its contents.
 * If the focus was inside it and is lost, the container takes it, and the next Tab continues
 * from there. It never takes the focus from anything else (a dialog, a link outside).
 */
export function useKeepFocus<T extends HTMLElement>() {
  const stop = useRef<() => void>(undefined);

  return useCallback((container: T | null) => {
    stop.current?.();
    stop.current = undefined;
    if (!container) return;

    let inside = container.contains(document.activeElement);
    let frame = 0;
    const onFocus = (event: FocusEvent) => {
      inside = event.target instanceof Node && container.contains(event.target);
    };
    const check = () => {
      const active = document.activeElement;
      const lost =
        !active ||
        active === document.body ||
        (container.contains(active) && active.matches(":disabled"));
      if (inside && lost) container.focus({ preventScroll: true });
    };
    // The browser moves the focus a little after the change, so look on the next frame.
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    });

    document.addEventListener("focusin", onFocus);
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    stop.current = () => {
      document.removeEventListener("focusin", onFocus);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
}
