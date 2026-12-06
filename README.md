# Maison Aurelia — Luxury International E-Commerce Platform

A full-stack luxury e-commerce platform built on **React 19**, **Tailwind CSS v4**, **Express**, **Cloud SQL (PostgreSQL) with Drizzle ORM**, **Firebase Authentication**, **Chart.js**, and **Razorpay HMAC-SHA256 Server-Verified Payments**.

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS v4 + Motion + Chart.js
- **Backend**: Express REST API (`server.ts`, `src/server/routes/*`) with Zod input validation, rate limiting, Multer image uploads (`public/uploads`), and dynamic `/sitemap.xml` & `/robots.txt`
- **Database**: Cloud SQL for PostgreSQL managed via Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`, `src/db/seed.ts`) across 21 relational tables
- **Authentication & RBAC**: Google Sign-In via Firebase Authentication, verified server-side with `firebase-admin`, with role-based administrator protection on `/api/admin/*`

## Environment Variables

Configure optional secrets in `.env` or AI Studio Secrets (Cloud SQL `SQL_*` runtime variables are injected automatically by the platform):

- `RAZORPAY_KEY_ID` — Razorpay Key ID (optional; defaults to HMAC-verified sandbox mode)
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret for server-side signature verification
- `RAZORPAY_WEBHOOK_SECRET` — Secret for validating `/api/webhooks/razorpay` webhook deliveries
- `ADMIN_EMAILS` — Comma-separated list of additional administrator Google account emails

## Sample Seed Data

On first storefront load, PostgreSQL is automatically seeded with:
- 5 primary categories, 3 subcategories, 5 luxury partner brands, and 12 curated products with variants & gallery photography
- Active privilege coupons: `AURELIA15` (15% off $250+), `WELCOME50` ($50 off $200+), `COLLECTOR20` (20% off $1,000+)
- Historical orders for live analytics and order tracking (try `MA-2026-1005` with `liam.vance@example.com`)

## Commands

```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run lint     # TypeScript type check
npm run build    # Production Vite bundle
npm start        # Production Express server
```
