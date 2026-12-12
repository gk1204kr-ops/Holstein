# Holstein Nutrition — Enterprise Ecosystem Monorepo

Centralized enterprise platform for **Holstein Nutrition Private Limited**, uniting:
1. **Customer E-commerce Website** (`apps/website` — Next.js App Router, port `3000`)
2. **Enterprise Web Admin Panel** (`apps/admin` — Next.js App Router at `/admin`, port `3001`)
3. **Unified Android Application** (`apps/mobile` — React Native + Expo Router)
4. **Centralized Express.js + MongoDB Backend** (`apps/api` — `/api/v1`, port `5000`)

All three client applications communicate independently and directly with the centralized `/api/v1` backend and share one MongoDB database.

## Monorepo Layout

- `apps/api`: Centralized Express.js + TypeScript + Mongoose REST API (`/api/v1`, Swagger `/api/docs`)
- `apps/website`: Customer-facing e-commerce & CMS-managed storefront
- `apps/admin`: Enterprise ERP Admin Panel (`/admin`)
- `apps/mobile`: Unified native Android app (Customer, Dealer, Farm User, Veterinary Officer, Milk Collector, Sales Officer)
- `packages/constants`: Roles, RBAC permission matrix, modules, statuses, units
- `packages/design-tokens`: Brand & ERP design system tokens
- `packages/shared-types`: Shared TypeScript DTOs and API response contracts
- `packages/shared-validation`: Shared Zod validation schemas
- `packages/shared-utils`: Currency, GST, date, RBAC, and error utilities
- `packages/api-client`: Platform-agnostic typed API client with refresh-token rotation

## Quickstart

```bash
# 1. Install dependencies
pnpm install

# 2. Build shared workspace packages
pnpm --filter "./packages/*" build

# 3. Copy environment templates
cp apps/api/.env.example apps/api/.env
cp apps/website/.env.example apps/website/.env.local
cp apps/admin/.env.example apps/admin/.env.local
cp apps/mobile/.env.example apps/mobile/.env

# 4. Seed MongoDB with roles, products, farms, animals, and CMS content
pnpm seed

# 5. Start all services in parallel (or individually via dev:api, dev:web, dev:admin, dev:mobile)
pnpm dev
```

## Seeded Accounts (`Password@123`)

| Role | Email | Portal |
| --- | --- | --- |
| Super Admin | `superadmin@holstein.in` | Admin / Mobile |
| Admin | `admin@holstein.in` | Admin / Mobile |
| Veterinary Officer | `vet@holstein.in` | Admin / Mobile |
| Farm Manager | `farmmanager@holstein.in` | Admin / Mobile |
| Milk Collector | `collector@holstein.in` | Admin / Mobile |
| Sales Officer | `sales@holstein.in` | Admin / Mobile |
| Dealer | `dealer@holstein.in` | Mobile |
| Customer | `customer@holstein.in` | Website / Mobile |

## Testing

```bash
pnpm test
pnpm typecheck
pnpm build
```

See `docs/` for complete architectural, database, API, deployment, and Android build documentation.
