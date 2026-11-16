"use client";

import type { ReactNode } from "react";

import { ParentShell } from "@/components/shell";

import { SessionWatcher } from "./SessionWatcher";
import { useLogout } from "./useLogout";

/** The parent area frame with logout and session watching wired in. */
export function ParentFrame({ children }: { children: ReactNode }) {
  const logout = useLogout();
  return (
    <>
      <SessionWatcher />
      <ParentShell onLogout={() => void logout()}>{children}</ParentShell>
    </>
  );
}
