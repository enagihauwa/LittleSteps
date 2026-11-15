// Generates the three sample sound effects in public/audio from scratch (plain sine tones with
// smooth fades), so they are original to this project and need no third-party licence.
// Deterministic: running it again produces identical files.
//
//   node scripts/generate-audio.mjs
//
// Real recordings (for example animal sounds) are separate; see docs/ASSET_LICENSES.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 22050;
/** Quiet by design: children's ears. Peak amplitude is capped well below full scale. */
const PEAK = 0.4;

/** A sine note with a soft attack and an exponential decay, so it never clicks. */
function note(freq, seconds, { attack = 0.01, decay = 6, sweepTo } = {}) {
  const samples = Math.round(seconds * RATE);
  const out = new Float32Array(samples);
  let phase = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    const f = sweepTo === undefined ? freq : freq + (sweepTo - freq) * (t / seconds);
    phase += (2 * Math.PI * f) / RATE;
    const fadeIn = Math.min(1, t / attack);
    const fadeOut = Math.min(1, (seconds - t) / 0.02); // last 20 ms
    out[i] = Math.sin(phase) * fadeIn * fadeOut * Math.exp(-decay * t);
  }
  return out;
}

/** Mixes notes into one buffer, each starting at its own time. */
function mix(parts, seconds) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const { at, samples } of parts) {
    const offset = Math.round(at * RATE);
    for (let i = 0; i < samples.length && offset + i < out.length; i++)
      out[offset + i] += samples[i];
  }
  return out;
}

function toWav(samples) {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  const gain = max > 0 ? PEAK / max : 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(s * gain * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const clips = {
  // C5 then G5: a gentle "yes".
  chime: mix(
    [
      { at: 0, samples: note(523.25, 0.45, { decay: 5 }) },
      { at: 0.16, samples: note(783.99, 0.55, { decay: 4.5 }) },
    ],
    0.75,
  ),
  // A quick downward sweep: a bubble pop.
  pop: mix([{ at: 0, samples: note(700, 0.14, { attack: 0.004, decay: 18, sweepTo: 180 }) }], 0.16),
  // Three rising high notes: a twinkle.
  sparkle: mix(
    [
      { at: 0, samples: note(1046.5, 0.3, { decay: 9 }) },
      { at: 0.1, samples: note(1318.5, 0.3, { decay: 9 }) },
      { at: 0.2, samples: note(1568.0, 0.4, { decay: 8 }) },
    ],
    0.65,
  ),
};

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "audio");
mkdirSync(outDir, { recursive: true });
for (const [name, samples] of Object.entries(clips)) {
  const file = join(outDir, `${name}.wav`);
  writeFileSync(file, toWav(samples));
  process.stdout.write(`wrote ${file} (${(samples.length / RATE).toFixed(2)} s)\n`);
}
