// @vitest-environment node
import { fileURLToPath } from "node:url";

import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/**
 * TKT-071: the lint rule that keeps every way off the site out of child code. Each case lints a
 * small file as if it lived in a child folder and expects the rule to fire (or, for the good
 * cases, to stay quiet). A rule that silently stops matching would otherwise go unnoticed.
 */
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const eslint = new ESLint({ cwd: ROOT });

async function restricted(code: string, file = "apps/web/features/play/Probe.tsx") {
  const [result] = await eslint.lintText(code, { filePath: `${ROOT}${file}` });
  return result!.messages.filter((m) => m.ruleId === "no-restricted-syntax").map((m) => m.message);
}

const wrap = (jsx: string) => `export const Probe = () => (${jsx});\n`;

describe("child code may not leave the site", () => {
  it.each([
    ["an https link", wrap('<a href="https://example.org">x</a>')],
    ["an http link", wrap('<a href="http://example.org">x</a>')],
    ["a protocol-relative link", wrap('<a href="//example.org">x</a>')],
    ["a mailto link", wrap('<a href="mailto:a@b.c">x</a>')],
    ["a script link", wrap('<a href="javascript:void(0)">x</a>')],
    ["a link in braces", wrap("<a href={'https://example.org'}>x</a>")],
    ["a link in a template", wrap("<a href={`https://example.org/${1}`}>x</a>")],
    ["an image from another site", wrap('<img src="https://example.org/a.png" alt="" />')],
    ["an iframe", wrap('<iframe title="x" src="/ok" />')],
    ["an embed", wrap('<embed src="/ok" />')],
    ["an object", wrap('<object data="/ok" />')],
    ["a link that opens a new window", wrap('<a href="/ok" target="_blank">x</a>')],
    ["window.open", "export const go = () => window.open('/ok');\n"],
    [
      "router.push to another site",
      "export const go = (r: any) => r.push('https://example.org');\n",
    ],
    ["setting the location", "export const go = () => { window.location.href = '/x'; };\n"],
  ])("reports %s", async (_name, code) => {
    expect((await restricted(code)).length).toBeGreaterThan(0);
  });

  it.each([
    ["a link to our own page", wrap('<a href="/play/abc">x</a>')],
    ["a link in a template to our own page", wrap("<a href={`/play/${1}`}>x</a>")],
    ["a same-site image", wrap('<img src="/images/a.png" alt="" />')],
    ["the router with our own route", "export const go = (r: any) => r.push('/play');\n"],
  ])("allows %s", async (_name, code) => {
    expect(await restricted(code)).toEqual([]);
  });

  it.each([
    "apps/web/app/(child)/play/page.tsx",
    "apps/web/features/rewards/Probe.tsx",
    "apps/web/features/break/Probe.tsx",
    "apps/web/components/ui-child/Probe.tsx",
  ])("applies in %s", async (file) => {
    expect(
      (await restricted(wrap('<a href="https://example.org">x</a>'), file)).length,
    ).toBeGreaterThan(0);
  });

  it("does not apply to parent code, which has legitimate outside links such as email", async () => {
    expect(
      await restricted(wrap('<a href="mailto:a@b.c">x</a>'), "apps/web/features/legal/Probe.tsx"),
    ).toEqual([]);
  });
});
