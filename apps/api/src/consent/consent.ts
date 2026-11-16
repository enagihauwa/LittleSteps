import { POLICY_VERSIONS } from "@littlesteps/shared";

import type { ConsentType } from "../generated/prisma/client";

/** What a registering parent says they agreed to. */
export interface ConsentInput {
  privacyNoticeVersion: string;
  termsVersion: string;
  parentalConsent: true;
}

/** Fields (as the API names them) whose version is not the current one; empty when all are current. */
export function staleConsentFields(consent: ConsentInput): string[] {
  const stale: string[] = [];
  if (consent.privacyNoticeVersion !== POLICY_VERSIONS.privacyNotice) {
    stale.push("consent.privacyNoticeVersion");
  }
  if (consent.termsVersion !== POLICY_VERSIONS.terms) stale.push("consent.termsVersion");
  return stale;
}

/** The three records to store: privacy notice, terms, and the parent's confirmation. No IP, no device. */
export function consentRecordsFor(consent: ConsentInput): { type: ConsentType; version: string }[] {
  return [
    { type: "PRIVACY_NOTICE", version: consent.privacyNoticeVersion },
    { type: "TERMS", version: consent.termsVersion },
    { type: "PARENTAL_CONSENT", version: consent.termsVersion },
  ];
}
