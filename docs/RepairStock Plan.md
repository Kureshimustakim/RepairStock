# RepairStock: Final Plan

Prepared by Mustakim · 13 November 2026

## 1. Goal

Make RepairStock simpler, faster and more useful for one shop owner, on mobile, tablet and laptop. The plan comes from the client’s own requirements, discussed one point at a time. We keep the current stack and the current theme, and we simplify the workflows instead of rewriting from scratch.

## 2. The client’s shop in short

- **One user:** only the owner uses the app. No staff accounts.
- **Direct customers** bring phones for repair only. They pay in full at delivery, with no advance and no balance.
- **Retailers** buy parts and also bring phones for repair, at their own prices. Some pay at delivery, others pay later and keep a balance. They can pay any amount, part or full.
- **Stock** is kept by phone model. Display has a mark and a quality, Battery has a mark only, and the other parts (charging port, back panel, middle, camera glass) are plain counts.
- **Suppliers:** the owner buys parts from suppliers, sometimes on credit.
- **Money** is always Cash or GPay, both coming in and going out.

## 3. Final to-do list (32 items)

Each item keeps one fixed number, used everywhere in this document and on the task board. Items 27 to 32 were added after the first 26, so they sit inside their topic groups, and the numbers within a group go up but are not always consecutive.

### A. Users, customers and shop

**1. Owner login only.** Remove staff accounts, roles and permissions, the retailer portal and the retailer login.

**2. Two customer types.** A Direct customer is not saved, only a name and phone number on the repair job. A Retailer is a saved account with his own ledger.

**3. Retailer details:** shop name, mobile number, address and opening balance.

**4. Shop profile:** shop name, owner name, mobile number, address, email, UPI ID and an optional logo. These details, including the UPI ID, appear on the slip, the receipt and the WhatsApp messages.

### B. Repairs

**5. Intake:** customer name, phone number, phone model, problem and an optional password (hidden, never printed or sent). The app makes a token number and a slip. For a retailer’s phone the owner picks the retailer from the list.

**6. WhatsApp buttons:** “Send token” after intake and “Send ready message” when the phone is Ready. WhatsApp opens with the text written and the owner taps Send.

**7. Statuses:** Received → In Repair (with an optional note) → Ready → Delivered, or **Returned without repair**. There is no separate “Waiting for parts” status.

**8. Parts from stock.** Stock reduces automatically when a part is added to a job. If the phone is returned without repair, the parts go back into stock.

**9. Repair total** is filled in from the price list (item 22) by customer type. The owner can edit it on that job. The receipt shows only the total.

**10. Direct customers:** no advance, full payment at delivery, no balance. Returned without repair is a zero charge.

**28. Slip and receipt buttons:** Share (WhatsApp, PDF or image) and Print. Nothing is shared or printed until the owner taps one of them.

### C. Retailers

**11. One ledger per retailer** for parts sales and repairs. The owner enters “paid now” with Cash or GPay and the rest goes to the balance. Every entry and payment shows in the ledger, with the balance after each line.

**12. Retailer payments:** the owner picks the retailer and enters any amount (part or full), and the balance reduces. No matching to bills.

**13. Parts sales are for retailers only,** at the retailer price. One bill can hold several different parts.

**14. WhatsApp account message:** the entries, the total, paid now, the previous balance, the total outstanding and the UPI ID.

### D. Suppliers and purchases

**15. Purchases:** several parts per bill, with quantity and **cost per piece**, and “paid now” with Cash or GPay. The rest goes to the supplier’s balance and stock goes up. The supplier ledger shows both the purchase and the payment, even when paid in full at once.

**16. Supplier payments:** any amount, with Cash or GPay, and the balance reduces.

### E. Cash, GPay and expenses

**17. Cash or GPay on every payment,** in and out. One screen shows money in, money out and the balance for each, by day and month.

