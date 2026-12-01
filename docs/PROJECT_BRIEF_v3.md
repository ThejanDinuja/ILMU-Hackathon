# Food Waste Management App: Project Brief v3 (Jombina Hackathon)

> **For AI assistants:** This file is the single source of truth and **replaces v1 and v2**. Read it fully before writing code. Your human owns ONE section under "Team Split". Build against the **Shared Contract (Section 5)** exactly as written, and use the file paths in Section 7 (the app lives at the **repo root**). If you need to change the contract, tell your human to raise it with the team first. Never change it silently. **The file structure in Section 7 is a recommended starting point, not a rule: you may add, split, or reorganize files and folders inside your own area as the project grows.**

**What changed from v2:** single Next.js app at the repo root (no `frontend/` or `backend/`), Supabase + Prisma setup details, ILMU + Gemini for AI, tier always computed by the server, a 0.6 low-confidence rule, defined "expired" boundary and streak, relative-date mocks, updated env vars, and a dated schedule. See Section 15.

---

## 1. Project Summary

A **PWA web app** that helps households stop wasting food. Users add what's in their kitchen, get alerted before items spoil, get AI-generated recipes that use the soonest-expiring items first, and get a shopping list that accounts for what they already own so they don't overbuy.

**Core loop:** Track → Alert → Cook → Shop smarter

**Team:** Thejan (AI + notifications), Jayden (scanning/OCR), Harneil (backend core + expiry logic), Kaung (frontend). All four work in parallel against a shared contract.

**Hackathon details (per team notes; verify on the hackathon page):** Jombina hackathon, **submission deadline Dec 8, 12:00 pm**, judged by YTL AI Labs, ILMU API credits provided.

**Why it's a good idea:** relatable problem, easy-to-explain impact, natural AI demo moment, doable in hackathon time.

**Known weakness to design around:** the space is crowded (Too Good To Go, NoWaste, Pantry Check, many recipe apps). We stand out through:
1. Effortless input (barcode, date-photo OCR)
2. Accurate, transparent expiry dates (tiered, sourced, badged)
3. Recipes prioritized by urgency
4. A shopping list that truly subtracts current stock
5. An impact dashboard

---

## 2. Key Decisions

| Topic | Decision |
|---|---|
| Platform | **PWA web app** (one codebase, laptop + phone, installable, judges open via link/QR) |
| Language | **TypeScript everywhere**, one Next.js app (UI + `/app/api` routes). No separate backend server. |
| Repo layout | **App at the repo root.** `backend/` and `frontend/` folders are removed. |
| Database | **Supabase (Postgres) via Prisma.** Not SQLite (Vercel's serverless filesystem doesn't persist files). |
| AI providers | **ILMU API (primary) + Gemini API (fallback/second option)**, behind one `callLLM()` wrapper |
| Expiry accuracy | **Tiered**: strict tier requires printed dates; estimated tier uses dataset lookup |
| AI's role in expiry | AI **matches** items to USDA FoodKeeper entries. **AI never invents shelf-life numbers.** |
| Tier | **Always computed by the server from category.** Client-sent tier is ignored. |
| Date trust | Every date is labeled `label`, `estimated`, or `manual`; users can always correct it |
| Wording | Strict tier: **"Use by"**. Estimated tier: **"Likely good until"** + "Estimated" badge. Never promise a hard safety deadline. |
| Frontend owner | **Kaung** (Android phone, so he tests PWA install and push) |
| Work style | Fully parallel via shared contract + mocks/stubs, then integrate |
| API style | Wrapped responses with named keys; `{ error: string }` errors |
| Eaten vs wasted | Separate endpoints; rows are kept (soft) so stats work |
| Money saved | **Postponed.** No `price` field for now. |
| Planned recipes | Stored by the frontend in `localStorage`; sent in the request body to the shopping-list route. No extra endpoints. |
| Users | None. One shared inventory (fine for a hackathon). |
| Backend split | **Harneil:** contract, DB, items API, expiry estimate, stats. **Thejan:** AI features + the whole notifications pipeline. They connect through the internal interfaces in Section 6. |
| File structure | The tree in Section 7 is a **recommendation**; owners may add or split files in their own area. |

---

## 3. Expiry Logic

### Strict tier (food-safety sensitive)
Meat, poultry, fish, dairy, eggs, deli items, **leftovers/cooked food**.
- A printed date is **required** (OCR or manual), OR a short, **conservative default** from FoodKeeper if none exists.
- UI label: **"Use by"**. Alerts fire earlier and more cautiously.
- Not all dairy is equal (milk = days, hard cheese = weeks). Use **per-item FoodKeeper rules**, not blanket categories.
- With no label date, the estimate sets `needsUserDate: true` and the UI prompts the user.

### Estimated tier (lower risk, high waste impact)
Produce, bread, pantry staples, frozen goods.
- `expiryDate = purchaseDate + FoodKeeper shelf life` for the item and storage method (fridge/freezer/pantry/counter).
- UI label: **"Likely good until"** + "Estimated" badge.
- Produce is among the most wasted foods, so this tier is a major source of impact.

### Core rules
- **A label date always wins over an estimate.**
- Shelf-life numbers come **only** from FoodKeeper. AI picks the entry; the dataset supplies the number.
- **Tier always comes from category, with no exceptions.** The server derives it on POST, PATCH, and estimate. If the category changes, the tier is recalculated.
- Note: the AI influences which category/FoodKeeper entry gets matched, but the tier itself is a fixed rule applied to that category.

### Low-confidence rule (threshold 0.6, Thejan to confirm)
If match confidence is **below 0.6** and there is no label date, `/api/expiry/estimate` returns:
- `needsUserDate: true`
- the **conservative short default date** (Harneil defines and documents it; suggested: purchase date + 2 days)
- `note: "Low-confidence match, please check the date"`

The tier is still derived from the category, so the estimate and the saved item never contradict each other. If the AI is down or errors, treat confidence as `0`. If a label date is provided, it wins and the user isn't asked.

