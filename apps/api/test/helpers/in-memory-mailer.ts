/**
 * Captures outgoing email in memory so tests can assert on it without SMTP.
 *
 * The real mail module (TKT-026) will define the production `MailService` and register this
 * class in `createTestApp()` in its place; the message shape below is the contract it should
 * satisfy. Password-reset tests read the emailed link with `lastLinkTo()`.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export class InMemoryMailer {
  readonly sent: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    this.sent.push({ ...message });
    return Promise.resolve();
  }

  clear(): void {
    this.sent.length = 0;
  }

  /** All messages addressed to `email` (case-insensitive), oldest first. */
  to(email: string): MailMessage[] {
    const wanted = email.trim().toLowerCase();
    return this.sent.filter((m) => m.to.trim().toLowerCase() === wanted);
  }

  last(): MailMessage | undefined {
    return this.sent[this.sent.length - 1];
  }

  /** The first http(s) link in the most recent message to `email`, for flows that email links. */
  lastLinkTo(email: string): string | undefined {
    const message = this.to(email).at(-1);
    return message?.text.match(/https?:\/\/[^\s"<>]+/)?.[0];
  }
}
