import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, type Transporter } from "nodemailer";

import type { Env } from "../config/env.schema";
import { type MailMessage, MailService } from "./mail.service";

/** Sends through SMTP: Mailpit in development (no login), a real SMTP server when configured. */
@Injectable()
export class SmtpMailService extends MailService {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    const user = config.get("MAIL_USER", { infer: true });
    const pass = config.get("MAIL_PASSWORD", { infer: true });
    this.from = config.get("MAIL_FROM", { infer: true });
    const secure = config.get("MAIL_SECURE", { infer: true });
    // Reset links must never cross the network in clear text: in production a server that is not
    // already speaking TLS has to switch to it (STARTTLS), or nothing is sent.
    const requireTLS = !secure && config.get("NODE_ENV", { infer: true }) === "production";
    this.transport = createTransport({
      host: config.get("MAIL_HOST", { infer: true }),
      port: config.get("MAIL_PORT", { infer: true }),
      secure,
      ...(requireTLS ? { requireTLS } : {}),
      ...(user && pass ? { auth: { user, pass } } : {}),
      connectionTimeout: 5000,
      socketTimeout: 10_000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    });
  }
}
