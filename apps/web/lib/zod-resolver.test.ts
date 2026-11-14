// @vitest-environment node
import type { ResolverOptions } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { zodResolver } from "./zod-resolver";

const options = {} as ResolverOptions<Record<string, unknown>>;
const run = async (schema: z.ZodType, values: Record<string, unknown>) =>
  // The resolver only needs the values; context and field options are unused.
  (
    zodResolver(schema) as unknown as (
      v: unknown,
      c: unknown,
      o: unknown,
    ) => Promise<{
      values: unknown;
      errors: Record<string, { type: string; message: string } | Record<string, unknown>>;
    }>
  )(values, undefined, options);

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  nickname: z.string().min(1, "Enter a nickname").max(5, "Too long"),
});

describe("zodResolver", () => {
  it("returns the schema's OUTPUT (transforms applied) and no errors on success", async () => {
    const result = await run(schema, { email: "  Parent@Example.COM ", nickname: "Ada" });
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ email: "parent@example.com", nickname: "Ada" });
  });

  it("returns a human message per failing field, typed by the issue code", async () => {
    const result = await run(schema, { email: "nope", nickname: "" });
    expect(result.values).toEqual({});
    expect(result.errors["email"]).toMatchObject({ message: "Enter a valid email" });
    expect(result.errors["nickname"]).toMatchObject({ message: "Enter a nickname" });
    expect((result.errors["nickname"] as { type: string }).type).toBeTruthy();
  });

  it("keeps only the FIRST message when a field has several problems", async () => {
    const strict = z.object({
      nickname: z.string().min(3, "First problem").regex(/^a/, "Second problem"),
    });
    const result = await run(strict, { nickname: "x" });
    expect(result.errors["nickname"]).toMatchObject({ message: "First problem" });
  });

  it("maps nested fields to nested errors (dotted paths)", async () => {
    const nested = z.object({ child: z.object({ name: z.string().min(1, "Name needed") }) });
    const result = await run(nested, { child: { name: "" } });
    expect(result.errors).toEqual({
      child: { name: { type: expect.any(String), message: "Name needed" } },
    });
  });

  it("puts whole-form problems under `root`", async () => {
    const matching = z
      .object({ a: z.string(), b: z.string() })
      .refine((v) => v.a === v.b, { message: "The two values must match" });
    const result = await run(matching, { a: "1", b: "2" });
    expect(result.errors["root"]).toMatchObject({ message: "The two values must match" });
  });

  it("supports asynchronous refinements", async () => {
    const asyncSchema = z.object({
      name: z.string().refine(async (v) => v !== "taken", "That name is taken"),
    });
    expect((await run(asyncSchema, { name: "taken" })).errors["name"]).toMatchObject({
      message: "That name is taken",
    });
    expect((await run(asyncSchema, { name: "free" })).errors).toEqual({});
  });

  it("reports missing fields (undefined) too", async () => {
    const result = await run(schema, {});
    expect(Object.keys(result.errors).sort()).toEqual(["email", "nickname"]);
  });
});
