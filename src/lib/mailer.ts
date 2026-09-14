import nodemailer from "nodemailer";
import path from "path";

const globalForMailer = globalThis as unknown as {
  mailer: nodemailer.Transporter | undefined;
};

export function isMailerConfigured() {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

function getTransporter() {
  if (globalForMailer.mailer) return globalForMailer.mailer;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  if (process.env.NODE_ENV !== "production") globalForMailer.mailer = transporter;
  return transporter;
}

export async function sendClientEmail({
  to,
  subject,
  text,
  attachmentPath,
}: {
  to: string;
  subject: string;
  text: string;
  attachmentPath: string;
}) {
  if (!isMailerConfigured()) {
    throw new Error(
      "El envío de correo no está configurado todavía. Agrega SMTP_HOST, SMTP_USER y SMTP_PASS a .env para activarlo."
    );
  }

  const transporter = getTransporter();
  const absolutePath = path.join(process.cwd(), "public", attachmentPath.replace(/^\//, ""));

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    attachments: [{ filename: path.basename(absolutePath), path: absolutePath }],
  });
}
