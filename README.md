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

| Variable              | Purpose                                                     |
| --------------------- | ----------------------------------------------------------- |
| `DATABASE_URL`        | PostgreSQL connection string                                |
| `SEED_ADMIN_EMAIL`    | Initial development administrator email                     |
| `SEED_ADMIN_PASSWORD` | Initial development administrator password (12+ characters) |
| `SEED_ADMIN_NAME`     | Initial development administrator display name              |

Authentication signing material is stored in `.secrets/auth-secret`. On first startup the server securely creates this file with restrictive permissions; it is reused on every restart and is excluded from Git. Preserve this file across deployments. Request URLs are derived from incoming requests, so no canonical URL variable is required.

## Images

Authenticated administrators upload JPG, PNG, WebP, or AVIF files through `/api/admin/uploads/images`. Files are stored under `public/uploads`, which is excluded from Git. Existing remote image URLs remain readable, so changing storage does not invalidate product or category records.

Both `.secrets` and `public/uploads` require persistent storage in production. Back them up with PostgreSQL. When containerizing the application, mount persistent volumes at `/app/.secrets` and `/app/public/uploads`.

## Quality commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

E2E tests require a migrated, seeded PostgreSQL database. Install Chromium once with `pnpm exec playwright install chromium`.

## Database workflow

```bash
pnpm db:migrate
pnpm db:deploy
pnpm db:seed
pnpm db:studio
```

Database migrations are forward-only. The integration-removal migration drops only retired integration queue tables and does not alter products, orders, customers, inventory, users, sessions, or administrator credentials.

## Main routes

- Storefront: `/`, `/products`, `/products/[slug]`, `/cart`, `/checkout`, `/track-order`
- Admin: `/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/customers`, `/admin/inventory`
- Configuration: `/admin/settings`, `/admin/store-design`, `/admin/shipping`

## Deployment

1. Provision PostgreSQL with backups and TLS.
2. Supply the four `.env` variables at runtime.
3. Mount persistent storage for `.secrets` and `public/uploads`.
4. Run `pnpm install --frozen-lockfile`, `pnpm db:generate`, `pnpm build`, and `pnpm db:deploy`.
5. Run `pnpm start` behind a trusted HTTPS reverse proxy and preserve forwarded host/protocol headers.
6. Monitor `/api/health`, application logs, disk capacity, and database health.

Do not run the development seed in production.
