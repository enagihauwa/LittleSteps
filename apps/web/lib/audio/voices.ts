/**
 * Choosing the voice that reads to a child (ADR-005: speech stays on the device).
 *
 * The browser lists the voices installed on the device. Some are "online" voices that send the
 * text to a company's servers (Edge's "Online (Natural)", Chrome's "Google ..." voices); those are
 * NEVER used, because no text may leave the device. Among the on-device English voices we pick a
 * warm, clear FEMALE voice, preferring the ones known to sound friendliest, and fall back to any
 * on-device English voice, then to the browser's default.
 */
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
}

/** Friendly female voices that ship with common systems, best first. Matched on the name. */
const FRIENDLY_FEMALE = [
  "samantha", // Apple: warm, clear (US)
  "ava", // Apple: premium (US)
  "allison", // Apple (US)
  "serena", // Apple (UK)
  "tessa", // Apple (South Africa), gentle
  "karen", // Apple (Australia)
  "moira", // Apple (Ireland)
  "susan", // Windows (US)
  "hazel", // Windows (UK)
  "zira", // Windows (US)
  "catherine", // Windows (Australia)
  "female", // Android and others label them this way
];

/** Names that mark a male voice, so they are never chosen by the generic "any English" fallback. */
const MALE = [
  "male",
  "david",
  "mark",
  "george",
  "james",
  "richard",
  "daniel",
  "alex",
  "fred",
  "ryan",
];

const isEnglish = (voice: VoiceLike) => voice.lang.toLowerCase().startsWith("en");
const isMale = (voice: VoiceLike) => {
  const words = voice.name.toLowerCase().split(/[^a-z]+/);
  return words.some((word) => MALE.includes(word)) && !words.includes("female");
};

/** The best voice for children, or null to let the browser use its default. */
export function pickFriendlyVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const local = voices.filter((voice) => voice.localService && isEnglish(voice));
  for (const wanted of FRIENDLY_FEMALE) {
    const found = local.find(
      (voice) => voice.name.toLowerCase().includes(wanted) && !isMale(voice),
    );
    if (found) return found;
  }
  return local.find((voice) => !isMale(voice)) ?? null;
}
