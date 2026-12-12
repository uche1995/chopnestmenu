# Chopnest — Codex implementation brief

**Status:** authoritative implementation requirements for a standalone Next.js App Router repository. The current handwritten catalogue supersedes the old website. This brief preserves the previous master specification, reorganized into executable work packages. Do not access the old site. Do not change the stack without owner approval.

## 1. Mission and scope
Build a production-ready digital menu and WhatsApp ordering application for Chopnest Restaurant & Bakery, Abakaliki, Ebonyi State, Nigeria. Customers (Gen Z, Millennials, families and professionals) browse, search, add meals to a Food Tray, customize now or later, give instructions, and hand off a complete order to WhatsApp. Administrators manage all business data from phones or desktops. No customer login. No payment gateway, loyalty program, delivery rider tracking, full inventory, or third-party delivery platform. WhatsApp handoff is not proof of message delivery or a confirmed sale.

## 2. Mandatory architecture and tooling
- Standalone Next.js App Router, React, TypeScript, Node.js runtime for database/auth/image routes; Tailwind CSS, shadcn/ui, Lucide React, Montserrat.
- Neon PostgreSQL is the sole persistent business datastore, including binary media. Owner supplies `DATABASE_URL`. Drizzle ORM, version-controlled migrations and idempotent seed.
- Auth.js credentials authentication; bcrypt or equivalent secure password hashing. Auth.js is the baseline (Better Auth only with owner approval). Use JWT session strategy with credentials and re-check active user/role on every protected server operation; do not assume database sessions are supported for credentials.
- Server Actions and Route Handlers, server-only DB modules, Zod validation, Zustand persisted Food Tray using Local Storage, Sharp WebP processing, PostgreSQL BYTEA, wa.me.
- Use a Neon-compatible PostgreSQL driver supporting interactive transactions and binary values (e.g. node-postgres with Drizzle). Verify round-trip BYTEA and transaction behavior. Pin compatible dependency versions and commit lockfile.
- No Vite, TanStack Start, Supabase, Firebase, Lovable Cloud dependency, Express/Flask service, Cloudinary, S3, R2, Vercel Blob or external media storage. No mock authentication or production fallback data. Deployment must be portable to a Next.js Node-compatible host.
- `.env.example`: `DATABASE_URL=`, `AUTH_SECRET=`, `APP_URL=`. Document actual auth URL configuration if needed by installed Auth.js version. Secrets only on server; never NEXT_PUBLIC or committed/logged. Keep actual credentials in ignored `.env.local` or host secrets. No production credentials in seed.
- Before implementation inspect repository, package manager, installed versions and relevant official documentation. If empty initialize standard Next.js App Router with TypeScript, Tailwind and ESLint. If existing preserve unrelated work. Do not reset repositories or destructively modify existing DB. Never claim tests passed without running them.

## 3. Design system and routes
White/lemon-green minimalist food-first design; suggested palette #B8E334 primary, #103D24 forest green, #FFFFFF white, #F8F9F5 off-white, #202420 text, #6B7280 secondary, #E5E7EB border, #DC2626 error. Montserrat bold headings/prices, semibold names/buttons, regular body. Accessible contrast, whitespace, rounded cards, subtle shadows/transitions, high-quality actual food imagery when supplied; branded placeholders otherwise. No oversized hero. Compact sticky header with editable logo (wordmark fallback), restaurant name, search, live tray count and operating status only if configured. Suggested copy: “What are you craving today?” / “Explore our menu and build your perfect food tray.”

Public `/`, optional shareable `/menu/[section]`; single-page primary experience. Admin `/admin/login`, `/admin/dashboard`, `/admin/menu`, `/admin/sections`, `/admin/categories`, `/admin/addons`, `/admin/packaging`, `/admin/orders`, `/admin/settings`, `/admin/account`. Protect all except login. Server Components by default; Client Components for interactive controls, search, tray, customization and admin forms. Use Africa/Lagos for operating times and local display; NGN (₦) and integer kobo throughout storage/calculation.

## 4. Menu hierarchy and catalogue
Menu section → category → optional subcategory → item. Initial sections Regulars, Restaurant Menu, Bakery & Snacks, Drinks. All are records, never hardcoded UI constants. Admin can add, rename, move, reorder, publish/unpublish, archive/restore sections/categories/subcategories/items. Prevent circular parent links and cross-section parent mismatch. Moving a category must preserve consistent descendants. Hide inactive/archived ancestors and empty categories/sections; published unavailable items may remain visible. Warn before removing populated categories; move/unpublish/archive rather than destructive removal. Product name duplicates across sections are distinct IDs, not assumed portion variants. Preserve section and category in order/tray. New published populated sections/categories appear automatically, no redeploy.

