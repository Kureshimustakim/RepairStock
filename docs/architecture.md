# Architecture

How the code is organised, and where a change should go.

## The big picture

```
Android app (Capacitor)  ┐
Website (same React build)┘──HTTPS──▶  FastAPI on Render  ──▶  MongoDB Atlas
```

The app holds no data of its own: every screen reads from and saves to the API. The
login token is kept on the device.

## Repository

```
backend/            FastAPI API (Render)
  app/              the application (see below)
  scripts/          one-off admin scripts: reset_owner_password, restore_backup
  tests/            pytest against a throwaway local MongoDB database
frontend/           React app (CRA + craco), also the Android project (Capacitor)
  src/              the application (see below)
  android/          Capacitor Android project (package com.repairstock.app)
docs/               plan, progress, architecture, conventions, deployment, runbook, user guide
.github/workflows/  APK build, keep-awake ping
render.yaml         Render blueprint for the backend
```

## Backend (`backend/app`)

A request goes **route → service → database**. Each layer has one job.

```
main.py             builds the app: middleware, error handlers, routers, start-up
core/               settings (config: every environment setting, read once),
                    passwords and tokens (security), BusinessError and the error
                    answers (errors), MODES / EXPENSE_CATEGORIES (constants),
                    request id and security headers (middleware)
db/                 connection and transaction() (session), the index list (indexes)
api/deps.py         get_owner (the logged-in owner) and paging(default, max)
                    (skip / limit for every list route)
api/v1/router.py    mounts every route module under /api/v1
api/v1/routes/      HTTP only: read the request, call a service, return the result
schemas/            request and response models (Pydantic), one file per area
services/           all business rules, one file per area
utils/              small pure helpers: money (paise), text, dates, ids, csvfile
```

### Routes (`api/v1/routes/<area>.py`)

Thin. A route checks nothing itself and never reads the database: it passes the request
body (a schema) to the service function with the same name and returns what it gets back.
Only HTTP details stay here: file uploads, PDF / zip responses, the login form and the
caller's IP address. List routes take `page: deps.Page = Depends(deps.paging(50, 500))`.
Routes never import each other.

### Services (`services/<area>.py`)

Every rule lives here. A service function takes `db` first, then plain values or a schema:

| Service | What it owns |
| --- | --- |
| `catalog` | categories, phone models, stock rows, the price list |
| `repairs` | intake, token, status, parts used, deliver, return without repair |
| `bills` | sale and purchase bills, cancel |
| `parties` | retailers and suppliers, opening fix, inactive, ledger view |
| `money` | payments, expenses, owner money, transfers, opening Cash / GPay, summary |
| `damaged` | damaged parts: waiting, replaced, loss |
| `reports` | home summary, stock value, loss, expenses, outstanding, low stock |
| `importer` | CSV import and sample files |
| `backup` | Export my data (CSV + full JSON backup) and the backup reminder |
| `shop` | the shop profile |
| `auth` | first owner, login with the wrong-password lock, change password |
| `stock`, `ledger`, `cash`, `reversal` | the building blocks every area uses to change stock, balances and money |
| `documents` | repair slip, repair receipt and sale bill PDFs (data for `pdf`) |
| `app_update` | the newest APK release, for the in-app update |
| `categories`, `counters`, `crypto`, `pdf` | category lookup, bill / token numbers, phone password encryption, PDF drawing |

A broken rule raises `BusinessError(message, status)`. The app shows the message as it is.
Every error answer is JSON `{detail, code?}`. Anything unexpected is logged and answered
with a polite 500 ("Something went wrong on the server"), never with internals.

### Rules that keep the numbers right

- Money is whole **paise** everywhere (`utils/money.py` converts rupees for CSV only).
- Stock changes only through `services/stock.py` (writes `stock_history`), balances only
  through `services/ledger.py` (writes `ledger_lines`), money only through
  `services/cash.py` (writes `payments`).
- Nothing is edited or deleted: Cancel adds reversing entries (`services/reversal.py`).
- A save that touches several collections runs inside `transaction()`. The first write is
  a guarded update ("claim"), so a double tap or a retry cannot cancel or deliver twice.
