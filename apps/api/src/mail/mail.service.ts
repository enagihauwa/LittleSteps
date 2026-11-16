/** One outgoing email. Plain text is required; HTML is an optional nicer version of the same content. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * How the API sends email. Features depend on this class, never on a transport, so tests use an
 * in-memory implementation and production only needs different SMTP settings (no provider is
 * adopted yet: PRD Q3 needs the owner's approval).
 */
export abstract class MailService {
  abstract send(message: MailMessage): Promise<void>;
}
