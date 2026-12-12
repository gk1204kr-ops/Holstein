# MongoDB Database Schema Documentation

All collections reside in a single MongoDB database managed by Mongoose in `apps/api/src/models/`.

## Collections Overview

| Domain | Collections |
| --- | --- |
| Organization & RBAC | `organizations`, `regions`, `branches`, `roles`, `permissions`, `users`, `employees`, `refreshTokens` |
| Partners & Customers | `customers`, `dealers`, `addresses` |
| Catalog & Inventory | `categories`, `products`, `productBatches`, `inventory`, `stockMovements`, `promotions` |
| E-commerce & Finance | `carts`, `wishlists`, `orders`, `orderItems`, `payments`, `refunds`, `invoices`, `idempotencyRecords` |
| Dairy & Veterinary | `farms`, `animals`, `pedigreeRecords`, `breedingRecords`, `veterinaryRecords`, `medicines`, `milkCollections`, `milkQualityRecords` |
| CRM & Enquiries | `leads`, `salesTargets`, `salesVisits`, `enquiries` |
| CMS & Observability | `websiteContent`, `banners`, `testimonials`, `notifications`, `auditLogs` |

## Key Design Guarantees
- **Soft Deletion**: Critical business entities (`users`, `customers`, `dealers`, `products`, `categories`, `orders`, `farms`, `animals`, `leads`) use `isDeleted: boolean` rather than destructive removal.
- **Immutable Financial & Stock History**: `payments`, `refunds`, `invoices`, `stockMovements`, and `auditLogs` preserve append-only history.
- **Atomic Transactions**: `withTransaction()` executes multi-document operations (e.g., stock reservation, order creation, stock deduction) inside MongoDB sessions on replica sets / Atlas.
