import type { MailMessage } from "./mail.service";

/** Escapes text for HTML (the link is ours, but never trust text going into markup). */
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Sent after the password was changed or reset, so a parent who did not do it finds out. Same
 * rules as the reset email: plain words, no name, nothing about children.
 */
export function passwordChangedEmail(input: { to: string }): MailMessage {
  const text = [
    "The password for your LittleSteps account was just changed.",
    "",
    "If this was you, there is nothing to do.",
    'If it was not you, use "Forgot your password?" on the log in page to choose a new one now.',
  ].join("\n");
  const html = [
    "<p>The password for your LittleSteps account was just changed.</p>",
    "<p>If this was you, there is nothing to do.</p>",
    "<p>If it was not you, use &quot;Forgot your password?&quot; on the log in page to choose a new one now.</p>",
  ].join("\n");
  return { to: input.to, subject: "Your LittleSteps password was changed", text, html };
}

/**
 * The password reset email. Plain words, no personal details (not even the parent's name), one
 * link, and an honest "if this was not you, ignore it". The link carries the token in the part
 * after `#`, which browsers never send to servers, logs or other sites.
 */
export function passwordResetEmail(input: {
  to: string;
  link: string;
  expiresInMinutes: number;
}): MailMessage {
  const { link, expiresInMinutes } = input;
  const text = [
    "Someone asked to reset the password for your LittleSteps account.",
    "",
    `Open this link to choose a new password (it works once and expires in ${expiresInMinutes} minutes):`,
    link,
    "",
    "If this was not you, you can ignore this email: your password has not changed.",
  ].join("\n");
  const html = [
    "<p>Someone asked to reset the password for your LittleSteps account.</p>",
    `<p><a href="${escapeHtml(link)}">Choose a new password</a><br>It works once and expires in ${expiresInMinutes} minutes.</p>`,
    "<p>If this was not you, you can ignore this email: your password has not changed.</p>",
  ].join("\n");
  return { to: input.to, subject: "Reset your LittleSteps password", text, html };
}
