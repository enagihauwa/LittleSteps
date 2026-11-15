// Run after `next build` (pnpm --filter @littlesteps/web check:build).
// Verifies that the development-only component gallery is not part of the production build:
//  1. the /dev/gallery route is not served as a page (it prerenders as a 404, or is absent), and
//  2. no build output (server or browser) contains text that only the gallery has.
// Exits with a non-zero code and says what it found if either check fails.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const NEXT_DIR = join(WEB_DIR, ".next");

/** Strings that appear only in the gallery's own source. Keep a few from each gallery file. */
const GALLERY_ONLY_MARKERS = [
  "Replay star animation", // ChildGallery
  "Delete profile…", // ParentGallery
  "Run the demo calls", // DataStatesDemo
  "Development only (returns 404 in production)", // GalleryView
];

function fail(message) {
  process.stderr.write(`check-build-output: FAILED - ${message}\n`);
  process.exit(1);
}

if (!existsSync(NEXT_DIR)) fail("no .next folder; run `next build` first");

// 1. The route must not be a servable page.
const metaFile = join(NEXT_DIR, "server", "app", "dev", "gallery.meta");
if (existsSync(metaFile)) {
  const meta = JSON.parse(readFileSync(metaFile, "utf8"));
  if (meta.status !== 404) fail(`/dev/gallery is prerendered with status ${meta.status}, not 404`);
}

// 2. No build output may contain gallery-only text.
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      // Skip Next's build caches, which are not shipped. (Do NOT skip "dev": the gallery's
      // own output lives in server/app/dev, which is exactly what must be scanned.)
      if (name === "cache" || name === "diagnostics") continue;
      yield* walk(path);
    } else if (
      stats.size < 20 * 1024 * 1024 &&
      /\.(js|html|rsc|json|css|txt|meta|segment)$/.test(name)
    ) {
      yield path;
    }
  }
}

const hits = [];
let scanned = 0;
for (const file of ["server", "static"].flatMap((part) =>
  existsSync(join(NEXT_DIR, part)) ? [...walk(join(NEXT_DIR, part))] : [],
)) {
  scanned += 1;
  const text = readFileSync(file, "utf8");
  for (const marker of GALLERY_ONLY_MARKERS) {
    if (text.includes(marker)) hits.push(`${relative(WEB_DIR, file)} contains "${marker}"`);
  }
}

if (scanned < 10) fail(`only ${scanned} build files scanned; is the build output complete?`);
if (hits.length > 0) fail(`gallery code is in the production build:\n  ${hits.join("\n  ")}`);

process.stdout.write(
  `check-build-output: OK - /dev/gallery is not served and no gallery text in ${scanned} build files\n`,
);