**18. Expenses by category:** EMI, Electricity, Transport, Shop items, Tea and food, School fee, and Others. Each has an amount, Cash or GPay, a date and a note. A monthly total is shown for each category.

### F. Stock and prices

**19. Stock structure:**

- Display: phone model → mark → quality → count
- Battery: phone model → mark → count
- Charging port, back panel, middle, camera glass: phone model → count
- Totals at every level are calculated automatically.

**20. Easy part picking:** model, then part type, then mark and quality, with a search box.

**21. Low-stock warning,** with a limit set per part.

**22. Price list** per phone model, part type and quality, with separate Retailer and Direct prices. Each price is stored as part price + fitting charge, and only the total is shown.

**29. Damaged parts and loss report.** Each damaged entry has a part, quantity, reason and a state: **Loss** (deducted, counted as loss), **Waiting for replacement** (deducted, not yet a loss, with the supplier named) or **Replaced** (added back to stock). The Loss report shows quantity and amount at cost price by part type, mark and quality, by month.

### G. Home screen and reports

**23. Home screen,** four cards in this order: money to collect from retailers, low-stock parts, phones In Repair or Ready, and Cash and GPay balance.

**24. Reports:** retailer ledger, supplier ledger, Cash and GPay flow, stock list, outstanding amounts (what retailers owe and what the owner owes suppliers), stock value report at cost price (by part type, then mark), loss report and expenses by category.

**30. Quick-action button (+):** New repair, New sale, New purchase, Receive payment, Add expense, in that order. The order lives in one place so it can be changed later.

### H. Setup and data

**25. CSV import with a “Download sample file” button.** Retailers: shop name, mobile number, address, opening balance. Stock: phone model, part type, mark, quality, count, cost price. The app checks the rows before saving. A small “Opening setup” screen takes the supplier balances and the opening Cash and GPay balance.

**32. Export my data:** a button that downloads ledgers, stock, expenses and the Cash and GPay flow as Excel or CSV.

### I. Platform and speed

**26. Online only.** Remove the offline mode and sync.

**27. Web and Android from the same app.** Keep the current theme. Mobile keeps the bottom bar. Tablet and laptop get a side menu and wider tables. WhatsApp buttons use WhatsApp Web on a laptop, and slips and receipts can be printed or saved as PDF.

**31. Speed helpers for the free server plan:** wake the server as soon as the app opens, show a friendly “Starting up” message, load the home screen from one small summary request, load long lists page by page, and add a health check feature so a ping every 10 minutes in shop hours can keep the server awake if the client wants it.

## 4. Later list and open points

**Later list (after the first version)**

- Gujarati and Hindi. The first version is English only, with all screen text kept in one place so languages can be added without a rewrite.
- Automatic sharing and printing of the slip and receipt.
- Automatic SMS for the token and ready messages.
- Profit report.

**To discuss later**

- Retailer WhatsApp message: once per entry or once a day, and the final wording.

**Assumptions to confirm**

- The price depends on the model and quality, not on the mark.
- If the same part is bought later at a different cost, the app uses the average cost.
- Purchases from suppliers work like sales: one bill with several parts.

## 5. UI and theme

- **Keep the current look:** colours, fonts and the style of cards and buttons.
- **Responsive:** one app that adapts to mobile, tablet and laptop.
- **Mobile:** floating bottom bar (Home, Stock, Retailers, Reports) with the raised + button for the five quick actions.
- **Tablet and laptop:** a side menu, the five quick actions as buttons at the top of the menu, and wider tables for ledgers and lists.
- **Language:** English first.

## 6. System design

### 6.1 Big picture

```
Owner’s phone (APK)  ─┐
Laptop / tablet web  ─┴──►  FastAPI server  ──►  MongoDB Atlas
(same React app)             (one login)         (all the data)
```

Keep React 18, React Router, TanStack Query, Axios, Capacitor, FastAPI, JWT, Pydantic and MongoDB. The structure is already sound, so the work is simplifying, not rewriting.

