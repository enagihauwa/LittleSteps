import type { ConfigService } from "@nestjs/config";
import { createTransport } from "nodemailer";

import type { Env } from "../config/env.schema";
import { SmtpMailService } from "./smtp-mail.service";
import { passwordResetEmail } from "./templates";

jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));
const mockedCreate = createTransport as unknown as jest.Mock;

const config = (values: Record<string, unknown>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService<Env, true>;
const base = {
  MAIL_HOST: "localhost",
  MAIL_PORT: 1125,
  MAIL_FROM: "LittleSteps <no-reply@x.test>",
  MAIL_SECURE: false,
};

describe("passwordResetEmail", () => {
  const mail = passwordResetEmail({
    to: "ada@example.com",
    link: "https://app.test/reset-password#token=abc",
    expiresInMinutes: 30,
  });

  it("has a clear subject, one link, the expiry, and an 'ignore it' line", () => {
    expect(mail.to).toBe("ada@example.com");
    expect(mail.subject).toBe("Reset your LittleSteps password");
    expect(mail.text.match(/https?:\/\/\S+/g)).toEqual([
      "https://app.test/reset-password#token=abc",
    ]);
    expect(mail.text).toContain("30 minutes");
    expect(mail.text).toMatch(/ignore this email/);
    expect(mail.html).toContain('href="https://app.test/reset-password#token=abc"');
  });

  it("contains no name or other personal details", () => {
    expect(mail.text + mail.html).not.toMatch(/Ada|password hash|@example/i);
  });

  it("escapes anything put into the HTML", () => {
    const evil = passwordResetEmail({
      to: "a@b.test",
      link: 'https://x.test/"><script>alert(1)</script>',
      expiresInMinutes: 5,
    });
    expect(evil.html).not.toContain("<script>");
  });
});

describe("SmtpMailService", () => {
  const sendMail = jest.fn().mockResolvedValue(undefined);
  beforeEach(() => {
    mockedCreate.mockReset().mockReturnValue({ sendMail });
    sendMail.mockClear();
  });

  it("connects to the configured host without a login (Mailpit)", () => {
    new SmtpMailService(config(base));
    const options = mockedCreate.mock.calls[0]?.[0];
    expect(options).toMatchObject({ host: "localhost", port: 1125, secure: false });
    expect(options).not.toHaveProperty("auth");
    expect(options.connectionTimeout).toBeLessThanOrEqual(10_000);
  });

  it("uses a login only when both user and password are configured, and TLS when asked", () => {
    new SmtpMailService(config({ ...base, MAIL_USER: "u", MAIL_PASSWORD: "p", MAIL_SECURE: true }));
    expect(mockedCreate.mock.calls[0]?.[0]).toMatchObject({
      secure: true,
      auth: { user: "u", pass: "p" },
    });
    new SmtpMailService(config({ ...base, MAIL_USER: "u" }));
    expect(mockedCreate.mock.calls[1]?.[0]).not.toHaveProperty("auth");
  });

  // Security review (TKT-080): a reset link must never cross the network unencrypted.
  it("in production, refuses to send without TLS (STARTTLS required when not already TLS)", () => {
    new SmtpMailService(config({ ...base, NODE_ENV: "production" }));
    expect(mockedCreate.mock.calls[0]?.[0]).toMatchObject({ secure: false, requireTLS: true });
    new SmtpMailService(config({ ...base, NODE_ENV: "production", MAIL_SECURE: true }));
    expect(mockedCreate.mock.calls[1]?.[0]).toMatchObject({ secure: true });
    new SmtpMailService(config({ ...base, NODE_ENV: "development" }));
    expect(mockedCreate.mock.calls[2]?.[0]).not.toHaveProperty("requireTLS");
  });

  it("sends from the configured address with text and optional HTML", async () => {
    const service = new SmtpMailService(config(base));
    await service.send({ to: "a@b.test", subject: "S", text: "T", html: "<p>T</p>" });
    await service.send({ to: "c@d.test", subject: "S2", text: "T2" });
    expect(sendMail.mock.calls[0]?.[0]).toEqual({
      from: base.MAIL_FROM,
      to: "a@b.test",
      subject: "S",
      text: "T",
      html: "<p>T</p>",
    });
    expect(sendMail.mock.calls[1]?.[0]).not.toHaveProperty("html");
  });
});
