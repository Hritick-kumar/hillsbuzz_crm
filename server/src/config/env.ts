import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('5000').transform(Number),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/hillsbuzz_crm'),
  MONGODB_TEST_URI: z.string().default('mongodb://127.0.0.1:27017/hillsbuzz_crm_test'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  INITIAL_ADMIN_NAME: z.string().default('HillsBuzz Super Admin'),
  INITIAL_ADMIN_EMAIL: z.string().email().default('admin@hillsbuzz.com'),
  INITIAL_ADMIN_PASSWORD: z.string().optional(),
  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_FILE_SIZE_MB: z.string().default('10').transform(Number),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  S3_BUCKET: z.string().optional().default(''),
  S3_REGION: z.string().optional().default('ap-south-1'),
  S3_ACCESS_KEY_ID: z.string().optional().default(''),
  S3_SECRET_ACCESS_KEY: z.string().optional().default(''),
  S3_ENDPOINT: z.string().optional().default(''),
  RESEND_API_KEY: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.string().default('587').transform(Number),
  SMTP_SECURE: z.string().default('false').transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASSWORD: z.string().optional().default(''),
  SMTP_FROM_EMAIL: z.string().default('noreply@hillsbuzz.com'),
  SMTP_FROM_NAME: z.string().default('HillsBuzz Private Limited'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().optional().default(''),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional().default(''),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z
    .string()
    .optional()
    .transform((v) => v?.trim() || 'hillsbuzz_wa_verify_2026'),
  MSG91_AUTH_KEY: z.string().optional().default(''),
  MSG91_SENDER_ID: z.string().optional().default('HLBUZZ'),
  PAYMENT_GATEWAY_KEY: z.string().optional().default(''),
  PAYMENT_GATEWAY_SECRET: z.string().optional().default(''),
  REDIS_URL: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  if (process.env.NODE_ENV !== 'test') {
    process.exit(1);
  }
}

export const env = parsed.success
  ? parsed.data
  : ({
      PORT: 5000,
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/hillsbuzz_crm_test',
      MONGODB_TEST_URI: 'mongodb://127.0.0.1:27017/hillsbuzz_crm_test',
      JWT_ACCESS_SECRET: 'test_access_secret_key_for_vitest_suite_2026',
      JWT_REFRESH_SECRET: 'test_refresh_secret_key_for_vitest_suite_2026',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      INITIAL_ADMIN_NAME: 'HillsBuzz Super Admin',
      INITIAL_ADMIN_EMAIL: 'admin@hillsbuzz.com',
      STORAGE_PROVIDER: 'local',
      UPLOAD_DIR: 'uploads',
      MAX_FILE_SIZE_MB: 10,
      SMTP_HOST: '',
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      SMTP_FROM_EMAIL: 'noreply@hillsbuzz.com',
      SMTP_FROM_NAME: 'HillsBuzz Private Limited',
      CLOUDINARY_CLOUD_NAME: '',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
      S3_BUCKET: '',
      S3_REGION: 'ap-south-1',
      S3_ACCESS_KEY_ID: '',
      S3_SECRET_ACCESS_KEY: '',
      S3_ENDPOINT: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      GOOGLE_REDIRECT_URI: '',
      WHATSAPP_ACCESS_TOKEN: '',
      WHATSAPP_PHONE_NUMBER_ID: '',
      WHATSAPP_BUSINESS_ACCOUNT_ID: '',
      WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'hillsbuzz_wa_verify_2026',
      MSG91_AUTH_KEY: '',
      MSG91_SENDER_ID: 'HLBUZZ',
      PAYMENT_GATEWAY_KEY: '',
      PAYMENT_GATEWAY_SECRET: '',
      REDIS_URL: '',
    } as z.infer<typeof envSchema>);
