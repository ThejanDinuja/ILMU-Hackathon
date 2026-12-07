# PantryPal backend notes

Owner: Harneil (backend, data, expiry logic, shared contract). Live app: https://ilmu-hackathon-blond.vercel.app

This file explains how the backend decides expiry dates, where the data comes from, how to run and check it, and what it does not do yet.

## How the backend is organised

- API routes are Next.js route handlers under `app/api/*`. Request and response shapes live in `shared/types`.
- `lib/db.ts` picks the data layer at startup. With `DATABASE_URL` set it uses `lib/dbPrisma.ts` (Prisma on Supabase Postgres). Without it, it falls back to an in-memory store, `lib/dbMemory.ts`, so the app still runs locally with no database.
- Dates use Kuala Lumpur time (UTC+8) so "today" matches what the user sees.

Environment variables the backend reads:

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | Pooled Postgres connection (Supabase, with `?pgbouncer=true&connection_limit=1`) |
| `DIRECT_URL` | Direct Postgres connection for Prisma migrations and seeding |
| `ILMU_API_KEY` or `GEMINI_API_KEY` | AI matching, recipes and shopping list. Without a key the AI calls fail safe (see below) |

Notification keys are owned by the notifications module.

## API routes

| Route | What it does |
| --- | --- |
| `GET /api/items`, `POST /api/items` | List active items; create an item (validated, returns 201) |
| `PATCH /api/items/:id`, `DELETE /api/items/:id` | Edit or delete an item |
| `POST /api/items/:id/eaten`, `POST /api/items/:id/wasted` | Record an outcome. Only active items can change; a second call returns 400 |
| `GET /api/items/expiring?days=&expired=` | Items expiring within N days, optionally including expired ones |
| `POST /api/expiry/estimate` | Suggest an expiry date for an item (rules below) |
| `GET /api/stats` | Eaten, wasted and streak numbers for the Impact screen |
| `POST /api/ai/match`, `/api/ai/recipes`, `/api/ai/shopping-list` | AI matching, recipe ideas, shopping list |
| `POST /api/notifications/subscribe` | Store a push subscription |

Invalid input returns 400 with an `error` message. Unknown ids return 404.

## Expiry rules ("AI matches, the dataset decides")

1. **A printed label date always wins.** The result has `dateSource: "label"` and no question is asked.
2. **Shelf-life numbers come only from the USDA FoodKeeper dataset.** The AI never produces a number of days. It only helps pick which FoodKeeper entry an item is.
3. **Two tiers.**
   - Strict: meat, poultry, fish, dairy, eggs, deli, leftovers, other. The app always asks the user for the printed date.
   - Estimated: produce, bread, pantry, frozen, beverage. The app suggests a date, marked `dateSource: "estimated"`.
4. **Conservative on purpose.** The estimate uses the shortest end of the FoodKeeper range for the chosen storage (fridge, freezer or pantry; counter uses the pantry range).
5. **Fail safe.** If the AI match has confidence below 0.6, or the entry has no usable range for that storage, the estimate falls back to purchase date plus 2 days and sets `needsUserDate: true` with a note asking the user to check the date.

Code: `lib/estimate.ts` (rules), `lib/foodkeeper.ts` (lookups), `lib/tiers.ts` (category to tier).

## FoodKeeper data

- Source: USDA FSIS FoodKeeper dataset (public domain), 661 product entries; 612 have at least one shelf-life range.
- `data/foodkeeper.json` is generated, not hand-edited. Rebuild it from the raw download with:
  `npx tsx scripts/build-foodkeeper.ts /path/to/raw.json`
- Parsing rules (`lib/foodkeeperParse.ts`): date-of-purchase columns win over the plain columns; months count as 30 days, years as 365, hours are rounded down to whole days; entries marked "when ripe", "indefinitely", "not recommended" or "package use-by date" give no range.
- Tests for the parser and lookups: `npx tsx scripts/test-foodkeeper.ts` (20 checks).

## AI matching safety (`ai/match.ts`)

The matcher gives the model a shortlist of 25 FoodKeeper candidates. Any answer outside the shortlist is rejected. On any error (including a missing API key) it returns a "no match" result with confidence 0, which triggers the conservative default above.

## Running and checking

- Seed demo data (6 active, 18 eaten, 6 wasted): `npm run db:seed`. Run it right before a demo or judging.
- Parser tests: `npx tsx scripts/test-foodkeeper.ts`.
- On 7 Dec 2026 a scripted check of the live API (pages, create/edit/delete, validation, expiring list, eaten/wasted, stats, estimates, AI routes) passed 71 of 71 checks. The data was back at the seed baseline afterwards.

## Known limits

- No per-user accounts. Sign-in is UI only, so all users see the same items.
- Reminder notifications are sent by a Vercel cron once a day at 08:00 UTC (16:00 Kuala Lumpur).
- Recipe generation takes around 13 seconds on the live site.
- Items are not yet scoped to a household, and there is no money-saved tracking.
