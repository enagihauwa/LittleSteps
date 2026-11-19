/**
 * Every in-app path in one place, so links cannot drift from the routes.
 * Some destinations are built by later tickets (the shells link to them early; until then the
 * friendly not-found page shows): register/login TKT-028/029, privacy TKT-069, children TKT-033,
 * settings TKT-064+.
 */
export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  privacy: "/privacy",
  terms: "/terms",
  dashboard: "/dashboard",
  children: "/children",
  settings: "/settings",
  play: "/play",
  grownUps: "/grown-ups",
  goodbye: "/goodbye",
} as const;

/** The child home inside child mode; falls back to the picker when no child is selected. */
export function childHome(childId: string | undefined): string {
  return childId ? `${ROUTES.play}/${encodeURIComponent(childId)}` : ROUTES.play;
}

/** A category's lessons, inside child mode. */
export function categoryHref(childId: string, slug: string): string {
  return `${childHome(childId)}/categories/${encodeURIComponent(slug)}`;
}

/** The lesson player (TKT-043), inside child mode. */
export function lessonHref(childId: string, lessonId: string): string {
  return `${childHome(childId)}/lessons/${encodeURIComponent(lessonId)}`;
}

/** Where a parent goes after registering. The children page shows the onboarding while there are no profiles. */
export const AFTER_REGISTER_ROUTE = ROUTES.children;

export const PARENT_NAV = [
  { href: ROUTES.dashboard, label: "Dashboard" },
  { href: ROUTES.children, label: "Children" },
  { href: ROUTES.settings, label: "Settings" },
] as const;
