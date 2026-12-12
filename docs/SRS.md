# Software Requirements Specification (SRS)

## 1. Purpose & Scope
This document specifies the functional and non-functional requirements for the **Holstein Nutrition Private Limited** centralized enterprise ecosystem:
- **Customer E-commerce Website (`apps/website`)**: Public brand & CMS sections, product catalogue, cart, checkout, Razorpay payments, GST invoices, order tracking, wishlist, dealer/contact enquiries.
- **Enterprise Web Admin Panel (`apps/admin`)**: Live database-driven executive dashboard, RBAC user/role/branch management, product & inventory ledger, order review & fulfillment, farm/animal registry, veterinary treatments & medicines, morning/evening milk collection, FAT/SNF/protein milk quality management, CRM (dealers, customers, leads, enquiries), Website CMS, and Phase 2 placeholders (HRMS & Advanced CRM).
- **Unified Native Android App (`apps/mobile`)**: Single Expo React Native application that adapts navigation and modules post-login for Customer, Dealer, Farm Owner/Manager, Veterinary Officer, Milk Collector (with offline queue), and Sales Officer.
- **Centralized Backend (`apps/api`)**: Single source of truth exposing `/api/v1` REST APIs backed by MongoDB Atlas.

## 2. Core Functional Rules
1. **Portal Separation**: Customer authentication (`customers` collection) and employee/dealer authentication (`users` collection) remain separated with role-specific JWT payloads.
2. **Backend Price & Stock Authority**: Product prices, GST, discounts, shipping thresholds, and inventory reservations are calculated exclusively on the backend.
3. **Payment & Order Separation**: `orderStatus` and `paymentStatus` are tracked independently. Orders are never marked `PAID` from client callbacks without server-side Razorpay HMAC-SHA256 signature verification or webhook verification.
4. **Single Stock Deduction & Idempotency**: Order creation and milk collection entries accept idempotency keys (`idempotencyKey` / `clientRequestId`). Stock is reserved at order creation and deducted physically only once upon admin order confirmation.
5. **RBAC & Tenant Scoping**: All employee endpoints enforce module-level permissions (`VIEW`, `CREATE`, `UPDATE`, `DELETE`, `APPROVE`, `EXPORT`, `MANAGE`) and organization/branch/region/assigned-farm scoping.
