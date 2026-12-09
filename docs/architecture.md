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
docs/               plan, progress, architecture, deployment, runbook, user guide
.github/workflows/  APK build, keep-awake ping
render.yaml         Render blueprint for the backend
```

## Backend (`backend/app`)

A request goes **route → service → database**. Each layer has one job.

```
main.py             builds the app: middleware, error handler, routers, start-up
core/               settings (config), passwords and tokens (security),
                    BusinessError (errors), MODES / EXPENSE_CATEGORIES (constants),
                    request id and security headers (middleware)
db/                 connection and transaction() (session), the index list (indexes)
api/deps.py         get_owner: the logged-in owner, for routes that need one
api/v1/router.py    mounts every route module under /api/v1
api/v1/routes/      HTTP only: read the request, call a service, return the result
schemas/            request and response models (Pydantic), one file per area
services/           all business rules, one file per area
utils/              small pure helpers: money (paise), text, dates, ids, csvfile
```

### Routes (`api/v1/routes/<area>.py`)

Thin. A route checks nothing itself: it passes the request body (a schema) to the service
function with the same name and returns what it gets back. Only HTTP details stay here:
file uploads, PDF / zip responses, the login form and the caller's IP address. Routes
never import each other.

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
| `categories`, `counters`, `crypto`, `pdf` | category lookup, bill / token numbers, phone password encryption, PDFs |

A broken rule raises `BusinessError(message, status)`. The app shows the message as it is.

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

```
index.js, index.css   start-up and theme colours (CSS variables)
app/                  App (routes, query client, start-up), AppLayout (menu, header)
features/<area>/      the screens of one area: auth, home, repairs, stock, bills,
                      parties, money, reports, settings
shared/api/           client.js (axios, token, save scope / request id),
                      queries.js (TanStack Query hooks: useSave, useShop, ...)
shared/components/    building blocks used everywhere (index.js exports them):
                      layout (PageHeader, Card, Row...), form (Field, AmountInput...),
                      Money, useDebounced; pickers/ (party and part pickers, part form);
                      ConfirmDialog, WhatsAppChooser, WakingBanner
shared/lib/           helpers: format, money, files, whatsapp, confirm, brand,
                      backNav (Android back button), errors, theme...
shared/ui/            base UI pieces (button, input, dialog, sheet...)
```

- Import with the `@/` alias (`@/shared/components`, `@/features/stock/Stock`), never
  with `../..`.
- `features/` may use `shared/`; `shared/` never uses `features/` or `app/`.
- Reads use the hooks in `shared/api/queries.js`; every save goes through `useSave`, which
  sends the request id that stops double saves.

## Tests

`backend/tests`: `test_helpers` (no database), `test_auth` (login, lock per device address only) and
`test_flows`, a day at the shop told in order: the tests build on each other's stock and
balances, so keep new flow tests at the end or give them their own data.
