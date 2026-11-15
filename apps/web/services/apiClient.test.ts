import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { ApiError } from "./api-error";
import { createApiClient, createCookieRefresh } from "./apiClient";

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fake fetch that records every call. */
function fakeFetch(handler: Handler) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    return handler(String(input), init);
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const UNAUTH = () =>
  json({ statusCode: 401, message: "Unauthorized", code: "UNAUTHENTICATED" }, 401);

describe("apiClient: requests", () => {
  it("sends credentials, the client header and accepts JSON; GET has no body or content type", async () => {
    const { fn, calls } = fakeFetch(() => json({ ok: true }));
    const client = createApiClient({ fetch: fn });
    await expect(client.get("/health")).resolves.toEqual({ ok: true });
    const { url, init } = calls[0]!;
    expect(url).toBe("/api/v1/health");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({ "X-LS-Client": "web", Accept: "application/json" });
    expect(init.headers).not.toHaveProperty("Content-Type");
    expect(init.body).toBeUndefined();
  });

  it("sends JSON bodies with a content type", async () => {
    const { fn, calls } = fakeFetch(() => json({ id: "1" }, 201));
    const client = createApiClient({ fetch: fn });
    await client.post("/children", { nickname: "Ada" });
    await client.patch("/children/1", { nickname: "Bo" });
    expect(calls[0]?.init.method).toBe("POST");
    expect(calls[0]?.init.body).toBe('{"nickname":"Ada"}');
    expect(calls[0]?.init.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(calls[1]?.init.method).toBe("PATCH");
  });

  it("supports PUT and DELETE", async () => {
    const { fn, calls } = fakeFetch(() => json({}));
    const client = createApiClient({ fetch: fn });
    await client.put("/x", { a: 1 });
    await client.delete("/x");
    expect(calls.map((c) => c.init.method)).toEqual(["PUT", "DELETE"]);
  });

  it("builds query strings and skips undefined values", async () => {
    const { fn, calls } = fakeFetch(() => json([]));
    const client = createApiClient({ fetch: fn });
    await client.get("/children", {
      query: { page: 2, pageSize: 20, filter: undefined, q: "a b" },
    });
    expect(calls[0]?.url).toBe("/api/v1/children?page=2&pageSize=20&q=a+b");
  });

  it("accepts paths without a leading slash and a custom base URL", async () => {
    const { fn, calls } = fakeFetch(() => json({}));
    await createApiClient({ fetch: fn, baseUrl: "/api/v2" }).get("me");
    expect(calls[0]?.url).toBe("/api/v2/me");
  });

  it("returns undefined for an empty body (204)", async () => {
    const { fn } = fakeFetch(() => new Response(null, { status: 204 }));
    await expect(createApiClient({ fetch: fn }).delete("/children/1")).resolves.toBeUndefined();
  });

  it("uses the global fetch looked up at call time when none is given", async () => {
    const stub = vi.fn(async () => json({ hello: "world" }));
    vi.stubGlobal("fetch", stub);
    try {
      const client = createApiClient();
      await expect(client.get("/x")).resolves.toEqual({ hello: "world" });
      expect(stub).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("apiClient: error mapping", () => {
  it("maps the API error body to an ApiError", async () => {
    const { fn } = fakeFetch(() =>
      json(
        {
          statusCode: 400,
          error: "Bad Request",
          message: "Validation failed",
          requestId: "req-123",
          code: "VALIDATION_FAILED",
          details: [
            { field: "nickname", message: "Enter a nickname" },
            { field: "nickname", message: "second message ignored" },
            { field: "avatarKey", message: "Choose an avatar" },
          ],
        },
        400,
      ),
    );
    const error = await createApiClient({ fetch: fn })
      .post("/children", {})
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const api = error as ApiError;
    expect(api).toMatchObject({
      kind: "http",
      status: 400,
      code: "VALIDATION_FAILED",
      requestId: "req-123",
      message: "Validation failed",
    });
    expect(api.fieldErrors()).toEqual({
      nickname: "Enter a nickname",
      avatarKey: "Choose an avatar",
    });
    expect(api.isTransient).toBe(false);
  });

  it("falls back to the X-Request-Id header when the body has no request id", async () => {
    const { fn } = fakeFetch(() => json({ message: "Nope" }, 404, { "X-Request-Id": "hdr-9" }));
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error.requestId).toBe("hdr-9");
    expect(error.status).toBe(404);
  });

  it("ignores error codes it does not know about", async () => {
    const { fn } = fakeFetch(() => json({ message: "x", code: "SOMETHING_NEW" }, 400));
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBeUndefined();
  });

  it("copes with an error response that is not JSON (a proxy's HTML page)", async () => {
    const { fn } = fakeFetch(
      () =>
        new Response("<html>Bad gateway</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
    );
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "http", status: 502, message: "Request failed (502)" });
    expect(error.isTransient).toBe(true);
    expect(error.message).not.toContain("html");
  });

  it("copes with malformed details", async () => {
    const { fn } = fakeFetch(() =>
      json({ message: "x", details: [null, 5, { field: 1 }, { field: "a", message: "ok" }] }, 400),
    );
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error.details).toEqual([{ field: "a", message: "ok" }]);
  });

  it("turns a failed connection into a network ApiError (never a raw TypeError)", async () => {
    const { fn } = fakeFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "network", status: 0 });
    expect(error.isTransient).toBe(true);
  });

  it("reports a reply that is not JSON as a parse error", async () => {
    const { fn } = fakeFetch(() => new Response("not json", { status: 200 }));
    const error = (await createApiClient({ fetch: fn })
      .get("/x")
      .catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ kind: "parse", status: 200 });
  });

  it("checks the reply against a schema when given one", async () => {
    const schema = z.object({ id: z.string() });
    const ok = createApiClient({ fetch: fakeFetch(() => json({ id: "a" })).fn });
    await expect(ok.get("/x", { schema })).resolves.toEqual({ id: "a" });

    const bad = createApiClient({ fetch: fakeFetch(() => json({ id: 5 })).fn });
    const error = (await bad.get("/x", { schema }).catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ kind: "parse" });
  });
});

