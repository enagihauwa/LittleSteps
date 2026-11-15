// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { AUDIO_MANIFEST } from "./manifest";

/**
 * The manifest, the files in public/audio and docs/ASSET_LICENSES.md must agree, and every
 * clip must be small, short and quiet (children's ears, mobile data).
 */
const WEB_DIR = fileURLToPath(new URL("../../", import.meta.url));
const AUDIO_DIR = join(WEB_DIR, "public", "audio");
const LICENSES = readFileSync(join(WEB_DIR, "..", "..", "docs", "ASSET_LICENSES.md"), "utf8");

const entries = Object.entries(AUDIO_MANIFEST);

function readWav(path: string) {
  const buf = readFileSync(path);
  const sampleRate = buf.readUInt32LE(24);
  const dataLength = buf.readUInt32LE(40);
  let peak = 0;
  for (let i = 44; i + 1 < buf.length; i += 2) peak = Math.max(peak, Math.abs(buf.readInt16LE(i)));
  return {
    riff: buf.toString("ascii", 0, 4),
    wave: buf.toString("ascii", 8, 12),
    format: buf.readUInt16LE(20),
    channels: buf.readUInt16LE(22),
    bits: buf.readUInt16LE(34),
    seconds: dataLength / 2 / sampleRate,
    peak: peak / 32768,
    size: buf.length,
    declaredMatchesActual: buf.length === 44 + dataLength,
  };
}

describe("audio manifest and files", () => {
  it("has at least the three sample clips", () => {
    expect(entries.length).toBeGreaterThanOrEqual(3);
  });

  it.each(entries)("%s: file exists under public/ at its src", (_key, clip) => {
    expect(clip.src.startsWith("/audio/")).toBe(true);
    expect(existsSync(join(WEB_DIR, "public", clip.src))).toBe(true);
  });

  it.each(entries)("%s: is a valid, short, small, quiet mono WAV", (_key, clip) => {
    const wav = readWav(join(WEB_DIR, "public", clip.src));
    expect(wav).toMatchObject({ riff: "RIFF", wave: "WAVE", format: 1, channels: 1, bits: 16 });
    expect(wav.declaredMatchesActual).toBe(true);
    expect(wav.seconds).toBeGreaterThan(0.05);
    expect(wav.seconds).toBeLessThanOrEqual(1.5);
    expect(wav.size).toBeLessThanOrEqual(100 * 1024);
    expect(wav.peak).toBeLessThanOrEqual(0.5);
    expect(wav.peak).toBeGreaterThan(0.1); // not silent
  });

  it("every audio file in public/audio is in the manifest (no orphans)", () => {
    const listed = new Set<string>(entries.map(([, clip]) => clip.src));
    for (const name of readdirSync(AUDIO_DIR)) {
      if (!statSync(join(AUDIO_DIR, name)).isFile()) continue;
      expect(listed.has(`/audio/${name}`), `${name} is not in the manifest`).toBe(true);
    }
  });

  it.each(entries)("%s: has a licence row in docs/ASSET_LICENSES.md", (_key, clip) => {
    expect(LICENSES).toContain(clip.src.replace("/audio/", ""));
  });
});
