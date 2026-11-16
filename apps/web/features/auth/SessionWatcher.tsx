"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { loginUrl } from "@/lib/session";
import { isApiError } from "@/services/api-error";

import { useParent } from "./useParent";

/**
 * Sits in the parent and child areas. If the session has ended (the API says 401 and a refresh did
 * not help), it sends the parent to log in and brings them back to this page afterwards.
 */
export function SessionWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { error } = useParent();
  const ended = isApiError(error) && error.isUnauthenticated;

  useEffect(() => {
    if (ended) router.replace(loginUrl(pathname));
  }, [ended, pathname, router]);

  return null;
}
