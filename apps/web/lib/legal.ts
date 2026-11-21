/**
 * Facts the privacy notice and terms must state, read from configuration so they are never
 * guessed. Both are launch blockers until the owner sets real values (TKT-088):
 *
 * - `NEXT_PUBLIC_CONTACT_EMAIL`: where parents write about their data. The fallback is a clearly
 *   fake address that cannot receive mail.
 * - `NEXT_PUBLIC_HOSTING_LOCATION`: the country or region where the data is stored; the hosting
 *   decision is still open (PRD Q4).
 */
export const CONTACT_EMAIL =
  process.env["NEXT_PUBLIC_CONTACT_EMAIL"] ?? "privacy@littlesteps.local";

export const HOSTING_LOCATION =
  process.env["NEXT_PUBLIC_HOSTING_LOCATION"] ??
  "the data centres of our hosting provider (the country is named here before launch)";
