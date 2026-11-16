"use client";

import { useQuery } from "@tanstack/react-query";
import { notFound, useParams } from "next/navigation";
import { createContext, type ReactNode, useContext } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { queryKeys } from "@/lib/query/query-keys";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

import { type Child, childSchema } from "./useChildren";

const ActiveChildContext = createContext<Child | null>(null);

/** The child currently playing (from the address). */
export function useActiveChild(): Child {
  const child = useContext(ActiveChildContext);
  if (!child) throw new Error("useActiveChild must be used inside ActiveChildProvider");
  return child;
}

/**
 * Checks with the API that the child in the address belongs to the signed-in parent. A child
 * that is not theirs (or does not exist) shows the child-mode "not found" page.
 */
export function ActiveChildProvider({ children }: { children: ReactNode }) {
  const { childId } = useParams<{ childId: string }>();
  const query = useQuery({
    queryKey: queryKeys.children.detail(childId),
    queryFn: ({ signal }) => apiClient.get(`/children/${childId}`, { signal, schema: childSchema }),
    retry: (count, error) => !(isApiError(error) && error.status === 404) && count < 2,
  });

  if (query.isError && isApiError(query.error) && query.error.status === 404) notFound();
  if (query.isError) {
    return <ErrorState error={query.error} variant="child" onRetry={() => void query.refetch()} />;
  }
  if (!query.data) return <LoadingState variant="child" />;
  return <ActiveChildContext.Provider value={query.data}>{children}</ActiveChildContext.Provider>;
}
