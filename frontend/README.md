# RepairStock Frontend

React 18 (CRA + craco) frontend for RepairStock — the staff/admin app (the primary surface,
distributed as a Capacitor-wrapped Android APK) plus a retailer login whose portal is currently a
"Coming Soon" placeholder. There's no public marketing site; the root route is Staff Login.

**Use Yarn, not npm.** The repo pins `packageManager: yarn@1.22.22`, and a known
`ajv`/`ajv-keywords` version conflict in `react-scripts`' toolchain can make a plain `npm install`
deadlock.

## Setup

```bash
yarn install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
yarn start
```

Runs at [http://localhost:3000](http://localhost:3000) and opens directly to Staff Login. Leave
`REACT_APP_BACKEND_URL` empty in `.env` for auto-detection (looks for the backend on the same
host, port 8000).

## Scripts

- `yarn start` — dev server
- `yarn build` — production build to `build/`
- `yarn test` — CRA's test runner

## Structure

- `src/features/<domain>/` — the core staff POS/inventory screens (auth, products, customers,
  suppliers, sales, purchases, payments, repairs, dashboard), each with its own `components/`
  subfolder
- `src/pages/` — standalone routes without a dedicated feature module: `Parties.js` (Customers +
  Suppliers merged into one tabbed page), `Reports.js` (sales/profit/ledger/outstanding tabs),
  `Users.js` (staff/admin management), plus the retailer-side pages (currently unrouted behind a
  "Coming Soon" placeholder — see `App.js`)
- `src/components/` — shared UI: `ui/` (shadcn/radix primitives), `layouts/` (`StaffLayout.jsx` —
  the floating bottom nav + FAB; `RetailerLayout.jsx`), and a few genuinely cross-feature
  components
- `src/utils/security.js` — token storage, session timeout, CSRF, security-event logging

## Android (Capacitor)

`android/` is a Capacitor-generated native project that bundles this same frontend into an
installable APK. Building it requires a backend URL baked in at build time (the app can't
auto-detect a backend the way a browser tab can) — see `.env.production.local` (gitignored, not
committed). Typical rebuild cycle after a frontend change:

```bash
REACT_APP_BACKEND_URL=https://your-backend-url yarn build
npx cap sync android
cd android && ./gradlew assembleDebug   # requires JAVA_HOME pointed at JDK 21
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