### 6.2 Database tables

| Table | What it holds | Items |
| --- | --- | --- |
| owner | the one login | 1 |
| shop\_profile | shop name, owner name, mobile, address, email, UPI ID, logo | 4 |
| retailers | shop name, mobile, address, current balance | 3, 11 |
| suppliers | name, mobile, address, current balance | 15 |
| phone\_models | Y200 and so on | 19 |
| stock | one row per lowest level (model + part type + mark + quality) with count and average cost | 19, 21 |
| prices | model + part type + quality + customer type (Retailer or Direct), with part price and fitting charge | 22 |
| repairs | token number, customer or retailer, phone model, problem, hidden password, status, note, parts used, total, paid now | 5 to 10 |
| sales | a bill to a retailer: list of lines (part, quantity, rate), total, paid now | 13 |
| purchases | a bill from a supplier: list of lines (part, quantity, cost), total, paid now | 15 |
| payments | all money in and out: date, amount, Cash or GPay, and what it is for (including expense category) | 12, 16, 17, 18 |
| ledger\_lines | each line in a retailer’s or supplier’s ledger, with the balance after it | 11, 15 |
| stock\_history | every change in stock: how many and why (purchase, repair, returned, damaged, correction) | 8, 19, 29 |
| damaged\_parts | part, quantity, reason, state, supplier, date, note | 29 |

### 6.3 Rules that keep the numbers correct

1. **Money lives in one table.** The Cash and GPay balance is money in minus money out. Expenses are money out with a category.
2. **A retailer’s balance** is the opening balance + sales and repairs − payments. Every change adds a ledger line. A supplier’s balance works the same way.
3. **Stock changes only through stock\_history,** so every count can be explained.
4. **The cost of a part is saved on the job** when it is used, so a profit report can be added later without changing the data.
5. **Direct customers are not saved,** only a name and phone number on the repair job.
6. **One save does everything.** Saving a sale changes the stock, adds the money entry and adds the ledger line together, or none of them if something fails. The same goes for a purchase, a delivered repair and a damaged part.

### 6.4 Screens

| Area | Screens | Items |
| --- | --- | --- |
| Login | owner login | 1 |
| Home | four cards | 23 |
| Repairs | repair list with status filter, New repair (intake, slip, WhatsApp token), Repair detail (status, note, add parts, total, deliver and pay, return without repair, receipt) | 5 to 10, 28 |
| Retailers | retailer list with balances, retailer ledger (receive payment, WhatsApp account message), add or edit | 3, 11, 12, 14 |
| Sales | new parts bill for a retailer | 13 |
| Suppliers | supplier list with balances, supplier ledger (pay supplier), new purchase bill | 15, 16 |
| Stock | stock list (model → part type → mark → quality), add or edit, damaged parts and waiting-for-replacement list | 19 to 21, 29 |
| Prices | price list (Retailer and Direct) | 22 |
| Money | Cash and GPay flow, add expense | 17, 18 |
| Reports | ledgers, outstanding, stock list, stock value, loss report, expenses by category | 24 |
| Settings | shop profile, CSV import, opening setup, export my data | 4, 25, 32 |

### 6.5 Server features

Login and shop profile · Retailers and suppliers · Stock (models, items, damaged parts) · Prices · Repairs · Sales and purchases · Payments and expenses · Reports and the home summary · CSV import and export · Health check.

### 6.6 Hosting, speed and security

- **Now:** Render free server, MongoDB Atlas free cluster, and a free static host for the web version.
- **Later:** move the server to a paid always-on plan when the client is comfortable. The cost on Render’s Starter plan was listed at about $7 a month, so check the pricing page before quoting it. No change in the app is needed.
- **Free-plan speed helpers:** wake the server when the app opens, a friendly starting-up message, one small summary request for the home screen, paged lists, and an optional ping every 10 minutes in shop hours.
- **Security, because the web version is on the internet:** a strong owner password, the default admin setting kept off, a changed SECRET\_KEY, the server accepting requests only from the app’s web address, HTTPS everywhere, limits on repeated login attempts, a safe owner password reset, and the customer’s phone password stored hidden and never printed or sent.
- **Data safety:** the Export my data button gives the owner his own copy of his records.