- `transaction()` also records the app's `X-Request-Id`, so a retried save is answered
  with "already saved" (409) and not saved twice.

### Adding an endpoint

1. Request model in `schemas/<area>.py`.
2. Function in `services/<area>.py` with the rules (`db` first).
3. Thin route in `api/v1/routes/<area>.py` that calls it.
4. A test in `tests/`.

## Frontend (`frontend/src`)

A screen goes **page → feature `api.js` → `shared/api`**. Pages only show things.

```
index.js, index.css   start-up and theme colours (CSS variables)
app/                  App.jsx (routes, query client, error boundary, start-up),
                      PageRouter (how one page follows another, place in a list),
                      AppLayout (menu, header, error boundary per page), TopBar,
                      BottomBar, PhoneMenu, GlobalSearch, SplitPages
features/<area>/      one area: auth, home, repairs, stock, bills, parties, money,
                      reports, settings
  <Screen>.jsx        the screens: layout, boxes and buttons only
  api.js              every server call of the area: query hooks (useRepair,
                      useStockList...) and save hooks (useRepairActions...)
  <sums>.js           calculations kept out of the screens (bills/billSums.js,
                      repairs/delivery.js)
features/auth/        the login. It lies over the app and not in a route: after
                      signing in it stays for one second, while the app loads
                      behind it and the drawn phone closes (phoneMove.js)
shared/config.js      the only place that reads build settings (REACT_APP_*)
shared/api/           client.js (axios, token, save scope / request id),
                      queries.js (useSave, usePagedList, useShop, useMeta, backup),
                      session.js (token storage)
shared/components/    building blocks used everywhere (index.js exports them):
                      layout (PageHeader, Card, LoadError...), form (Field,
                      AmountInput, ChooseButton...), ListBody (a list in every
                      state), loading (grey shapes), charts, EntrySheet, Menu,
                      Fold, ErrorBoundary, pickers/ (party and part pickers, part
                      form), ConfirmDialog, WhatsAppChooser, banners
shared/hooks/         useDebounced, useMedia (useIsDesktop), useOpenMenu, useSort
shared/lib/           plain helpers: format, money, errors, confirm, brand, utils,
                      parts (names, and the marks of a model together), theme
                      (light / dark), motion (the few movements in code)
shared/native/        phone features through Capacitor: files (share / print PDFs),
                      saveFile, shareFile, whatsapp, keyboard, backNav, appUpdate
shared/ui/            base UI pieces (button, input, dialog, sheet...)
```

- Import with the `@/` alias (`@/shared/components`, `@/features/stock/api`), never
  with `../..`.
- `features/` may use `shared/`, and another feature's `api.js` (a bill page reads a
  party with `@/features/parties/api`); `shared/` never uses `features/` or `app/`.
- State: server data lives in TanStack Query (the hooks in each `api.js`); everything
  else is `useState` in the screen. There is no global store, and none is needed: after
  every save `useSave` refreshes all lists, so balances and counts stay right.
- Every save goes through `useSave`, which sends the request id that stops double saves.
  A save hook takes the body when called: `deliver.mutate({ final_amount, ... })`.
- Errors: `getErrorMessage(e)` turns any failure into words for a toast; a failed read
  shows "Couldn't load" with Retry in its place, or one toast (query cache); a crash in a
  screen shows "Something went wrong on this screen" with Reload / Home instead of a blank
  page.

### Adding a screen

1. Server calls in `features/<area>/api.js` (`useQuery` for reads, `useSave` for saves,
   `usePagedList` for a Load more list).
2. Sums or checks that are more than one line in a small `.js` file next to it.
3. The screen in `features/<area>/<Screen>.jsx`, using only those hooks and
   `shared/components`.
4. A route in `app/App.jsx` (and a menu entry in `AppLayout` if it needs one).

## Tests

`backend/tests`: `test_helpers` (no database), `test_errors` (error answers, paging),
`test_auth` (login, lock per device address only), `test_app_update` and
`test_flows`, a day at the shop told in order: the tests build on each other's stock and
balances, so keep new flow tests at the end or give them their own data.
