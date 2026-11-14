/**
 * Every in-app path in one place, so links cannot drift from the routes.
 * Some destinations are built by later tickets (the shells link to them early; until then the
 * friendly not-found page shows): register/login TKT-028/029, privacy TKT-069, children TKT-033,
 * settings TKT-064+, grown-ups gate TKT-034.
 */
export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  privacy: "/privacy",
  dashboard: "/dashboard",
  children: "/children",
  settings: "/settings",
  play: "/play",
  grownUps: "/grown-ups",
} as const;

/** The child home inside child mode; falls back to the picker when no child is selected. */
export function childHome(childId: string | undefined): string {
  return childId ? `${ROUTES.play}/${encodeURIComponent(childId)}` : ROUTES.play;
}

export const PARENT_NAV = [
  { href: ROUTES.dashboard, label: "Dashboard" },
  { href: ROUTES.children, label: "Children" },
  { href: ROUTES.settings, label: "Settings" },
] as const;
