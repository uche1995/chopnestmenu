# Chopnest implementation checklist

This checklist follows the acceptance gates in `PROJECT_SPEC.md` §14. A gate is complete only after its acceptance checks have run successfully. The configured Neon database accepted the migration and insert-only seed; the isolated BYTEA/rollback smoke check remains guarded until a database explicitly named for test/dev is configured. Never point smoke tests at production.

## Gate 1 — Foundation

- [x] Initialize the standard standalone Next.js App Router structure manually using TypeScript, Tailwind and ESLint; preserve all requirements files.
- [x] Pin compatible dependencies and generate the npm lockfile: Drizzle, node-postgres, Auth.js credentials, bcrypt, Zod, Zustand, Sharp, Lucide and shadcn/ui primitives. Auth.js was updated to a Next 16-compatible beta.
- [x] Add `.gitignore`, `.env.example`, safe server-side database configuration and setup/deployment documentation. No credentials are present.
- [x] Configure Drizzle ORM, a Neon-compatible node-postgres connection and version-controlled explicit SQL migrations; migrations are not run on web startup.
- [x] Establish PostgreSQL tables for users, BYTEA media, sections, hierarchical categories, items, reusable add-on groups/options/assignments/exclusions, packaging/rules, settings/hours, orders/snapshots/idempotency, audits and durable rate limits.
- [x] Add UUID identities, stable unique seed keys, scoped slugs, FK/check constraints, integer-kobo bounds and lookup indexes in the baseline migration.
- [x] Implement CSV parsing and transactional insert-only idempotent seed for sections, categories, 147 menu listings and 3 packaging records; preserve NULL prices, review/draft flags, on-hold Fish, distinct names and administrator edits.
- [x] Seed the five exact inactive add-on group drafts and linked seed-key options; default settings contain no invented contacts and keep ordering disabled.
- [x] Verify migration and seed against the configured Neon database; rerun the insert-only seed successfully to confirm idempotency. Seed reported 147 menu rows, 3 packaging rows and 5 inactive add-on group drafts on both runs.
- [ ] Add isolated database smoke execution for BYTEA round-trip and transaction rollback. The smoke script safely refused the configured `neondb` name because it lacks an explicit test/dev marker; no smoke-table writes were made.
- [ ] Gate evidence: catalogue checks, TypeScript, lint, migration and seed pass. Production build has not completed; isolated BYTEA/rollback and browser checks remain outstanding.

## Gate 2 — Authentication and administration foundation

- [ ] Implement Auth.js credentials with bcrypt, JWT sessions, secure cookie settings, generic login errors and sign-out.
- [ ] Implement secure interactive `admin:create` provisioning; do not ship default credentials or public registration.
- [ ] Re-check active account and administrator role in every protected action, route handler and upload/preview operation.
- [ ] Build mobile-first protected admin shell and dashboard with useful empty/configuration states.
- [ ] Implement section/category/item CRUD, hierarchy integrity, safe archive/restore, publication/availability/review state and audit records.
- [ ] Implement item search/filter/sort, responsive card workflows, CSV preview/import/export and explicit bulk actions.
- [ ] Add unit/integration checks for authorization, hierarchy, duplicate identities and seed-safe edits.
- [ ] Gate evidence: auth and direct unauthorized mutation checks; CRUD and CSV acceptance checks; TypeScript/lint/tests; mobile review at 320/375/390/430px.

## Gate 3 — Media

- [ ] Add authenticated, bounded upload endpoint with JPEG/PNG/WebP content validation and pixel limits.
- [ ] Process images with Sharp: orient, strip metadata, fit within 800×800 without upscaling, WebP quality/size optimization and hard 200 KB cap.
- [ ] Store only optimized bytes in PostgreSQL BYTEA; reference media from sections/categories/items/settings.
- [x] Store the supplied Chopnest brand logo as an optimized WebP BYTEA asset and reference it from restaurant settings; provide an idempotent `branding:logo` importer.
- [x] Render the restaurant logo from the shared public image endpoint on the public menu, administrator sign-in, dashboard and catalog administration screens, with a wordmark fallback.
- [x] Prepare one optimized WebP image seed asset for each of the 147 authoritative menu rows; seed by stable key in one transaction, preserving catalog prices, availability and review fields.
- [ ] Implement menu image replacement/removal, private preview, ETag/304 verification, correct cache policy and missing-image fallback.
- [ ] Select metadata only in ordinary menu queries; never expose image bytes in list payloads.
- [ ] Add safe unreferenced-image cleanup and tests for shared references.
- [ ] Gate evidence: upload validation/authorization, BYTEA persistence, cache/ETag and restart persistence against isolated database; type/lint/tests.

## Gate 4 — Public menu

- [ ] Build SEO-ready public layout, brand styling, contact/configuration-aware header, footer allergy notice and responsive section/category navigation.
- [ ] Query published, non-archived menu hierarchy dynamically; show available and listed unavailable items with correct disabled ordering state.
- [ ] Hide drafts, delisted items and inactive/archived ancestors; retain duplicate names with section/category context.
- [ ] Implement cross-section search, section links, empty/loading/error states, image fallback and accessible controls.
- [ ] Gate evidence: menu visibility/state matrix, search/navigation checks, customer mobile/keyboard review, type/lint/build.

