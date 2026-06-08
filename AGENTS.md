# AGENTS.md

## Project Goal

Build a single-merchant B2C storefront for one company or brand to sell physical products, digital products, and service products globally.

This is not a marketplace. There are no seller onboarding flows, platform commissions, multi-seller payouts, or Stripe Connect assumptions.

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- next-intl
- Prisma with MySQL
- Auth.js / NextAuth
- Stripe Checkout and PayPal
- Nodemailer with Gmail App Password
- PM2 behind Nginx

## Prohibited

- Do not commit real secrets.
- Do not commit `.env.production`.
- Do not use PostgreSQL.
- Do not use PHP to develop the storefront.
- Do not hard-code payment logic as Stripe-only.
- Do not expose virtual product private file paths.
- Do not implement the complete store in one pass.
- Do not add marketplace, seller onboarding, platform commission, or multi-seller payout features.
- Do not default MVP deployment to Docker.

## Database Rules

- Use Prisma with MySQL.
- Store money as cents in `BigInt` fields.
- Use Prisma `Json` for structured metadata.
- Use `utf8mb4` database charset and collation at the MySQL database level.
- Treat timestamps as UTC.
- Keep schema changes focused and migration-friendly.
- Preserve unique constraints for `users.email`, `products.slug`, `categories.slug`, and `product_variants.sku`.

## Environment Variables

- Use `.env.example` for placeholders only.
- Real environment variables belong in local `.env`, protected server configuration, or the process manager environment.
- Never write real database passwords, OAuth secrets, payment keys, webhook secrets, or Gmail App Passwords into committed files.
- Keep file storage paths configurable with `UPLOAD_BASE_DIR`, `PRODUCT_IMAGE_DIR`, `DIGITAL_FILE_DIR`, and `TEMP_UPLOAD_DIR`.

## Code Style

- Prefer TypeScript and strict types.
- Follow existing App Router and component conventions.
- Keep UI components small and accessible.
- Use shadcn/ui structure for reusable controls.
- Keep admin UI Chinese by default.
- Keep storefront copy localized through next-intl messages.
- Add comments only when they clarify non-obvious behavior.

## Test And Build Commands

```bash
pnpm install
pnpm prisma generate
pnpm prisma migrate dev --name init
pnpm build
pnpm start
```

Run `pnpm build` before handing off production-impacting changes.

## Deployment Conventions

- VPS code path: `/opt/b2c-store`
- Local file path: `/var/lib/b2c-store`
- Next.js binds to `127.0.0.1:3000`.
- Nginx reverse proxies the public domain to `http://127.0.0.1:3000`.
- PM2 starts the app with `pnpm start`.
- Do not expose `/var/lib/b2c-store/private/digital-files`.

## Task Splitting

- Implement in phases.
- Keep each phase narrow enough to review.
- Prefer schema, migration, API, UI, and deployment changes as separate steps when risk grows.
- Do not mix payment, auth, product CRUD, checkout, and digital delivery into one broad change.
- Update README and environment examples when adding operational requirements.