### Authoritative seed catalogue
The tables below reproduce the latest master prompt's transcription of the handwritten sheets. They are not independently verified in this brief. `Pending` means NULL, not zero; unavailable and unpublished until price confirmed. Review-marked uncertain entries are unpublished drafts until approved; Fish in Hot Plate is listed but unavailable. Other priced entries initially listed and available, subject to management review and beverage classification. No invented descriptions, ingredients, allergens, preparation methods, portion sizes, images, or products. Keep optional descriptions/images empty. Stable seed keys scoped to section/category/item, insert-only on conflict; re-seeding never overwrites admin edits. Preserve distinct entries even if names/prices match.

Machine-readable equivalent: `menu-seed.csv`. Prices below are Naira; CSV also provides integer kobo. Packaging rows seed the packaging table, not menu_items.


#### Regulars — Regular Meals & Proteins

| Product | ₦ | Note |
|---|---:|---|
| Crispy Chicken | 3000 |  |
| Chicken Nugget | 3000 |  |
| Suya Chicken | 6000 |  |
| Peppered Beef | 2000 |  |
| Peppered Goat Meat | 2000 |  |
| Peppered Turkey | 7000 |  |
| White Rice & Stew | 3000 |  |

#### Regulars — Rice Specialties

| Product | ₦ | Note |
|---|---:|---|
| Jollof Rice | 3000 |  |
| Fried Rice | 3000 |  |
| Asun Rice | 4000 |  |
| Native Rice | 3000 |  |
| Jambalaya Rice | 4000 |  |
| Basmati Rice | 4000 |  |
| Turkey Rice | 10000 |  |

#### Regulars — Sides & Extras

| Product | ₦ | Note |
|---|---:|---|
| Coleslaw | 1000 |  |
| Egg Sauce | 2500 |  |

#### Regulars — Soups

| Product | ₦ | Note |
|---|---:|---|
| Egusi Soup | 3000 |  |
| Oha Soup | 3000 |  |
| Bitter Leaf Soup | 3000 |  |
| Vegetable Soup | 4000 |  |
| Okro Soup | 3000 |  |
| Ogbono Soup | 3000 |  |

#### Regulars — Pasta Menu

| Product | ₦ | Note |
|---|---:|---|
| Stir-Fry Pasta | 4000 |  |
| Jollof Pasta | 3000 |  |

#### Restaurant Menu — Proteins Menu

| Product | ₦ | Note |
|---|---:|---|
| Chicken Chasseur | 8000 |  |
| Beef Stroganoff | 8000 |  |
| Chicken Kebab | 8000 |  |
| Beef Kebab | 6000 |  |
| Prawn in Chilli Sauce | 8000 |  |
| Chicken in Chilli Sauce | 8000 |  |
| BBQ Chicken | 6000 |  |
| Singaporean Chilli Chicken | 8000 |  |
| Peppered Beef | 8000 |  |
| Peppered Goat Meat | 8000 |  |
| Fish in Hot Plate | 15000 | on_hold |
| Peppered Turkey | 7000 |  |
| Full Chicken Kebab | 30000 |  |
| Full BBQ Catfish | 30000 |  |
| Chicken Mushrooms | 8000 |  |

#### Restaurant Menu — Pasta Menu

| Product | ₦ | Note |
|---|---:|---|
| Spaghetti Bolognese | 7000 |  |
| Stir-Fry Pasta | 7000 |  |
| Seafood Pasta | 15000 |  |
| Seafood Alfredo Pasta | 15000 |  |
| Jollof Pasta | 6000 |  |

#### Restaurant Menu — Main Dishes

| Product | ₦ | Note |
|---|---:|---|
| Chicken Curry Sauce & White Rice | 8000 |  |
| White Rice & Stew | 4000 |  |
| Efo Riro with Rice | 7000 |  |
| Grilled Fish & Plantain | 12000 |  |
| Chicken Scallop | 7000 | review: exact name |
| Mongolian Beef | 6000 |  |

#### Restaurant Menu — Rice Specialties

| Product | ₦ | Note |
|---|---:|---|
| Jollof Rice | 5000 |  |
| Native Rice | 6000 |  |
| Coconut Rice | 6000 |  |
| Pineapple Rice | 7000 |  |
| Fried Rice | 5000 |  |
| Chicken Satay & Rice | 10000 |  |
| Asun Rice | 6000 |  |
| Jambalaya Rice | 9000 |  |
| Special Fried Rice | 7000 |  |
| Macroy Rice | 7000 |  |
| Basmati Rice | 8000 |  |
| Turkey Rice | 10000 |  |
| Chopnest Signature Coconut Rice | 8000 |  |
| Ofada Rice | 8000 |  |

#### Restaurant Menu — Breakfast Menu

| Product | ₦ | Note |
|---|---:|---|
| Local Breakfast | 8000 |  |
| English Breakfast | 10000 |  |
| Nigerian Breakfast | 8000 |  |

