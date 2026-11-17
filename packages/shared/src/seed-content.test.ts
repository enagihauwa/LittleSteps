import { describe, expect, it } from "vitest";

import { SEED_CONTENT } from "../../../prisma/seed-data";
import { validateContent } from "./content";

describe("seed content (prisma/seed-data)", () => {
  it("passes validation against the schemas and the asset manifest", () => {
    expect(validateContent(SEED_CONTENT)).toEqual([]);
  });
});