## Gate 5 — Food Tray, add-ons, packaging and pricing

- [ ] Implement Zustand/localStorage tray with hydration safety, stale-record reconciliation, bounded quantities and separate customization configurations.
- [ ] Implement customization sheet, add-on selection rules, quantity controls, required-selection blocking and persisted per-item instructions.
- [ ] Resolve inherited section/category/item groups, deduplicate, apply exclusions/item overrides and live linked-item price/availability.
- [ ] Implement packaging selection/rules, optional/required and per-order/per-portion calculation without duplicate charges.
- [ ] Keep all calculations in integer kobo and validate shared pricing functions against edge cases and the specified example.
- [ ] Build accessible mobile tray/drawer/checkout summary; do not persist customer contact or address data locally.
- [ ] Gate evidence: unit tests for pricing/selection/inheritance; tray refresh/reconciliation and 320px checks; type/lint.

## Gate 6 — Checkout, orders and WhatsApp handoff

- [x] Add a direct Food Tray → WhatsApp conversation handoff. The prefilled message lists every tray item, quantity, section, unit/line price, special instructions and subtotal, and asks staff to confirm availability and collect remaining order details in chat.
- [x] Validate checkout with Zod and authoritative transactional database reads: ordering toggle, enabled order type, product state/current price, required packaging and delivery rules. If an active add-on group is assigned, checkout safely blocks until tray customization exists.
- [x] Return structured stale-price changes requiring explicit price confirmation; never trust client totals.
- [x] Create transactional order/item/packaging snapshots, unique reference and idempotency key bound to request payload; return the existing order on identical retry and reject conflicting reuse.
- [x] Generate structured WhatsApp message, validate the configured international digits-only number, and provide encoded `wa.me` plus copy fallback for long messages.
- [x] Clearly state that the customer must tap Send in WhatsApp; retain the tray while the staff handles follow-up in the conversation.
- [ ] Implement mobile order list/detail, search, snapshots and valid manual status transitions; never call handoffs sales.
- [x] Add message/URL/unknown-fee unit coverage, including the ₦17,400 known-subtotal fixture; tests never send a WhatsApp message.
- [ ] Gate evidence still needed: connect the transactional order snapshot action to direct handoff if the owner wants website-side order records; isolated non-production DB checks; add-on selection UI; browser/mobile acceptance and complete order management.

## Gate 7 — Settings, security and release

- [ ] Implement restaurant/contact/hours/order-type/delivery/packaging/branding/announcement/closure settings and global ordering pause.
- [ ] Add durable Neon-backed rate limits, request/upload bounds, CSRF/origin controls, retention policy, safe audit data and secrets review.
- [ ] Complete admin account/password change, disabled-account behavior and documented reset limitations.
- [ ] Add metadata, Open Graph, favicon, robots/noindex for admin, verified-only structured data, cache invalidation and error recovery.
- [ ] Complete mobile admin acceptance at 320/375/390/430px for every workflow in `PROJECT_SPEC.md` §14.
- [ ] Run lint, typecheck, unit/integration/e2e and production build; run DB/browser checks only with isolated configured services.
- [ ] Document setup, migrations, seed, admin provisioning, backups, deployment/runtime/image request limits, configuration requirements and operations runbook.
- [ ] Gate evidence: all acceptance results, known limits and owner-supplied configuration; do not claim production readiness while any criterion is unverified.

## Repository inspection and current execution log