#### Restaurant Menu — Sandwiches & Burgers

| Product | ₦ | Note |
|---|---:|---|
| Chopnest Club Sandwich | 7000 |  |
| Chicken Sub | 7000 |  |
| Traditional Hotdog | 7000 |  |
| Egg Sauce Sandwich | 7000 |  |
| Philly Cheese Steak | 7000 |  |

#### Restaurant Menu — Appetizers

| Product | ₦ | Note |
|---|---:|---|
| Popcorn | 1500 | review: size label |
| Small Popcorn | 1000 | review: size label |
| Deviled Eggs | 2500 |  |

#### Restaurant Menu — Soups

| Product | ₦ | Note |
|---|---:|---|
| Oha Soup | 5000 |  |
| Egusi Soup | 5000 |  |
| Bitter Leaf Soup | 5000 |  |
| White Soup | 6000 |  |
| Ukpo Okro | 5000 |  |
| Okro Soup | 5000 |  |
| Ogbono Soup | 5000 |  |
| Fisherman Soup | 25000 |  |
| Seafood Okro | 25000 |  |
| Vegetable Soup | 6000 |  |

#### Restaurant Menu — Proteins & Grills

| Product | ₦ | Note |
|---|---:|---|
| Chicken and Yam Chips with Coleslaw | 6000 |  |
| Fish Fillet and Chips | 6000 |  |
| Fish | 5000 |  |
| Gizzard | Pending | Price pending |
| Snail | Pending | Price pending |

#### Restaurant Menu — Sides & Extras

| Product | ₦ | Note |
|---|---:|---|
| Chips | 2000 |  |
| Fruit Salad | 3500 |  |
| Egg Sauce | 3000 |  |
| Warm Chicken Salad | Pending | Price pending |
| Coleslaw | 2000 |  |

#### Bakery & Snacks — Bread

| Product | ₦ | Note |
|---|---:|---|
| Normal Bread | 1500 |  |
| Sardine Bread | 2000 | review: provisional name |

#### Bakery & Snacks — Pastries

| Product | ₦ | Note |
|---|---:|---|
| Meat Pie | 1200 |  |
| Chicken Pie | 1200 |  |
| Beef Roll | 1500 |  |

#### Bakery & Snacks — Local Snacks

| Product | ₦ | Note |
|---|---:|---|
| Akara | Pending | Price pending |

#### Drinks — Cocktails

| Product | ₦ | Note |
|---|---:|---|
| Pina Colada | 8000 |  |
| Virgin Colada | 8000 |  |
| Long Island Tea | 8000 |  |
| Sex on the Beach | 8000 |  |
| Tequila Sunrise | 8000 |  |
| Jamaica | 8000 |  |
| Margarita | 8000 |  |
| Wet Pussy | 8000 |  |
| Bloody Mary | 8000 |  |

#### Drinks — Mocktails

| Product | ₦ | Note |
|---|---:|---|
| Chapman | 8000 |  |
| Sunrise | 8000 |  |
| Blue Moon | 8000 |  |
| Virgin Mojito | 8000 |  |

#### Drinks — Smoothies

| Product | ₦ | Note |
|---|---:|---|
| Plain Fruit | 7000 |  |
| Vanilla Paradise | 7000 |  |
| Fresh Juice | 7000 |  |
| Berries Shake | 7000 |  |

#### Drinks — Milkshakes

| Product | ₦ | Note |
|---|---:|---|
| Vanilla Milkshake | 10000 |  |
| Strawberry Milkshake | 10000 |  |
| Chocolate Milkshake | 10000 |  |
| Oreo Milkshake | 10500 |  |

#### Drinks — Bottled Beverages

| Product | ₦ | Note |
|---|---:|---|
| 4th Street | 25000 | review: price |
| Andre | 20000 |  |
| Chamdor | 20000 |  |
| Agor | 15000 |  |
| Four Cousins | 15000 |  |
| Lamothe Parrot | 15000 | review: spelling |
| Martinelli's | 20000 |  |

#### Drinks — Energy Drinks

| Product | ₦ | Note |
|---|---:|---|
| Monster | 3000 |  |
| Power Horse | 3000 |  |
| Pure Heaven | 2500 |  |

#### Drinks — Health Drinks

| Product | ₦ | Note |
|---|---:|---|
| Health Drink (Soursop) | 2500 |  |
| Evron | 5000 |  |

#### Drinks — Soft Drinks & Dairy

| Product | ₦ | Note |
|---|---:|---|
| Big Hollandia | 4000 |  |
| Small Hollandia | 2000 |  |
| Big Exotic | 4000 |  |
| Small Exotic | 2000 |  |
| 5 Alive Juice | 2500 |  |
| Pulpy (5 Alive) | 2500 |  |

