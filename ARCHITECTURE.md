# Glow Architecture

Glow is a Next.js modular monolith. PostgreSQL is the sole system of record for storefront, administration, authentication identities, products, categories, customers, orders, inventory, and settings.

## Runtime boundaries

| Boundary               | Responsibility                                       |
| ---------------------- | ---------------------------------------------------- |
| `src/app/(storefront)` | Public shopping experience                           |
| `src/app/(auth)`       | Administrator sign-in                                |
| `src/app/admin`        | Authenticated operations UI                          |
| `src/app/api`          | Auth, checkout, health, tracking, and image uploads  |
| `src/features`         | Feature services, actions, and queries               |
| `src/server`           | PostgreSQL, authentication, RBAC, and audit concerns |

Server actions and route handlers validate input, authorize the actor, apply business rules, and use Prisma transactions for related writes. PostgreSQL stores money as integer MAD centimes and timestamps in UTC.

## Security and persistent state

- Credentials use bcrypt and Auth.js JWT sessions.
- Session signing and login-rate-limit hashing share one persistent secret in `.secrets/auth-secret`.
- Admin pages are protected at the layout boundary; mutations perform permission checks again.
- Image uploads are authenticated, type/size checked, and written with generated filenames under `public/uploads`.
- `.secrets` and `public/uploads` are persistent deployment volumes and are excluded from Git.
- Existing external image URLs remain displayable through standard browser image loading.

## Deployment topology

Run one or more Next.js Node processes against PostgreSQL. All web replicas must share the same authentication secret and media storage. A reverse proxy should terminate HTTPS and preserve trusted forwarded host and protocol headers.
