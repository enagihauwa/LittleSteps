// Server only: reads the request's cookies. Never import this from a client component.
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { normaliseApiTarget } from "@/config/rewrites";
import { ACCESS_COOKIE } from "@/lib/session";

/**
 * Fetches a child screen's first data on the web server and sends it with the page (TKT-102), so
 * a slow phone does not have to start the app before it can even ask who is playing.
 *
 * It is only ever a head start. Anything that goes wrong (no cookie, an expired one, not their
 * child, a slow or stopped API) leaves the page exactly as before: the browser asks for itself,
 * renews the session if needed and shows its own friendly messages.
 */
export const PREFETCH_TIMEOUT_MS = 2000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only a real id may become part of an API address. */
export const isId = (value: string): boolean => UUID.test(value);

/** A GET as the signed-in parent: their access cookie and nothing else, never cached. */
export async function serverGet(path: string): Promise<unknown> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) throw new Error("not signed in");
  const base = normaliseApiTarget(process.env["API_PROXY_TARGET"]);
  const response = await fetch(`${base}/api/v1${path}`, {
    headers: { Cookie: `${ACCESS_COOKIE}=${encodeURIComponent(token)}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(PREFETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`prefetch failed: ${response.status}`);
  return response.json();
}

export interface Prefetch {
  queryKey: readonly unknown[];
  path: string;
}

/**
 * Wraps a screen with data already fetched under the same keys its hooks use. Each request gets
 * its own cache, so one family's data can never be served to another.
 */
export async function Prefetched({
  queries,
  children,
}: {
  queries: Prefetch[] | ((client: QueryClient) => Promise<void>);
  children: ReactNode;
}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (typeof queries === "function") {
    await queries(client);
  } else {
    await Promise.all(
      queries.map(({ queryKey, path }) =>
        // prefetchQuery never throws, and a failed query is not sent to the browser.
        client.prefetchQuery({ queryKey, queryFn: () => serverGet(path) }),
      ),
    );
  }
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