#### Drinks — Canned & Soft Drinks

| Product | ₦ | Note |
|---|---:|---|
| Canned Malt | 2000 |  |
| Canned Exotic | 1500 |  |
| Canned Coke | 1500 |  |
| Canned Fanta | 1500 |  |
| Coke | 1000 |  |
| Fanta | 1000 |  |

#### Drinks — Water

| Product | ₦ | Note |
|---|---:|---|
| Bottled Water | 1000 |  |

#### Packaging — Packaging

| Product | ₦ | Note |
|---|---:|---|
| Takeaway Pack | 1000 |  |
| Bag | 1000 |  |
| Plastic | 500 | review: exact name |

Seed reconciliation: 147 menu listings (including four pending prices), plus 3 packaging records. Counts refer to the transcribed master prompt, not a fresh verification of the handwriting.

## 5. Public menu and tray work package
- Compact responsive food cards (grid on desktop), photo/placeholder, name, optional description, NGN price, availability, Add to Tray, optional admin-controlled Popular/New/Recommended badges. Unavailable label and disabled button; delisted/archived/draft hidden. No ordering without valid price.
- Dynamic section navigation (initial labels Regulars | Restaurant | Bakery & Snacks | Drinks), horizontally scrollable sticky category tabs, active category highlight, smooth navigation/filter without full reload, shareable section links. Instant search across all sections by name/category/description, distinguish duplicate names with section labels, optional available-only filter.
- One universal Food Tray across all sections. On Add to Tray create quantity-one entry, open accessible mobile bottom sheet/desktop modal or drawer if eligible active add-ons exist, otherwise show confirmation. Optional add-ons may be skipped now and edited later. Required incomplete selections may remain in tray but block checkout. Save Selection / Skip for Now / Close, preview image/name/base price/description, selection controls, quantities, meal instructions, live customized price. Reopen from tray. Closing must not discard base item. Identical product + add-ons + instructions may merge; different configurations remain separate; quantities and customization independently editable.
- Tray drawer/full-screen mobile: image, name, section, base price, quantity, selected add-ons and prices/quantities, instructions, item subtotal, Edit Customization, remove, increment/decrement, clear, continue browsing. Sticky safe-area-aware button “View Food Tray · 4 Items · ₦18,500” with live item count and total; no obstruction. Persist tray using Zustand + Local Storage; do not unnecessarily persist names, phones, addresses. Reconcile stale menu records on return and checkout. Handle hydration without overwriting persisted state.
- Item-specific text “Any special instructions for this meal?” (Less pepper, no onions, extra sauce...). General text “Additional instructions for your order” (Please package the meals separately.). Preserve both throughout review and message; free text does not create charges; restaurant confirms extras separately. Validate lengths; escape/render as text, not HTML.

## 6. Add-ons work package
Reusable DB-driven groups. Existing product links inherit current price and availability unless price override supplied; linked unavailable/delisted/archived or inactive ancestors block selection. Standalone add-ons have their own name, price and availability; do not invent initial standalone products. Group name, description, single/multiple selection, required/optional, min/max selections, quantity-enabled, active flag, order. Assign at section/category/item levels, inherit from active ancestors, deduplicate groups, support per-item exclusions and overrides; item-specific rules take precedence. Prevent self-add-ons by default; no recursive pricing or nested add-on recursion. Define consistent min/max selection semantics (distinct selected options, quantity separate) and validate in UI/server. Do not automatically attach every group to every meal. Create these exact initial inactive drafts, resolving links by stable seed key:

| Group | Linked options (₦) |
|---|---|
| Regulars Protein Options | Crispy Chicken 3000; Chicken Nugget 3000; Suya Chicken 6000; Peppered Beef 2000; Peppered Goat Meat 2000; Peppered Turkey 7000 |
| Regulars Sides | Coleslaw 1000; Egg Sauce 2500 |
| Restaurant Protein Options | Chicken Kebab 8000; Beef Kebab 6000; BBQ Chicken 6000; Peppered Beef 8000; Peppered Goat Meat 8000; Peppered Turkey 7000; Fish (Proteins & Grills) 5000 |
| Restaurant Sides | Chips 2000; Fruit Salad 3500; Egg Sauce 3000; Coleslaw 2000 |
| Drinks | Bottled Water 1000; Coke 1000; Fanta 1000; Canned Malt 2000; Canned Coke 1500; Canned Fanta 1500; Small Hollandia 2000; Small Exotic 2000 |

Admin can create/edit/reorder/activate/deactivate groups and options, assign/unassign, set prices/overrides, availability and rules from mobile. Only activate on management approval. Use approved category/item assignments, not invented recipe combinations.

