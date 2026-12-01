import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isId, Prefetched, serverGet } from "./prefetch";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    }),
}));

const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

/** The data a `Prefetched` screen would send to the browser, as key and value pairs. */
async function sent(queries: Parameters<typeof Prefetched>[0]["queries"]) {
  const element = await Prefetched({ queries, children: null });
  const state = element.props.state as {
    queries: { queryKey: unknown; state: { data: unknown } }[];
  };
  return state.queries.map((q) => [q.queryKey, q.state.data]);
}

beforeEach(() => {
  jar.clear();
  jar.set("ls_at", "access-token");
  jar.set("ls_rt", "refresh-token");
  fetchMock.mockReset().mockImplementation(() => answer({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_PROXY_TARGET", "http://api.internal:4800/");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("server prefetch", () => {
  it("asks the API with the access cookie only, never cached, with a time limit", async () => {
    await serverGet("/children/x");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://api.internal:4800/api/v1/children/x");
    expect(init.headers).toEqual({ Cookie: "ls_at=access-token" });
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("does not ask at all without a signed-in cookie", async () => {
    jar.clear();
    await expect(serverGet("/children/x")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends what it got, under the hook's own key", async () => {
    fetchMock.mockImplementation(() => answer({ nickname: "Mia" }));
    expect(await sent([{ queryKey: ["children", "1"], path: "/children/1" }])).toEqual([
      [["children", "1"], { nickname: "Mia" }],
    ]);
  });

  it.each([
    ["an expired session", () => answer({}, 401)],
    ["someone else's child", () => answer({}, 404)],
    ["a stopped API", () => Promise.reject(new TypeError("connection refused"))],
    ["a slow API", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
  ])("sends nothing for %s, and the page still renders", async (_what, respond) => {
    fetchMock.mockImplementation(respond);
    expect(await sent([{ queryKey: ["children", "1"], path: "/children/1" }])).toEqual([]);
  });

  it("only accepts real ids, so nothing else can reach an API address", () => {
    expect(isId("7c1b0c4e-2f6a-4d0b-9a55-0b9d3f1e2a10")).toBe(true);
    for (const bad of [
      "..",
      "../me",
      "abc",
      "",
      "7c1b0c4e-2f6a-4d0b-9a55-0b9d3f1e2a10/..",
      "%2e",
    ]) {
      expect(isId(bad), bad).toBe(false);
    }
  });
});
