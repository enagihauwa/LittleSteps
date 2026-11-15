import { useMutation, useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { QueryProvider } from "@/components/shared/QueryProvider";
import { ApiError } from "@/services/api-error";

import {
  createQueryClient,
  MAX_READ_RETRIES,
  readRetryDelay,
  shouldRetryRead,
} from "./query-client";
import { queryKeys } from "./query-keys";

const http = (status: number) => new ApiError({ kind: "http", status, message: "x" });

describe("shouldRetryRead", () => {
  it("retries transient failures (no connection, timeout, 5xx) up to the limit", () => {
    for (const error of [
      new ApiError({ kind: "network", status: 0, message: "x" }),
      new ApiError({ kind: "timeout", status: 0, message: "x" }),
      http(500),
      http(503),
    ]) {
      expect(shouldRetryRead(0, error)).toBe(true);
      expect(shouldRetryRead(MAX_READ_RETRIES - 1, error)).toBe(true);
      expect(shouldRetryRead(MAX_READ_RETRIES, error)).toBe(false);
    }
  });

  it("never retries client errors, parse errors or unknown errors", () => {
    for (const error of [
      http(400),
      http(401),
      http(403),
      http(404),
      http(429),
      new ApiError({ kind: "parse", status: 200, message: "x" }),
      new Error("bug"),
      "string",
    ]) {
      expect(shouldRetryRead(0, error)).toBe(false);
    }
  });

  it("waits 1 s, 2 s, then at most 4 s", () => {
    expect([0, 1, 2, 3, 10].map(readRetryDelay)).toEqual([1000, 2000, 4000, 4000, 4000]);
  });
});

describe("createQueryClient", () => {
  it("has safe defaults: read retries, no retry for writes, no refetch on focus", () => {
    const options = createQueryClient().getDefaultOptions();
    expect(options.queries?.retry).toBe(shouldRetryRead);
    expect(options.queries?.refetchOnWindowFocus).toBe(false);
    expect(options.mutations?.retry).toBe(false);
  });

  it("makes a separate client each time (never shared between users)", () => {
    expect(createQueryClient()).not.toBe(createQueryClient());
  });
});

/** Runs real queries and mutations through the real defaults, with the wait between tries removed. */
function wrapperWith() {
  const client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retryDelay: 0 } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryProvider client={client}>{children}</QueryProvider>
  );
  return Wrapper;
}

describe("query defaults in action", () => {
  it("a server error is tried 3 times (1 + 2 retries) and then reported", async () => {
    const queryFn = vi.fn(async () => {
      throw http(500);
    });
    const { result } = renderHook(() => useQuery({ queryKey: ["a"], queryFn }), {
      wrapper: wrapperWith(),
    });
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 5000 });
    expect(queryFn).toHaveBeenCalledTimes(1 + MAX_READ_RETRIES);
  });

  it("a 404 is tried once only", async () => {
    const queryFn = vi.fn(async () => {
      throw http(404);
    });
    const { result } = renderHook(() => useQuery({ queryKey: ["b"], queryFn }), {
      wrapper: wrapperWith(),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it("a read that recovers on the second try succeeds without showing an error", async () => {
    const queryFn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new ApiError({ kind: "network", status: 0, message: "x" }))
      .mockResolvedValue("hello");
    const { result } = renderHook(() => useQuery({ queryKey: ["c"], queryFn }), {
      wrapper: wrapperWith(),
    });
    await waitFor(() => expect(result.current.data).toBe("hello"), { timeout: 5000 });
    expect(result.current.isError).toBe(false);
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it("a failed write (mutation) is NEVER retried, even for a server error", async () => {
    const mutationFn = vi.fn(async () => {
      throw http(500);
    });
    const { result } = renderHook(() => useMutation({ mutationFn }), { wrapper: wrapperWith() });
    result.current.mutate();
    await waitFor(() => expect(result.current.isError).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mutationFn).toHaveBeenCalledTimes(1);
  });
});

describe("queryKeys", () => {
  it("always includes the child id for child data (so children never share a cache)", () => {
    expect(queryKeys.children.progress("a")).not.toEqual(queryKeys.children.progress("b"));
    expect(queryKeys.children.rewards("a")).toContain("a");
    expect(queryKeys.children.lessons("a", "animals")).toEqual([
      "children",
      "a",
      "categories",
      "animals",
      "lessons",
    ]);
  });

  it("is hierarchical: invalidating the children list covers every child and sub-resource", () => {
    const prefix = queryKeys.children.all();
    for (const key of [
      queryKeys.children.detail("a"),
      queryKeys.children.categories("a"),
      queryKeys.children.progress("a"),
      queryKeys.children.rewards("a"),
      queryKeys.children.lessons("a", "x"),
    ]) {
      expect(key.slice(0, prefix.length)).toEqual([...prefix]);
    }
  });

  it("is stable: the same input gives an equal key", () => {
    expect(queryKeys.me()).toEqual(queryKeys.me());
    expect(queryKeys.lessons.detail("l1")).toEqual(["lessons", "l1"]);
  });
});
