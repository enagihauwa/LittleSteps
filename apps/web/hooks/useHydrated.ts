import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/**
 * False while the server's HTML is being made and while the browser first takes it over; true
 * afterwards and for anything shown later. Used so content that arrives in the page is visible at
 * once (not faded in from nothing), while screens opened afterwards still animate.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
