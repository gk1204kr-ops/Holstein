# System Architecture

## 1. Centralized Topology

```
                     MONGODB ATLAS
                          │
                          │ Mongoose ODM + Transactions
                          ▼
               EXPRESS.JS API (/api/v1)
        ┌─────────────────┼─────────────────┐
        │                 │                 │
        ▼                 ▼                 ▼
  WEBSITE (3000)    ADMIN (/admin, 3001)  ANDROID (Expo RN)
```

- **Zero Cross-Frontend Coupling**: `apps/mobile` communicates directly with `apps/api` via `EXPO_PUBLIC_API_BASE_URL` and never depends on Next.js website or admin hosting.
- **Shared Contracts**: All TypeScript DTOs (`@holstein/shared-types`), Zod schemas (`@holstein/shared-validation`), permission constants (`@holstein/constants`), design tokens (`@holstein/design-tokens`), utilities (`@holstein/shared-utils`), and HTTP client (`@holstein/api-client`) live in `packages/`.

## 2. Security & Auth Architecture
- Short-lived JWT access tokens (`15m`) + rotating hashed refresh tokens (`refreshTokens` collection).
- Mobile tokens stored encrypted via `expo-secure-store`.
- Express security stack: `helmet`, `cors`, `express-rate-limit`, centralized Zod validation, and immutable `auditLogs`.

## 3. Offline Field Operations (Android)
- Milk collectors working in low-connectivity dairy belts queue entries in `AsyncStorage` with a generated `clientRequestId`.
- On reconnect (`@react-native-community/netinfo`), `syncOfflineQueue()` submits queued payloads to `POST /api/v1/milk-collections`.
- The backend enforces a unique sparse index on `clientRequestId`, guaranteeing zero duplicate milk collections on retries.
