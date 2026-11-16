"use client";

import { AGE_GROUPS, type AgeGroup, AVATAR_KEYS } from "@littlesteps/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { queryKeys } from "@/lib/query/query-keys";
import { apiClient } from "@/services/apiClient";

export const childSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  ageGroup: z.enum(AGE_GROUPS),
  avatarKey: z.enum(AVATAR_KEYS),
  createdAt: z.string(),
});
export type Child = z.infer<typeof childSchema>;
export interface ChildInput {
  nickname: string;
  ageGroup: AgeGroup;
  avatarKey: string;
}

export function useChildren() {
  return useQuery({
    queryKey: queryKeys.children.all(),
    queryFn: ({ signal }) => apiClient.get("/children", { signal, schema: z.array(childSchema) }),
  });
}

/** Add (no `id`) or change (with `id`) a child; the list refreshes afterwards. */
export function useSaveChild(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChildInput) =>
      id ? apiClient.patch(`/children/${id}`, input) : apiClient.post("/children", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.children.all() }),
  });
}

export function useDeleteChild(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (password: string) =>
      apiClient.request("DELETE", `/children/${id}`, { body: { password } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.children.all() }),
  });
}
