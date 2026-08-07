# RepairStock Frontend

React 18 (CRA + craco) frontend for RepairStock — staff/admin, retailer portal, and public
marketing/tracking pages, plus a Capacitor-wrapped Android build.

**Use Yarn, not npm.** The repo pins `packageManager: yarn@1.22.22`, and a known
`ajv`/`ajv-keywords` version conflict in `react-scripts`' toolchain can make a plain `npm install`
deadlock.

## Setup

```bash
yarn install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
yarn start
```

Runs at [http://localhost:3000](http://localhost:3000). Leave `REACT_APP_BACKEND_URL` empty in
`.env` for auto-detection (looks for the backend on the same host, port 8000).

## Scripts

- `yarn start` — dev server
- `yarn build` — production build to `build/`
- `yarn test` — CRA's test runner

## Structure

- `src/features/<domain>/` — the core staff POS/inventory screens (auth, products, customers,
  suppliers, sales, purchases, payments, repairs, service booking), each with its own
  `components/` subfolder
- `src/pages/` — standalone routes without a dedicated feature module: marketing pages
  (about/contact/services), public repair tracking, and the retailer-portal + a few staff-admin
  screens (users, reports, RMAs, ledger)
- `src/components/` — shared UI: `ui/` (shadcn/radix primitives), `layouts/` (per-portal page
  shells), and a few genuinely cross-feature components
- `src/utils/security.js` — token storage, session timeout, CSRF, security-event logging

## Android (Capacitor)

`android/` is a Capacitor-generated native project that bundles this same frontend into an
installable APK. Building it requires a backend URL baked in at build time (the app can't
auto-detect a backend the way a browser tab can) — see `.env.production.local` (gitignored, not
committed). Typical rebuild cycle after a frontend change:

```bash
REACT_APP_BACKEND_URL=https://your-backend-url yarn build
npx cap sync android
cd android && ./gradlew assembleDebug
```
