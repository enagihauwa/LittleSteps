import { POLICY_VERSIONS } from "@littlesteps/shared";
import Link from "next/link";

import { CONTACT_EMAIL } from "@/lib/legal";
import { ROUTES } from "@/lib/routes";

import { LegalDocument, LegalSection } from "./LegalDocument";

/** The terms of use (TKT-069), written for a parent. Versioned with the consent statement. */
export function TermsOfUse() {
  return (
    <LegalDocument
      title="Terms of use"
      version={POLICY_VERSIONS.terms}
      intro="These are the rules for using LittleSteps. They are short on purpose. By creating an account you agree to them as the parent or guardian."
    >
      <LegalSection title="Who can use LittleSteps">
        <ul>
          <li>
            The account is for a parent or guardian, an adult who is responsible for the child.
          </li>
          <li>Children use LittleSteps through your account, with you nearby.</li>
          <li>You can have up to six child profiles on one account.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>Give a real email address that you can read, and keep your password private.</li>
          <li>
            You are responsible for what happens on your account and for your child&apos;s use.
          </li>
          <li>Tell us if you think someone else has got into your account.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Using the app well">
        <ul>
          <li>Use LittleSteps for your own family&apos;s learning and play.</li>
          <li>Do not try to break, overload or get around the protections of the app.</li>
          <li>Do not use it to collect information about other people or their children.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Learning, not advice">
        <p>
          LittleSteps is for play-based learning. It is not a medical, developmental or educational
          assessment, and the ideas it shows come from simple counts of play. If you have concerns
          about your child&apos;s development, please talk to a qualified professional.
        </p>
        <p>
          Screen time suits some children better than others. We suggest short sessions and a
          grown-up nearby, and the app can remind you to take a break.
        </p>
      </LegalSection>

      <LegalSection title="Our content">
        <p>
          The lessons, pictures and sounds in LittleSteps belong to us or to the people who allowed
          us to use them. You may use them inside the app. Please do not copy or sell them.
        </p>
      </LegalSection>

      <LegalSection title="Availability and changes">
        <p>
          We work to keep LittleSteps running, but we cannot promise it will always be available or
          free of mistakes. We may change or stop parts of it. If we make a change that affects what
          you agreed to, we will update these terms and their version, and ask you to agree again
          where it is needed.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can delete your account at any time in Settings. We may close an account that breaks
          these terms. What we keep and for how long is explained in the{" "}
          <Link href={ROUTES.privacy}>privacy notice</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Contact us">
        <p>
          Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
