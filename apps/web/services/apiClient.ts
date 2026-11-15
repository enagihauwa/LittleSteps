import type { z } from "zod";

import { ApiError } from "./api-error";

export const API_BASE_URL = "/api/v1";
export const DEFAULT_TIMEOUT_MS = 15_000;

type QueryValue = string | number | boolean | undefined;

export interface RequestOptions<T = unknown> {
  /** Appended as ?a=1&b=2; undefined values are skipped. */
  query?: Record<string, QueryValue>;
  /** Sent as JSON. */
  body?: unknown;
  /** Lets React Query (or any caller) cancel the request. Cancelling rethrows the abort, not an ApiError. */
  signal?: AbortSignal;
  /** When given, the response is checked against it (use the schemas from @littlesteps/shared). */
  schema?: z.ZodType<T>;
  timeoutMs?: number;
}

export interface ApiClientOptions {
  baseUrl?: string;
  /** Replaceable in tests. Looked up at call time so stubbing the global works. */
  fetch?: typeof fetch;
  /**
   * Called when a request gets 401. Return true if the session was renewed (the request is then
   * retried ONCE), false if not. Concurrent 401s share a single call.
   */
  refresh?: () => Promise<boolean>;
  /** Called when a 401 could not be recovered, so the app can send the parent to log in. */
  onSessionExpired?: () => void;
  timeoutMs?: number;
}

export interface ApiClient {
  request<T>(method: string, path: string, options?: RequestOptions<T>): Promise<T>;
  get<T>(path: string, options?: RequestOptions<T>): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
  delete<T>(path: string, options?: RequestOptions<T>): Promise<T>;
}

/** Auth endpoints must never trigger a refresh (a failed login is a 401 by design). */
const NO_REFRESH_PATHS = /^\/auth\//;

function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const queryString = params.toString();
  return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}${queryString ? `?${queryString}` : ""}`;
}

/** The default way to renew a session: POST /auth/refresh (the refresh cookie is httpOnly). */
export function createCookieRefresh(
  baseUrl: string = API_BASE_URL,
  fetchImpl: typeof fetch = (...args) => globalThis.fetch(...args),
): () => Promise<boolean> {
  return async () => {
    try {
      const response = await fetchImpl(`${baseUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "X-LS-Client": "web" },
      });
      return response.ok;
    } catch {
      return false;
    }
  };
}

/**
 * The one place the web app talks HTTP to the API. Features use it (usually through TanStack
 * Query hooks) and never call fetch themselves.
 *
 *  - Same-origin, cookies included (credentials: "include"), `X-LS-Client: web` on every request.
 *  - Every failure is an ApiError (never a raw TypeError or a half-parsed body).
 *  - A 401 triggers ONE shared refresh and ONE retry of the request; other statuses are never
 *    retried here (retrying reads is the query client's job, retrying writes is never automatic).
 */
export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = options.baseUrl ?? API_BASE_URL;
  const fetchImpl: typeof fetch = options.fetch ?? ((...args) => globalThis.fetch(...args));
  const refresh = options.refresh;
  const defaultTimeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let refreshing: Promise<boolean> | null = null;
  /** Counts successful refreshes, so a request that was already in flight when another request
   *  renewed the session just retries instead of triggering a second refresh. */
  let sessionVersion = 0;
  const refreshOnce = (): Promise<boolean> => {
    if (!refresh) return Promise.resolve(false);
    refreshing ??= refresh()
      .catch(() => false)
      .then((renewed) => {
        if (renewed) sessionVersion += 1;
        return renewed;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  async function send(
    method: string,
    path: string,
    opts: RequestOptions<unknown>,
  ): Promise<{ status: number; ok: boolean; text: string; requestId: string | null }> {
    const caller = opts.signal;
    // Already cancelled: do not send anything.
    if (caller?.aborted) throw caller.reason ?? new DOMException("Aborted", "AbortError");
    const controller = new AbortController();
    const onCallerAbort = () => controller.abort(caller?.reason);
    caller?.addEventListener("abort", onCallerAbort);

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, opts.timeoutMs ?? defaultTimeout);

    const headers: Record<string, string> = { Accept: "application/json", "X-LS-Client": "web" };
    const hasBody = opts.body !== undefined;
    if (hasBody) headers["Content-Type"] = "application/json";

    try {
      const response = await fetchImpl(buildUrl(baseUrl, path, opts.query), {
        method,
        headers,
        credentials: "include",
        signal: controller.signal,
        ...(hasBody ? { body: JSON.stringify(opts.body) } : {}),
      });
      const text = await response.text();
      return {
        status: response.status,
        ok: response.ok,
        text,
        requestId: response.headers.get("X-Request-Id"),
      };
    } catch (error) {
      if (timedOut) {
        throw new ApiError({ kind: "timeout", status: 0, message: "The request took too long" });
      }
      if (caller?.aborted) throw error; // cancelled by the caller: not a failure to report
      throw new ApiError({ kind: "network", status: 0, message: "Could not reach the server" });
    } finally {
      clearTimeout(timer);
      caller?.removeEventListener("abort", onCallerAbort);
    }
  }

  async function request<T>(
    method: string,
    path: string,
    opts: RequestOptions<T> = {},
  ): Promise<T> {
    const versionAtSend = sessionVersion;
    let result = await send(method, path, opts);

    if (result.status === 401 && refresh && !NO_REFRESH_PATHS.test(path)) {
      const renewed = sessionVersion !== versionAtSend || (await refreshOnce());
      if (renewed) result = await send(method, path, opts); // exactly one retry
      if (!renewed || result.status === 401) options.onSessionExpired?.();
    }

    if (!result.ok) {
      let body: unknown;
      try {
        body = JSON.parse(result.text);
      } catch {
        body = undefined; // an HTML error page from a proxy, for instance
      }
      throw ApiError.fromResponse(result.status, body, result.requestId);
    }

    if (result.text.trim() === "") return undefined as T;

    let data: unknown;
    try {
      data = JSON.parse(result.text);
    } catch {
      throw new ApiError({
        kind: "parse",
        status: result.status,
        message: "The server sent a reply we could not read",
        ...(result.requestId ? { requestId: result.requestId } : {}),
      });
    }
    if (opts.schema) {
      const checked = opts.schema.safeParse(data);
      if (!checked.success) {
        throw new ApiError({
          kind: "parse",
          status: result.status,
          message: "The server sent a reply in an unexpected shape",
          ...(result.requestId ? { requestId: result.requestId } : {}),
        });
      }
      return checked.data;
    }
    return data as T;
  }

  return {
    request,
    get: (path, o) => request("GET", path, o),
    post: (path, body, o) => request("POST", path, { ...o, body }),
    patch: (path, body, o) => request("PATCH", path, { ...o, body }),
    put: (path, body, o) => request("PUT", path, { ...o, body }),
    delete: (path, o) => request("DELETE", path, o),
  };
}

/** The app's shared client. Swap the `refresh` target if the auth endpoint changes (TKT-023). */
export const apiClient: ApiClient = createApiClient({ refresh: createCookieRefresh() });