## 7. What to change in the application

**Keep**

- React 18, React Router, TanStack Query, Axios, Tailwind and Radix, and the current theme.
- FastAPI, JWT login, Pydantic models and MongoDB.
- Capacitor for the Android APK.
- PDF generation for receipts and reports.
- The feature folders and API routers, which are already organised well.

**Remove**

- Staff management (the Users page), roles and permission checks.
- The retailer portal, RetailerLayout and the retailer login.
- Offline mode: the local cache, the queue of changes, the sync engine (offlineCache.js, syncEngine.js) and the conflict screens.
- The separate Customers, Suppliers and Payments pages, replaced by the Retailers, Suppliers and Money screens.
- The old repair statuses and exception outcomes, replaced by the new four statuses and Returned without repair.

**Change**

- **Navigation (StaffLayout.jsx):** a responsive layout with the mobile bottom bar and a laptop side menu, and the + button with the five quick actions.
- **Dashboard:** replace it with the four cards.
- **Repairs:** new intake with token and slip, parts picked from stock, total from the price list, Share and Print buttons, WhatsApp buttons.
- **Inventory:** the three-level stock structure by part type, with low-stock limits and the stock value report.
- **Payments:** one money table with Cash or GPay on every entry.
- **Reports:** keep only the reports in item 24.
- **Shop profile:** add the UPI ID and use the profile on slips, receipts and WhatsApp messages.

**Add**

- Price list with Retailer and Direct prices.
- Damaged parts, waiting for replacement, and the loss report.
- Expenses with categories.
- Supplier ledger and supplier payments.
- WhatsApp share for the token, ready message and retailer account message.
- CSV import with sample files, the opening setup screen and Export my data.
- Health check feature and the free-plan speed helpers.
- Hosting for the web version.
- Automated tests for the money and stock rules (see below).

Not in the client’s list, so hidden for now and decided later: notifications, the audit log, barcode scanner, biometric login, bulk import of products in the old format and the SMS service.

## 8. Suggested build order

1. **Clean-up and foundation.** Remove the staff, retailer portal and offline code. Set up the new database tables and the owner login.
2. **Stock, prices and import.** The stock structure, the price list, CSV import with sample files and opening setup.
3. **Repairs.** Intake, token and slip, statuses, parts from stock, totals, receipt, and the Share and Print buttons.
4. **Retailers, suppliers and money.** Sales and purchase bills, ledgers, payments, Cash and GPay, expenses and the WhatsApp messages.
5. **Home screen, reports and export.** The four home cards, the reports, damaged parts and the loss report, and Export my data.
6. **Web and speed.** The responsive layout, web hosting, the security list and the speed helpers.

Before step 4 is finished, write tests for the rules in section 6.3: stock changes, retailer and supplier balances, payments, and the Cash and GPay balance. These rules are the heart of the app, so they must always add up.

## 9. Detailed work plan, step by step

This part turns the plan into work you can split up and tick off. There are 10 phases (0 to 9). Each phase has a goal, a table of steps and a “done when” check. Every step is tagged **BE** (backend, FastAPI and MongoDB), **FE** (frontend, React), **QA** (testing) or **Ops** (setup and hosting), and shows which to-do items it covers.

### 9.1 How to work

- Make one git branch per phase, and keep a copy of the current app tagged as v1 so you can always go back.
- Build in the order of the phases. Phase 2 is needed by phases 4 to 7, and phase 4 is needed by phases 5 and 6. After that, BE and FE steps can go side by side.
- For the money and stock rules (section 6.3), write the test first and then the code.
- Finish a phase, run its “done when” check, then move on. Don’t start a new phase with the last one half done.
- Use a new database for 2.0 and bring the client’s data in through the CSV import. Never edit the old data.

