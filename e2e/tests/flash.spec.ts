import { type Page } from "@playwright/test";

import { createChild, expect, test } from "../fixtures";
import { allLessons, playLesson } from "../fixtures/games";

/**
 * Photosensitivity (TKT-099, WCAG 2.3.1): nothing may flash more than three times in any second.
 * A browser records every frame the screen draws while a child finishes a lesson (answers, the
 * celebrations, the badge), and the page's overall brightness is worked out for each frame. A
 * "flash" is a pair of opposite brightness changes of at least 10% between frames. This is the
 * page-wide test, not the small-area one, and sampling is as fast as the browser delivers frames
 * (often 30 to 60 a second here). It does not replace a person's look (docs/PERFORMANCE.md).
 */
interface Frame {
  at: number;
  brightness: number;
}

const MIN_CHANGE = 0.1;
const MAX_FLASHES_PER_SECOND = 3;

/** The most flashes found in any one second of the recording. */
export function mostFlashesInASecond(frames: Frame[]): number {
  const changes: { at: number; sign: number }[] = [];
  for (let i = 1; i < frames.length; i += 1) {
    const delta = frames[i]!.brightness - frames[i - 1]!.brightness;
    if (Math.abs(delta) >= MIN_CHANGE) changes.push({ at: frames[i]!.at, sign: Math.sign(delta) });
  }
  // A flash is a change followed by the opposite change.
  const flashes: number[] = [];
  for (let i = 1; i < changes.length; i += 1) {
    if (changes[i]!.sign !== changes[i - 1]!.sign) flashes.push(changes[i]!.at);
  }
  let most = 0;
  for (const start of flashes) {
    most = Math.max(most, flashes.filter((t) => t >= start && t < start + 1).length);
  }
  return most;
}

/** Records the screen's frames until `stop` is called, as brightness from 0 to 1. */
async function recordFrames(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const jpegs: { at: number; data: string }[] = [];
  cdp.on("Page.screencastFrame", (frame) => {
    jpegs.push({ at: frame.metadata.timestamp ?? Date.now() / 1000, data: frame.data });
    void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => undefined);
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 40,
    maxWidth: 160,
    maxHeight: 340,
    everyNthFrame: 1,
  });
  return async (): Promise<Frame[]> => {
    await cdp.send("Page.stopScreencast").catch(() => undefined);
    const reader = await page.context().newPage();
    try {
      const brightness: number[] = await reader.evaluate(
        async (images) => {
          const canvas = document.createElement("canvas");
          const out: number[] = [];
          for (const base64 of images) {
            const image = new Image();
            image.src = `data:image/jpeg;base64,${base64}`;
            await image.decode();
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext("2d")!;
            context.drawImage(image, 0, 0);
            const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
            const lin = (c: number) =>
              (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            let sum = 0;
            for (let p = 0; p < data.length; p += 4) {
              sum +=
                0.2126 * lin(data[p]!) + 0.7152 * lin(data[p + 1]!) + 0.0722 * lin(data[p + 2]!);
            }
            out.push(sum / (data.length / 4));
          }
          return out;
        },
        jpegs.map((j) => j.data),
      );
      return jpegs.map((j, i) => ({ at: j.at, brightness: brightness[i]! }));
    } finally {
      await reader.close();
    }
  };
}

test.describe("flashing", () => {
  test.skip(
    ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
    "Chromium desktop only",
  );

  test("the check notices a flashing screen (so a pass means something)", async ({ page }) => {
    await page.goto("/");
    const stop = await recordFrames(page);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const cover = document.createElement("div");
          cover.style.cssText = "position:fixed;inset:0;z-index:99999";
          document.body.append(cover);
          let n = 0;
          const timer = setInterval(() => {
            cover.style.background = n++ % 2 ? "#000" : "#fff";
            if (n > 30) {
              clearInterval(timer);
              resolve();
            }
          }, 40);
        }),
    );
    const frames = await stop();
    expect(mostFlashesInASecond(frames)).toBeGreaterThan(MAX_FLASHES_PER_SECOND);
  });

  for (const mode of ["full motion", "calm mode"] as const) {
    test(`finishing a lesson never flashes (${mode})`, async ({ page, context, parent }) => {
      void parent;
      test.setTimeout(180_000);
      if (mode === "calm mode") {
        await page.addInitScript(() => window.localStorage.setItem("ls.calmMode", "true"));
      }
      const child = await createChild(context.request, "Max", "AGE_5");
      const lesson = (await allLessons(context.request, child.id))[0]!;
      const stop = await recordFrames(page);
      await playLesson(page, context.request, lesson, child.id, "none", "tap");
      // The badge, if the lesson earned one, and the moment after it.
      await page.waitForTimeout(2500);
      const frames = await stop();

      expect(frames.length, "frames were recorded").toBeGreaterThan(30);
      expect(mostFlashesInASecond(frames)).toBeLessThanOrEqual(MAX_FLASHES_PER_SECOND);
      // Reported, not judged: the biggest single step in brightness between two frames (a
      // full-screen panel such as the badge appearing). One step is not a flash.
      const biggest = Math.max(
        ...frames.slice(1).map((f, i) => Math.abs(f.brightness - frames[i]!.brightness)),
      );
      test
        .info()
        .annotations.push({ type: "largest brightness step", description: biggest.toFixed(2) });
    });
  }
});
