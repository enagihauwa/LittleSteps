import { E2E } from "../config";

/**
 * Reads the emails the app sent, through Mailpit's HTTP API (the same Mailpit that catches all
 * development email; nothing is ever delivered anywhere). Each test uses its own unique
 * recipient address, so tests never see each other's messages.
 */
export interface Email {
  id: string;
  subject: string;
  text: string;
  html: string;
  to: string[];
}

interface Summary {
  ID: string;
  Subject: string;
  To: { Address: string }[];
}

interface Full {
  ID: string;
  Subject: string;
  Text: string;
  HTML: string;
  To: { Address: string }[];
}

const search = (address: string) => `to:"${address}"`;

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${E2E.mailpitUrl}${path}`, init);
  if (!response.ok) throw new Error(`Mailpit ${path} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Waits until an email to this address has arrived, then returns its text and HTML. */
export async function waitForEmail(
  to: string,
  { subject, timeoutMs = 15_000 }: { subject?: RegExp; timeoutMs?: number } = {},
): Promise<Email> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await json<{ messages: Summary[] }>(
      `/api/v1/search?query=${encodeURIComponent(search(to))}`,
    );
    const match = found.messages.find((m) => !subject || subject.test(m.Subject));
    if (match) {
      const full = await json<Full>(`/api/v1/message/${match.ID}`);
      return {
        id: full.ID,
        subject: full.Subject,
        text: full.Text,
        html: full.HTML,
        to: full.To.map((t) => t.Address),
      };
    }
    if (Date.now() > deadline) {
      throw new Error(`No email to ${to} arrived within ${timeoutMs / 1000} seconds`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
}

/** Removes this address's emails, so the shared Mailpit does not fill up. */
export async function deleteEmails(to: string): Promise<void> {
  await fetch(`${E2E.mailpitUrl}/api/v1/search?query=${encodeURIComponent(search(to))}`, {
    method: "DELETE",
  });
}

/** The first link in an email's text. */
export function firstLink(email: Email): string {
  const match = /https?:\/\/\S+/.exec(email.text);
  if (!match) throw new Error("The email has no link");
  return match[0];
}