### 9.2 Phase map

| Phase | Name | Size | Needs |
| --- | --- | --- | --- |
| 0 | Preparation | Small | none |
| 1 | Clean-up | Medium | 0 |
| 2 | Data model and core rules | Large | 1 |
| 3 | Shop profile | Small | 2 |
| 4 | Stock, prices and import | Large | 2, 3 |
| 5 | Retailers, suppliers, money | Large | 4 |
| 6 | Repairs | Large | 4, 5 |
| 7 | Damaged parts, home, reports, export | Medium | 5, 6 |
| 8 | Web, responsive, speed, security | Medium | 1 (layout can start early), 7 |
| 9 | Testing, pilot, launch | Medium | 8 |

### Phase 0: Preparation

**Goal:** a safe starting point.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 0.1 | Tag the current code as v1-backup and create a v2 branch | Ops | all |
| 0.2 | Export a backup of the current MongoDB data | Ops | all |
| 0.3 | Run the current app locally using the README (use Yarn, not npm) | Ops | all |
| 0.4 | Create a new database for 2.0 and a fresh .env file. Set a new SECRET\_KEY. Keep ALLOW\_DEFAULT\_ADMIN\_BOOTSTRAP off | Ops | 1 |
| 0.5 | Put the 32 items on a task board (one card per item, grouped by phase) | Ops | all |
| 0.6 | Set up backend tests (pytest) with a separate test database | QA | all |

**Done when:** the old app runs locally, the v2 branch exists and the test command runs.

### Phase 1: Clean-up (remove what the client doesn’t need)

**Goal:** a smaller app that still builds and logs in.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 1.1 | Remove offline mode: offlineCache.js, syncEngine.js, the local SQLite plugin, the queue of changes and the conflict screens. Remove their calls from App.js and the API client | FE | 26 |
| 1.2 | Remove staff management: the Users page, roles and permission checks in App.js and in the API routers. Keep one owner login | FE, BE | 1 |
| 1.3 | Remove public signup. Create the owner with a small one-time setup script instead, and add a safe way to reset the owner’s password (a Forgot password email, plus a reset command that can only be run on the server) so the owner is never locked out | BE | 1 |
| 1.4 | Remove the retailer portal: RetailerLayout, the retailer routes and the retailer-facing API features | FE, BE | 1 |
| 1.5 | Hide notifications, the audit log, the barcode scanner, biometric login and SMS. Hide them behind a setting instead of deleting them, so they can come back later | FE, BE | none |
| 1.6 | Remove the separate Customers, Suppliers and Payments pages (they are rebuilt in phase 5) | FE | 11 to 16 |
| 1.7 | Make sure the app builds and the owner can log in and see an empty home screen | QA | 1 |

**Done when:** the app builds for web and Android, login works, and no staff, retailer-portal or offline code is left.

### Phase 2: Data model and core rules

**Goal:** the foundation that keeps stock and money correct.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 2.1 | Write the models and tables from section 6.2: owner, shop\_profile, retailers, suppliers, phone\_models, stock, prices, repairs, sales, purchases, payments, ledger\_lines, stock\_history, damaged\_parts and a counter for token numbers | BE | all |
| 2.2 | Add database indexes: stock by model + part type + mark + quality (unique), ledger\_lines by retailer or supplier and date, payments by date and mode, repairs by status and token | BE | 19, 11, 17 |
| 2.3 | Decide how money is stored: whole numbers, never decimals with floating point errors. Keep the average cost with extra precision | BE | 15, 24 |
| 2.4 | Write the small services that do the work: stock service (change stock and add history), ledger service (add a line and update the balance), payment service (money in or out with Cash or GPay), token service | BE | 8, 11, 17 |
| 2.5 | Make each save all-or-nothing, using a database transaction. Atlas clusters are replica sets, so transactions should be available, but check this with a quick test | BE | 6.3 rule 6 |
| 2.6 | Write tests for every service: stock goes up and down correctly, balances add up, Cash and GPay balances add up, a failed save changes nothing | QA | all |

