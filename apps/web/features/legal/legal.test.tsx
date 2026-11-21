import { POLICY_VERSIONS } from "@littlesteps/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CONTACT_EMAIL } from "@/lib/legal";
import { ROUTES } from "@/lib/routes";
import { expectNoA11yViolations } from "@/test-utils/axe";

import { versionDate } from "./LegalDocument";
import { PrivacyNotice } from "./PrivacyNotice";
import { TermsOfUse } from "./TermsOfUse";

describe("version dates", () => {
  it("writes a policy version as a date, without time-zone drift", () => {
    expect(versionDate("2026-11-16")).toBe("16 November 2026");
    expect(versionDate("2027-01-01")).toBe("1 January 2027");
  });
});

describe("PrivacyNotice", () => {
  it("has one h1 and the shared policy version", () => {
    render(<PrivacyNotice />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Privacy notice");
    // The same constant the API returns from GET /consent/current and records at registration.
    expect(screen.getByText(/^Version /)).toHaveTextContent(
      `Version ${POLICY_VERSIONS.privacyNotice}, dated ${versionDate(POLICY_VERSIONS.privacyNotice)}.`,
    );
  });

  it("covers what is kept, why, where, how long, the parent's choices and contact", () => {
    render(<PrivacyNotice />);
    for (const title of [
      "What we keep about you",
      "What we keep about your child",
      "Why we use it",
      "No adverts, no tracking, no sharing",
      "Cookies and this device",
      "Where it is stored and how it is protected",
      "How long we keep it",
      "Your choices",
      "Contact us",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
    const child = screen.getByRole("heading", { name: "What we keep about your child" });
    expect(child.parentElement).toHaveTextContent("nickname");
    expect(child.parentElement).toHaveTextContent("never ask for");
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}`,
    );
  });

  it("links to the terms", () => {
    render(<PrivacyNotice />);
    expect(screen.getByRole("link", { name: "terms of use" })).toHaveAttribute(
      "href",
      ROUTES.terms,
    );
  });

  it("makes no claim of tracking, selling or advertising that is not a denial", () => {
    render(<PrivacyNotice />);
    const text = screen.getByText(/No adverts, no tracking/).parentElement!.textContent!;
    expect(text).toMatch(/do not sell or share/);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<PrivacyNotice />);
    await expectNoA11yViolations(container);
  });
});

describe("TermsOfUse", () => {
  it("has one h1 and shows the terms version", () => {
    render(<TermsOfUse />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Terms of use");
    expect(screen.getByText(/^Version /)).toHaveTextContent(
      `Version ${POLICY_VERSIONS.terms}, dated ${versionDate(POLICY_VERSIONS.terms)}.`,
    );
  });

  it("links to the privacy notice, says it is not advice, and gives a contact", () => {
    render(<TermsOfUse />);
    expect(screen.getByRole("link", { name: "privacy notice" })).toHaveAttribute(
      "href",
      ROUTES.privacy,
    );
    expect(screen.getByText(/not a medical, developmental or educational/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<TermsOfUse />);
    await expectNoA11yViolations(container);
  });
});
