"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { childHome, ROUTES } from "@/lib/routes";

import { BackIcon, HomeIcon, LockIcon } from "./icons";

const BIG =
  "inline-flex min-h-touch-child min-w-touch-child cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full border-4 border-surface px-4 font-heading text-kid-body font-bold shadow-card sm:px-6";

/**
 * The child-mode frame: always-visible Home and Back, and a quiet "Grown-ups" door to the
 * parent gate (TKT-034). It shows no account details and never links to another site
 * (docs/SECURITY.md). Pages supply their own <main id="main-content">.
 */
export function ChildShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const params = useParams<{ childId?: string }>();
  const home = childHome(params?.childId);

  function goBack() {
    // With nothing to go back to, Back goes Home instead of doing nothing.
    if (window.history.length > 1) router.back();
    else router.push(home);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
        <nav aria-label="Move around" className="flex items-center gap-2 sm:gap-3">
          <Link href={home} className={`${BIG} bg-brand text-on-brand`}>
            <HomeIcon />
            Home
          </Link>
          <button type="button" onClick={goBack} className={`${BIG} bg-surface text-fg`}>
            <BackIcon />
            Back
          </button>
        </nav>
        <Link
          href={ROUTES.grownUps}
          className="ml-auto inline-flex min-h-touch-child min-w-touch-child cursor-pointer items-center justify-center gap-2 rounded-full border-4 border-border-strong bg-surface px-3 font-heading text-kid-body font-bold text-fg sm:px-4"
        >
          <LockIcon />
          <span className="max-sm:sr-only">Grown-ups</span>
        </Link>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
