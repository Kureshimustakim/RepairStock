# RepairStock Web App Architecture Plan

> **Note:** This is an early planning/ideation document, kept for the original business context (small-town repair shop, udhar/ledger concept, loyalty program idea). It predates the actual implementation and has **not** been kept in sync with it — treat the tech-stack recommendations below as historical, not current:
> - **Database: the app actually uses MongoDB**, not the PostgreSQL suggested in Phase 3 below. Motor (async MongoDB driver) is what's implemented throughout `backend/app/db/session.py` and every model/endpoint.
> - **Frontend: React was the actual choice** (not Vue).
> - **Docker was never implemented** — no `Dockerfile`/`docker-compose.yml` exists in this repo.
> - For what's actually built today, see `APP_SUMMARY.md` instead.
>
> This document outlines a redesign of the existing application specifically for a small‑town mobile repair shop run by the developer's brother. The goal is to manage daily sales, inventory, and payments efficiently, supporting both walk‑in customers and retailer accounts. The system must also track retailer balances (udhar), send automated payment reminders, and keep the interface simple and fast for use on phones and laptops under shop conditions.


## Phase 1: Core System Architecture & Features

To handle sales, stock, and dual customer types (retailers and walk-ins) effectively, the redesigned web app will be broken down into these core modules:

- **The Dashboard (The Daily Overview):**
  - Total sales for the day/week (split by B2B and B2C).
  - Total outstanding payments (money owed by retailers).
  - Low stock alerts (e.g., "Only 3 iPhone 13 display combos left").
  - An admin-only "Top Retailers" widget tracking accumulated loyalty points.

- **Inventory & Stock Management:**
  - Categorization by brand and part type (Screens, Batteries, ICs, Connectors).
  - SKU/Item tracking with purchase price and distinct B2B/B2C selling prices.
  - Automated deduction from stock when any sale is made.

- **Segmented Sales & Invoicing:**
  - Quick-add interface with a seamless toggle for B2B (Retailer) vs. B2C (Walk-in).
  - B2C Flow: Fast checkout requiring minimal data (Name, Phone, Items).
  - B2B Flow: Links to client profiles, applying wholesale rules. Options to mark as "Paid in Full," "Partial Payment," or "Full Credit" (Udhar).

- **Ledger & Payment Management (The "Khata"):**
  - A dedicated profile for each B2B client showing their transaction history.
  - A running tally of their outstanding balance.
  - Log functionality for when partial payments are made against their debt.

- **"Ghost" Loyalty Program (B2B):**
  - A background tracker that calculates points based on cleared payments (e.g., 1 point per ₹1,000 paid).
  - Points are securely stored in the database but kept hidden from the frontend until you are ready to launch a discount program.

- **Automated CRM & Messaging Engine:**
  - B2C Greeting: Instantly triggers an SMS/WhatsApp upon sale completion: "Thank you for your purchase! Visit again REAL MOBILE CARE, we are happy to serve you."
  - B2B Reminders: A background task that checks the ledger and sends polite automated payment reminders for overdue balances.

## Phase 2: UI/UX Redesign Strategy for a Small Town Shop

The interface must be designed for speed and ease of use in a busy shop environment. Because your brother primarily uses a mobile device, the application should feel like a native mobile tool.

- **Mobile-First Approach:** The UI must be fully responsive, with large, tap-friendly buttons, allowing your brother to use the app on a smartphone while walking around the physical inventory. Consider packaging as a Progressive Web App (PWA) so it can be added to the home screen, work offline, and launch like a native application.
- **High-Contrast & Simple:** Clean color scheme and uncluttered menus so text is highly readable under bright shop lights.
- **Keyboard Navigation:** For the desktop/laptop view at the main billing counter, forms must be navigable using "Tab" and "Enter" keys to allow rapid-fire billing without a mouse.
- **Error Tolerance:** Graceful handling of invalid phone numbers so the app doesn’t crash if a digit is mistyped during a rush.

