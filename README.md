# Housemate

## Phase 6 beta operations

Beta readiness assets are:

- `BETA.md` for recruitment, weekly checks, success targets, and incident gates
- `STORE_REVIEW.md` for Apple and Google review accounts and store metadata
- `.maestro/beta-smoke.yaml` for the cross-platform beta smoke flow
- `supabase/tests/permissions.sql` for outsider and removed-member permission tests
- `scripts/beta-status.js` for the week-4 beta exit report

```bash
npm run test:beta
node scripts/beta-status.js beta-report.json
```

## Phase 3 money

The Money experience now supports expense entry and editing, equal/exact/percentage splits, balances, suggested payments, settlements, and monthly recurring costs. Money writes go through Supabase functions; the app blocks saving while offline and refreshes through Realtime.

## Phase 4 household tasks

The app now includes chore rotations, completion and undo, away dates, shopping items, low supplies, house rules, and Home summaries. Household task writes are routed through guarded Supabase functions.

## Phase 5 reminders and store readiness

The app now includes opt-in push reminder registration, reminder preference and quiet-hour settings, household JSON export, account deletion confirmation, Sentry initialization, and privacy/support/deletion web pages. The repository includes an encrypted weekly Supabase backup workflow.

## Phase 2 foundation

This repository now contains the Expo Router application foundation, Supabase migrations, auth flows, theme support, and CI scaffolding.

Copy `.env.example` to `.env.local` and set the Supabase and OAuth values before using sign-in or database flows.

```bash
npm install
npm run typecheck
npm test
npm start
```

Development builds are required for native sign-in. Expo Go is not used.

Start or stop the Expo development server with the repository scripts:

```bash
./start.sh
./stop.sh
```

The scripts write runtime information to `.housemate.pid` and `.housemate.log`.
Use `./start.sh web` to explicitly start a browser preview at http://localhost:8081.

## Supabase

```bash
supabase migration up
supabase functions deploy reminders --no-verify-jwt
supabase functions deploy delete-account
```

## Phase 1 clickable prototype

The dependency-free prototype demonstrates the planned mobile flows before the Expo application is created in Phase 2.

Run it with:

```bash
npm run dev
```

Then open http://127.0.0.1:4173.

Prototype coverage:

- Five-tab navigation: Home, Money, Chores, Shopping, and House
- Add-expense and settlement flows
- Chore completion and undo
- Shopping item completion
- Light, Dark, and System themes
