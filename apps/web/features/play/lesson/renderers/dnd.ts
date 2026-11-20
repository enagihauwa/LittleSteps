"use client";

import { MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

/**
 * How children drag in every game that has dragging (matching, puzzles, sorting). A mouse drag
 * starts after 6 px; a touch drag starts after a 150 ms hold, so a swipe still scrolls the page.
 * The tap-then-tap way of playing is always there as well, and is the keyboard way too.
 */
export function useChildSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );
}
