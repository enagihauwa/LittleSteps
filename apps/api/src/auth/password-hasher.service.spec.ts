import * as argon2 from "argon2";

import { ARGON2_OPTIONS, PasswordHasher } from "./password-hasher.service";

describe("PasswordHasher", () => {
  const hasher = new PasswordHasher();

  it("produces an Argon2id hash with the documented settings (OWASP minimum)", async () => {
    const hash = await hasher.hash("purple-giraffe-eats-pancakes");
    expect(hash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
    expect(ARGON2_OPTIONS).toMatchObject({ memoryCost: 19_456, timeCost: 2, parallelism: 1 });
    expect(ARGON2_OPTIONS.memoryCost).toBeGreaterThanOrEqual(19_456); // docs/SECURITY.md minimum
    expect(ARGON2_OPTIONS.timeCost).toBeGreaterThanOrEqual(2);
  });

  it("never contains the password", async () => {
    const password = "purple-giraffe-eats-pancakes";
    expect(await hasher.hash(password)).not.toContain(password);
  });

  it("uses a fresh salt: the same password hashes differently each time", async () => {
    const [a, b] = await Promise.all([
      hasher.hash("same password here"),
      hasher.hash("same password here"),
    ]);
    expect(a).not.toBe(b);
  });

  it("verifies the right password and rejects wrong ones", async () => {
    const hash = await hasher.hash("correct horse battery staple");
    await expect(hasher.verify(hash, "correct horse battery staple")).resolves.toBe(true);
    await expect(hasher.verify(hash, "correct horse battery stapl")).resolves.toBe(false);
    await expect(hasher.verify(hash, "")).resolves.toBe(false);
    await expect(hasher.verify(hash, "CORRECT HORSE BATTERY STAPLE")).resolves.toBe(false);
  });

  it("treats a malformed or empty hash as a non-match instead of throwing", async () => {
    for (const bad of ["", "not-a-hash", "$argon2id$garbage", "test-only-placeholder-hash"]) {
      await expect(hasher.verify(bad, "anything")).resolves.toBe(false);
    }
  });

  it("handles unicode and very long passwords", async () => {
    const unicode = "pässwörd-🦊-とても長い-密码-1234";
    const long = "x7Qp-".repeat(25); // 125 characters
    expect(await hasher.verify(await hasher.hash(unicode), unicode)).toBe(true);
    expect(await hasher.verify(await hasher.hash(long), long)).toBe(true);
  });

  it("says when a stored hash is weaker than today's settings", async () => {
    const strong = await hasher.hash("some long enough password");
    expect(hasher.needsRehash(strong)).toBe(false);
    const weak = await argon2.hash("some long enough password", {
      type: argon2.argon2id,
      memoryCost: 4096,
      timeCost: 1,
      parallelism: 1,
    });
    expect(hasher.needsRehash(weak)).toBe(true);
    expect(hasher.needsRehash("garbage")).toBe(true);
  });
});
