# External Integrations Setup Guide — HillsBuzz CRM

HillsBuzz CRM works out of the box without any external API keys. Optional third-party integrations are controlled via environment variables in `server/.env`. When credentials are omitted, the CRM gracefully disables that external channel and displays a **disconnected** status in **Settings -> Integrations**.

## 1. SMTP Email Service
Used for sending quotations, GST invoices, password reset links, and notifications.
- Variables: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`

## 2. Gmail & Google Calendar OAuth
- Create an OAuth 2.0 Client ID in Google Cloud Console.
- Enable Gmail API and Google Calendar API.
- Variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`

## 3. WhatsApp Business Cloud API
- Register an app in Meta for Developers and enable WhatsApp Business Cloud API.
- Variables: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`

## 4. MSG91 SMS Gateway
- Obtain an Auth Key and DLT-approved Sender ID from MSG91.
- Variables: `MSG91_AUTH_KEY`, `MSG91_SENDER_ID`

## 5. Object Storage (Local / Cloudinary / S3)
- Default: `STORAGE_PROVIDER=local` (stores files safely in `server/uploads/`).
- Cloudinary: set `STORAGE_PROVIDER=cloudinary` and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- AWS S3 / R2 / MinIO: set `STORAGE_PROVIDER=s3` and `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT`.

## 6. Payment Gateway
- Variables: `PAYMENT_GATEWAY_KEY`, `PAYMENT_GATEWAY_SECRET`
