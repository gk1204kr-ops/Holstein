import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isProd = process.env.NODE_ENV === 'production';

function getRequiredOrDevFallback(key: string, devFallback: string): string {
  const val = process.env[key];
  if (val && val.trim().length > 0) return val.trim();
  if (isProd) {
    throw new Error(`Missing required environment variable in production: ${key}`);
  }
  return devFallback;
}

const vercelPublicOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : '';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: isProd,
  port: Number(process.env.PORT || 5000),
  mongodbUri: getRequiredOrDevFallback('MONGODB_URI', 'mongodb://127.0.0.1:27017/holstein_enterprise'),
  jwtAccessSecret: getRequiredOrDevFallback('JWT_ACCESS_SECRET', 'holstein_dev_access_secret_key_change_in_prod_2026'),
  jwtRefreshSecret: getRequiredOrDevFallback('JWT_REFRESH_SECRET', 'holstein_dev_refresh_secret_key_change_in_prod_2026'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPassword: process.env.SMTP_PASSWORD || '',
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'Holstein Nutrition <noreply@holstein.in>',

  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
  firebasePrivateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),

  webUrl: process.env.WEB_URL || vercelPublicOrigin || 'http://localhost:3000',
  adminUrl: process.env.ADMIN_URL || (vercelPublicOrigin ? `${vercelPublicOrigin}/admin` : 'http://localhost:3001'),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://localhost:8081')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
