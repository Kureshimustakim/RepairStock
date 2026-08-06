# Development Task Breakdown

This document splits the work into manageable chunks aligned with the architecture plan. Each entry can become a Git issue or a task in your tracker.

## Phase 1: Core System Foundation

1. **Setup & environment** ✅
   - Ensure FastAPI backend runs locally with MongoDB and migrations if needed. (`python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000` from `backend/`; the old standalone `start_server.py`/`server.py` scripts were pre-`app/`-package leftovers and have been removed)
   - Verify frontend build setup (React with Tailwind) and initial pages load. (project already contains CRA/CRACO config)
2. **Authentication & RBAC** ✅
   - Login/logout API and frontend flows already implemented (see `/auth/login`, `/auth/me`, `features/auth/Login.jsx`).
   - Role-based access control is enforced via dependencies (`get_current_user`, `get_admin_user`) and user permissions.
   - Passwords hashed with bcrypt. (No 2FA implementation exists yet — an earlier draft of `backend/app/core/security.py` was planned to have a stub, but the current file only has password hashing, JWT, sanitization, and lockout logic. 2FA is still a Phase 3 future item, not started.)
3. **Inventory model & APIs** ✅
   - Schema defined in `backend/app/models/product.py` with SKU, prices, stock levels, etc.
   - CRUD endpoints implemented (`/products` GET/POST/PUT/DELETE, plus low-stock alert and retailer catalog) and corresponding frontend UIs (`features/products/Products.jsx` + `features/products` components).
4. **Sales & invoicing** ✅
   - Sale schema now includes `customer_type` field (B2B or B2C) to differentiate retailers from walk-in customers.
   - Frontend form features B2B/B2C toggle buttons; automatically selects appropriate price (wholesale for B2B, retail for B2C).
   - Stock auto-deduction, multi-payment support, and customer balance tracking all functional.
5. **Ledger/Khata management**
   - Build retailer profile with transaction history.
   - Track outstanding balances and partial payment logs.
6. **Automated messaging** ✅
   - Hooked up SMS/WhatsApp utilities for thank-you and overdue reminders.
   - Added endpoints to send overdue reminders and thank-you messages on sale creation.

## Phase 2: UI/UX Improvements & Sync

1. **Mobile-first UI** ✅
   - Converted sale form and inventory pages to responsive layouts.
   - Added PWA support (manifest, service worker).
2. **Offline caching & sync**
   - Implement local storage/IndexedDB for offline entries.
   - Add "Sync" button and EOD automatic sync process.
   - Design conflict resolution strategy.
3. **UX polish**
   - Ensure keyboard navigation on desktop.
   - High-contrast scheme and large touch targets.
   - Form validation with graceful error messages.
4. **Shop-specific features**
   - Add search/SKU lookup component.
   - Integrate barcode/QR scanning plugin.
   - Implement tax/discount settings panel.
   - Build report export UI (CSV/Excel/PDF).

## Phase 3: Enhancements & Hardening

1. **Reporting & dashboard**
   - Build dashboard overview: daily sales, low stock, top retailers.
   - Implement report generation endpoints and export features.
2. **Loyalty & CRM**
   - Develop ghost loyalty tracker and hidden storage.
   - Build UI for managing CRM message templates and rules.
3. **Monitoring & backups**
   - Add application logging with Sentry/Logstash.
   - Create backup/restore scripts and audit logging.
4. **Testing & deployment**
   - Write unit tests for backend and e2e tests for major flows.
   - Dockerize the application and set up development containers.
5. **Optional features/future-proofing**
   - Prepare for i18n and multi-currency support.
   - Plan analytics, modular service introduction if needed.

---

Each bullet can be decomposed further if necessary. Work through them sequentially or in parallel small sprints to avoid overload.