**Done when:** all service tests pass, including the failed-save test.

### Phase 3: Shop profile

**Goal:** the shop’s details are saved once and reused.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 3.1 | Shop profile feature: shop name, owner name, mobile, address, email, UPI ID, optional logo (limit the file size and type) | BE | 4 |
| 3.2 | Settings screen to edit the profile | FE | 4 |
| 3.3 | A small helper that gives the profile to slips, receipts and messages later | FE, BE | 4 |

**Done when:** the owner can save and edit the profile and it comes back after a refresh.

### Phase 4: Stock, prices and import

**Goal:** the client’s real stock and prices are in the app.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 4.1 | Phone models: add, edit and search | BE, FE | 19 |
| 4.2 | Stock screen as a tree: model → part type → mark → quality, with totals at each level. Only Display asks for mark and quality, Battery asks for a mark, the rest are plain counts | FE, BE | 19 |
| 4.3 | Low-stock limit per part and the low-stock list | BE, FE | 21 |
| 4.4 | One reusable part picker: model, then part type, then mark and quality, with a search box. Repairs, sales, purchases and damaged parts will all use it | FE | 20 |
| 4.5 | Price list screen: Retailer and Direct prices for each model, part type and quality, each stored as part price + fitting charge, showing the total | BE, FE | 22 |
| 4.6 | CSV import: “Download sample file” buttons, checking of rows, a preview that lists problem rows, and saving only after the owner confirms. Retailers file: shop name, mobile, address, opening balance. Stock file: phone model, part type, mark, quality, count, cost price | BE, FE | 25 |
| 4.7 | “Opening setup” screen: supplier balances and the opening Cash and GPay balance | FE, BE | 25 |
| 4.8 | Test the import with the client’s real CSV files | QA | 25 |

**Done when:** the client’s stock is loaded, the totals match his CSV, and the prices show the right totals for Retailer and Direct.

### Phase 5: Retailers, suppliers and money

**Goal:** every rupee in and out is recorded, by Cash or GPay.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 5.1 | Retailers: list with balances, add and edit, ledger that starts with the opening balance and shows the balance after each line | BE, FE | 3, 11 |
| 5.2 | Receive payment from a retailer: any amount, Cash or GPay, balance reduces | BE, FE | 12 |
| 5.3 | Suppliers: list with balances, add and edit, ledger | BE, FE | 15 |
| 5.4 | Purchase bill: several parts, cost per piece, “paid now” with Cash or GPay. Stock goes up, average cost is updated, and the ledger shows both the purchase and the payment | BE, FE | 15 |
| 5.5 | Supplier payment: any amount, Cash or GPay, balance reduces | BE, FE | 16 |
| 5.6 | Sales bill to a retailer: several parts at the retailer price, “paid now” with Cash or GPay. Stock goes down and the ledger is updated | BE, FE | 13 |
| 5.7 | Expenses: the seven categories, amount, Cash or GPay, date and note, with a monthly total for each category | BE, FE | 18 |
| 5.8 | Cash and GPay screen: money in, money out and balance for each, by day and month | BE, FE | 17 |
| 5.9 | Tests: the scenarios in section 9.4 that cover purchases, sales, payments and expenses | QA | all |

**Done when:** after a mix of purchases, sales, payments and expenses, every ledger and the Cash and GPay balances match a hand calculation.

### Phase 6: Repairs

