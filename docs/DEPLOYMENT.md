# Deployment Guide

## 1. MongoDB Atlas
1. Create an M10+ (or M0 dev) cluster on MongoDB Atlas.
2. Enable IP allowlist for your backend host and create a least-privilege database user.
3. Run `pnpm --filter @holstein/api seed` once against the target database to populate roles, permissions, and initial CMS/catalog records.

## 2. Express Backend (`apps/api`)
- Deploy on Railway, Render, AWS ECS, or a Node 20+ VM behind Nginx/Cloudflare.
- Build command: `pnpm --filter "./packages/*" build && pnpm --filter @holstein/api build`
- Start command: `node apps/api/dist/server.js`
- Verify `GET /api/v1/health` returns `database: "connected"`.

## 3. Website (`apps/website`) & Admin (`apps/admin`)
- Both Next.js apps can deploy independently on Vercel or Node containers.
- `apps/admin` is configured with `basePath: '/admin'`.
- If serving both behind a single domain (e.g., `holstein.in` and `holstein.in/admin`), configure reverse-proxy path routing so `/admin/*` forwards to `apps/admin` and all other routes forward to `apps/website`.
- Ensure `NEXT_PUBLIC_API_BASE_URL` points to your deployed `apps/api` `/api/v1` endpoint.
