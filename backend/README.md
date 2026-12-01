# Backend

Owner: **Harneil** (AI routes by **Thejan**)

The data layer and expiry logic for the food waste app. Part of the same Next.js + TypeScript project as the frontend. API routes live in `/app/api`.

## What this covers
- Items database and CRUD API
- USDA FoodKeeper lookup
- Tier rules (strict vs. estimated) and expiry estimation
- Reminders and push/email notifications
- Stats for the impact dashboard
- AI routes (`/api/ai/*`), implemented by Thejan in `/ai`

## Tech
- Next.js route handlers (TypeScript)
- Database: **[DECIDE: Supabase/Postgres or SQLite + Prisma]**
- Notifications: `web-push` (Web Push), **[Resend or similar]** for email backup
- Scheduled job: Vercel Cron (or equivalent)
- Validation: `zod`

## Setup
```bash
git clone <repo-url>
cd <repo>
npm install
cp .env.example .env.local   # then fill in values
npm run dev                  # http://localhost:3000
```

## Environment variables
| Name | Purpose |
|---|---|
| `DATABASE_URL` | DB connection string |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push keys (generate with `npx web-push generate-vapid-keys`) |
| `EMAIL_API_KEY` | Email backup provider |
| `LLM_API_KEY` | Used by Thejan's AI routes |
| `CRON_SECRET` | Protects the reminder endpoint |

Never commit `.env.local`.

## Folder map
```
/shared/types.ts      Shared contract (this README's source of truth)
/shared/mock.ts       Mock data
/data/foodkeeper.json Parsed USDA FoodKeeper data
/app/api/...          Route handlers
/lib/foodkeeper.ts    Lookup by item name + storage
/lib/tiers.ts         Category -> tier rules
/lib/reminders.ts     Expiring-soon + push/email sending
```

## Data contract
Defined in `/shared/types.ts` (`Item`, `EstimateRequest`, `EstimateResponse`, etc.). **Do not change without telling the team.** Link to the brief: `PROJECT_BRIEF.md` Section 5.

## Endpoints
| Method | Path | Description | Status |
|---|---|---|---|
| GET | `/api/items` | List items | [ ] stub [ ] real |
| POST | `/api/items` | Create item | [ ] stub [ ] real |
| PATCH | `/api/items/:id` | Update (sets `dateSource: "manual"` on date edits) | [ ] stub [ ] real |
| DELETE | `/api/items/:id` | Remove item | [ ] stub [ ] real |
| GET | `/api/items/expiring?days=3` | Soonest-expiring first | [ ] stub [ ] real |
| POST | `/api/expiry/estimate` | Tier + expiry date + source | [ ] stub [ ] real |
| POST | `/api/notifications/subscribe` | Save push subscription | [ ] stub [ ] real |
| GET | `/api/stats` | Impact numbers | [ ] stub [ ] real |
| POST | `/api/ai/match` | FoodKeeper matching (Thejan) | [ ] stub [ ] real |
| POST | `/api/ai/recipes` | Recipes (Thejan) | [ ] stub [ ] real |
| POST | `/api/ai/shopping-list` | Shopping list (Thejan) | [ ] stub [ ] real |

Add a request/response example for each endpoint as it becomes real.

## Expiry rules
- **Strict tier:** meat, poultry, fish, dairy, eggs, deli, leftovers. Printed date required, or a conservative FoodKeeper default. Set `needsUserDate: true` when no label date is given.
- **Estimated tier:** produce, bread, pantry, frozen. `expiryDate = purchaseDate + FoodKeeper shelf life` for the item and storage method.
- A label date always wins over an estimate.
- Shelf-life numbers come **only** from FoodKeeper. The AI picks the matching entry and never invents numbers.

## Reminders
Describe here: how often the cron runs, how "expiring soon" is defined per tier (strict alerts earlier), and how email fallback works.

## Testing
How to run tests, and how to send a test push to a real phone.

## Known issues / TODO
- [ ] ...

## Conventions
- Branch per feature, PR into `main`, small frequent commits
- Validate all request bodies with `zod`
- Return consistent error shapes: `{ error: string }`