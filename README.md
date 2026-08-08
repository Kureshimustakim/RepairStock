# RepairStock — Repair Shop Management System

A staff-facing app for running a mobile repair shop: inventory, repairs, sales, purchases,
customers/suppliers, payments, and reports. Distributed as a native Android app (built with
Capacitor) backed by a FastAPI + MongoDB API. There is no public/marketing site — the app opens
directly to Staff Login.

---

## 🎯 Features

- **Dashboard** — real-time stats, recent sales, low-stock alerts, quick-action shortcuts
- **Repairs** — repair job tracking
- **Inventory** — product management with images and low-stock alerts
- **Sales & Purchases** — record transactions with detailed line items
- **Customers & Suppliers** — merged into one page (two tabs); each party has a full
  OKCredit-style transaction ledger
- **Payments** — record and track payments against customers/suppliers
- **Reports** — sales, profit/loss, party ledger, and outstanding-balance reports, all in one
  tabbed page (PDF export for the sales report)
- **Staff accounts** — admin/staff roles with per-permission access control
- **Retailer login** — the retailer portal itself is currently a "Coming Soon" placeholder;
  login/auth for that role works, the portal screens aren't built yet

### Navigation

The staff app uses a floating, detached bottom nav bar (Dashboard, Inventory, Customers,
Reports) with a raised center **+** button that pops out Repairs, Sales, Payments, and
Purchases — see `frontend/src/components/layouts/StaffLayout.jsx`.

---

## 🛠️ Tech Stack

**Backend:**
- FastAPI (Python)
- MongoDB (via Motor async driver / PyMongo)
- JWT authentication
- Pydantic for data validation
- ReportLab for PDF report generation
- Twilio for SMS (optional)

**Frontend:**
- React 18 (Create React App + craco)
- Tailwind CSS
- Radix UI components
- TanStack React Query for data fetching
- React Router for navigation
- Axios for API calls

**Mobile:**
- Capacitor wraps the React build into a native Android project (`frontend/android/`) — this is
  the primary way the app is installed and used, as a sideloaded APK

---

## 📦 Project Structure

```
RepairStock/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app entry point
│   │   ├── api/               # API routes (v1)
│   │   ├── core/              # Config, security, auth
│   │   ├── db/                 # MongoDB connection
│   │   ├── models/             # Data models
│   │   ├── services/           # Business logic (email, SMS)
│   │   └── uploads/            # User file uploads
│   ├── requirements.txt        # Python dependencies
│   ├── Dockerfile              # Container build (not used by the current Render deploy — see Deployment)
│   └── .env.example            # Environment template
│
├── frontend/
│   ├── src/
│   │   ├── components/         # Shared UI: ui/ (Radix primitives), layouts/ (StaffLayout, RetailerLayout)
│   │   ├── features/           # Feature modules (auth, products, customers, suppliers, sales,
│   │   │                       #   purchases, payments, repairs, dashboard), each with its own components/
│   │   ├── pages/               # Standalone routes: Parties (merged Customers/Suppliers tabs),
│   │   │                       #   Reports (with a Ledger tab), Users (staff/admin management)
│   │   ├── utils/                # Utility functions (security/token handling, etc.)
│   │   ├── App.js                # Routes + auth state
│   │   └── index.js              # Entry point; registers the Android hardware back-button handler
│   ├── public/                   # Static assets, manifest
│   ├── android/                  # Capacitor-generated native Android project (installable APK)
│   ├── capacitor.config.json     # Capacitor config (app id, web dir, Android WebView scheme)
│   ├── resources/                # Source icon/splash art for the Android build
│   ├── package.json              # Node dependencies (installed via Yarn — see note below)
│   ├── build/                    # Production build (generated)
│   └── .env.example              # Environment template
│
└── render.yaml                   # Render Blueprint for deploying the backend
```

**Use Yarn, not npm, in `frontend/`** — the repo pins `packageManager: yarn@1.22.22`, and a known
`ajv`/`ajv-keywords` version conflict in `react-scripts`' toolchain can make a plain `npm install`
deadlock. `yarn install` / `yarn start` / `yarn build` work correctly.

