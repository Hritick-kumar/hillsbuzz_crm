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

export const isSmtpConfigured = (): boolean => {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
};

export const sendEmail = async (options: SendEmailOptions): Promise<{ sent: boolean; message: string }> => {
  if (!isSmtpConfigured()) {
    await EmailLog.create({
      to: options.to,
      subject: options.subject,
      body: options.text || options.html,
      channel: 'smtp',
      status: 'Skipped',
      errorMessage: 'SMTP credentials not configured in environment variables',
      relatedEntityType: options.relatedEntityType,
      relatedEntityId: options.relatedEntityId,
      sentBy: options.sentBy,
    });
    logger.info({ to: options.to, subject: options.subject }, 'Email skipped (SMTP not configured)');
    return {
      sent: false,
      message: 'SMTP is not configured. Email logged locally; configure SMTP_* variables to send live emails.',
    };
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
