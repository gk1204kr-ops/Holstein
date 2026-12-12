import { v2 as cloudinary } from 'cloudinary';
import Razorpay from 'razorpay';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import admin from 'firebase-admin';
import { env } from './env';

export interface IntegrationStatus {
  cloudinary: boolean;
  razorpay: boolean;
  email: boolean;
  firebase: boolean;
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    cloudinary: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret),
    razorpay: Boolean(env.razorpayKeyId && env.razorpayKeySecret),
    email: Boolean(env.resendApiKey || (env.smtpHost && env.smtpUser && env.smtpPassword)),
    firebase: Boolean(env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey),
  };
}

// Cloudinary
if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export function getCloudinaryClient() {
  if (!getIntegrationStatus().cloudinary) {
    return null;
  }
  return cloudinary;
}

// Razorpay
let razorpayInstance: Razorpay | null = null;
export function getRazorpayClient(): Razorpay | null {
  if (!getIntegrationStatus().razorpay) return null;
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
}

// Email (SMTP primary, Resend fallback)
export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ delivered: boolean; provider?: 'RESEND' | 'SMTP'; reason?: string }> {
  if (env.smtpHost && env.smtpUser && env.smtpPassword) {
    try {
      const transporter = nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpPort === 465,
        auth: { user: env.smtpUser, pass: env.smtpPassword },
      });
      await transporter.sendMail({
        from: env.emailFrom,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      return { delivered: true, provider: 'SMTP' };
    } catch (err) {
      return {
        delivered: false,
        provider: 'SMTP',
        reason: err instanceof Error ? err.message : 'SMTP delivery failed',
      };
    }
  }

  if (env.resendApiKey) {
    try {
      const resend = new Resend(env.resendApiKey);
      const result = await resend.emails.send({
        from: env.emailFrom,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      if (result.error) {
        return { delivered: false, provider: 'RESEND', reason: result.error.message };
      }
      return { delivered: true, provider: 'RESEND' };
    } catch (err) {
      return {
        delivered: false,
        provider: 'RESEND',
        reason: err instanceof Error ? err.message : 'Resend delivery failed',
      };
    }
  }

  return {
    delivered: false,
    reason: 'SMTP is not configured (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD in apps/api/.env)',
  };
}

// Firebase Cloud Messaging
let firebaseInitialized = false;
export function getFirebaseMessaging() {
  if (!getIntegrationStatus().firebase) return null;
  if (!firebaseInitialized && admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.firebaseProjectId,
        clientEmail: env.firebaseClientEmail,
        privateKey: env.firebasePrivateKey,
      }),
    });
    firebaseInitialized = true;
  }
  return admin.messaging();
}

export async function sendPushNotification(params: {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<{ sentCount: number; configured: boolean; reason?: string }> {
  const messaging = getFirebaseMessaging();
  if (!messaging) {
    return {
      sentCount: 0,
      configured: false,
      reason: 'Firebase Cloud Messaging credentials are not configured',
    };
  }
  const validTokens = params.tokens.filter(Boolean);
  if (validTokens.length === 0) {
    return { sentCount: 0, configured: true, reason: 'No device tokens registered' };
  }
  const response = await messaging.sendEachForMulticast({
    tokens: validTokens,
    notification: { title: params.title, body: params.body },
    data: params.data,
  });
  return { sentCount: response.successCount, configured: true };
}
