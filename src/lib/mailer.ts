import nodemailer from "nodemailer";
import { getSettings } from "./db";

export async function sendApplicationEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string }> {
  const settings = getSettings();
  if (!settings.smtpHost || !settings.smtpUser || !settings.smtpPass) {
    throw new Error(
      "SMTP is not configured. Add SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings or .env — or use the 'Open in Mail App' / 'Copy Email' buttons."
    );
  }

  const port = Number(settings.smtpPort || 587);
  const transporter = nodemailer.createTransport({
    host: settings.smtpHost,
    port,
    secure: port === 465,
    auth: {
      user: settings.smtpUser,
      pass: settings.smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: settings.smtpFrom || settings.smtpUser,
    to: params.to,
    subject: params.subject,
    text: params.body,
  });

  return { messageId: info.messageId };
}
