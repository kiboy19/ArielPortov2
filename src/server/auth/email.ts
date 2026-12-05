import nodemailer from "nodemailer";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export type EmailSender = (msg: EmailMessage) => Promise<void>;

export interface EmailEnv {
  SMTP_HOST?: string;
  SMTP_PORT?: string | number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  RESEND_API_KEY?: string;
  NODE_ENV?: string;
}

/** Creates an EmailSender backed by SMTP (Nodemailer), Resend REST API, or console logging in dev. */
export function createEmailSender(env: EmailEnv = process.env): EmailSender {
  const from = env.SMTP_FROM || env.SMTP_USER || "Portfolio Admin <noreply@ariel.web.id>";

  if (env.SMTP_HOST) {
    const parsedPort = Number(env.SMTP_PORT);
    const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 587;
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });

    return async (msg) => {
      await transporter.sendMail({
        from,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      });
    };
  }

  if (env.RESEND_API_KEY) {
    const apiKey = env.RESEND_API_KEY;
    return async (msg) => {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [msg.to],
          subject: msg.subject,
          text: msg.text,
          html: msg.html,
        }),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(`Resend API error (${res.status}): ${detail || res.statusText}`);
      }
    };
  }

  const nodeEnv = env.NODE_ENV ?? process.env.NODE_ENV;
  if (nodeEnv === "production") {
    return async () => {
      throw new Error(
        "Email transport is not configured for production. Set SMTP_HOST or RESEND_API_KEY."
      );
    };
  }

  return async (msg) => {
    console.info(`[auth:email] To: ${msg.to} | Subject: ${msg.subject}\n${msg.text}`);
  };
}
