# RepairStock — Application Summary

## What this app is
RepairStock is a full-stack repair shop management system for mobile phone repair and wholesale retailer operations. It combines a **FastAPI backend** with a **React frontend** to manage products, inventory, repair jobs, sales, purchases, payments, retailers, RMAs, and reporting.

## High-level architecture

- **Backend**: Python + FastAPI + Motor async MongoDB driver
- **Database**: MongoDB collections for users, products, customers, suppliers, sales, purchases, payments, repair jobs, retailer orders, RMAs, retailer payments, and inventory audits
- **Frontend**: React 18, React Router, TanStack Query, Tailwind CSS, Radix UI components
- **Auth**: JWT-based authentication, bcrypt password hashing, account lockout after failed login attempts, role-based permissions
- **Notifications**: SMS/WhatsApp via Twilio or TextLocal
- **Reports**: PDF generation via ReportLab

## Main user roles

- `admin`: full access to all system data and user management
- `staff`: role-based permissions with explicit feature access flags
- `retailer`: B2B portal access for wholesale orders, ledger, invoices, and RMAs

## Backend entrypoint

- `backend/app/main.py`
  - creates FastAPI app
  - mounts routers under `/api/v1`
  - applies CORS and security middleware
  - connects to MongoDB at startup
  - creates a default admin user if missing
  - serves upload files under `/api/uploads`

## Backend configuration

- `backend/app/core/config.py`
  - `MONGO_URL` defaults to `mongodb://localhost:27017`
  - `DB_NAME` defaults to `repair_stock` in code, but **check the actual `backend/.env`** — it's easy to assume the code default without checking the deployed/local override (this file's own dev `.env` sets it to `repairstock`, no underscore)
  - `ACCESS_TOKEN_EXPIRE_MINUTES` is 24 hours
  - `SMS_PROVIDER`, Twilio settings, and SMTP settings are loaded from `.env`
  - `UPLOAD_DIR` is `backend/uploads`

## API structure

- `backend/app/api/v1/api.py` includes routes for:
  - `auth`
  - `dashboard`
  - `users`
  - `products`
  - `customers`
  - `suppliers`
  - `sales`
  - `purchases`
  - `payments`
  - `repair-jobs`
  - `orders`
  - `reports`
  - `upload`
  - `notifications`

### Legacy alias routes

- `/api/v1/retailer/products`
- `/api/v1/retailer/orders`
- `/api/v1/retailer/credit-balance`
- `/api/v1/retailer/ledger`
- `/api/v1/retailer/payments`
- `/api/v1/rmas`

## Major backend modules

- `backend/app/api/deps.py`: dependency injection for current user, admin, retailer, and permission checks
- `backend/app/core/security.py`: password hashing, JWT creation/validation, input sanitization, lockout logic
- `backend/app/db/session.py`: MongoDB connection management using Motor async
- `backend/app/models/*.py`: Pydantic v2 models for all key resources
- `backend/app/services/sms.py`: SMS/WhatsApp message sending
- `backend/app/services/email.py`: optional SMTP email support

## Frontend entrypoint

- `frontend/src/App.js`
  - configures the API base URL dynamically
  - manages session timeout and login state
  - defines routes for public, staff, and retailer areas
  - configures Axios with auth token header injection and error handling

## Frontend structure

- `frontend/src/features/`: feature-specific modules (auth, dashboard, products, customers, suppliers, sales, purchases, payments, repairs, service booking)
- `frontend/src/pages/`: individual route pages like reports, users, retailer dashboard, RMAs, public repair tracking, services, about, contact
- `frontend/src/components/`: reusable UI pieces and layouts
- `frontend/src/utils/security.js`: secure token storage and session helpers
- `frontend/src/hooks/use-toast.js`: toast notifications
- `frontend/src/lib/utils.js`: shared utility functions

## Main frontend routes

- Public:
  - `/`
  - `/track-repair`
  - `/services`
  - `/about`
  - `/contact`
- Auth:
  - `/login`
  - `/retailer/login`
  - `/signup`
  - `/forgot-password`
  - `/reset-password`
- Staff/Admin:
  - `/staff/dashboard`
  - `/staff/inventory`
  - `/staff/customers`
  - `/staff/suppliers`
  - `/staff/sales`
  - `/staff/purchases`
  - `/staff/payments`
  - `/staff/orders`
  - `/staff/rmas`
  - `/staff/repairs`
  - `/staff/reports`
  - `/staff/settings` (admin only)
- Retailer:
  - `/retailer/dashboard`
  - `/retailer/products`
  - `/retailer/orders`
  - `/retailer/ledger`
  - `/retailer/invoices`
  - `/retailer/repairs`
  - `/retailer/account`

## Key business flows

- Inventory management with low-stock alerts
- Sales order creation and stock reduction
- Supplier purchase recording and stock addition
- Repair job lifecycle tracking with public tracking page
- Retailer wholesale ordering with credit and ledger
- RMA submission and return processing
- Payment recording and balance reconciliation
- PDF reports for sales, profit/loss, customer/supplier statements

## Database collections

- `users`
- `products`
- `customers`
- `suppliers`
- `sales`
- `purchases`
- `payments`
- `repair_jobs`
- `retailer_orders`
- `rmas`
- `retailer_payments`
- `inventory_audit`

## How to run

### Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0
```

### Frontend

```powershell
cd frontend
npm install
npm start
# yarn install && yarn start also works
```

## Notes

- The app **can** auto-create a bootstrap admin, but only if `ALLOW_DEFAULT_ADMIN_BOOTSTRAP=true` is explicitly set in `.env` (default is `false`) — it does not happen on a plain first run. When enabled, the username/password come from `BOOTSTRAP_ADMIN_USERNAME`/`BOOTSTRAP_ADMIN_PASSWORD`, not a hardcoded `admin`/`admin123`.
- The frontend can override the backend URL at runtime with `?api=http://HOST:8000`.
- There is also a Capacitor-wrapped Android app (`frontend/android/`, `frontend/capacitor.config.json`) that bundles the same React frontend into an installable APK. It needs `REACT_APP_BACKEND_URL` baked in at build time (see `frontend/.env.production.local`, gitignored) since it can't rely on hostname auto-detection inside the WebView.
- Use this file first for a quick application overview instead of reading every source file.
