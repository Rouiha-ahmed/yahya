# Glow

Full-stack Moroccan e-commerce application backed exclusively by PostgreSQL. It includes the storefront, Cash on Delivery checkout, products, hierarchical categories, customers, inventory, orders, analytics, RBAC, and an authenticated administration area.

## Prerequisites

- Node.js 24+
- pnpm 12+
- PostgreSQL 17 (Docker Compose is included for local development)

## Local setup

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm db:generate
pnpm db:deploy
pnpm db:seed
pnpm dev
```

Alternatively, run the database and application together with persistent development volumes:

```bash
docker compose --profile app up
```

Open `http://localhost:3000` for the storefront and `/login` for administration. The health endpoint is `GET /api/health`.

## Configuration

The `.env` file contains exactly four variables:

| Variable              | Purpose                                      |
| --------------------- | -------------------------------------------- |
| `DATABASE_URL`        | PostgreSQL connection string                 |
| `SEED_ADMIN_EMAIL`    | Administrator initialization email           |
| `SEED_ADMIN_PASSWORD` | Strong administrator initialization password |
| `SEED_ADMIN_NAME`     | Administrator display name                   |

Administrator passwords must contain at least 12 characters, uppercase and lowercase letters, and a number. Passwords shorter than 20 characters must also contain a special character. All passwords must fit within bcrypt's 72-byte input limit.

The application remains compatible with the optional NextAuth v4 variables `NEXTAUTH_SECRET` and `NEXTAUTH_URL`. On Railway, set a persistent random `NEXTAUTH_SECRET` of at least 32 characters and set `NEXTAUTH_URL` to the public HTTPS application URL. If `NEXTAUTH_SECRET` is absent, signing material is stored in `.secrets/auth-secret`; this file is securely created with restrictive permissions and must be kept on persistent storage. Trusted proxy request headers provide the URL fallback when `NEXTAUTH_URL` is absent.

## Images

Authenticated administrators upload JPG, PNG, WebP, or AVIF files through `/api/admin/uploads/images`. The server validates and decodes the image, strips unsafe embedded data by re-encoding it, generates a unique filename, and serves it publicly from `/api/media/[filename]`. The public route returns the correct content type, immutable caching headers, and `nosniff`; storefront images fall back to `/image-placeholder.svg` if media is missing.

On Railway, attach one persistent volume to the application service at `/data`. Railway automatically supplies `RAILWAY_VOLUME_MOUNT_PATH=/data`, and uploaded files are stored under `/data/uploads`. Do not add that variable manually. Volumes are available only at runtime, so uploads and media audits must not run as build or pre-deploy commands.

For local development, the fallback location is `.data/uploads`. Docker Compose persists it through the `atlas_uploads` volume mounted at `/app/.data`. Existing remote URLs and legacy `/uploads/products/...` or `/uploads/categories/...` records remain readable when their underlying files still exist, but files already lost from an ephemeral deployment must be uploaded again.

## Marketing pixels and consent

Authorized administrators manage Meta and TikTok Pixel IDs at `/admin/settings/analytics-pixels`. Multiple IDs can be stored per platform and activated independently. Only active public IDs reach the storefront; no tracking code or credentials are accepted.

The storefront loads the official Meta and TikTok browser SDKs only after the visitor accepts marketing cookies. Visitors can reopen “Confidentialité” at any time to withdraw consent. The integration tracks page views, product views, searches, additions to cart, checkout starts, and successful orders. Cash on Delivery orders generate `Purchase` only after PostgreSQL has accepted the order, without changing its unpaid status. Purchase IDs are retained in browser storage to suppress confirmation-page refresh duplicates.

Deploy the accompanying migration before starting the new application version:

```bash
pnpm db:deploy
```

Use Meta Pixel Helper and TikTok Pixel Helper with marketing consent accepted to inspect browser events. With consent refused, neither vendor SDK should appear in the network panel.

