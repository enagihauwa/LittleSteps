/**
 * Every bundled audio clip, by key. Files live in `public/audio` and are listed with their source
 * and licence in docs/ASSET_LICENSES.md (a test checks that the three agree).
 *
 * Content (lessons, activities) refers to clips by `audioKey`. If a key is missing here or the
 * file will not play, the AudioService speaks the text instead, and the visible caption always
 * carries the meaning (audio is never the only channel, PRD FR-L4).
 */
export interface AudioClip {
  /** Public URL of the file. */
  src: string;
  /** What it sounds like, for people maintaining the list. */
  description: string;
}

export const AUDIO_MANIFEST = {
  chime: { src: "/audio/chime.wav", description: "Two soft rising notes: a correct answer." },
  pop: { src: "/audio/pop.wav", description: "A short bubble pop: a tap or a match." },
  sparkle: {
    src: "/audio/sparkle.wav",
    description: "Three quick rising twinkles: a star earned.",
  },
} as const satisfies Record<string, AudioClip>;

export type AudioKey = keyof typeof AUDIO_MANIFEST;
