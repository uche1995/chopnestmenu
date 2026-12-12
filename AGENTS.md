# Chopnest repository instructions for Codex

Read `PROJECT_SPEC.md` and `menu-seed.csv` in full before implementing. They are the product contract and seed catalogue. Read `IMPLEMENTATION_PLAN.md` for gate order and update it as work progresses.

- Mandatory stack: standalone Next.js App Router / TypeScript / Tailwind / shadcn/ui / Neon PostgreSQL / Drizzle / Auth.js credentials / bcrypt / Zod / Zustand / Sharp / BYTEA / wa.me. No TanStack Start, Vite, Supabase, Firebase, external image storage, separate backend or mandatory Lovable services.
- Never access the old Chopnest website; use the supplied catalogue and preserve pending/review states, menu distinctions and stable seed keys. Do not invent prices/descriptions. Never overwrite admin edits on reseed.
- All persistent business data and optimized binary images reside in Neon. Server-only DB access, no secrets in client or git, no mock production fallback. Use Node runtime and transactional driver. Never make destructive database changes or run production tests without explicit authorization.
- Every protected server action/route checks admin identity and active role; every checkout verifies DB prices, availability, eligibility, rules and totals. Integer kobo. Transactional, idempotent order handoff. Never claim wa.me sends or confirms an order.
- Both public and admin are mobile-first. Every essential admin action works at 320px; no desktop-only table workflow. Images are separately served, optimized and cached appropriately.
- Inspect before editing; preserve unrelated work. Implement by gates; run checks and update plan with evidence. Document deviations and blockers. Do not claim implementation or tests complete without evidence. Never silently substitute technologies.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