## 7. Packaging, checkout, totals and WhatsApp work package
Packaging separate from food; admin create/edit/reprice/activate/deactivate/set availability and rule by dine-in/takeaway/delivery. Optional or required; per-order or per-portion; manual selections supported. Auto rules disabled initially. Show independent subtotal. Plastic draft pending exact name. Do not double-charge when required/manual rules overlap.

Checkout: customer name, optional phone, order type, general instructions; configurable enabled dine-in/takeaway/delivery. Table number conditional on management requirement, pickup time optional, delivery address required for delivery. No customer account. Delivery fee if configured; otherwise explain delivery charges will be confirmed by restaurant (do not invent fee). Show food/drinks, add-ons, packaging, configured delivery and grand total. Integer kobo, positive bounded quantities, no floating arithmetic. Food = sum(base × qty); add-ons = sum(add-on price × quantity per portion × food qty); item total = (base + add-on unit total) × food qty; grand total = food + add-ons + packaging + configured delivery. For unconfigured delivery fee, retain null/unknown rather than assert free delivery.

Example: Regulars Jollof Rice ₦3,000 + Peppered Beef ₦2,000 + Coleslaw ₦1,000 = ₦6,000/portion; two portions ₦12,000; one Takeaway Pack ₦1,000; total ₦13,000.

Server workflow: validate nonempty tray, all IDs, bounded quantities, customer fields, global ordering toggle, enabled order type, current DB prices, active/listed/nonarchived products and ancestors, eligible/available add-ons and group constraints, packaging rules and delivery fee. Never trust client totals. If price/availability changes return structured differences; user must confirm revised quote or fix invalid items before handoff. Revalidate at final commit using transaction and consistent snapshot/locking strategy to avoid race conditions. Generate unique reference (CN-xxxxxx), transactionally store order + items + add-ons + packaging, enforce unique idempotency key bound to request payload (retry same request returns same result; reject key reuse with different request). Then generate structured text and URL `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(orderMessage)}`. Server-side digits-only international number validation (no placeholder or invented production number); checkout disabled until configured. User manually sends in WhatsApp. Use copy-message fallback for long URLs or blocked navigation. Never silently truncate; omit empty irrelevant fields; do not automatically clear tray; explicit Start New Order. Preserve formatting/line breaks and display truthful “WhatsApp Initiated” (handoff, not sent/confirmed). 

### Required message example and acceptance fixture
```text
*CHOPNEST RESTAURANT & BAKERY*

*NEW FOOD ORDER*
*Order Reference:* CN-000125
*Customer:* John Doe
*Order Type:* Takeaway
━━━━━━━━━━━━━━━━
*ORDER DETAILS*
*1. Jollof Rice × 2*
Menu: Regulars
Unit Price: ₦3,000
*Add-ons per portion:*
• Peppered Beef × 1 — ₦2,000
• Coleslaw × 1 — ₦1,000
*Special Instructions:* Less pepper.
*Item Subtotal:* ₦12,000

*2. Meat Pie × 2*
Menu: Bakery & Snacks
Unit Price: ₦1,200
*Item Subtotal:* ₦2,400

*3. Coke × 2*
Menu: Drinks
Unit Price: ₦1,000
*Item Subtotal:* ₦2,000
━━━━━━━━━━━━━━━━
*PACKAGING*
Takeaway Pack × 1 — ₦1,000
━━━━━━━━━━━━━━━━
*ORDER SUMMARY*
Food and Drinks: ₦10,400
Add-ons: ₦6,000
Packaging: ₦1,000
*GRAND TOTAL: ₦17,400*
*Additional Instructions:*
Please package the meals separately.
Kindly confirm my order, payment details and estimated preparation time.
Thank you.
```
Include phone, table, pickup time, delivery address/fee and unknown-delivery-fee notice when applicable. Values above are test data only. All actual message values derived from authoritative order snapshot. Test fixture must explicitly activate relevant draft groups/assignments in test DB, not production seed.

## 8. Admin authentication and security work package
Auth.js email/password credentials, secure hash, HTTP-only secure production cookies, session expiry, logout, password change, disabled-account enforcement and role checks. No public registration, no hardcoded credentials, no plaintext or logging passwords. `npm run admin:create` securely prompts for name/email/password (masked input), validates, hashes, provisions authorized admin; no credentials in shell arguments/history. Password reset only if email service configured; no fake control. Server authorization in every protected route/action/handler, including uploads and preview; middleware/layout alone insufficient. Role escalation prevented. Login/checkout rate limits durable across instances using Neon-backed limiter or equivalent without required external infrastructure; cap uploads and request sizes. Appropriate CSRF/origin protections, parameterized queries, Zod, generic safe errors, least privilege, no raw DB errors or secrets to browser. Public API returns only published menu, approved settings, public media and own validated handoff response; never expose customer/order/admin/audit data. Add audit records for admin mutations (sanitize sensitive fields, omit passwords/hash/secrets/binary and unnecessary PII). Protect customer data, configurable retention policy, no excessive local persistence. No public direct DB access.

