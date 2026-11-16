"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { ROUTES } from "@/lib/routes";
import { apiClient } from "@/services/apiClient";

/** Ends the session, forgets everything cached about this parent, and goes to the login page. */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return async function logout() {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // The API clears the cookies on success; if it could not be reached we still leave.
    }
    queryClient.clear();
    router.push(ROUTES.login);
  };
}
