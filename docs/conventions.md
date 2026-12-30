# Conventions

The house rules for writing code in RepairStock. [architecture.md](architecture.md) says
where things go; this file says how to write them.

## Naming

| What | Style | Example |
| --- | --- | --- |
| React component file (one main component) | PascalCase `.jsx` | `RepairDetail.jsx`, `ErrorBoundary.jsx` |
| File that groups several small components | lowercase `.jsx` | `form.jsx`, `layout.jsx`, `shared/ui/button.jsx` |
| Hook | `useX`, camelCase file | `useDebounced.js`, `useRepairActions` |
| Helper, data or settings file (no components) | camelCase `.js` | `billSums.js`, `format.js`, `config.js` |
| A feature's server calls | always `api.js` | `features/stock/api.js` |
| Query hook / save hook | `useThing` / `useDoThing` or `useThingActions` | `useBill`, `useSaveBill`, `useDamagedActions` |
| One-off read outside a hook | `fetchThing` | `fetchParty`, `fetchRepairPassword` |
| Constant | UPPER_SNAKE | `REPAIRS_PAGE`, `STATUS_LABEL` |
| Python module, function, variable | snake_case | `services/documents.py`, `repair_slip()` |
| Python class, schema | PascalCase | `BusinessError`, `RepairIn` |
| API path | lowercase, dash between words | `/repairs/{id}/undo-delivery` |
| JSON field | snake_case (same as the database) | `paid_now`, `retailer_id` |

Words on screen are plain shop words ("Deliver", "Retailer", "Cash / GPay"), never code
words. Comments say *why*, in the same plain words.

## Money

- Money is whole **paise** (integers) in the database, the API and the app's state.
- Only the boxes the owner types in hold rupees as text. Convert with `toPaise()` when
  reading a box and `paiseToInput()` when filling one; show money with `rupee()`.
- `toPaise('')` is `0`, a bad value is `NaN`: check with `Number.isNaN()` before saving.

## Settings (environment)

- Backend: only `backend/app/core/config.py` reads the environment (pydantic settings).
  Everything else imports `settings`. A new setting gets a field there and a line in
  `backend/.env.example`.
- Frontend: only `frontend/src/shared/config.js` reads `process.env.REACT_APP_*`. A new
  setting gets an export there and a line in `frontend/.env.example`.
- Secrets (database address, SECRET_KEY, signing key) are never committed. `.env` files
  stay on the machine or in Render / GitHub settings.

## Errors

- **Backend:** a broken business rule raises `BusinessError("Plain sentence for the owner",
  status)`. Never return an error dict by hand, and never let a raw exception carry
  internals to the app: the generic handler logs it and answers a polite 500.
- **Frontend saves:** use `useSave`. It shows the server's message in a toast and handles
  "already saved" retries. Don't add your own `try/catch` around `mutate`.
- **Frontend reads:** a page shows `LoadError` (what is missing, and Retry) in place of what
  could not be loaded; `ListBody` does it for lists. A failed `useQuery` also shows one
  toast by itself (query cache), except when there is no internet and the page says it
  already. For a one-off read (`fetchX(...)`) catch it and show
  `getErrorMessage(e, 'Could not ...')`. Never fail silently.
- **Crashes:** each page is wrapped in `ErrorBoundary`, so a bug shows "Something went
  wrong on this screen" with Reload / Home and not a blank page.

## Server state and screen state

- Server data comes only from the hooks in a feature's `api.js` (TanStack Query). Don't
  copy it into `useState`; read it from the hook.
- Screen state (open dialogs, what is typed) is `useState` in the screen.
- No global store. If two screens need the same data they call the same hook; the query
  cache shares it.
- Save hooks take the body when called (`save.mutate(body)`), so the hook stays free of
  screen state. Build long bodies in a small function (`billBody(...)`).

## Look and movement

[DESIGN.md](../DESIGN.md) is the reference. In code it comes down to:

- Colours only by their names (`bg-card`, `text-ink-2`, `bg-brand-soft`), never a hex value
  or a Tailwind colour like `bg-slate-100`. Dark mode then works by itself.
- Every list goes through `ListBody`, and every page has a loading shape from `loading.jsx`
  with the same cards and rows as the finished page.
- Movement only through the classes in `index.css` and the helpers in `shared/lib/motion.js`.
  They already respect "reduce motion". The phone on the login page has a file of its own,
  `features/auth/phoneMove.js`.

## API

- Every route lives under `/api/v1` (only `/health` sits outside) and needs the owner's
  token: a new route module starts with `APIRouter(dependencies=[Depends(deps.get_owner)])`.
  Only login and the app version check are open.
- List routes page with `deps.paging(default, max)` (`skip`, `limit`) and keep their
  defaults when changed. A list that needs totals gets a separate `/totals` route, so the
  numbers never depend on the pages loaded.
- A save that touches more than one collection runs inside `transaction()`.
- Nothing is edited away or deleted: cancelling adds reversing entries.

## Before a commit

- Backend: `cd backend && .venv/Scripts/python.exe -m pytest -q` (uses a local test
  database, never the live one).
- Frontend: a production build (`craco build`) with `CI=true`, so warnings fail it.
- UI changes: screenshots on phone and computer widths before pushing.