> Calibration tip: LLM self-reported confidence is often poorly calibrated. Prefer a confidence built from a fuzzy-match score against FoodKeeper names (optionally blended with the model's own score), and tune the 0.6 cutoff on 10 to 20 real product names.

### "Expired" boundary
An item is **expired when `expiryDate < today`** in Malaysia time (`Asia/Kuala_Lumpur`). An item expiring **today** is still upcoming (usable today).

### Purchase date
Set **automatically by the server** when the user taps the **"Bought"** button (`POST /api/items`). No external date API. If `purchaseDate` is omitted, the server fills in today's date in `Asia/Kuala_Lumpur`.

### Data sources
- **USDA FoodKeeper** (free dataset): shelf life by item and storage method.
- **Open Food Facts** (free API, by barcode number): name/brand/category. Barcode data usually has **no expiry date**, so pair with date-photo OCR.

### Caveats
"Best by"/"use by" dates are often about quality, not safety, and spoilage depends on storage. Wording stays hedged.

---

## 4. Tech Stack (and what each piece is for)

**One language (TypeScript), one app (Next.js), one deployment (Vercel).** Items marked *suggested* are not locked in; the owner decides and tells the team.

### Core platform
| Tool | What it's for | Used by |
|---|---|---|
| **TypeScript** | The single language for UI, API, AI, and scanner code. Shared types in `/shared/types.ts` mean a contract change breaks the build instead of breaking the demo. | Everyone |
| **Next.js (App Router) + React** | Renders the screens *and* hosts the backend API routes (`/app/api`) in one app: one `npm run dev`, one deploy, no CORS. | Kaung (UI), Harneil/Thejan (API routes) |
| **Tailwind CSS** *(suggested)* | Fast mobile-first styling without writing much custom CSS. | Kaung |
| **PWA (manifest + service worker)** | Makes the site installable on a phone, caches the inventory for offline use, and receives push notifications. Hand-written service worker or `next-pwa`; Kaung picks whichever works reliably with the App Router. | Kaung |
| **Vercel** | Hosting with automatic HTTPS (required for camera and push), preview links for testing on phones, env settings for secrets, and Cron. | Everyone (Harneil owns config) |

### Data and backend
| Tool | What it's for | Used by |
|---|---|---|
| **Supabase (Postgres)** | Hosted database for items, push subscriptions, and stats. Used instead of SQLite because Vercel's serverless filesystem doesn't persist files. | Harneil |
| **Prisma** | Type-safe database access and migrations. `schema.prisma` mirrors the `Item` type. | Harneil |
| **zod** | Validates request bodies on the server and validates LLM output before it reaches the app. | Harneil, Thejan |
| **USDA FoodKeeper dataset** (`/data/foodkeeper.json`) | The source of truth for shelf-life numbers by item and storage method. AI picks the entry; this supplies the number. | Harneil (lookup), Thejan (matching) |
| **web-push** | Sends Web Push notifications from the server using VAPID keys. | Thejan |
| **Resend** *(or similar)* | Email backup for reminders in case push fails (especially on iPhone). | Thejan |
| **Vercel Cron** | Runs the reminder job on a schedule. **Verify current limits; free plans may only allow a daily run.** | Thejan |

### Input and scanning
| Tool | What it's for | Used by |
|---|---|---|
| **ZXing (`@zxing/browser`)** | Reads barcodes from a webcam stream or an uploaded image, in the browser. The built-in `BarcodeDetector` API isn't reliable on desktop, so it isn't used. | Jayden |
| **Open Food Facts API** | Turns a barcode number into a product name, brand, and category hint. Barcode data rarely includes an expiry date. | Jayden |
| **Tesseract.js** *(or a vision-model call)* | OCR for printed expiry dates on labels. Low OCR confidence means the user confirms the date. | Jayden |

### AI
| Tool | What it's for | Used by |
|---|---|---|
| **ILMU API** (primary) | Item-to-FoodKeeper matching, recipe generation, shopping lists. Hackathon-provided credits. | Thejan |
| **Gemini API** (fallback) | Takes over if ILMU errors or is rate-limited; may also handle vision/OCR. | Thejan |
| **`callLLM()` wrapper (`/ai/llm.ts`)** | One function every AI feature calls, so providers can be swapped or added in a single file, with timeouts and fallback built in. | Thejan |

Per team notes (**verify in the ILMU docs before relying on them**): ILMU offers an OpenAI-compatible endpoint (`https://api.ilmu.ai/v1`) and an Anthropic-compatible endpoint (`https://api.ilmu.ai/anthropic`) with the same API key, so a standard SDK works by swapping `baseURL`. ILMU also lists a vision model (`ilmu-vision-v1.3`) with multilingual OCR that Jayden could use as a fallback for Tesseract.

### Dev tooling *(suggested)*
| Tool | What it's for |
|---|---|
| **Git + GitHub** | Branch per feature, PRs into `main` |
| **ESLint + Prettier** | Consistent code so merges stay clean |
| **Vitest** (or Jest) | Quick tests for tier rules, date logic, and AI output validation |
| **ngrok** | HTTPS tunnel to test camera and push on a real phone from a local dev server |

### Setup notes
- **Prisma + Supabase on Vercel:** `package.json` needs `"postinstall": "prisma generate"`. `DATABASE_URL` is the Supabase **pooled** connection (port 6543) with `?pgbouncer=true`. `DIRECT_URL` is the **direct** connection, used for migrations (set `directUrl` in `schema.prisma`). Verify against current docs if builds fail.
- **iOS caveat:** web push only works after "Add to Home Screen" (iOS 16.4+). Android is more reliable. Test on the demo phones.
- **API keys** live in `.env.local` and Vercel env settings only.

### Bootstrap commands (Harneil runs these once, then pushes)
```bash
npx create-next-app@latest . --typescript --app --eslint --tailwind
npm i zod @prisma/client web-push resend @zxing/browser tesseract.js openai @google/genai
npm i -D prisma @types/web-push vitest
npx prisma init
```
Then add `"postinstall": "prisma generate"` to `package.json`. (`openai` is used with ILMU's OpenAI-compatible endpoint; `@google/genai` is for Gemini. Package names are as of this writing; check if an install fails.)

---

## 5. Shared Contract (EVERYONE builds against this)

> **Harneil owns `/shared/types.ts` and `/shared/mock.ts`.** Changes go through him and must be announced to the team. Every route and stub must match this section exactly.

### 5.1 Core types

```ts
type Tier = "strict" | "estimated";
type DateSource = "label" | "estimated" | "manual";
type Storage = "fridge" | "freezer" | "pantry" | "counter";
type ItemStatus = "active" | "eaten" | "wasted";
type Category =
  | "meat" | "poultry" | "fish" | "dairy" | "eggs" | "deli" | "leftovers"
  | "produce" | "bread" | "pantry" | "frozen" | "beverage" | "other";

interface Item {
  id: string;                 // uuid
  name: string;               // "Organic baby spinach"
  category: Category;
  tier: Tier;                 // ALWAYS derived by the server from category
  quantity: number;
  unit: string;               // "pcs", "g", "L", "pack"
  storage: Storage;
  purchaseDate: string;       // ISO date "2026-12-01", server-set via "Bought" button
  expiryDate: string;         // ISO date
  dateSource: DateSource;     // label = printed date, estimated = FoodKeeper, manual = user typed/corrected
  status: ItemStatus;         // new items are "active"
  outcomeAt?: string;         // ISO datetime, set when marked eaten/wasted
  foodkeeperId?: number;
  barcode?: string;
  imageUrl?: string;
  createdAt: string;          // ISO datetime
}
// NOTE: no price field for now (money saved is postponed).

type ExpiringItem = Item & { isExpired: boolean };

interface Stats {
  itemsEaten: number;
  itemsWasted: number;
  streakDays: number;
}
```

**streakDays:** the number of consecutive days, counting back from today (`Asia/Kuala_Lumpur`), on which nothing was marked wasted, starting no earlier than the date the first item was added. **`0` if no items have been added yet.**

### 5.2 Scan result (Jayden's output; NOT yet an Item)

```ts
interface ScanResult {
  name?: string;              // from Open Food Facts or user
  brand?: string;
  barcode?: string;
  categoryHint?: string;      // raw Open Food Facts category, may be messy
  labelExpiryDate?: string;   // ISO date, if OCR found a printed date
  ocrRawText?: string;
  ocrConfidence?: number;     // 0..1
}
```
Flow: `ScanResult` → `POST /api/expiry/estimate` → complete the item → `POST /api/items`.

### 5.3 Expiry estimate

```ts
interface EstimateRequest {
  name: string;
  storage: Storage;
  purchaseDate?: string;      // optional; server defaults to today (Asia/Kuala_Lumpur)
  categoryHint?: string;
  labelExpiryDate?: string;   // if provided, dateSource = "label" and this wins
}
interface EstimateResponse {
  category: Category;
  tier: Tier;                 // derived from category
  expiryDate: string;
  dateSource: DateSource;
  foodkeeperId?: number;
  needsUserDate: boolean;     // true if (strict tier AND no label date) OR (match confidence < 0.6 AND no label date)
  note?: string;              // e.g. "Conservative default used" / "Low-confidence match, please check the date"
}
```

### 5.4 Recipes

```ts
interface Recipe {
  id: string;
  title: string;
  servings: number;
  timeMinutes: number;
  ingredients: { name: string; amount: string; fromInventoryItemId?: string; missing?: boolean }[];
  steps: string[];
  usesExpiringItemIds: string[];   // soon-to-expire items this recipe uses
  wasteScore: number;              // 0..1, higher = rescues more soon-to-expire food
}
```

### 5.5 Shopping list

```ts
interface ShoppingListItem {
  name: string;
  quantity: number;
  unit: string;
  reason: string;             // "Needed for Spinach omelette; you have 0"
  alreadyHave?: number;       // amount in stock that was subtracted
}
```

### 5.6 Response format (every route)

- **Success:** always an object with named keys, never a bare array.
- **Errors:** `{ error: string }` with a proper HTTP status: `400` bad input (including "Item is not active"), `404` not found, `500` server error.

### 5.7 API endpoints

| Method | Path | Owner | Request | Success response |
|---|---|---|---|---|
| GET | `/api/items` | Harneil | none | `{ items: Item[] }` (active items only) |
| POST | `/api/items` | Harneil | `Item` minus `id`, `createdAt`, `status`, `outcomeAt`, **`tier`**; `purchaseDate` optional | `201 { item: Item }` |
| PATCH | `/api/items/:id` | Harneil | partial `Item` (no `id`, `createdAt`, `status`; `tier` ignored) | `{ item: Item }` |
| DELETE | `/api/items/:id` | Harneil | none | `{ ok: true }` (hard delete; "added by mistake"; not counted in stats) |
| POST | `/api/items/:id/eaten` | Harneil | none | `{ item: Item }` (status `eaten`, sets `outcomeAt`) |
| POST | `/api/items/:id/wasted` | Harneil | none | `{ item: Item }` (status `wasted`, sets `outcomeAt`) |
| GET | `/api/items/expiring?days=3[&expired=true]` | Harneil | query | `{ items: ExpiringItem[] }` |
| POST | `/api/expiry/estimate` | Harneil | `EstimateRequest` | `{ estimate: EstimateResponse }` |
| POST | `/api/notifications/subscribe` | Thejan | browser push subscription object | `{ ok: true }` |
| GET | `/api/stats` | Harneil | none | `{ stats: Stats }` |
| POST | `/api/ai/match` | Thejan | `{ name: string; categoryHint?: string }` | `{ match: { foodkeeperId: number; category: Category; confidence: number } }` |
| POST | `/api/ai/recipes` | Thejan | `{ inventory: Item[]; preferences?: string[] }` | `{ recipes: Recipe[] }` |
| POST | `/api/ai/shopping-list` | Thejan | `{ inventory: Item[]; plannedRecipes: Recipe[] }` | `{ list: ShoppingListItem[] }` |

### 5.8 Endpoint behavior rules

**Tier**
- Server always derives `tier` from `category`. Any `tier` in a POST/PATCH body is ignored. If `category` changes via PATCH, `tier` is recalculated.

**Expiring endpoint**
- `?days=3` → **upcoming** active items expiring within 3 days (today counts), soonest first, `isExpired: false`.
- `?days=3&expired=true` → upcoming **and** already-expired active items (`expiryDate < today`), each flagged with `isExpired`, sorted by `expiryDate` ascending (expired first). The Expiring Soon screen uses this.

**PATCH**
- Body is a partial `Item`. Backend ignores `id`, `createdAt`, `status`, `tier`.
- **Whenever `expiryDate` is in the body, the backend automatically sets `dateSource: "manual"`.** (Confirmed.)

**Eaten / wasted**
- Rows are kept (soft) so `/api/stats` can count them.
- Calling `/eaten` or `/wasted` on an item that isn't `active` returns `400 { error: "Item is not active" }`, so stats never double count.
- Plain `DELETE` is a hard delete for mistakes and does not count toward stats.

**Active only**
- `GET /api/items` and `/api/items/expiring` return `status: "active"` items only.

**Reminders**
- No user accounts. The cron job sends push to **every saved subscription**, and email to `REMINDER_EMAIL_TO` (demo address).

**AI routes**
- Thejan writes the logic as pure functions in `/ai`; route files in `/app/api/ai/*` are thin wrappers.

### 5.9 Mock data (`/shared/mock.ts`)

**Dates must be generated relative to today** (Malaysia time), never hardcoded, so the demo stays correct all week. Put these helpers in `/shared/dates.ts`; `mock.ts` and server code both import them:

```ts
export function todayKL(): string {
  // "YYYY-MM-DD" in Asia/Kuala_Lumpur
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
}
export function daysFromToday(n: number): string {
  const [y, m, d] = todayKL().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
```

Include **8 items** with these offsets (all valid `Item` objects; use the helper for `purchaseDate`, `expiryDate`, `outcomeAt`):

| # | Name | Category / tier | Status | expiryDate | dateSource |
|---|---|---|---|---|---|
| 1 | Whole milk | dairy / strict | active | today + 2 | label |
| 2 | Baby spinach | produce / estimated | active | today + 3 | estimated |
| 3 | Chicken breast | poultry / strict | active | today + 1 | manual |
| 4 | Yogurt | dairy / strict | active | today - 2 (**expired**) | label |
| 5 | Jasmine rice | pantry / estimated | active | today + 200 | estimated |
| 6 | Eggs | eggs / strict | active | today + 10 | label |
| 7 | Bananas | produce / estimated | **eaten** | today - 1 | estimated |
| 8 | Leftover fried rice | leftovers / strict | **wasted** | today - 2 | manual |

This gives two items expiring within 2 days, one expired, one eaten, one wasted, and a mix of date sources.

---

## 6. Team Split

### Kaung: Frontend + PWA (tests on Android)
README: `FRONTEND_README.md`

**Goal:** everything the user sees and touches. Installable, mobile-first, demo-ready.

**Deliverables**
1. App shell, navigation, responsive mobile-first layout
2. PWA: manifest, service worker, install prompt, offline inventory cache
3. Screens:
   - **Inventory:** sorted by expiry, color-coded urgency, "Use by" vs "Likely good until", source badges (**Verified from label / Estimated / Edited**), **Eaten** and **Wasted** buttons per item
   - **Add Item:** scan button, manual form, date correction, a **"Bought"** button that creates the item (server sets purchase date), a prompt for a date when `needsUserDate` is true (show the `note`)
   - **Expiring Soon:** uses `?expired=true` so expired items show flagged
   - **Recipes:** shows which expiring items each recipe rescues; lets the user select/plan recipes (**stored in `localStorage`**)
   - **Shopping List:** sends the planned recipes in the request body; shows reasons and what's already in stock
   - **Impact Dashboard:** items eaten, items wasted, streak (no money saved for now)
4. Notification opt-in UI (reads `NEXT_PUBLIC_VAPID_PUBLIC_KEY`), tested on a real Android phone
5. Loading, error, and empty states; demo polish

**Builds against:** `/shared/mock.ts` and `lib/mockApi.ts` mimicking every endpoint in 5.7 **including wrapped shapes**. Single `lib/api.ts` with `NEXT_PUBLIC_USE_MOCK=true/false`.

**Needs from others:** `<Scanner />` from Jayden (mock with a button returning a fake `ScanResult`); real API from Harneil later; the VAPID public key and the push payload format from Thejan early.

**Done when:** the full flow works on a real Android phone using mocks, then with real endpoints.

---

### Thejan: AI Features + Notifications
README: your own `/ai/README.md` (functions, prompts, provider split, how to test) and a **Notifications** section in `docs/BACKEND_README.md` (Harneil owns the file; you add the section).

**Goal:** all LLM-powered logic, plus the whole reminder pipeline. These are two independent workstreams, so you are never blocked on Harneil: build against the agreed interfaces (see "Thejan and Harneil: internal interfaces" below) and in-memory stubs, then swap in the real database when it lands.

**Suggested order:** (1) `llm.ts` + a first `matchItem` so Harneil's estimate can call it, (2) VAPID keys + the subscribe route so Kaung can test push, (3) recipes and shopping list, (4) push/email/reminders/cron, (5) reliability layer and tests.

#### Workstream A: AI
1. **`/ai/llm.ts`:** one `callLLM()` wrapper over ILMU (primary) and Gemini (fallback), with timeouts and fallback on error
2. **Item matching** (`/api/ai/match`): map messy names ("organic baby spinach 142g") to a FoodKeeper entry. Return `{ match: { foodkeeperId, category, confidence } }`. **Never output shelf-life numbers.** Confirm the **0.6** cutoff with Harneil (see the calibration tip in Section 3).
3. **Recipe generation** (`/api/ai/recipes`): 3 to 5 recipes ranked by expiry urgency. Fill `usesExpiringItemIds` and `wasteScore`. Use **active items only**; never suggest already-expired strict-tier items.
4. **Shopping list** (`/api/ai/shopping-list`): only what's missing; subtract current stock; include `reason` and `alreadyHave`; uses `plannedRecipes` from the request body.
5. **Reliability layer:** force JSON output, validate with `zod`, retry once on invalid output, fall back to the other provider, then to cached sample recipes so the demo never breaks.
6. Prompts in `/ai/prompts/`.

#### Workstream B: Notifications (moved from Harneil)
1. **VAPID keys:** generate with `npx web-push generate-vapid-keys`. **Post the public key to the team early** (safe to share). The private key goes only into Vercel env settings and `.env.local`.
2. **`POST /api/notifications/subscribe`:** validate the browser push subscription with `zod`, save it, return `{ ok: true }`.
3. **`lib/push.ts`:** send a push to one subscription; on a 404/410 response, delete that dead subscription.
4. **`lib/email.ts`:** email backup via Resend (or similar) to `REMINDER_EMAIL_TO`.
5. **`lib/reminders.ts`:** find items that need attention, build **one digest message per run** (not one per item), and send it to every saved subscription plus email. Suggested thresholds: strict tier within 2 days (including expired), estimated tier within 3 days. Finalize and document them.
6. **`/app/api/cron/reminders/route.ts`** (internal, protected by `CRON_SECRET`) and the schedule in `vercel.json`. **Verify current Vercel cron limits**; free plans may only allow a daily run.
7. **Push payload format** (agree with Kaung): `{ title: string; body: string; url?: string }`. Kaung's service worker (`public/sw.js`) shows it and opens `url` on click.

**Builds against:** `/shared/mock.ts`, a local copy of the FoodKeeper file, and in-memory stand-ins for Harneil's `lib/db.ts` helpers. No real DB or backend needed to start.

**Needs from others:** Harneil's `lib/db.ts` helper signatures and `FoodKeeperEntry` type (hour one). `ILMU_API_KEY`, `GEMINI_API_KEY`, `EMAIL_API_KEY`, and the VAPID keys in `.env.local`.

**Coordinate with:** Harneil (his estimate endpoint calls your `matchItem`; agree on the 0.6 cutoff and on AI-failure behavior), and Kaung (he builds Recipes/Shopping screens on your response types and the service worker on your push payload).

**Done when:** (A) three AI functions pass tests on mock inventory, including a deliberately bad LLM response and a simulated provider outage; (B) a test reminder arrives on a real Android phone and by email.

---

### Jayden: Input + Scanning

**Goal:** make adding food effortless. Biggest friction point and the riskiest piece technically.

**Paths (repo root):** `/scanner/` for components and `/app/dev/scan/page.tsx` for the standalone test page. (If you previously used `frontend/scanner/` paths, move them after Harneil's repo move lands.)

**Deliverables**
1. **Barcode scanner** component using ZXing
2. **Open Food Facts lookup** by barcode (handle "not found" gracefully)
3. **Date-photo OCR:** extract an ISO date from a label photo. Handle `DD/MM/YYYY`, `MM/DD/YY`, `EXP 12 DEC 26`, and ambiguous cases (flag low confidence so the user confirms). Options: Tesseract.js, or ILMU's vision model as a fallback (verify availability).
4. **Manual entry fallback** and date-correction path
5. **Standalone test page** (`/dev/scan`) that outputs `ScanResult` JSON

**Web first, phone later.** No phone is needed to start:
- ZXing works in any modern browser with a laptop webcam. Webcam works on `localhost`; production needs HTTPS (Vercel provides it).
- Test without a camera by decoding an **uploaded barcode image** or typing a barcode number.
- Open Food Facts is a plain HTTP call by barcode number.
- OCR can be built and tested on a laptop with photos of food labels.
- Phone testing comes later (autofocus, small/curved barcodes). Use the Vercel link or a tunnel (e.g. ngrok), since camera access needs HTTPS.

**Builds against:** the `ScanResult` type only. Exposes `<Scanner onResult={(r: ScanResult) => ...} />` for Kaung. Share the component API with Kaung in hour one.

**Risk note:** OCR is the riskiest part. If it runs long, cut to "barcode + manual date" and keep OCR as a stretch goal. Ask for help early.

**Done when:** scanning a real packaged item returns a clean `ScanResult` with a name, and a printed date when readable.

---

### Harneil: Backend Core, Data + Expiry Logic
README: `docs/BACKEND_README.md`

**Goal:** the contract, the database, the items API, and the rules that make dates trustworthy. You are the critical path early on, because everyone builds against your hour-one files. Notifications now belong to Thejan.

**Build order**
1. **Move the Next.js app to the repo root and delete `backend/`.** Everyone pulls after the push; **avoid big commits for the first hour** to prevent conflicts.
2. **Hour-one files (the team is blocked on these):** `/shared/types.ts`, `/shared/dates.ts`, `/shared/mock.ts` (relative dates), and `lib/tiers.ts` (the category → tier map from Section 3). Also the `FoodKeeperEntry` type and the `lib/db.ts` helper signatures below (in-memory versions are fine at first), so Thejan can build against them.
3. **Stubs for your routes** (items, eaten/wasted, expiring, estimate, stats) returning hardcoded mock data in the exact wrapped shapes. (Thejan stubs his own AI and notification routes.)
4. `.env.example` (Section 7), then `docs/BACKEND_README.md`
5. **Prisma + Supabase:** schema with the `Item` model **and a `PushSubscription` model**, `lib/db.ts`, Vercel project and env settings
6. **Real CRUD** for `/api/items` (incl. `status`, `outcomeAt`, eaten/wasted, tier derived from category, `400 { error: "Item is not active" }`)
7. **FoodKeeper loader and lookup** (`lib/foodkeeper.ts`, by item name + storage)
8. **`/api/expiry/estimate`:** tier rules, the 0.6 low-confidence rule, the default short date, `needsUserDate`; calls Thejan's `matchItem` (fallback: keyword/fuzzy matching; AI failure = confidence 0)
9. **`/api/items/expiring`** (with the `expired` flag and `isExpired`)
10. **`/api/stats`** (`itemsEaten`, `itemsWasted`, `streakDays`)
11. **Seed/reset script** (`prisma/seed.ts`) so the demo database is always in a known good state

**Rule:** when a stub becomes real, the response shape must not change.

**Done when:** an item with a printed date and one without return correct tier/date/source, and eaten/wasted update stats.

#### Thejan and Harneil: internal interfaces
Agree these in the first hour (5 minutes). They are what let you work in parallel, so keep the signatures stable even when the implementation changes.

```ts
// ai/match.ts (Thejan): called by Harneil's lib/estimate.ts
// Thejan ships a stub in hour one (simple keyword match); the real one replaces it.
// On AI failure it returns confidence 0.
export function matchItem(
  name: string,
  categoryHint?: string
): Promise<{ foodkeeperId: number; category: Category; confidence: number }>;

// lib/foodkeeper.ts (Harneil): used by Thejan's matching and Harneil's estimate
// Until it lands, Thejan reads /data/foodkeeper.json directly.
export function getFoodKeeperEntries(): FoodKeeperEntry[];
export function getShelfLifeDays(foodkeeperId: number, storage: Storage): number | null;

// lib/db.ts (Harneil): used by Thejan's reminders and subscribe route
// Harneil pushes these with in-memory implementations in hour one;
// the Prisma versions replace them without changing signatures.
export function listExpiringItems(days: number, includeExpired?: boolean): Promise<ExpiringItem[]>;
export function saveSubscription(sub: PushSubscriptionJSON): Promise<void>;
export function listSubscriptions(): Promise<PushSubscriptionJSON[]>;
export function deleteSubscription(endpoint: string): Promise<void>;
```
`FoodKeeperEntry` goes in `/shared/types.ts`; Harneil defines it after looking at the dataset.

**Helping each other:** whoever finishes their list first picks up Jayden's OCR (the riskiest piece), then helps Kaung with polish and real-phone testing.

---

## 7. Repo Structure and Setup

**The Next.js app lives at the repo root.** Harneil scaffolds this skeleton in the first hour (empty files are fine); each person then fills in their own area.

> **This tree is a recommendation, not a rule.** Add files and folders freely inside your own area as the project grows: split large files, add `hooks/`, `utils/`, `__tests__/`, extra components, more prompts, and so on. What must **not** change: the paths and contents of `/shared` (only Harneil edits it), other people's areas, and the existing file names in this tree that others import from. If you add a new **top-level** folder, tell the team so we don't get two people creating similar ones.

```
food-waste-app/                      repo root = the Next.js app
|
|-- app/                             Next.js App Router
|   |-- layout.tsx                   app shell, nav, PWA meta tags            (Kaung)
|   |-- page.tsx                     Inventory (home screen)                  (Kaung)
|   |-- add/page.tsx                 Add Item: scan, manual form, "Bought"    (Kaung)
|   |-- expiring/page.tsx            Expiring Soon (uses ?expired=true)       (Kaung)
|   |-- recipes/page.tsx             Recipes + plan/select                    (Kaung)
|   |-- shopping-list/page.tsx       Shopping list                            (Kaung)
|   |-- impact/page.tsx              Impact dashboard                         (Kaung)
|   |-- dev/scan/page.tsx            standalone scanner test page             (Jayden)
|   `-- api/                         backend route handlers
|       |-- items/route.ts                       GET list, POST create        (Harneil)
|       |-- items/[id]/route.ts                  PATCH, DELETE                (Harneil)
|       |-- items/[id]/eaten/route.ts            POST                         (Harneil)
|       |-- items/[id]/wasted/route.ts           POST                         (Harneil)
|       |-- items/expiring/route.ts              GET                          (Harneil)
|       |-- expiry/estimate/route.ts             POST                         (Harneil)
|       |-- notifications/subscribe/route.ts     POST                         (Thejan)
|       |-- stats/route.ts                       GET                          (Harneil)
|       |-- cron/reminders/route.ts              internal, protected by CRON_SECRET; not in the contract (Thejan)
|       `-- ai/
|           |-- match/route.ts                   POST, thin wrapper           (Thejan)
|           |-- recipes/route.ts                 POST, thin wrapper           (Thejan)
|           `-- shopping-list/route.ts           POST, thin wrapper           (Thejan)
|
|-- components/                      shared UI pieces                          (Kaung)
|   |-- ItemCard.tsx                 one inventory row with Eaten/Wasted buttons
|   |-- ExpiryBadge.tsx              "Use by" vs "Likely good until", urgency colors
|   |-- SourceBadge.tsx              Verified from label / Estimated / Edited
|   |-- RecipeCard.tsx
|   |-- BottomNav.tsx
|   `-- states/                      Loading, Error, Empty
|
|-- scanner/                         input + scanning                          (Jayden)
|   |-- Scanner.tsx                  <Scanner onResult={(r: ScanResult) => ...} />
|   |-- barcode.ts                   ZXing decode (camera, uploaded image)
|   |-- openFoodFacts.ts             barcode -> name/brand/category hint
|   |-- ocrDate.ts                   OCR text from a label photo
|   `-- parseDate.ts                 text -> ISO date + confidence
|
|-- ai/                              LLM logic as pure functions               (Thejan)
|   |-- llm.ts                       callLLM(): ILMU primary, Gemini fallback
|   |-- match.ts                     name -> FoodKeeper entry + confidence
|   |-- recipes.ts                   expiry-first recipe generation
|   |-- shoppingList.ts              missing-items list
|   |-- schemas.ts                   zod schemas for LLM output
|   |-- fallbacks.ts                 cached sample recipes for demo safety
|   |-- prompts/                     prompt files, easy to tweak
|   `-- README.md
|
|-- lib/                             app logic shared by pages and routes
|   |-- api.ts                       frontend API wrapper with mock switch     (Kaung)
|   |-- mockApi.ts                   mimics every endpoint using /shared/mock  (Kaung)
|   |-- db.ts                        Prisma client                             (Harneil)
|   |-- foodkeeper.ts                lookup by item name + storage             (Harneil)
|   |-- tiers.ts                     category -> tier rules                    (Harneil)
|   |-- estimate.ts                  tier + expiry + 0.6 low-confidence rule   (Harneil)
|   |-- stats.ts                     eaten/wasted counts + streak              (Harneil)
|   |-- reminders.ts                 find expiring items, build messages       (Thejan)
|   |-- push.ts                      web-push sending                          (Thejan)
|   |-- email.ts                     email backup                              (Thejan)
|   `-- errors.ts                    helper returning { error } + status       (Harneil)
|
|-- shared/                          THE CONTRACT                              (Harneil owns)
|   |-- types.ts                     Item, Stats, ScanResult, Recipe, ...
|   |-- dates.ts                     todayKL(), daysFromToday() (Asia/Kuala_Lumpur)
|   `-- mock.ts                      8 mock items with relative dates
|
|-- data/
|   `-- foodkeeper.json              parsed USDA FoodKeeper data               (Harneil)
|
|-- prisma/
|   |-- schema.prisma                                                          (Harneil)
|   `-- seed.ts                      seed/reset script for a known-good demo DB
|
|-- public/                          PWA assets                                (Kaung)
|   |-- manifest.json
|   |-- sw.js                        service worker (cache + push)
|   `-- icons/
|
|-- docs/
|   |-- PROJECT_BRIEF_v3.md          this file
|   |-- BACKEND_README.md            (Harneil)
|   |-- FRONTEND_README.md           (Kaung)
|   `-- pitch/                       deck, script, real-user screenshots/quotes
|
|-- .env.example                     names only, no real values
|-- .gitignore
|-- package.json                     includes "postinstall": "prisma generate"
|-- tsconfig.json
|-- next.config.js
|-- vercel.json                      cron schedule
`-- README.md                        short: what it is, how to run it, link to /docs
```

**Who touches what:** each person works inside their own files. `/shared` is the only place everyone depends on, and only Harneil edits it. Some files sit in shared folders but belong to Thejan: `/app/api/ai/*`, the notification routes (`subscribe`, `cron/reminders`), and `lib/push.ts`, `lib/email.ts`, `lib/reminders.ts`.

**Rules:** small frequent commits, branch per feature, PRs into `main`, merge/rebase often. Import types from `/shared/types.ts`; never redefine them.

### READMEs
- `docs/BACKEND_README.md` (Harneil) and `docs/FRONTEND_README.md` (Kaung) cover setup, env vars, folder map, endpoint/screen checklists, and conventions.
- Update their endpoint tables, paths, and env vars to match **this brief**.

### Environment variables (`.env.example`)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Supabase pooled connection (port 6543, `?pgbouncer=true`) |
| `DIRECT_URL` | Supabase direct connection (migrations) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Web Push public key (browser-readable; needs the `NEXT_PUBLIC_` prefix) |
| `VAPID_PRIVATE_KEY` | Web Push private key (server only) |
| `EMAIL_API_KEY` | Email backup provider |
| `REMINDER_EMAIL_TO` | Demo email recipient for reminders |
| `ILMU_API_KEY` | ILMU API (primary AI) |
| `GEMINI_API_KEY` | Gemini API (fallback AI) |
| `CRON_SECRET` | Protects the reminder endpoint |
| `NEXT_PUBLIC_USE_MOCK` | `true` = frontend uses mocks |

### Secrets and `.gitignore`
Add to the root `.gitignore`:
```
.env
.env.*
!.env.example
```
- `.env.*` also covers `.env.local`. `!.env.example` keeps the example file tracked (names with blank/fake values).
- If a real `.env` was ever committed: `git rm --cached .env`, commit, and **regenerate any keys that were pushed**.
- Share real values privately (not via the repo). Vercel env settings hold the production values.

### Vercel
One deployment. Because the app is at the repo root, no Root Directory setting is needed.

---

## 8. First Hour (everyone together)

1. Read this brief. Confirm the 0.6 cutoff (Thejan + Harneil).
2. Harneil moves the app to the root, deletes `backend/`, and pushes. **Everyone pulls; no big commits meanwhile.**
3. Harneil pushes `/shared/types.ts` and `/shared/mock.ts`.
4. Create `.gitignore`, `.env.example`; deploy a blank app to Vercel.
5. Jayden shares the `<Scanner>` API with Kaung. Thejan shares AI function signatures. Harneil shares the stub endpoints. Thejan posts the VAPID public key. **Thejan and Harneil agree on the internal interfaces in Section 6.**
6. Split off to work solo.

---

## 9. Schedule (deadline: Dec 8, 12:00 pm; suggested)

| Date | Focus |
|---|---|
| Dec 1 | Setup: repo move, contract, blank deploy, env vars |
| Dec 2 to 4 | Parallel build against mocks. Swap in real modules as they land. |
| Dec 5 to 6 | **Integration** (protect this block), real-phone testing |
| Dec 7 | Polish, bug fixes, demo rehearsal, pitch deck/script, real-user screenshots/quotes |
| Dec 8 (morning) | Final check on the deployed link, submit **before 12:00 pm** |

---

## 10. Integration Order

1. Frontend ↔ real `/api/items` (CRUD, eaten/wasted)
2. Scanner → `/api/expiry/estimate` → create item
3. AI matching plugged into the estimate endpoint (with 0.6 rule)
4. Recipes + shopping list with real inventory
5. Expiring endpoint and Expiring Soon screen
6. Reminders and push notifications
7. Stats → dashboard

---

## 11. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Manual entry friction | Barcode + OCR + FoodKeeper auto-estimates |
| OCR unreliable | Fall back to manual date; flag low confidence for confirmation |
| LLM bad output or provider outage | `zod` validation, retry, ILMU→Gemini fallback, cached fallback recipes |
| LLM invents shelf life | Not allowed by design; numbers come from FoodKeeper only |
| Wrong category → wrong tier | Tier derived from category; low-confidence matches (<0.6) force a user date check |
| iOS push limits | Test on demo phones; email backup; demo with app added to Home Screen |
| Vercel cron limits | Verify current limits; consider a manual "send test reminder" trigger for the demo (needs team OK before adding an endpoint) |
| Prisma/Supabase build errors on Vercel | `postinstall: prisma generate`, pooled URL with `?pgbouncer=true`, `DIRECT_URL` for migrations |
| Repo move conflicts | Harneil moves first; no big commits for an hour; everyone pulls |
| Integration chaos | Shared contract, mocks, protected integration block |
| Thejan/Harneil waiting on each other | Agree the internal interfaces in hour one; each ships in-memory/stub versions first; signatures stay stable |
| Contract drift | Harneil owns types; changes announced; stubs match exactly |
| Judges polluting demo data | Seed/reset script |
| Scope creep | One polished end-to-end flow; money saved postponed |
| Food safety liability | Hedged wording; never promise safety |
| Leaked secrets | `.gitignore` rules; rotate any key that was ever committed |

---

## 12. Demo and Pitch Plan

**Demo flow (one polished path):**
1. Scan a packaged item → name auto-fills
2. Photo the date → "Verified from label" badge
3. Add produce → "Likely good until" with "Estimated" badge
4. Expiring Soon alert (and a push notification on a phone)
5. Generate recipes that rescue the soonest-expiring items
6. Generate a shopping list that subtracts current stock
7. Mark items eaten/wasted and finish on the Impact Dashboard (items eaten, wasted, streak)

**Pitch points:**
- Real problem with real stats (households waste roughly a third of their food; verify the exact figure before citing)
- Accuracy story: tiered safety, sourced data (USDA FoodKeeper), transparent badges, user can correct
- "AI matches, the dataset decides" as the trust angle
- **Real user evidence:** each teammate picks ONE real user this week (family/flatmate) and collects genuine screenshots and quotes
- **Roadmap:** money-saved tracking (prices), native app, reliable background notifications, grocery-store integrations, household sharing

---

## 13. Open Questions

- **0.6 confidence cutoff:** Thejan to confirm it works with his scores (see calibration tip)
- **Default short date** for low-confidence/strict items (suggested: purchase date + 2 days); Harneil to define and document
- **Vercel cron limits** and whether to add `POST /api/notifications/test` for demos
- **ILMU details** (endpoints, models, vision/OCR availability, rate limits): verify in ILMU docs
- **Gemini's role:** pure fallback, or also vision/OCR? Thejan decides and documents
- Which phones will be used for the demo

*Resolved since v2:* repo layout, database, PATCH rule, streak definition, expired boundary, eaten/wasted on non-active items, planned recipes storage, VAPID env name.

---

## 14. Starter Prompt for Each Teammate's AI

Paste this into your AI assistant with `PROJECT_BRIEF_v3.md` attached, filling in your name:

> I'm **[NAME]** on a 4-person hackathon team building a food waste PWA (deadline Dec 8, 12pm). I've attached `PROJECT_BRIEF_v3.md`. Read it fully. My role is the section for **[NAME]** under "Team Split". The Next.js app lives at the repo root; use the paths in Section 7. The file structure there is a recommendation: I may add or split files in my own area, but I won't change `/shared` or other people's areas without asking. Build only my deliverables. Use the exact types, wrapped responses, endpoints, and behavior rules in Section 5 (the Shared Contract), and build against mocks so I'm never blocked on teammates. Use TypeScript and Next.js. Ask me before changing anything in the contract. Start by proposing a file plan for my area, then implement the first deliverable.

---

## 15. Change Log

### v2 → v3
| Change | Details |
|---|---|
| Work split | Notifications (subscribe route, push, email, reminders, cron, VAPID keys) moved from Harneil to Thejan, with internal interfaces between them. Harneil keeps contract, DB, items API, FoodKeeper, estimate, expiring, stats, seed. |
| File structure | Marked as a recommendation; owners may extend it inside their own area |
| Tech stack + structure | Section 4 now lists each tool with what it's for and who uses it, plus bootstrap commands. Section 7 has a full annotated file tree with owners; date helpers moved to `/shared/dates.ts`; READMEs live in `/docs`. |
| Repo layout | One Next.js app at the repo root; `frontend/` and `backend/` removed (Harneil moves it first) |
| Database | Supabase + Prisma, with `postinstall: prisma generate`, pooled `DATABASE_URL` (`?pgbouncer=true`), and `DIRECT_URL` |
| AI providers | ILMU (primary) + Gemini (fallback) behind `callLLM()` in `/ai/llm.ts`; replaces Claude |
| Tier | Always derived from category on the server; client `tier` removed from POST body and ignored on PATCH |
| Low confidence | Match confidence < 0.6 and no label date → `needsUserDate: true`, short default date, note. AI failure = confidence 0. |
| `needsUserDate` | Now also true for low-confidence matches (see 5.3) |
| Expired boundary | `expiryDate < today` in `Asia/Kuala_Lumpur`; expiring today = upcoming |
| Eaten/wasted | `400 { error: "Item is not active" }` on non-active items |
| PATCH | Confirmed: auto `dateSource: "manual"` when `expiryDate` changes |
| Streak | Defined; `0` if no items yet |
| Mock data | 8 items; dates generated relative to today with helpers |
| Planned recipes | Frontend `localStorage`, sent in the body to the shopping-list route |
| Reminders | No users; push to all subscriptions, email to `REMINDER_EMAIL_TO` |
| Env vars | Added `DIRECT_URL`, `REMINDER_EMAIL_TO`, `ILMU_API_KEY`, `GEMINI_API_KEY`; renamed to `NEXT_PUBLIC_VAPID_PUBLIC_KEY`; removed `LLM_API_KEY` |
| Schedule | Dated plan to the Dec 8, 12pm deadline |
| Pitch | One real user each; hackathon details noted |

### v1 → v2
Wrapped responses and error shape; `status`/`outcomeAt` on `Item`; separate eaten/wasted endpoints; `Stats` type; `?expired=true` on the expiring endpoint; purchase date set server-side in Malaysia time; money saved postponed; web-first scanning plan; stubs-first backend build order; `.gitignore` and README guidance.
