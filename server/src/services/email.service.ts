import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { EmailLog } from '../models/EmailLog';
import { Types } from 'mongoose';

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  relatedEntityType?: string;
  relatedEntityId?: string | Types.ObjectId;
  sentBy?: string | Types.ObjectId;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}

export const isResendConfigured = (): boolean => Boolean(env.RESEND_API_KEY);

const formatFromAddress = (): string => {
  const rawEmail = (env.SMTP_FROM_EMAIL || 'noreply@hillsbuzz.com').trim().replace(/^["']|["']$/g, '');
  const bracketMatch = rawEmail.match(/<([^>]+)>/);
  const cleanEmail = (bracketMatch ? bracketMatch[1] : rawEmail).trim();
  const cleanName = (env.SMTP_FROM_NAME || 'HillsBuzz CRM')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/[<>]/g, '');
  return cleanName ? `${cleanName} <${cleanEmail}>` : cleanEmail;
};

export const isSmtpConfigured = (): boolean => {
  return Boolean(isResendConfigured() || (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD));
};

export const sendEmail = async (options: SendEmailOptions): Promise<{ sent: boolean; message: string }> => {
  if (!isSmtpConfigured()) {
    await EmailLog.create({
      to: options.to,
      subject: options.subject,
      body: options.text || options.html,
      channel: 'smtp',
      status: 'Skipped',
      errorMessage: 'Email credentials not configured (set RESEND_API_KEY or SMTP_* variables)',
      relatedEntityType: options.relatedEntityType,
      relatedEntityId: options.relatedEntityId,
      sentBy: options.sentBy,
    });
    logger.info({ to: options.to, subject: options.subject }, 'Email skipped (SMTP not configured)');
    return {
      sent: false,
      message: 'Email is not configured. Logged locally; set RESEND_API_KEY (recommended for Render free tier) or SMTP_* variables.',
    };
  }

  // Prefer HTTPS API (Resend) when configured so Render free tier (which blocks SMTP ports 25/465/587) works reliably
  if (isResendConfigured()) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: formatFromAddress(),
          to: [options.to],
          subject: options.subject,
          html: options.html,
          text: options.text,
          attachments: options.attachments?.map((att) => ({
            filename: att.filename,
            content: att.content.toString('base64'),
          })),
        }),
      });

      const payload = (await response.json()) as { id?: string; message?: string; name?: string };
      if (!response.ok) {
        const errorMessage = payload?.message || `Resend HTTP ${response.status}`;
        await EmailLog.create({
          to: options.to,
          subject: options.subject,
          body: options.text || options.html,
          channel: 'smtp',
          status: 'Failed',
          errorMessage,
          relatedEntityType: options.relatedEntityType,
          relatedEntityId: options.relatedEntityId,
          sentBy: options.sentBy,
        });
        logger.error({ to: options.to, errorMessage }, 'Failed to send email via Resend');
        return { sent: false, message: `Email delivery failed: ${errorMessage}` };
      }

      await EmailLog.create({
        to: options.to,
        subject: options.subject,
        body: options.text || options.html,
        channel: 'smtp',
        status: 'Sent',
        relatedEntityType: options.relatedEntityType,
        relatedEntityId: options.relatedEntityId,
        sentBy: options.sentBy,
      });

      return { sent: true, message: 'Email sent successfully' };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown Resend error';
      await EmailLog.create({
        to: options.to,
        subject: options.subject,
        body: options.text || options.html,
        channel: 'smtp',
        status: 'Failed',
        errorMessage,
        relatedEntityType: options.relatedEntityType,
        relatedEntityId: options.relatedEntityId,
        sentBy: options.sentBy,
      });
      logger.error({ err, to: options.to }, 'Failed to send email via Resend');
      return { sent: false, message: `Email delivery failed: ${errorMessage}` };
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: `"${env.SMTP_FROM_NAME}" <${env.SMTP_FROM_EMAIL}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments,
    });

    await EmailLog.create({
      to: options.to,
      subject: options.subject,
      body: options.text || options.html,
      channel: 'smtp',
      status: 'Sent',
      relatedEntityType: options.relatedEntityType,
      relatedEntityId: options.relatedEntityId,
      sentBy: options.sentBy,
    });

    return { sent: true, message: 'Email sent successfully' };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown SMTP error';
    await EmailLog.create({
      to: options.to,
      subject: options.subject,
      body: options.text || options.html,
      channel: 'smtp',
      status: 'Failed',
      errorMessage,
      relatedEntityType: options.relatedEntityType,
      relatedEntityId: options.relatedEntityId,
      sentBy: options.sentBy,
    });
    logger.error({ err, to: options.to }, 'Failed to send email');
    return { sent: false, message: `Email delivery failed: ${errorMessage}` };
  }
};