describe("apiClient: timeouts and cancelling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A fetch that never answers but honours abort. */
  const hanging = () =>
    fakeFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );

  it("gives up after the timeout with a timeout ApiError", async () => {
    const { fn } = hanging();
    const pending = createApiClient({ fetch: fn, timeoutMs: 5000 })
      .get("/slow")
      .catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5000);
    const error = (await pending) as ApiError;
    expect(error).toMatchObject({ kind: "timeout", status: 0 });
    expect(error.isTransient).toBe(true);
  });

  it("a per-request timeout overrides the default", async () => {
    const { fn } = hanging();
    const pending = createApiClient({ fetch: fn, timeoutMs: 60_000 })
      .get("/slow", { timeoutMs: 100 })
      .catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(100);
    expect(((await pending) as ApiError).kind).toBe("timeout");
  });

  it("cancelling rethrows the abort (not an ApiError) so React Query can ignore it", async () => {
    const { fn } = hanging();
    const controller = new AbortController();
    const pending = createApiClient({ fetch: fn })
      .get("/slow", { signal: controller.signal })
      .catch((e: unknown) => e);
    controller.abort();
    const error = await pending;
    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as Error).name).toBe("AbortError");
  });

  it("an already-cancelled signal fails straight away with the abort", async () => {
    const { fn } = hanging();
    const controller = new AbortController();
    controller.abort();
    const error = await createApiClient({ fetch: fn })
      .get("/slow", { signal: controller.signal })
      .catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(fn).not.toHaveBeenCalled(); // nothing was sent
  });

  it("does not leave timers behind after a normal response", async () => {
    const { fn } = fakeFetch(() => json({}));
    await createApiClient({ fetch: fn }).get("/x");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("apiClient: 401 refresh", () => {
  it("refreshes once and retries the request once, returning the retried result", async () => {
    let authed = false;
    const { fn, calls } = fakeFetch(() => (authed ? json({ me: "ok" }) : UNAUTH()));
    const refresh = vi.fn(async () => {
      authed = true;
      return true;
    });
    const client = createApiClient({ fetch: fn, refresh });
    await expect(client.get("/me")).resolves.toEqual({ me: "ok" });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls.map((c) => c.url)).toEqual(["/api/v1/me", "/api/v1/me"]);
  });

  it("replays a write after refreshing (a 401 means it was not processed)", async () => {
    let authed = false;
    const { fn, calls } = fakeFetch(() => (authed ? json({ id: "1" }, 201) : UNAUTH()));
    const client = createApiClient({
      fetch: fn,
      refresh: async () => {
        authed = true;
        return true;
      },
    });
    await client.post("/children", { nickname: "Ada" });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.init.body).toBe('{"nickname":"Ada"}');
  });

  it("when the refresh fails: throws the 401 once and tells the app the session expired", async () => {
    const { fn, calls } = fakeFetch(UNAUTH);
    const onSessionExpired = vi.fn();
    const client = createApiClient({ fetch: fn, refresh: async () => false, onSessionExpired });
    const error = (await client.get("/me").catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
    expect(error.isUnauthenticated).toBe(true);
    expect(calls).toHaveLength(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("treats a refresh that throws as a failed refresh", async () => {
    const { fn } = fakeFetch(UNAUTH);
    const onSessionExpired = vi.fn();
    const client = createApiClient({
      fetch: fn,
      refresh: async () => {
        throw new Error("boom");
      },
      onSessionExpired,
    });
    await expect(client.get("/me")).rejects.toMatchObject({ status: 401 });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("never loops: if the retry is also 401 it stops after one retry", async () => {
    const { fn, calls } = fakeFetch(UNAUTH);
    const refresh = vi.fn(async () => true);
    const onSessionExpired = vi.fn();
    const client = createApiClient({ fetch: fn, refresh, onSessionExpired });
    await expect(client.get("/me")).rejects.toMatchObject({ status: 401 });
    expect(calls).toHaveLength(2);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("single flight: concurrent 401s share one refresh, and each request is retried once", async () => {
    let authed = false;
    const { fn, calls } = fakeFetch(() => (authed ? json({ ok: 1 }) : UNAUTH()));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refresh = vi.fn(async () => {
      await gate;
      authed = true;
      return true;
    });
    const client = createApiClient({ fetch: fn, refresh });
    const all = Promise.all([client.get("/a"), client.get("/b"), client.get("/c")]);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    release();
    await expect(all).resolves.toHaveLength(3);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(6); // 3 first tries + 3 retries
  });

  it("a request that was in flight while another renewed the session retries without a second refresh", async () => {
    let authed = false;
    let slowResolve: (r: Response) => void = () => undefined;
    const { fn, calls } = fakeFetch((url) => {
      if (url.endsWith("/slow") && !authed) {
        return new Promise<Response>((resolve) => {
          slowResolve = resolve; // answers 401 only after the refresh is done
        });
      }
      return authed ? json({ ok: url }) : UNAUTH();
    });
    const refresh = vi.fn(async () => {
      authed = true;
      return true;
    });
    const client = createApiClient({ fetch: fn, refresh });
    const slow = client.get("/slow");
    await client.get("/fast"); // gets 401, refreshes, retries
    expect(refresh).toHaveBeenCalledTimes(1);
    slowResolve(UNAUTH()); // the old 401 for /slow arrives late
    await expect(slow).resolves.toEqual({ ok: "/api/v1/slow" });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls.filter((c) => c.url.endsWith("/slow"))).toHaveLength(2);
  });

  it("starts a new refresh for a later, separate expiry", async () => {
    let valid = false;
    const { fn } = fakeFetch(() => (valid ? json({}) : UNAUTH()));
    const refresh = vi.fn(async () => {
      valid = true;
      return true;
    });
    const client = createApiClient({ fetch: fn, refresh });
    await client.get("/a");
    valid = false; // the session expires again
    await client.get("/b");
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("does not refresh for auth endpoints (a wrong password is a 401 by design)", async () => {
    const { fn, calls } = fakeFetch(() =>
      json({ message: "Invalid", code: "INVALID_CREDENTIALS" }, 401),
    );
    const refresh = vi.fn(async () => true);
    const client = createApiClient({ fetch: fn, refresh });
    await expect(client.post("/auth/login", {})).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(refresh).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });

  it("without a refresh function a 401 is just an error", async () => {
    const { fn, calls } = fakeFetch(UNAUTH);
    await expect(createApiClient({ fetch: fn }).get("/me")).rejects.toMatchObject({ status: 401 });
    expect(calls).toHaveLength(1);
  });

  it("never retries other statuses by itself (reads or writes)", async () => {
    const { fn, calls } = fakeFetch(() => json({ message: "boom" }, 500));
    const client = createApiClient({ fetch: fn, refresh: async () => true });
    await expect(client.get("/x")).rejects.toMatchObject({ status: 500 });
    await expect(client.post("/x", {})).rejects.toMatchObject({ status: 500 });
    expect(calls).toHaveLength(2);
  });
});

describe("createCookieRefresh", () => {
  it("POSTs /auth/refresh with cookies and the client header; true when accepted", async () => {
    const { fn, calls } = fakeFetch(() => json({}, 200));
    await expect(createCookieRefresh("/api/v1", fn)()).resolves.toBe(true);
    expect(calls[0]?.url).toBe("/api/v1/auth/refresh");
    expect(calls[0]?.init).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "X-LS-Client": "web" },
    });
  });

  it("false when refused (401) or when the endpoint does not exist yet (404)", async () => {
    await expect(createCookieRefresh("/api/v1", fakeFetch(UNAUTH).fn)()).resolves.toBe(false);
    await expect(createCookieRefresh("/api/v1", fakeFetch(() => json({}, 404)).fn)()).resolves.toBe(
      false,
    );
  });

  it("false when the network is down", async () => {
    const { fn } = fakeFetch(() => {
      throw new TypeError("offline");
    });
    await expect(createCookieRefresh("/api/v1", fn)()).resolves.toBe(false);
  });
});

describe("ApiError", () => {
  it.each([
    ["network", 0, true],
    ["timeout", 0, true],
    ["http", 500, true],
    ["http", 503, true],
    ["http", 400, false],
    ["http", 404, false],
    ["http", 429, false],
    ["parse", 200, false],
  ] as const)("kind %s status %i: transient = %s", (kind, status, transient) => {
    expect(new ApiError({ kind, status, message: "x" }).isTransient).toBe(transient);
  });
});
