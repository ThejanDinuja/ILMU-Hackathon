# Frontend

Owner: **Kaung** (scanner component by **Jayden**)

The user-facing PWA for the food waste app. Mobile-first, installable, tested on Android.

## What this covers
- App shell, navigation, responsive layout
- PWA: manifest, service worker, install prompt, offline inventory
- Screens: Inventory, Add Item, Expiring Soon, Recipes, Shopping List, Impact Dashboard
- Notification opt-in UI

## Tech
- Next.js (React) + TypeScript
- Styling: **[DECIDE: Tailwind / CSS modules]**
- PWA: **[next-pwa or manual service worker]**
- Data: a single `api.ts` wrapper with a mock switch

## Setup
```bash
git clone <repo-url>
cd <repo>
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3000
```

### Mock mode
Set in `.env.local`:
```
NEXT_PUBLIC_USE_MOCK=true    # uses /shared/mock.ts, no backend needed
```
Set to `false` to call the real `/api/*` endpoints. All screens go through `lib/api.ts`, so switching is a one-line change.

### Testing on a phone
- Deployed link: open the Vercel URL on the Android phone
- Local: use a tunnel (e.g. ngrok) because camera and service workers need HTTPS
- Install test: Chrome menu -> "Add to Home screen"

## Folder map
```
/app                     Pages and layouts
/app/(screens)/...       Inventory, add, expiring, recipes, shopping, impact
/components              Reusable UI (ItemCard, ExpiryBadge, etc.)
/lib/api.ts              API wrapper with mock switch
/lib/mockApi.ts          Mimics every endpoint using /shared/mock.ts
/public/manifest.json    PWA manifest
/public/sw.js            Service worker
/scanner                 Jayden's <Scanner /> component (do not edit)
/shared                  types.ts and mock.ts (Harneil owns)
```

## Screens checklist
| Screen | Key requirements | Status |
|---|---|---|
| Inventory | Sorted by expiry, color-coded urgency, correct label per tier | [ ] |
| Add Item | Scan, manual form, date correction, prompt when `needsUserDate` is true | [ ] |
| Expiring Soon | Soonest first, clear "use now" cue | [ ] |
| Recipes | Shows which expiring items each recipe rescues | [ ] |
| Shopping List | Shows reason and what you already have | [ ] |
| Impact Dashboard | Money saved, food rescued, streak | [ ] |

## UI rules (important for trust)
- Strict tier shows **"Use by"**. Estimated tier shows **"Likely good until"** with an **Estimated** badge.
- Every date shows its source badge: **Verified from label**, **Estimated**, or **Edited**.
- Users can tap any date to correct it (this becomes `dateSource: "manual"`).
- Never word anything as a guarantee of safety.
- Every screen needs loading, error, and empty states.

## Integration points
- **Scanner (Jayden):** `<Scanner onResult={(r: ScanResult) => ...} />`. Until it's ready, use a mock button that returns a fake `ScanResult`.
- **Backend (Harneil):** endpoints listed in `PROJECT_BRIEF.md` Section 5.6.
- **AI (Thejan):** `/api/ai/recipes` and `/api/ai/shopping-list`.

## PWA checklist
- [ ] Manifest with icons and theme color
- [ ] Service worker registered
- [ ] Inventory available offline
- [ ] Install prompt works on Android
- [ ] Push permission flow and test notification received

## Known issues / TODO
- [ ] ...

## Conventions
- Branch per feature, PR into `main`, small frequent commits
- Import types from `/shared/types.ts`, never redefine them
- Mobile-first: design for a ~390px wide screen first

