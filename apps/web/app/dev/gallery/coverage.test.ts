// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * "The gallery lists every component." Every component exported from the child and parent
 * libraries, and every component file in components/shared, must appear in the gallery source,
 * unless it is on the list below with a reason. A new component that is not shown here fails
 * this test, which is the reminder to add it (docs/DESIGN_SYSTEM.md, "Adding a component").
 */
const WEB = fileURLToPath(new URL("../../../", import.meta.url));
const GALLERY_DIR = join(WEB, "app", "dev", "gallery");

const gallerySource = readdirSync(GALLERY_DIR)
  .filter((name) => /\.tsx$/.test(name) && !name.endsWith(".test.tsx"))
  .map((name) => readFileSync(join(GALLERY_DIR, name), "utf8"))
  .join("\n");

/** Components that are deliberately not shown as visual samples, each with the reason. */
const NOT_SHOWN: Record<string, string> = {
  AudioProvider: "provider with no visible output (used by every page)",
  MotionProvider: "provider with no visible output (used by every page)",
  QueryProvider: "provider with no visible output (used by every page)",
  SkipLink: "appears on every page and only when focused; checked by its own tests and browser run",
  VisuallyHidden: "utility that renders nothing visible",
  Announcer: "screen-reader live region with no visible output",
};

function exportedNames(indexFile: string): string[] {
  const source = readFileSync(join(WEB, indexFile), "utf8");
  const names: string[] = [];
  for (const line of source.split("\n")) {
    const match = /^export \{ ([^}]+) \} from/.exec(line); // value exports only, not "export type"
    if (match) names.push(...(match[1] as string).split(",").map((n) => n.trim()));
  }
  return names;
}

function sharedComponentNames(): string[] {
  return readdirSync(join(WEB, "components", "shared"))
    .filter((name) => /^[A-Z].*\.tsx$/.test(name) && !name.endsWith(".test.tsx"))
    .map((name) => name.replace(/\.tsx$/, ""));
}

const candidates = [
  ...exportedNames("components/ui-child/index.ts"),
  ...exportedNames("components/ui-parent/index.ts"),
  ...sharedComponentNames(),
].filter((name) => /^[A-Z]/.test(name));

describe("component gallery coverage", () => {
  it("finds the component libraries", () => {
    expect(candidates.length).toBeGreaterThanOrEqual(25);
    for (const known of ["BigButton", "Button", "Dialog", "AudioButton", "ErrorState"]) {
      expect(candidates).toContain(known);
    }
  });

  it.each([...new Set(candidates)].sort())("%s is shown in the gallery", (name) => {
    if (NOT_SHOWN[name]) return; // explained exemption
    expect(gallerySource, `${name} is not used in app/dev/gallery`).toMatch(
      new RegExp(`<${name}[\\s>/]`),
    );
  });

  it("every exemption still names a real component (no stale entries)", () => {
    const all = new Set(candidates);
    for (const name of Object.keys(NOT_SHOWN)) expect(all.has(name), name).toBe(true);
  });

  it("every exemption has a reason", () => {
    for (const reason of Object.values(NOT_SHOWN)) expect(reason.length).toBeGreaterThan(10);
  });
});
