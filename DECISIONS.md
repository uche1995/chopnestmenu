# Architecture decisions

Record date: 2026-12-12 (Africa/Lagos)

## Binding constraints

- The supplied `PROJECT_SPEC.md`, `AGENTS.md` and `menu-seed.csv` are the product and technology contract. Use standalone Next.js App Router, TypeScript, Tailwind, shadcn/ui, Neon PostgreSQL, Drizzle, Auth.js credentials, bcrypt, Zod, Zustand, Sharp, PostgreSQL BYTEA and WhatsApp `wa.me` handoff.
- No alternative framework, datastore, identity provider, external image store, mock production data or old-site lookup is permitted.
- The owner confirmed the Neon database is configured. `0001_initial.sql` and the catalogue seed have been applied there. The isolated BYTEA/transaction smoke script still refuses the configured database name `neondb` because it lacks an explicit `_test`/`_dev` marker; do not bypass that guard.

## Repository and dependency state

- The repository began as a requirements-only directory with no package manifest, lockfile, scaffold or installed dependencies. Node.js v26.14.0 and npm 12.2.0 are available; current Next.js docs require Node 20.9+.
- The `.git` directory is present but uninitialized/unusable (`git status` reports that this is not a git repository); do not reset or replace it as part of app setup.
- No `.env`/`.env.local` was present at initial inspection. The owner later configured Neon; a random local `AUTH_SECRET` was generated into the gitignored `.env.local`. `APP_URL` and a real WhatsApp international number in restaurant settings are still required before deployment/ordering.
- Current Next.js guidance and npm's latest tag observed during research support targeting Next.js 16.5.1 and React 19.3.1. These packages are installed and locked; TypeScript and lint pass. Build and DB verification remain pending.
- The first dependency attempt exposed that `next-auth@5.0.0-beta.29` peers only with Next 14/15. Updated the pin to `5.0.0-beta.32`, whose current package manifest peers with Next 16 and React 19; do not bypass npm's peer checks.
- Montserrat is bundled from the pinned `@fontsource/montserrat` package so production builds do not require fetching fonts from Google at build time.
- Auth.js credentials guidance confirms this provider does not persist credential users itself; account lookup and password hashing use Neon, with a JWT session and per-operation active-role lookup.
- Official implementation references reviewed: [Next.js App Router](https://nextjs.org/docs/app), [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16), [Auth.js Credentials provider](https://authjs.dev/getting-started/authentication/credentials), [Auth.js session strategies](https://authjs.dev/concepts/session-strategies), and [Drizzle with node-postgres](https://orm.drizzle.team/docs/get-started-postgresql).

## Schema and persistence decisions

- Store prices as bounded integer kobo (`priceMinorUnits`) and preserve unknown prices as SQL `NULL`; never convert unknown to zero.
- Use UUID primary keys plus stable unique seed keys for catalog and packaging rows. Seed uses insert-on-conflict-do-nothing semantics so reruns cannot overwrite admin changes.
- Represent section/category hierarchy as records with scoped slugs, explicit parent section and optional parent category; enforce integrity in both database constraints and domain validation.
- Keep packaging separate from menu items. Keep media bytes in a dedicated `media_assets` table as BYTEA and exclude bytes from normal list queries.
- Use order rows and child snapshots for historical names, hierarchy labels and prices; retain nullable links where an item can later be archived. Bind idempotency keys to a canonical request digest.
- Use Auth.js JWT sessions because credentials auth does not use database sessions; query the current account and role on every protected server operation.
- Keep ordering disabled and business contact/configuration unset in initial settings until owner values are supplied; do not fabricate production identity or hours.
- The five add-on groups explicitly listed in §6 (not eight) and their linked options are drafts and inactive. Do not create automatic item assignments or activate options without management approval.

## Catalogue interpretation

- `menu-seed.csv` is the machine-readable source. Preserve its four null prices, `is_listed`, `is_available`, review flag, note and ordering columns as supplied.
- Preserve duplicate product names under distinct section/category identities using independent stable keys.
- On the owner's request, create photorealistic representative AI-generated images for every menu row. These are illustrative, may not match Chopnest's actual plating or branded packaging, and the public menu labels them as generated representations. Keep source WebP files in `seed/menu-images/` for repeatable image seeding; runtime image bytes are stored only in Neon PostgreSQL BYTEA. Repeated product names reuse the same image content while retaining separate item/image references.
- The catalogue does not specify descriptions, allergens, alcohol classification or serving-size equivalence. These remain empty/unconfirmed until management supplies values.
- Packaging entries are not menu items. Fish in Hot Plate is listed but unavailable; review-marked entries remain unpublished and unavailable.

## Open implementation dependencies

- Install compatible packages and generate a lockfile; verify Neon-compatible node-postgres interactive transaction and BYTEA behavior.
- Owner must supply a dedicated non-production Neon URL before migrations, seeding or DB integration tests can be verified.
- Owner must supply a strong Auth secret, public app URL, authorized admin provisioning details interactively, actual WhatsApp number and approved business settings before live checkout can be enabled.
- Hosting request-body limits must be measured/documented before promising 5 MB image uploads.
