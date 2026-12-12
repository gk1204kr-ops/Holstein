# Environment Variables Guide

Never commit real `.env` files or secrets. Use the `.env.example` templates in each application directory.

## Backend (`apps/api/.env`)
- `MONGODB_URI`: MongoDB Atlas SRV URI (or local MongoDB URI for dev).
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Strong random 32+ character secrets.
- `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`: Optional in dev; required for image uploads.
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`: Optional in dev; required for live/test Razorpay checkout & signature verification.
- `RESEND_API_KEY` or `SMTP_*`: Optional in dev; required for transactional verification & reset emails.
- `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`: Optional in dev; required for Android FCM push notifications.
- `CORS_ORIGINS`: Comma-separated allowed origins (website, admin, local dev).

## Website (`apps/website/.env.local`) & Admin (`apps/admin/.env.local`)
- `NEXT_PUBLIC_API_BASE_URL`: Public browser API URL (e.g., `http://localhost:5000/api/v1` or `https://api.holstein.in/api/v1`).
- `API_SERVER_BASE_URL`: Server-side SSR API URL.
- `SESSION_SECRET`: Random session secret (server-side only).

## Mobile (`apps/mobile/.env`)
- `EXPO_PUBLIC_API_BASE_URL`: Backend URL reachable from the Android device (`http://10.0.2.2:5000/api/v1` for Android Emulator, or `https://api.holstein.in/api/v1` for EAS Preview/Production).
- **Security Rule**: Never place private API secrets in `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*` variables.