- Initial inspection: repository contained only `AGENTS.md`, `PROJECT_SPEC.md`, `menu-seed.csv`, `IMPLEMENTATION_PLAN.md` and `CODEX_START.md`; there was no app scaffold, manifest, lockfile or installed `node_modules`.
- Runtime observed: Node.js v26.14.0, npm 12.2.0. No `.env` or `.env.local` found.
- Git metadata directory exists but is not a usable initialized Git repository (`git status` reports “not a git repository”).
- Neon URL and Auth secret are configured locally. Owner provided WhatsApp number `2347025352494`, but it is not yet saved in restaurant settings. Ordering remains disabled until an administrator explicitly saves the number, enables order types and turns on online ordering. Database-dependent checkout checks require a dedicated non-production database URL.
- Source implemented so far: Next.js root/layout, dynamic published menu/search/category navigation, basic persisted and reconciled Food Tray, integer pricing utility, Auth.js credentials foundation and protected dashboard/menu/section/category pages, item edit/review/availability/archive/restore, section/category create/rename/publication/archive/restore, audit writes, Sharp upload and BYTEA image delivery routes, Drizzle/PostgreSQL schema and baseline migration, interactive admin provisioner, CSV seed, catalogue/pricing/publication-policy tests and local/deploy docs. Gates 2–7 remain incomplete.
- `npm test`: PASS after the latest taxonomy changes; catalogue, pricing and menu-policy suites cover the authoritative row counts and states, integer-kobo fixture totals, pending/review publication rules, unknown delivery fee, per-portion packaging and invalid money inputs.
- `npm install`: PASS; generated `package-lock.json`, installed 448 packages. npm reported 8 vulnerabilities (4 moderate, 4 high); `npm audit` could not retrieve advisory details due registry DNS `EAI_AGAIN`.
- Follow-up install report from the owner: `npm i` rejected `next-auth@5.0.0-beta.29` because its peer range excludes Next 16. Updated the pin to `5.0.0-beta.32`, then resolved and installed the dependency tree and generated the lockfile.
- Initial retry with the compatible pin stalled, but the subsequent npm install completed. Four approved package setup scripts were rebuilt successfully with elevated execution permission.
- Registry-backed `create-next-app` could not run because its target directory contains authoritative files; the request to create in `/tmp` was rejected. A later normal `npm install` completed successfully.
- `npm run typecheck`: PASS after fixing public menu collection types and Zustand hydration typing.
- `npm run lint`: PASS after switching to Next 16's flat ESLint config and correcting internal navigation links.
- WhatsApp Food Tray implementation: added server-validated transactional checkout, structured order message, manually activated `wa.me` link and copy fallback, settings page, and unit tests. The provided business number is prefilled in Admin → Settings when no saved number exists; ordering flags remain off until an admin opts in.
- Follow-up UX change: the tray now opens WhatsApp directly with all tray lines prefilled so staff can collect order details in the conversation. No customer details form is shown before WhatsApp.
- Latest verification after WhatsApp changes: `npm run typecheck` PASS; `npm run lint` PASS; `npm test` PASS (5 files, 5 pass, 0 fail). `npm run build` did not complete: Next printed the initial optimized-build line and then no output for over two minutes; the run was interrupted. No database integration was run because this checkout work must be tested on an isolated non-production database, and no separate test URL is identified here.
- Remaining for checkout acceptance: save settings from the authenticated admin page, enable approved order types and global online ordering, run the isolated database transaction/idempotency/staleness checks, and exercise the mobile/browser WhatsApp handoff without sending a live order. Required add-on customization and full order administration are still unfinished.
- `npm test`: PASS, catalogue and pricing suites.
- `npm run build`: started after switching Montserrat to locally bundled Fontsource files, but no completion result was returned before the process was stopped; build acceptance remains unverified.
- A follow-up `npm run build -- --webpack` reported that another Next build was still running. The prior build left a `.next` lock; it was not removed because the owner's development server may be using `.next` concurrently.
- `npm run dev`: owner confirmed the app now starts locally. Our sandbox could not bind `0.0.0.0:3000` (`EPERM`); approval to retry on `127.0.0.1:3000` was rejected.
- Database: a read-only initial probe found `neondb` with 0 application tables. `npm run db:migrate` applied `0001_initial.sql`; `npm run db:seed` inserted 147 menu rows, 3 packaging rows and 5 inactive add-on group drafts. A second seed run returned the same success count, confirming insert-only idempotency. BYTEA/rollback smoke was not run: its safety guard requires `_test` or `_dev` in the database name and refused `neondb` before connecting.
- Logo: `npm run branding:logo -- /home/uchelovesyou/Downloads/chopnest.jpeg` stored an optimized 760×541 WebP (27,166 bytes) in Neon `media_assets` and linked it through `restaurant_settings.logo_image_id`. The app now renders that asset on the public menu, administrator sign-in, dashboard, and menu/section/category admin pages. `npm run typecheck`, `npm run lint`, and all 3 test files pass after the change.
- Menu images: generated photorealistic illustrative assets for 126 distinct dish/drink names and reused identical content for repeated names, yielding 147 stable-key WebP files under `seed/menu-images/` (6,272,294 bytes total). `npm run db:seed-images -- seed/menu-images` stored/linked all 147 in Neon BYTEA in one transaction; a second run reported 147 again, confirming idempotency. All image files are Sharp-processed and capped at 200 KB. `tests/menu-images.test.mjs` checks every authoritative row has a valid WebP source under the size limit. Public menu notes that images are generated representations. `npm run typecheck`, `npm run lint`, and all 4 test files pass.
- Current partial scope: Gate 2 has credentials, active-role checks, protected mobile pages, create/edit/review/availability/archive/restore workflows and audit writes. Category moves/reordering, bulk/import/export, password change, rate limits and UI/browser acceptance remain incomplete. Gate 3 has a create-item uploader, Sharp/WebP processing and BYTEA delivery; replacement/removal/cleanup and live DB checks remain. Gate 4 has dynamic menu/search/filter/section/category navigation and image rendering. Gate 5 has tray storage/reconciliation and pricing tests but no add-on UI/inheritance, packaging UI/rules or checkout. Gate 6 and most of Gate 7 are not implemented.
- No database or browser acceptance criteria have been verified. Do not deploy or call this production-ready.
- `git status --short`: unavailable because the supplied `.git` directory is not an initialized repository.
- [ ] Gate 1 remains in progress; no gate is claimed complete until all required checks and acceptance criteria have evidence.
