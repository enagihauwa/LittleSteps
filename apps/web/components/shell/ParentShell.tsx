"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useState } from "react";

import { PARENT_NAV, ROUTES } from "@/lib/routes";

import { AccountMenu } from "./AccountMenu";
import { ChildrenIcon, CloseIcon, DashboardIcon, MenuIcon, SettingsIcon } from "./icons";
import { Logo } from "./Logo";

const NAV_ICONS: Record<string, ReactNode> = {
  [ROUTES.dashboard]: <DashboardIcon />,
  [ROUTES.children]: <ChildrenIcon />,
  [ROUTES.settings]: <SettingsIcon />,
};

/**
 * The parent area frame: a top bar (logo, child-selector slot, account menu) and a main
 * navigation, which is a left column on wide screens and a "Menu" disclosure on phones.
 * Pages supply their own <main id="main-content">; this frame sits around it.
 */
export function ParentShell({
  children,
  childSelector,
  onLogout,
}: {
  /** Called by the account menu's Log out button. */
  onLogout?: () => void;
  children: ReactNode;
  /** Slot for the child selector (built with child profiles, TKT-033). */
  childSelector?: ReactNode;
}) {
  const pathname = usePathname();
  // The phone menu is open only for the page it was opened on, so navigating closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt !== null && openAt === pathname;
  const navId = useId();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b-4 border-rainbow-yellow bg-surface print:hidden">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <Logo />
          <div className="ml-auto flex items-center gap-2">
            {childSelector}
            <AccountMenu
              items={[{ href: ROUTES.settings, label: "Settings" }]}
              {...(onLogout ? { onLogout } : {})}
            />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls={navId}
              onClick={() => setOpenAt(menuOpen ? null : pathname)}
              className="inline-flex min-h-touch-parent cursor-pointer items-center gap-1 rounded-control border-2 border-border-strong bg-surface px-3 text-ui-base font-semibold text-fg md:hidden"
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
              Menu
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:flex-row">
        <nav
          id={navId}
          aria-label="Main"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpenAt(null);
          }}
          className={`${menuOpen ? "block" : "hidden"} md:block md:w-56 md:shrink-0 print:hidden`}
        >
          <ul className="flex flex-col gap-3 p-3 md:pt-4">
            {PARENT_NAV.map((item) => {
              const current = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={`flex min-h-touch-parent items-center gap-3 rounded-full px-4 text-ui-base font-semibold shadow-card ${
                      current ? "bg-brand text-on-brand" : "bg-surface text-fg"
                    }`}
                  >
                    {NAV_ICONS[item.href]}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
