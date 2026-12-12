# Developer Handover Guide

## 1. Onboarding Checklist
1. Install Node.js `>=20` and `pnpm@9.15.4`.
2. Run `pnpm install` and `pnpm --filter "./packages/*" build` from the repository root.
3. Configure `.env` files from `.env.example` templates.
4. Run `pnpm seed` and `pnpm test` to verify local database and API health.

## 2. Adding a New Backend & Shared Feature
1. Add constants/module keys in `packages/constants/src/index.ts`.
2. Add DTO interfaces in `packages/shared-types/src/index.ts`.
3. Add Zod validation schemas in `packages/shared-validation/src/index.ts`.
4. Rebuild shared packages: `pnpm --filter "./packages/*" build`.
5. Implement the Express route/service in `apps/api/src/modules/` with `authenticate`, `requirePermission`, `validateBody`, and `recordAuditLog`.
6. Expose typed methods in `packages/api-client/src/index.ts` and consume them in `apps/website`, `apps/admin`, and `apps/mobile`.

## 3. Extension Points (Phase 2)
- **Courier Shipping**: Implement `IShippingProvider` in `apps/api/src/utils/shipping.ts` for Shiprocket/Delhivery.
- **HRMS & Advanced CRM**: Placeholder routes exist in `apps/admin/src/app/coming-soon/[module]` and module keys (`HRMS`, `ADVANCED_CRM`) are already registered in `@holstein/constants` RBAC.
