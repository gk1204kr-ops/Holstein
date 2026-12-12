# Android Build & Play Store Release Guide (`apps/mobile`)

## 1. Application Configuration
- **App Name**: `Holstein`
- **Android Package ID**: `com.holsteinnutrition.app` (confirm client ownership in Play Console before production upload)
- **Target / Compile SDK**: Android API 35 (`compileSdkVersion: 35`, `targetSdkVersion: 35`) via `expo-build-properties`
- **New Architecture**: Enabled (`"newArchEnabled": true` in `app.json`)

## 2. EAS Build Commands

```bash
cd apps/mobile

# Install EAS CLI if not installed
npm install -g eas-cli
eas login

# Development build (internal testing with dev client)
eas build --platform android --profile development

# Preview APK (installable directly on Android test devices)
eas build --platform android --profile preview

# Production AAB (signed Android App Bundle for Google Play Console)
eas build --platform android --profile production

# Automated Play Store submission (requires Google Service Account JSON configured locally/EAS Secrets)
eas submit --platform android --profile production
```

## 3. Signing & Security Rules
- **NEVER** commit `.keystore`, `.jks`, `google-services.json`, or Play Console service-account JSON keys to GitHub.
- Let Expo EAS manage Android App Signing keys securely in EAS Credentials, and enable **Play App Signing** in Google Play Console.

## 4. Google Play Console Checklist
- **Privacy Policy**: Link to live `/policies` page on the Holstein website.
- **Permissions Justification**:
  - `INTERNET`: Required to sync catalog, orders, dairy records, and field telemetry with the centralized API.
  - `CAMERA`: Optional, used only when capturing animal/farm inspection photos or profile images.
  - `POST_NOTIFICATIONS`: Used for order status updates, veterinary follow-up reminders, and enterprise alerts.
- **Data Safety Declaration**: Declare encrypted-in-transit HTTPS traffic, account identity (name, email, phone), and order/payment transaction IDs (payments handled via Razorpay).
- **Store Listing Assets Required**: App icon (`512x512`), Feature graphic (`1024x500`), Phone & Tablet screenshots, Short & Full descriptions, Content Rating questionnaire.
