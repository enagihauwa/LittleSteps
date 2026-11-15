import { createContext } from "react";

import type { AudioService } from "./audio-service";

export const AudioContext = createContext<AudioService | null>(null);