**Goal:** the full repair flow for Direct customers and Retailers.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 6.1 | New repair form: customer name, phone number, phone model, problem and an optional hidden password. For a retailer, pick him from the list. Make the token number | BE, FE | 5 |
| 6.2 | Slip with the shop profile, token, name, phone model, problem and date. The password is never on it | FE, BE | 5, 28 |
| 6.3 | Repair list with a status filter. Statuses: Received, In Repair (with a note), Ready, Delivered, Returned without repair | BE, FE | 7 |
| 6.4 | Add parts to a job using the part picker. Stock reduces at once and the cost is saved on the job | BE, FE | 8 |
| 6.5 | Total from the price list by customer type. The owner can edit the total on the job. The price list does not change | BE, FE | 9 |
| 6.6 | Delivery: a Direct customer pays in full with Cash or GPay. A Retailer enters “paid now” and the rest goes to his ledger | BE, FE | 10, 11 |
| 6.7 | Returned without repair: zero charge, and the parts go back into stock | BE, FE | 8, 10 |
| 6.8 | Receipt with shop details and UPI ID, showing only the total | FE, BE | 9, 28 |
| 6.9 | Share and Print buttons for the slip and receipt: the share sheet on the phone, and print or save as PDF on a laptop | FE | 28 |
| 6.10 | WhatsApp buttons for the token message and the ready message. They open WhatsApp with the text written, using the customer’s number with the country code | FE | 6 |
| 6.11 | Tests: the repair scenarios in section 9.4 | QA | all |

**Done when:** a full repair works from intake to delivery for a Direct customer and for a Retailer, including a return without repair.

### Phase 7: Damaged parts, home screen, reports and export

**Goal:** the owner can see how the shop is doing.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 7.1 | Damaged parts with the three states (Loss, Waiting for replacement, Replaced), the supplier on waiting entries, and the stock effects | BE, FE | 29 |
| 7.2 | Loss report: quantity and amount at cost price by part type, mark and quality, by month | BE, FE | 29, 24 |
| 7.3 | Home summary feature (one small request) and the four home cards in the client’s order | BE, FE | 23 |
| 7.4 | Reports: retailer ledger, supplier ledger, outstanding amounts, stock list, stock value at cost price (by part type, then mark), expenses by category | BE, FE | 24 |
| 7.5 | The + button with the five quick actions in the client’s order, kept in one place so it is easy to reorder | FE | 30 |
| 7.6 | Retailer WhatsApp account message with the entries, total, paid now, previous balance, total outstanding and UPI ID. First settle with the client whether it goes once per entry or once a day | FE | 14 |
| 7.7 | Export my data: ledgers, stock, expenses and the Cash and GPay flow as Excel or CSV | BE, FE | 32 |
| 7.8 | Tests: the damaged-part and report scenarios in section 9.4 | QA | all |

**Done when:** the home cards, reports and loss report match the test data, and the export opens in Excel.

### Phase 8: Web, responsive layout, speed and security

**Goal:** the same app works well on mobile, tablet and laptop, and is safe on the internet.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 8.1 | Responsive layout in StaffLayout.jsx: the bottom bar on mobile, a side menu on tablet and laptop, wider tables for ledgers and lists. Keep the current theme | FE | 27 |
| 8.2 | Host the web version as a static site. Set REACT\_APP\_BACKEND\_URL for the build and allow only that web address in the server’s CORS setting | Ops | 27 |
| 8.3 | Health check feature on the server. The app calls it as soon as it opens, and shows a friendly “Starting up” message while it waits | BE, FE | 31 |
| 8.4 | Optional: a ping to the health check every 10 minutes during shop hours. Leave it off until the client wants it | Ops | 31 |
| 8.5 | Page-by-page loading for long lists (repairs, ledgers, stock) | BE, FE | 31 |
| 8.6 | Security checklist: strong owner password, default admin off, new SECRET\_KEY, CORS limited to the web address, HTTPS, limits on repeated login attempts, a safe owner password reset, the customer’s phone password stored hidden | BE, Ops | 1, 5 |
| 8.7 | Build the Android app: build with the backend address set, run npx cap sync android, then build the APK with JDK 21 | Ops | 27 |

