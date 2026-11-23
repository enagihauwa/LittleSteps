import { POLICY_VERSIONS } from "@littlesteps/shared";
import Link from "next/link";

import { CONTACT_EMAIL, HOSTING_LOCATION } from "@/lib/legal";
import { ROUTES } from "@/lib/routes";

import { LegalDocument, LegalSection } from "./LegalDocument";

/**
 * The privacy notice (TKT-069). Every statement here describes what the system really does, so
 * when the data model changes this page must change with it (and the version must be bumped in
 * `POLICY_VERSIONS`, which the API also uses for the consent record).
 */
export function PrivacyNotice() {
  return (
    <LegalDocument
      title="Privacy notice"
      version={POLICY_VERSIONS.privacyNotice}
      intro="LittleSteps is a learning app for children aged 2 to 5, run through a parent's account. This page says in plain words what we keep, why, for how long, and what you can do about it."
    >
      <LegalSection title="Who this is for">
        <p>
          A parent or guardian creates the account and stays in charge. Children never sign up and
          never have a password. We ask for your consent as the parent before anything is stored
          about you or your child.
        </p>
      </LegalSection>

      <LegalSection title="What we keep about you">
        <ul>
          <li>Your email address, so you can log in and reset your password.</li>
          <li>Your name, so the app can greet you.</li>
          <li>
            Your password, kept only as a one-way scrambled form (a hash). We cannot read it, and
            nobody at LittleSteps can see it.
          </li>
          <li>
            A record that you accepted this notice, the terms and the parental consent statement,
            with the version and the time. We do not store your address on the internet (IP address)
            or device details with it.
          </li>
          <li>Your break reminder setting (how many minutes of play before a rest, or off).</li>
          <li>
            Sign-in details so you stay logged in: a scrambled copy of a login token and when it
            expires. They are removed when you log out or they expire.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="What we keep about your child">
        <ul>
          <li>
            A nickname, an age group (such as &quot;3 years&quot;) and a picture chosen from a fixed
            set of friendly avatars.
          </li>
          <li>
            What your child played: which activities they finished and when, the stars earned, how
            many hints and second tries were used, which lessons are completed, and which badges
            they earned.
          </li>
        </ul>
        <p>
          <strong>We never ask for</strong> a child&apos;s full name, birthday, photo, voice,
          location or school. Children cannot message anyone, no other family can see your child,
          and the children&apos;s area has no links to other websites.
        </p>
      </LegalSection>

      <LegalSection title="Why we use it">
        <ul>
          <li>To run your account and keep it secure.</li>
          <li>To save your child&apos;s progress and show it to you in the parent dashboard.</li>
          <li>
            To offer gentle ideas for what to play next. These come from simple counts of play and
            are not an assessment of your child.
          </li>
          <li>To send you an email when you ask to reset your password.</li>
        </ul>
        <p>
          That is all. Our reason for using this information is your consent as the parent. You can
          withdraw it at any time by deleting your account.
        </p>
      </LegalSection>

      <LegalSection title="No adverts, no tracking, no sharing">
        <ul>
          <li>No adverts, and no advertising or analytics services.</li>
          <li>No tracking of your child, and no profile built to sell or to follow them around.</li>
          <li>We do not sell or share your information or your child&apos;s information.</li>
          <li>
            Nothing about your child is sent to other companies, other than the hosting service that
            stores our data for us.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies and this device">
        <p>
          We use a small number of cookies that keep you signed in. They are needed for the app to
          work, so there is no cookie banner. We also remember a few choices on this device only:
          whether sound is muted, whether calm mode is on, and which child you last looked at in the
          dashboard. These never leave your browser.
        </p>
      </LegalSection>

      <LegalSection title="Where it is stored and how it is protected">
        <p>{`Your data is stored in ${HOSTING_LOCATION}.`}</p>
        <p>
          Connections are encrypted. Passwords are hashed, each parent can only reach their own
          children, and passwords are needed for risky actions such as deleting an account. The
          grown-ups gate in children&apos;s mode is there to stop little fingers leaving by
          accident. It is not a lock against a determined older child using the same device, so
          please supervise the device.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep your information while your account exists. When you delete a child, their
          nickname and play history are erased. When you delete your account, everything about you
          and your children is erased straight away. Our hosting provider&apos;s encrypted backups
          can keep a copy for a short time (up to about 30 days) before they expire.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <ul>
          <li>
            <strong>See and correct:</strong> you can see your children&apos;s progress in the
            dashboard and change a child&apos;s nickname, age group and avatar, and your own name.
          </li>
          <li>
            <strong>Take a copy:</strong> in Settings you can download everything we keep about you
            and your children as a file, and on the Children page you can download one child&apos;s
            data. You will be asked for your password. If you need help, write to us at the address
            below.
          </li>
          <li>
            <strong>Delete:</strong> you can delete a child, or your whole account, in Settings.
          </li>
          <li>
            <strong>Ask or complain:</strong> write to us. You also have the right to complain to
            the data protection authority in your country, which for Nigeria is the Nigeria Data
            Protection Commission.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Changes to this notice">
        <p>
          If we change what we keep or why, we will update this page and its version, and ask for
          your consent again where it is needed. The version above is the one you accept when you
          create an account. Our <Link href={ROUTES.terms}>terms of use</Link> explain the rules for
          using LittleSteps.
        </p>
      </LegalSection>

      <LegalSection title="Contact us">
        <p>
          Questions about privacy, or a request about your information:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