---

## 🚀 Quick Start — Local Development

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Copy and configure environment (PowerShell)
Copy-Item .env.example .env
# Edit .env with your MongoDB URL and settings

python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend (web dev server)
```bash
cd frontend
yarn install
Copy-Item .env.example .env
yarn start
```

- **Frontend:** `http://localhost:3000` — opens directly to Staff Login
- **Backend API:** `http://localhost:8000`
- **API docs:** `http://localhost:8000/docs` (Swagger UI)

---

## 📱 Building the Android APK

The app can't auto-detect a backend the way a browser tab can, so `REACT_APP_BACKEND_URL` must
be passed as a real shell environment variable at build time (a `craco.config.js` dotenv quirk
means a `.env.production.local` file alone isn't enough). Building the native project also
requires **JDK 21**.

```bash
cd frontend
REACT_APP_BACKEND_URL=https://your-backend-url.onrender.com yarn build
npx cap sync android

cd android
# Point JAVA_HOME at a JDK 21 install, then:
./gradlew assembleDebug
```

The debug APK is written to `frontend/android/app/build/outputs/apk/debug/app-debug.apk` —
install it with `adb install -r <path>` on a connected/USB-debugging-enabled device.

---

## ☁️ Deployment

- **Backend:** deployed on [Render](https://render.com) (free tier) using `render.yaml` as a
  Blueprint — build/start commands run directly against `backend/requirements.txt`, no Docker
  involved in this path. Render's free tier spins the service down after ~15 min idle (cold
  start on the next request).
- **Database:** [MongoDB Atlas](https://www.mongodb.com/atlas) free M0 cluster.
- **Frontend:** not separately hosted as a website — it's built and bundled directly into the
  Android APK (see above). `frontend/src/App.js`'s root route is Staff Login, so running the web
  dev server locally behaves the same way.
- `backend/Dockerfile` exists (from an earlier attempt at a container-based host) but isn't part
  of the current Render deployment path; useful if you want to run the backend in Docker locally
  or move to a container-based host later.

---

## 👤 Default Admin Account

**Not created automatically by default.** Bootstrap is off unless you explicitly enable it in
`backend/.env`:
```
ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=choose-a-real-password
```
With that set, the given username/password is created on first startup **only if no `admin` user
already exists**. Leave `ALLOW_DEFAULT_ADMIN_BOOTSTRAP` unset/`false` on any deployment reachable
from outside your own machine, and always set a real `BOOTSTRAP_ADMIN_PASSWORD` — don't ship
`admin123`.

---

## 📝 Environment Variables

### Backend (`.env`)
- `MONGO_URL` — MongoDB connection string
- `DB_NAME` — database name
- `SECRET_KEY` — JWT secret key (change in production)
- `CORS_ORIGINS` — comma-separated allow-list of origins
- `ALLOW_DEFAULT_ADMIN_BOOTSTRAP` / `BOOTSTRAP_ADMIN_USERNAME` / `BOOTSTRAP_ADMIN_PASSWORD` — see above
- `TWILIO_*` — SMS integration credentials (optional)
- `SMTP_*` — email server for password reset (optional)

### Frontend (`.env` for local dev, or a real shell var for Android builds)
- `REACT_APP_BACKEND_URL` — backend API URL (leave empty in `.env` for local auto-detect; must be
  set explicitly for Android builds — see above)

See `.env.example` in each folder for the full list.

---

## 🔐 Security Notes

- Change `SECRET_KEY` in `.env` for production
- Set `CORS_ORIGINS` to your actual origins, not `*`, once the app is stable
- Use strong database credentials and a real `BOOTSTRAP_ADMIN_PASSWORD`
- Never commit `.env` files to git
- Restrict file upload sizes and types

---

## 📄 License

This project is proprietary software. Unauthorized use is prohibited.

---

**Last updated:** August 2026
