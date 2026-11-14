import { createContext } from "react";

export type Politeness = "polite" | "assertive";

/** Queues a message for screen readers. */
export type AnnounceFn = (message: string, politeness?: Politeness) => void;

export const AnnouncerContext = createContext<AnnounceFn | null>(null);
