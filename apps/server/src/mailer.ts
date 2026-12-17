import nodemailer from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
}

export interface Mailer {
  readonly kind: 'smtp' | 'log';
  send(message: MailMessage): Promise<void>;
}

/** Sends real mail through any SMTP server. */
export class SmtpMailer implements Mailer {
  readonly kind = 'smtp' as const;
  private readonly transport: ReturnType<typeof nodemailer.createTransport>;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transport = nodemailer.createTransport(url);
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
      ...(message.headers ? { headers: message.headers } : {}),
    });
  }
}

/** Writes mail to the log instead of sending it. Used in development and tests. */
export class LogMailer implements Mailer {
  readonly kind = 'log' as const;
  readonly sent: MailMessage[] = [];

  constructor(private readonly log: (message: string) => void = console.log) {}

  async send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    this.log(`[mail] to=${message.to} subject="${message.subject}"\n${message.text}\n`);
  }
}