## 9. Mobile-responsive administration work package
Desktop sidebar, dashboard cards, tables, filters, forms. Mobile compact header, collapsible navigation drawer, stacked forms, responsive cards replacing wide tables, full-screen/bottom-sheet editing, sticky save actions, large touch targets. Test 320/375/390/430px, no essential horizontal scroll or desktop-only action. Product management card: thumbnail, name, section/category, price, availability toggle, listing state, Edit, overflow actions. One-tap availability toggle; optimistic UI only with rollback on server error. Dashboard counts total/available/unavailable/delisted/archived/pending/review/missing images, active sections/categories/groups, handoff attempts; recent admin activity; quick add item/category/section, availability, add-ons, settings. Never label handoffs sales.

Section CRUD: name, slug, description, optional image, display order, publish/unpublish/archive/restore. Categories: parent section, optional parent category, name/description/image/order/publication; immediate selection in item form; move/reorder/restore with integrity. Items: name, section/category, description optional, NGN price (nullable draft only), photo/alt, availability/listing/archive, badges, group assignments, order, internal notes, review flag, beverage classification alcoholic/non-alcoholic/unconfirmed. Admin can reclassify Virgin Colada. Separate availability and publication; available = listed + valid price + active ancestors + not archived; unavailable = listed but not orderable; delisted hidden; archived retained for history. Review flag workflow to approve drafts. Search/filter name, section, category, price, availability, publication, missing price/image, review; sort name/price/category/order/updated. Bulk availability/delist/relist/archive. CSV import/export with validation, preview, duplicate detection and explicit commit (stable IDs/scoped names; never collapse distinct menu records). Add-on and packaging admin as in sections 6–7.

Settings: name/logo/address/WhatsApp/contact phone/email/opening hours (multiple periods/day, local timezone), social links, announcements, enabled order types, table requirement, delivery fee/info, general ordering instructions, closure message, primary/secondary colours, global Accepting Online Orders toggle. When off menu remains browseable, checkout blocked on server; configurable “Online ordering is temporarily unavailable. You can still explore our menu.” Do not invent missing business details or opening status. Orders: list/search ref/customer/date/type/status, details/copy summary, manually transition WhatsApp Initiated → Confirmed/Preparing/Ready/Completed/Cancelled (enforce valid transitions, allow manager correction as appropriate); preserve historical snapshots regardless of future menu edits. Retention policy must protect customer information.

## 10. Image work package (no external storage)
Authenticated admin upload from phone gallery/camera or desktop, preview, progress, replace/remove, alt text and compressed size. JPEG/PNG/WebP only; validate actual content and byte size, max original 5 MB, bound decoded pixel count, reject malformed images. Sharp in Node runtime: auto-orient, strip metadata, resize within 800×800 preserving aspect ratio (no upscaling), WebP initial quality 75, target 30–100 KB, adjust quality/dimensions, hard cap 200 KB, reject if cannot reach cap at acceptable quality. Do not retain original. Host upload limits may be below 5 MB: document compatible hosting and optionally pre-compress client-side; do not promise unsupported upload sizes. Store BYTEA binary (not base64 text) in separate media_assets, references from items/categories/sections/logo. Ordinary menu queries select IDs/metadata only, not image_data. Use dedicated `/api/images/[id]` GET binary response, Content-Type, ETag/If-None-Match, appropriate cache headers, 404 if absent, branded UI fallback. Authenticated private preview endpoint with private/no-store. New image ID on replacement. Public immutable caching only for intentionally public assets; once public bytes cached cannot be reliably revoked, so use conservative TTL or explicit permanent-public policy; never cache restricted content publicly. Lazy load responsive card images; no repeated unnecessary transformations. Cleanup unreferenced assets transactionally or safe maintenance task, never delete shared referenced media. No writes to public/ or ephemeral deployment disk. Verify persists across restart/redeploy.

## 11. Database schema contract
Use Drizzle schema modules, PostgreSQL UUIDs (or equivalent stable keys), timestamps, FK constraints, scoped slugs, unique seed keys, email/ref/idempotency uniqueness, valid status and nonnegative integer monetary constraints, positive bounded quantities, indexes on lookup/filter/relationship fields. Preserve order snapshots; archive instead of delete or use nullable historical FK with snapshot. Below are minimum fields from master spec; add supporting fields/tables needed for correctness (e.g. session strategy, override flags, rate limiting, retention, settings singleton, image visibility, packaging seed key). Use bigint or safe bounded integer kobo and explicit serialization where needed.