**Done when:** the app looks right on a phone, a tablet and a laptop, the web and APK show the same data, and every security item is ticked.

### Phase 9: Testing, pilot and launch

**Goal:** the client trusts the numbers.

| Step | Task | Side | Items |
| --- | --- | --- | --- |
| 9.1 | Run every scenario in section 9.4 on a phone, a tablet and a laptop | QA | all |
| 9.2 | Take a backup, then import the client’s final CSV files and enter the opening setup | Ops | 25 |
| 9.3 | Pilot for about one week: the owner uses the new app next to his usual way. Compare balances at the end of each day | QA | all |
| 9.4 | Fix what the pilot finds | BE, FE | all |
| 9.5 | Write a one-page cheat sheet for the owner: new repair, deliver and pay, sell parts, buy parts, receive payment, add expense | Ops | all |
| 9.6 | Go live: switch from the old way to the new app, keep the old data backup, and plan the first monthly export | Ops | 32 |
| 9.7 | After launch, review the Later list with the client: Gujarati and Hindi, automatic sharing and printing, automatic SMS, profit report | Ops | Later |

**Done when:** the pilot week matches the owner’s own records and he is using only the new app.

### 9.3 Rules to follow while building

1. Never change stock, a balance or Cash and GPay directly. Always go through the services from step 2.4.
2. A save is all-or-nothing, as in section 6.3.
3. The part picker, the “paid now with Cash or GPay” box and the WhatsApp button are shared pieces. Build each once and reuse it everywhere.
4. Show only the total to customers and retailers. The part price and fitting split stay inside the app.
5. The customer’s phone password is never printed, sent or shown on a list.
6. Keep all screen text in one place so Gujarati and Hindi can be added later.

### 9.4 Test scenarios (the numbers are examples)

| # | Scenario | Expected result |
| --- | --- | --- |
| 1 | Buy 5 Mercury OLED displays at cost 1,000 each, pay 2,000 by GPay, rest on credit | Stock +5, supplier balance 3,000, GPay out 2,000 |
| 2 | Sell 2 of them to a retailer at 1,200 each, paid 1,000 in Cash | Stock −2, retailer balance 1,400, Cash in 1,000 |
| 3 | Direct repair using 1 display, total 1,200, paid in full by GPay at delivery | Stock −1, GPay in 1,200, no balance |
| 4 | Retailer repair, paid 0 at delivery | Retailer balance goes up by the total |
| 5 | Repair with a part, then Returned without repair | Charge 0, part back in stock |
| 6 | Retailer owes 50,000 and pays 30,000 | Balance 20,000 |
| 7 | Retailer owes 15,000 and pays 15,000 | Balance 0 |
| 8 | Damage 2 pieces as Loss | Stock −2, loss report shows 2 pcs and the amount at cost |
| 9 | Mark 1 piece Waiting for replacement, then Replaced | Stock −1 and then +1, nothing counted as loss |
| 10 | Add an Electricity expense of 1,500 in Cash | Cash balance down 1,500, category total up 1,500 |
| 11 | Import a stock CSV that has one bad row | The bad row is listed and nothing is saved until the owner confirms |
| 12 | Edit the total on a repair to give a discount | That job’s total changes, the price list does not |
| 13 | Save a sale where one step fails on purpose | Stock, ledger and money are all unchanged |
| 14 | Open the app after the server has slept | A friendly starting message, then the home screen loads |

### 9.5 What to decide with the client before each phase

| Before phase | Decision |
| --- | --- |
| 4 | Confirm the price depends on model and quality, not on the mark |
| 5 | Confirm purchases are one bill with several parts, and that the average cost is used when costs differ |
| 7 | Retailer WhatsApp message: once per entry or once a day, and the wording |
| 8 | Whether to switch on the ping now or move to the paid server plan |
| 9 | The pilot dates, and who checks the numbers each day |
