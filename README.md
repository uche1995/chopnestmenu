# Chopnest

Standalone Next.js App Router digital menu and WhatsApp order handoff for Chopnest Restaurant & Bakery. The application uses Neon PostgreSQL as its only persistent business store; optimized menu images are stored as PostgreSQL `BYTEA`.

## Requirements

- Node.js 20.9 or newer and npm
- A dedicated Neon PostgreSQL database for local development or testing
- `DATABASE_URL`, `AUTH_SECRET` and `APP_URL` configured in `.env.local` or the deployment host's secret manager
- A real international WhatsApp phone number and approved restaurant settings before enabling checkout

No production credentials are included in the repository. The seed does not add contact details, descriptions, opening hours, or inferred item prices. The owner-requested representative menu images are generated illustrations, not photographs of actual Chopnest plates.

## Local setup

1. Install the pinned dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set the three required variables. Generate an Auth secret with a secure random generator; do not commit `.env.local`.
3. Run `npm run db:migrate`, `npm run db:seed`, then `npm run db:seed-images -- seed/menu-images` against the intended Neon database.
4. Create the first administrator with `npm run admin:create`; the script prompts interactively and never accepts a password as a command-line argument.
5. Start the development server with `npm run dev`.

Migrations and seed are explicit operator commands. They never run when the website starts. Never point them at a production database without an approved backup and deployment change process.

Run `npm run db:smoke` only with a dedicated development/test database whose database name includes `_test`, `_dev`, `-test` or `-dev`; the script refuses production mode and uses a temporary table to check BYTEA and transaction rollback behavior without leaving test rows behind.

## Database and catalogue

The initial migration is `src/db/migrations/0001_initial.sql`. It establishes UUID identities, integer kobo constraints, historical order snapshot tables, BYTEA media, role and rate-limit storage. Seed identities are stable and inserts are conflict-safe: re-running seed does not overwrite edited catalogue values. Four prices remain NULL. The three packaging records are separate from the 147 food/drink entries. Add-on drafts start inactive. `seed/menu-images/` contains a WebP source for each catalogue row; the idempotent Sharp importer links each image by stable `seed_key` and stores the optimized bytes in PostgreSQL BYTEA.

Use Neon backups/branching for recovery and isolated integration testing. Keep database credentials server-side and use a least-privilege application role. The database integration checks cannot be reported as passing until run against a dedicated test database.

`POST /api/uploads` accepts an authenticated administrator's JPEG, PNG or WebP image up to 5 MB, processes it to WebP with Sharp and stores the bytes in `media_assets`. `GET /api/images/[id]` serves only those database bytes with an ETag and cache policy; private visibility requires an active administrator session. Hosting body-size limits must be checked because the platform may cap requests below 5 MB.

## Deployment notes

Deploy to a Node-compatible Next.js host. Provide the same environment variables through its secret manager, apply reviewed migrations as a release step, seed only when intended, and provision the administrator interactively through a secure operator environment. Confirm request body limits before accepting image uploads (original image limit is 5 MB); the host must allow the application to receive that body. Image delivery uses application routes and PostgreSQL, not a separate media provider.

Before accepting orders, configure the official WhatsApp number, enabled order types, restaurant identity and owner-approved delivery/packaging policy. WhatsApp handoff opens a prefilled message for the customer to send; it is not proof of delivery or sale.

## Current implementation status

See `IMPLEMENTATION_PLAN.md` for gate status and actual check evidence, and `DECISIONS.md` for architecture decisions and blockers. This repository is under active implementation and is not yet production-ready.