## Phase 3: Recommended Tech Stack

This stack ensures the system is robust, easily maintainable, and primed for future data analysis.

- **Frontend:** React.js or Vue.js combined with Tailwind CSS. Tailwind allows for rapid, clean styling that naturally adapts to different screen sizes.
- **Backend:** A Python-based framework like FastAPI or Django. Python is excellent for handling relational data, processing the "ghost" loyalty calculations, and writing the API logic for automated triggers.
- **Database:** *(originally recommended PostgreSQL here — superseded; the app actually uses MongoDB via Motor, see note at top of this document)*
- **Deployment & Hosting:** Containerize the application using Docker. This ensures the entire system (frontend, backend, DB) runs flawlessly whether you are testing it locally in your Ubuntu terminal via VS Code, or deploying it live to the shop's PC.

## Additional Recommendations & Enhancements

- **Security & Authentication:**
  - Role-based access control (admin, cashier, manager).
  - Secure password storage (bcrypt) and optional 2FA for administrators.
  - Input validation and sanitization to prevent SQL injection and XSS.
- **Data Backup & Recovery:**
  - Regular automated database backups with retention policy.
  - Export functionality for ledgers and inventory reports.
- **Audit Logging:**
  - Track changes to inventory, prices, and ledgers with timestamps and user info.
- **Scalability & Future Proofing:**
  - Modular service architecture; consider microservices for inventory and sales if load grows.
  - Analytics & reporting engine for trends, profitability, and forecasting.
- **Internationalization (i18n):**
  - Prepare UI text for translation in case expansion beyond local language is needed.
- **Testing Strategy:**
  - Unit tests for backend logic and API endpoints.
  - End-to-end tests for major flows (sale, payment, inventory update).
- **Monitoring & Alerts:**
  - Application logging with tools like Sentry or Logstash.
  - Health check endpoints (already present in frontend plugin directory).
- **Shop-specific Enhancements:**
  - Quick search and SKU lookup to speed up billing.
  - Optional barcode/QR scanning support for items and invoices.
  - Multi-payment support (cash, digital wallets, card) with split‑payment capability.
  - Flexible tax and discount rules configurable per product or retailer.
  - Exportable reports for daily sales, inventory, and ledger statements (CSV/Excel/PDF).
  - Simple settings panel for store info, currency, and receipt formatting.
- **UX Robustness:**
  - Offline resilience (caching or local storage) to handle flaky shop networks.
    * Store transactions, inventory changes, and ledger updates locally (IndexedDB on web or SQLite in a PWA/desktop wrapper).
    * Provide an explicit "Sync" button and/or automatic end‑of‑day synchronization that pushes a batch of local changes to the server when connectivity returns.
    * Resolve conflicts by timestamp or user confirmation to avoid duplicate entries when reconnecting.
  - Graceful error handling on forms, especially checkout and customer input flows.
- **Future-proofing Features:**
  - A migration path for the loyalty program to evolve from hidden "ghost" points to visible discounts or rewards.
  - Editable CRM message templates and rules, allowing business owners to adjust reminders without code changes.

---

## Key Recommendations Summary

- Maintain dual customer workflows (B2C/B2B) with fast checkout and udhar ledger.
- Implement inventory tracking with automated stock deduction and low-stock alerts.
- Support multi-payment methods, split payments, and configurable tax/discount rules.
- Provide per-retailer ledger profiles with automated overdue reminders and hidden loyalty points.
- Build as a mobile-first Progressive Web App with offline caching and explicit sync capability.
- Export reports in CSV, Excel, and PDF formats; include daily summaries and retailer rankings.
- Include biometric or role-based access, backups, audit logs, and health monitoring.
- Plan for extensibility (barcode scanning, analytics, i18n, loyalty program evolution).

Please review the above and let me know which changes you'd like to discuss further or adjust in the plan.