```text
users: id, name, email, password_hash, role, is_active, created_at, updated_at
media_assets: id, file_name, mime_type, image_data BYTEA, file_size, width, height, alt_text, created_at, updated_at
menu_sections: id, name, slug, description, image_id, display_order, is_active, is_archived, created_at, updated_at
categories: id, menu_section_id, parent_category_id, name, slug, description, image_id, display_order, is_active, is_archived, created_at, updated_at
menu_items: id, category_id, seed_key, name, slug, description, price_minor_units (nullable), image_id, image_alt_text, is_available, is_listed, is_archived, is_popular, is_new, is_recommended, alcohol_classification, requires_admin_review, internal_notes, display_order, created_at, updated_at
addon_groups: id, name, description, selection_type, minimum_selections, maximum_selections, is_required, allow_quantity, is_active, display_order, created_at, updated_at
addons: id, linked_menu_item_id, name, description, standalone_price_minor_units, price_override_minor_units, is_available, is_active, created_at, updated_at
addon_group_items: id, addon_group_id, addon_id, display_order
section_addon_groups: id, menu_section_id, addon_group_id, is_active
category_addon_groups: id, category_id, addon_group_id, is_active
menu_item_addon_groups: id, menu_item_id, addon_group_id, is_active
menu_item_addon_exclusions: id, menu_item_id, addon_id
packaging_items: id, name, description, price_minor_units, is_available, is_active, requires_admin_review, created_at, updated_at
packaging_rules: id, packaging_item_id, order_type, calculation_type, is_required, is_active
restaurant_settings: id, restaurant_name, logo_image_id, address, whatsapp_number, phone_number, email, accepting_orders, dine_in_enabled, takeaway_enabled, delivery_enabled, delivery_fee_minor_units, delivery_information, announcement, closure_message, primary_colour, secondary_colour, updated_at
operating_hours: id, day_of_week, opening_time, closing_time, is_closed
orders: id, order_reference, customer_name, phone_number, order_type, delivery_address, table_number, preferred_pickup_time, general_instructions, food_subtotal_minor_units, addons_subtotal_minor_units, packaging_subtotal_minor_units, delivery_fee_minor_units, total_minor_units, whatsapp_message, status, idempotency_key, created_at, updated_at
order_items: id, order_id, menu_item_id, product_name_snapshot, menu_section_snapshot, category_name_snapshot, unit_price_snapshot, quantity, special_instructions, subtotal_minor_units
order_item_addons: id, order_item_id, addon_id, addon_name_snapshot, addon_price_snapshot, quantity_per_portion, subtotal_minor_units
order_packaging: id, order_id, packaging_item_id, packaging_name_snapshot, unit_price_snapshot, quantity, subtotal_minor_units
audit_logs: id, administrator_id, action, entity_type, entity_id, previous_value, new_value, created_at
```
Use explicit transaction for checkout snapshots and associated rows. Seed sections/categories/groups/settings/packaging with stable identifiers too; preserve administrative changes even on reseed. Do not auto-run migrations or seeds on every web request. Use isolated test database or branch; never run destructive tests against production.

## 12. Project organization and deliverables
Prefer `src/` if scaffold uses it; otherwise root directories, consistently. `app/(public)/page.tsx`, `app/(public)/menu/[section]/`, `app/admin/login/`, `app/admin/(protected)/{dashboard,menu,sections,categories,addons,packaging,orders,settings,account}/`, `app/api/auth/[...nextauth]/`, `app/api/orders/`, `app/api/images/[id]/`, `app/api/uploads/`, layout/globals. `components/{customer,admin,menu,food-tray,forms,ui}`, `db/index.ts`, `db/schema/`, `db/migrations/`, `db/seed.ts`, `lib/{auth,validation,pricing,whatsapp,images,permissions}`, `actions/{menu,categories,sections,addons,packaging,orders,settings}.ts`, `stores/food-tray-store.ts`, `scripts/create-admin.ts`, `tests/`, `public/`, `drizzle.config.ts`, `.env.example`, `README.md`.

Reusable components: FoodCard, MenuSectionNavigation, CategoryNavigation, MenuSearch, FoodCustomizationSheet, AddonGroup, QuantitySelector, FoodTrayDrawer, FoodTrayItem, OrderSummary, CheckoutForm, WhatsAppCheckout, AdminSidebar, MobileAdminNavigation, MenuManagementTable, MobileMenuManagementCard, MenuItemEditor, CategoryEditor, AddonGroupEditor, ImageUploader, AvailabilityToggle, RestaurantSettings. Names are suggested, equivalent modular designs accepted. Keep domain logic out of UI and DB out of client bundle.