## Product order, deletion, and shipping cities

Administrators can use `/admin/products?mode=order` to save one global product order. The storefront uses that order by default on the homepage, catalog, category pages, and related-product sections; explicit newest and price sorting remain available. New and duplicated products are appended to the end of the order.

Product deletion is history-aware: products referenced by orders, inventory movements, stock reservations, variant histories, or reviews are archived and removed from the storefront. Only products with no historical dependency are permanently deleted, and uploaded media is removed only when no other record references it. Shipping cities can be edited, activated, deactivated, and deleted from `/admin/shipping`; a city used by an existing order is archived instead of being removed.

## Quality commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

E2E tests require a migrated, seeded PostgreSQL database. Install Chromium once with `pnpm exec playwright install chromium`.

Unit tests never use `DATABASE_URL`. Database integration tests are skipped unless an isolated, disposable PostgreSQL database is explicitly supplied as `TEST_DATABASE_URL`; the test setup replaces `DATABASE_URL` with that value. Never point `TEST_DATABASE_URL` at production.

## Database workflow

```bash
pnpm db:migrate
pnpm db:deploy
pnpm db:seed
pnpm db:seed:admin
pnpm db:studio
```

Database migrations are forward-only. The integration-removal migration drops only retired integration queue tables and does not alter products, orders, customers, inventory, users, sessions, or administrator credentials.

`pnpm db:seed` is development-only. Its administrator routine still refuses to run under `NODE_ENV=production`, and the full development seed also contains catalog and store demo data. Never run it as a production deployment command.

## Railway administrator initialization

Configure `DATABASE_URL`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_ADMIN_NAME` in Railway. `NEXTAUTH_SECRET` and `NEXTAUTH_URL` are supported and recommended there for stable sessions and a canonical HTTPS origin.

Use this temporary Railway Pre-Deploy Command exactly once to apply migrations and initialize the first administrator:

```bash
pnpm db:deploy && pnpm db:seed:admin
```

The administrator command is idempotent. It creates only authorization records and one active `SUPER_ADMIN`; it never creates catalog, order, customer, store, or shipping data. If the email already belongs to a `SUPER_ADMIN`, the command leaves the account and password unchanged. If it belongs to a different user, the command fails instead of promoting that account.

After successful initialization, replace the Railway Pre-Deploy Command with:

```bash
pnpm db:deploy
```

If an existing `SUPER_ADMIN` password is lost, change `SEED_ADMIN_PASSWORD` to the new strong value in Railway and run this separate, explicit one-off command. The confirmation argument prevents the reset script from being invoked accidentally:

```bash
pnpm db:admin:reset-password -- --confirm-email="$SEED_ADMIN_EMAIL"
```

The reset command only updates the password of an active account that already has `SUPER_ADMIN`. It does not create, promote, or reactivate an account. Remove the one-off command after it succeeds.

## Main routes

- Storefront: `/`, `/products`, `/products/[slug]`, `/cart`, `/checkout`, `/track-order`
- Admin: `/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/customers`, `/admin/inventory`
- Configuration: `/admin/settings`, `/admin/settings/analytics-pixels`, `/admin/store-design`, `/admin/shipping`

## Deployment

1. Provision PostgreSQL with backups and TLS.
2. Supply the four required variables at runtime and, on Railway, the optional NextAuth variables described above.
3. On Railway, attach the application volume at `/data`. For other containers, persist `.data`; also persist `.secrets` when `NEXTAUTH_SECRET` is not configured.
4. Run `pnpm install --frozen-lockfile`, `pnpm db:generate`, `pnpm build`, and `pnpm db:deploy`.
5. Run `pnpm start` behind a trusted HTTPS reverse proxy and preserve forwarded host/protocol headers.
6. Monitor `/api/health`, application logs, disk capacity, and database health.

Do not run the development seed in production. Use `pnpm db:seed:admin` only for controlled administrator initialization.
