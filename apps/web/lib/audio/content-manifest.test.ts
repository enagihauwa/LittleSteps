import { DEFAULT_ASSET_MANIFEST } from "@littlesteps/shared";
import { describe, expect, it } from "vitest";

import { AUDIO_MANIFEST } from "./manifest";

describe("the audio keys content may use", () => {
  it("are exactly the clips the web app ships, so no content key can point at a missing clip", () => {
    expect([...DEFAULT_ASSET_MANIFEST.audioKeys].sort()).toEqual(
      Object.keys(AUDIO_MANIFEST).sort(),
    );
  });
});
