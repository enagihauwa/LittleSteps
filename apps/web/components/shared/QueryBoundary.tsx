"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";

/**
 * Shows the right thing for a query: loading placeholder, friendly error with "Try again",
 * an empty message, or the data. Features write their content once and get all four states.
 *
 *   const query = useQuery({ queryKey: queryKeys.children.all(), queryFn: ... });
 *   <QueryBoundary query={query} isEmpty={(list) => list.length === 0} empty={<EmptyState .../>}>
 *     {(children) => <ChildList children={children} />}
 *   </QueryBoundary>
 */
export function QueryBoundary<T>({
  query,
  variant = "parent",
  isEmpty,
  empty,
  loading,
  children,
}: {
  query: Pick<
    UseQueryResult<T, unknown>,
    "isPending" | "isError" | "error" | "data" | "refetch" | "isFetching"
  >;
  variant?: "parent" | "child";
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** Shown while loading instead of the standard placeholder (a skeleton shaped like the content). */
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        variant={variant}
      />
    );
  }
  if (query.isPending) return <>{loading ?? <LoadingState variant={variant} />}</>;
  const data = query.data as T;
  if (isEmpty?.(data)) return <>{empty ?? null}</>;
  return <>{children(data)}</>;
}
