# API Documentation (`/api/v1`)

Interactive OpenAPI/Swagger documentation is served by the Express backend at:
- `GET /api/docs` (Swagger UI)
- `GET /api/docs.json` (OpenAPI 3.0 JSON spec)

## Key Endpoint Groups

### Health & Integrations
- `GET /api/v1/health` — Reports DB connectivity and active integration flags (`cloudinary`, `razorpay`, `email`, `firebase`).

### Authentication (`/api/v1/auth`)
- `POST /auth/customer/register` — Register e-commerce customer
- `POST /auth/login` — Login (`portal`: `CUSTOMER` | `EMPLOYEE` | `DEALER`, optional `fcmToken`)
- `POST /auth/refresh` — Rotate refresh token & issue new access token
- `POST /auth/logout` — Revoke refresh token
- `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`
- `GET /auth/me`, `PATCH /auth/me`

### Catalog & Inventory
- `GET /categories`, `POST /categories`, `PATCH /categories/:id`
- `GET /products`, `GET /products/:idOrSlug`, `POST /products`, `PATCH /products/:id`, `DELETE /products/:id`
- `GET /inventory/movements`, `POST /inventory/adjust`, `GET /inventory/batches`

### Commerce, Cart, Orders & Payments
- `GET /cart`, `PUT /cart/items`, `DELETE /cart/items/:productId`, `POST /cart/coupon`, `DELETE /cart`
- `GET /wishlist`, `POST /wishlist/toggle/:productId`
- `GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, `DELETE /addresses/:id`
- `POST /orders/quotation`, `POST /orders`, `GET /orders/my`, `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/status`
- `POST /payments/razorpay/verify`, `POST /payments/razorpay/webhook`, `GET /payments`, `GET /refunds`, `POST /refunds`, `GET /invoices`

### Dairy, Veterinary, Milk & CRM
- `GET/POST /farms`, `GET/POST/PATCH /animals`, `GET/POST /pedigree`, `GET/POST /breeding`
- `GET/POST /veterinary`, `GET/POST /medicines`
- `GET/POST /milk-collections`, `GET/POST /milk-quality`
- `GET /customers`, `GET/POST /dealers`, `PATCH /dealers/:id/status`
- `GET/POST/PATCH /leads`, `GET/POST /sales-targets`, `GET/POST /sales-visits`, `POST/GET/PATCH /enquiries`

### Enterprise, CMS & Reporting
- `GET/POST /organizations`, `GET/POST /regions`, `GET/POST /branches`, `GET/POST /users`
- `GET /roles`, `PUT /roles/:id/permissions`
- `GET /reports/dashboard`
- `GET /cms/public`, `GET/PUT /cms/sections`, `GET/POST/PATCH /banners`, `GET/POST/PATCH /testimonials`
- `POST /uploads/image` (Cloudinary multipart upload)
