# B2C Store

B2C Store is a single-merchant independent storefront for selling physical products, digital products, and service products to global consumers. It is not a C2C marketplace, not a multi-seller platform, and does not use Stripe Connect.

## Tech Stack

- Next.js App Router with TypeScript
- Tailwind CSS and shadcn/ui structure
- next-intl for storefront locale routing
- Prisma with MySQL
- Auth.js / NextAuth reserved for authentication
- Stripe Checkout and PayPal reserved for payments
- Nodemailer with Gmail App Password reserved for transactional email
- PM2 and Nginx for VPS deployment

## Local Development

```bash
pnpm install
cp .env.example .env
pnpm prisma generate
pnpm dev
```

The storefront locale routes are `/zh`, `/en`, `/es`, `/fr`, `/ru`, and `/ar`. Arabic routes render with an RTL container reserved for right-to-left layout work.

## VPS Environment

Target VPS:

- Ubuntu 24.04.4 LTS on ARM64 / aarch64
- Nginx 1.24.0
- MySQL 8.0.45
- Node.js v24.16.0
- npm v11.13.0
- pnpm v11.5.2
- PM2 v7.0.1
- Code directory: `/opt/b2c-store`
- Local file directory: `/var/lib/b2c-store`

This project does not use PHP for storefront development, does not require PostgreSQL, and does not use Docker for the MVP by default.

## MySQL Configuration

Create the database and user on the VPS before migration:

```sql
CREATE DATABASE b2c_store CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'b2c_user'@'127.0.0.1' IDENTIFIED BY 'replace_password';
GRANT ALL PRIVILEGES ON b2c_store.* TO 'b2c_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Set `DATABASE_URL` in `.env`:

```env
DATABASE_URL=mysql://b2c_user:replace_password@127.0.0.1:3306/b2c_store
```

Never commit real database passwords.

## Prisma Commands

```bash
pnpm prisma generate
pnpm prisma migrate dev --name init
pnpm prisma migrate deploy
pnpm prisma:seed
```

The first-phase schema includes users, auth accounts, email verification tokens, system settings, categories, category translations, products, product translations, product variants, and product images. Money is stored as cents in `BigInt` fields.

For production, apply committed migrations and then seed defaults:

```bash
pnpm prisma migrate deploy
pnpm prisma:seed
```

Seed can be run repeatedly. It upserts default `system_settings` and creates or updates the first `super_admin` only when `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are configured.

## Build And Start

```bash
pnpm build
pnpm start
```

`pnpm start` binds the app to `127.0.0.1:3000`, intended to sit behind Nginx.

## PM2

Use the included `ecosystem.config.js` on the VPS:

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 status
```

Production environment variables should be loaded from the deployment environment or a protected `.env` file on the server. Do not commit `.env.production`.

## Nginx Reverse Proxy

Use `deploy/nginx/b2c-store.example.conf` as a reference. It proxies traffic to `http://127.0.0.1:3000`, sets `client_max_body_size 600m`, forwards `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, and explicitly forwards `CF-IPCountry`.

The Nginx example denies private paths and must not expose `/var/lib/b2c-store/private/digital-files`.

## Environment Variables

Copy `.env.example` to `.env` locally or create protected server environment variables on the VPS. Replace placeholders for:

- `NEXTAUTH_SECRET`
- `DATABASE_URL`
- Google OAuth credentials
- Gmail App Password mail settings
- Stripe keys and webhook secret
- PayPal credentials and webhook ID
- local storage paths under `/var/lib/b2c-store`
- seed administrator placeholders: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`

## Local File Directories

Reserved paths:

- `UPLOAD_BASE_DIR=/var/lib/b2c-store`
- `PRODUCT_IMAGE_DIR=/var/lib/b2c-store/uploads/products/images`
- `DIGITAL_FILE_DIR=/var/lib/b2c-store/private/digital-files`
- `TEMP_UPLOAD_DIR=/var/lib/b2c-store/temp/uploads`

Digital files must remain private and must never be served directly by Nginx.

## Implemented In Phase One

- Next.js App Router project skeleton
- Tailwind CSS and shadcn/ui base files
- next-intl locale route skeleton
- Arabic RTL container reservation
- Prisma MySQL datasource and first-phase models
- Auth.js / NextAuth route placeholder
- Stripe, PayPal, and mail config placeholders
- Basic storefront pages
- Basic Chinese admin placeholder pages
- PM2 and Nginx example configuration

## Not Implemented Yet

- Product CRUD
- Category CRUD
- Cart persistence
- Checkout and payment execution
- Order models and order history
- User registration, login, sessions, and email verification
- Upload handling and protected digital delivery
- Admin permissions and dashboards
- Deployment automation scripts

## Later Phase Plan

1. Add Prisma migrations and seed data.
2. Implement Auth.js with Prisma adapter, Google login, credentials login, and email verification.
3. Build admin product/category CRUD.
4. Add cart and checkout models.
5. Implement Stripe Checkout and PayPal payment flows without making the system Stripe-only.
6. Add order history and digital delivery with protected file access.
7. Add upload validation, storage limits, and cleanup jobs.
8. Add production deployment automation.

## Deployment Script Plan

These scripts are planned but intentionally not implemented in phase one:

- `scripts/deploy.sh`: first deploy to `/opt/b2c-store`
- `scripts/update.sh`: pull, install, migrate, build, and reload PM2
- `scripts/backup.sh`: back up MySQL data and local file storage
- `scripts/uninstall.sh`: remove app files only after explicit operator confirmation
