import { env } from '../config/env';

export interface IntegrationStatus {
  key: string;
  name: string;
  category: string;
  configured: boolean;
  status: 'connected' | 'disconnected';
  requiredEnvVars: string[];
  setupNote: string;
}

export const getIntegrationsStatus = (): IntegrationStatus[] => {
  const smtpConfigured = Boolean(
    env.RESEND_API_KEY || (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD)
  );
  const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const whatsappConfigured = Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  const msg91Configured = Boolean(env.MSG91_AUTH_KEY && env.MSG91_SENDER_ID);
  const cloudinaryConfigured = Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
  );
  const s3Configured = Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
  const paymentConfigured = Boolean(env.PAYMENT_GATEWAY_KEY && env.PAYMENT_GATEWAY_SECRET);

  return [
    {
      key: 'smtp',
      name: 'Email Service (Resend / SMTP)',
      category: 'Email',
      configured: smtpConfigured,
      status: smtpConfigured ? 'connected' : 'disconnected',
      requiredEnvVars: ['RESEND_API_KEY (or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD)', 'SMTP_FROM_EMAIL'],
      setupNote: 'Set RESEND_API_KEY for HTTPS email delivery (recommended on Render free tier) or SMTP credentials.',
    },
    {
      key: 'gmail',
      name: 'Gmail & Google Calendar OAuth',
      category: 'Email & Calendar',
      configured: googleConfigured,
      status: googleConfigured ? 'connected' : 'disconnected',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
      setupNote: 'Create OAuth 2.0 credentials in Google Cloud Console and add them to server/.env.',
    },
    {
      key: 'whatsapp',
      name: 'WhatsApp Business Cloud API',
      category: 'Messaging',
      configured: whatsappConfigured,
      status: whatsappConfigured ? 'connected' : 'disconnected',
      requiredEnvVars: [
        'WHATSAPP_ACCESS_TOKEN',
        'WHATSAPP_PHONE_NUMBER_ID',
        'WHATSAPP_BUSINESS_ACCOUNT_ID',
      ],
      setupNote: 'Configure Meta WhatsApp Cloud API token and phone number ID in server/.env.',
    },
    {
      key: 'msg91',
      name: 'MSG91 SMS Gateway',
      category: 'SMS',
      configured: msg91Configured,
      status: msg91Configured ? 'connected' : 'disconnected',
      requiredEnvVars: ['MSG91_AUTH_KEY', 'MSG91_SENDER_ID'],
      setupNote: 'Add MSG91 Auth Key and DLT-approved Sender ID in server/.env.',
    },
    {
      key: 'storage',
      name: `Object Storage (${env.STORAGE_PROVIDER.toUpperCase()})`,
      category: 'Storage',
      configured: env.STORAGE_PROVIDER === 'local' || cloudinaryConfigured || s3Configured,
      status:
        env.STORAGE_PROVIDER === 'local' || cloudinaryConfigured || s3Configured
          ? 'connected'
          : 'disconnected',
      requiredEnvVars:
        env.STORAGE_PROVIDER === 'cloudinary'
          ? ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
          : env.STORAGE_PROVIDER === 's3'
          ? ['S3_BUCKET', 'S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']
          : ['STORAGE_PROVIDER=local'],
      setupNote: 'Local disk storage is active by default. Set STORAGE_PROVIDER=cloudinary or s3 for cloud.',
    },
    {
      key: 'payment_gateway',
      name: 'Payment Gateway (Razorpay / Stripe)',
      category: 'Payments',
      configured: paymentConfigured,
      status: paymentConfigured ? 'connected' : 'disconnected',
      requiredEnvVars: ['PAYMENT_GATEWAY_KEY', 'PAYMENT_GATEWAY_SECRET'],
      setupNote: 'Add payment gateway API keys in server/.env to enable online payment links.',
    },
  ];
};