Scripts: `npm install`, `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`, `npm run admin:create`, `npm run dev`, `npm run build`, `npm run start`, lint/typecheck/test and end-to-end test scripts. Document local setup, secure env, migration/seed, admin creation, production hosting Node requirements, backup/restore, image upload limit, caching, missing DB configuration errors, runbook for menu management and deploy. Deliver complete source, migration files, seed, lockfile, provisioning script, automated tests, README, implementation checklist and decision log. Do not fake missing DB or service configuration. Do not commit credentials.

## 13. Cache, performance, SEO and error handling
Revalidate relevant Next.js paths/tags after mutations or use explicitly fresh queries; public updates prompt, no redeploy. Checkout always authoritative, no stale cached price/availability. Optimize mobile/low bandwidth: compressed lazy WebP, separate image requests, efficient indexed queries, incremental rendering where useful, avoid needless requests, skeleton/loading/empty tray and search states, accessible keyboard/focus management and large controls. Handle DB/network outage, stale price, unavailable item/add-on, inactive category, delisted product, empty tray, required choice missing, unconfigured WhatsApp, closed ordering, failed/oversize/unsupported image, expired admin session with useful recoverable errors. No inert buttons.

SEO title “Chopnest Restaurant & Bakery | Digital Menu & Food Ordering”; description “Explore Chopnest's restaurant and bakery menu in Abakaliki, customize your favourite meals and order directly through WhatsApp.” Open Graph, favicon, semantic headings, alt text, verified restaurant structured data only, shareable URLs and QR-friendly menu. Admin noindex (not a security mechanism). Footer allergy notice: “Please inform our team of any food allergies or dietary requirements before placing your order.” No unverified allergen-free claims.

## 14. Implementation gates and acceptance matrix
1. Foundation: inspect repo, initialize stack, env/docs, schema/migrations, seed, DB binary/transaction smoke tests. Verify 147 menu records + 3 packaging, four null prices, on-hold fish, drafts, distinct prices, rerun seed no duplicates/no admin overwrite.
2. Auth/admin foundation: provision admin; credential sign-in/out/password change/expiry/disabled user checks; protected pages and direct unauthorized mutation tests; mobile shell and section/category/item CRUD, status/review, CSV and audit. Verify newly published populated category appears without redeploy; hide ancestors, archive and restore safely.
3. Media: upload/validate/resize/store/deliver/replace/remove, BYTEA round-trip, no binary in list payload, private preview unauthorized denied, cache/ETag, persistence after restart, shared-reference cleanup tests.
4. Public menu: responsive branded layout, dynamic navigation/search, distinct duplicates, missing image fallback, unavailable visible disabled, delisted/archived/drafts hidden, pending not orderable.
5. Tray/add-ons/packaging: immediate customization, skip optional, later edit, required incomplete blocks, quantity controls and separate configurations, persistence after refresh, both instructions, inherited deduplicated assignments and overrides/exclusions, linked price/availability, per-meal/per-order packaging, disabled auto rules. Unit-test all integer calculations.
6. Checkout/orders: server validation incl. tampered totals/IDs, stale price consent, unavailable items, missing WhatsApp/ordering pause, delivery fields/fee, transaction rollback, duplicate idempotent retries, unique reference, message URL encoding Unicode/line breaks, long-message fallback, manual send limitation, historical snapshot and admin status controls. Test exact ₦17,400 fixture across UI/server/DB/message.
7. Settings/security/release: all settings, retention, durable rate limits, audit, secret exposure review, cache invalidation, SEO, build and deployment docs. Mobile test all essential admin workflows at 320/375/390/430 widths: sign in, add section/category/product, change price, upload/replace image, availability toggle, delist/relist, add-ons, packaging, WhatsApp settings, order details/status, general settings. Test desktop and customer mobile, keyboard and empty/error states.

After each gate run relevant lint/typecheck/unit/integration/build and browser tests when available. Record actual commands/results, failures, blockers, and remaining tasks. Do not mark a gate complete if DB or runtime tests could not be executed. Use test fixtures in isolated DB only; no real WhatsApp sends during tests. Do not deploy, mutate production data or add infrastructure without authorization. If credentials absent, complete implementation and static tests; document exact setup needed for live integration.

## 15. Outstanding owner inputs and assumptions
Owner supplies Neon URL, auth secret, real WhatsApp number, official logo/photos, actual address/contact/opening hours, enabled order types, packaging policy, approved add-on assignments, delivery fees if any. Four missing prices: Gizzard, Snail, Warm Chicken Salad, Akara. Review Chicken Scallop, popcorn sizes, Sardine Bread, Lamothe Parrot, 4th Street price, Plastic name. Separate Regulars/Restaurant classification is a proposed UI organization, not a claim about serving sizes. Palette, schema names, Drizzle/Auth.js/Zustand/Zod/Sharp and thresholds reflect prior master specification. No external image service. The original handwritten sheets are authoritative if transcription differs; owner review required before live publication. Do not access old website to resolve uncertainties.
