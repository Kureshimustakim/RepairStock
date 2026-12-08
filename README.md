# RepairStock

A phone repair shop app for one shop owner: repairs with token and slip, stock by
model / mark / quality, retailer and supplier ledgers, Cash and GPay, expenses and
reports. It runs as an Android app and as a website from the same code.

- Spec: [docs/RepairStock Plan.md](docs/RepairStock%20Plan.md)
- Build progress: [docs/PROGRESS.md](docs/PROGRESS.md)

## How it is built

| Part | Tech | Where it runs |
| --- | --- | --- |
| Backend | FastAPI, Motor (MongoDB), Pydantic, JWT | Render (free plan), `render.yaml` |
| Database | MongoDB | Atlas (free cluster), database `repairstock` |
| Frontend | React 18 (CRA + craco), TanStack Query, Tailwind, Radix | Inside the APK; also a website |
| Android | Capacitor 7 | APK built by GitHub Actions (`.github/workflows/android-apk.yml`) |

## Rules that keep the numbers right

- Money is stored as whole **paise** (100 = Rs. 1). The API sends paise; CSV files use rupees.
- Every rupee in or out is one row in `payments`, with Cash or GPay. Balance = in - out.
- Retailer and supplier balances change only through `ledger_lines`, each with the balance after it.
- Stock changes only through `stock_history`. A stock row keeps `count` and `total_cost`;
  average cost = total cost / count.
- Mistakes are fixed with **Cancel**, which adds reversing entries. Nothing is edited or deleted.
- A save that touches stock, money and the ledger runs in one Mongo transaction on Atlas.
  Every save checks its rules before writing, so a refused save changes nothing.
- The customer's phone password is encrypted and shown only behind a Show tap.

## Backend layout

```
backend/app/
  services/   common (paise, part types), stock, ledger, cash, reversal, crypto, pdf
  api/v1/endpoints/
    auth        owner login (lock per device), change password; forgotten password: backend/scripts/reset_owner_password.py
    backup      Settings → Export my data (zip: CSV files + backup/ full copy); restore: backend/scripts/restore_backup.py
    shop        shop profile (name, UPI ID, logo...)
    catalog     phone models, stock rows, price list
    parties     retailers and suppliers with ledgers
    bills       sales (retailers only) and purchase bills
    money       retailer / supplier payments, expenses, opening balance, Cash/GPay summary
    repairs     intake, token, status, parts, deliver, return without repair
    damaged     damaged parts: loss / waiting for replacement / replaced
    reports     home summary, stock value, loss, expenses, outstanding, low stock
    data        CSV import with sample files, Export my data (zip)
    documents   PDF slip, receipt and bill
```

## Run locally (Windows)

Backend (use the project venv only):

```powershell
cd backend
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.venv\Scripts\python.exe -m pytest        # tests use a throwaway database
```

`backend/.env` holds `MONGO_URL`, `DB_NAME`, `SECRET_KEY` and, for the first start, the
owner bootstrap settings (`ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true`, `BOOTSTRAP_ADMIN_USERNAME`,
`BOOTSTRAP_ADMIN_PASSWORD`). See `backend/.env.example`.

Frontend:

```powershell
cd frontend
yarn install
yarn start          # http://localhost:3000, talks to http://localhost:8000
```

## Android APK

GitHub Actions builds a signed APK on every push to `main` that changes `frontend/`
(or by hand: Actions, Build Android APK, Run workflow). It needs two repository secrets:

- `ANDROID_KEYSTORE_BASE64`: the release key file, base64
- `ANDROID_KEYSTORE_PASSWORD`: its password

The key lives outside the repo. Keep a backup of it: every update must be signed with
the same key, or Android refuses to install it over the old app.
