# RepairStock build progress

Spec: [RepairStock Plan.md](RepairStock%20Plan.md) (32 client items). Fresh start from `main` (ca23473) on 2026-12-03.

**How we work (user, 2026-12-03)**
- Build all phases in one go, tick lines here as they are done, commit locally after each phase.
- Push to GitHub only at the end; GitHub Actions builds the APK; install on the phone over USB with portable adb.
- Python only through `backend/.venv`. Node: portable in `AppData/Local/RepairStock/tools`.
- Assumptions accepted: price = model + part type + quality (not mark); average cost; purchase bill has many parts; retailer WhatsApp message per entry with simple editable wording.
- Barcode scanner and fingerprint login: hidden. Notifications, audit log, SMS, public tracking: removed.
- Corrections are reversing entries (cancel), never edits of saved money/stock entries.
- Money is stored as integer paise. Saves that touch stock + money + ledger run in a Mongo transaction when the server supports it (Atlas does; plain local Mongo falls back to no transaction).

**Resume rule:** if a session ends, the next one reads this file, runs `git log --oneline -5` and continues at the first unticked line.

## Phase 1 - Clean-up and foundation
- [ ] Remove offline mode, retailer portal, staff/users, signup, old pages and unused backend endpoints/models (backend done; frontend next)
- [x] Owner-only login (admin role), keep forgot/reset password and env bootstrap of the first admin
- [x] Backend tests set up (pytest, throwaway DB)

## Phase 2 - Data model and core services
- [x] Money helpers (paise), transaction helper
- [x] Services: stock (with history, average cost), ledger (balance after), cash (Cash/GPay), token counter
- [x] Indexes
- [x] Service tests

**Backend for phases 3-7 is written and tested (tests/test_rules.py, 15 tests). Frontend screens are next.**

## Phase 3 - Shop profile
- [ ] Shop name, owner name, mobile, address, email, UPI ID, logo

## Phase 4 - Stock, prices, import
- [ ] Phone models, part types, stock tree (Display: mark+quality, Battery: mark, others: count), low-stock limit
- [ ] Price list (Retailer/Direct, part price + fitting)
- [ ] CSV import with sample files (retailers, stock), opening setup (supplier balances, opening Cash/GPay)

## Phase 5 - Retailers, suppliers, money
- [ ] Retailers + ledger + receive payment
- [ ] Suppliers + ledger + pay supplier
- [ ] Sales bill (retailers only, many parts, paid now Cash/GPay)
- [ ] Purchase bill (many parts, cost per piece, paid now)
- [ ] Expenses by category; Cash and GPay screen
- [ ] Cancel (reversal) for sale, purchase, payment

## Phase 6 - Repairs
- [ ] Intake (direct or retailer), token, hidden encrypted password, slip
- [ ] Statuses Received / In Repair (note) / Ready / Delivered / Returned without repair
- [ ] Parts from stock, total from price list (editable), deliver with payment, return puts parts back
- [ ] Receipt; Share/Print; WhatsApp token / ready buttons

## Phase 7 - Damaged parts, home, reports, export
- [ ] Damaged parts: Loss / Waiting for replacement / Replaced
- [ ] Home: 4 cards in client order; + button order
- [ ] Reports: ledgers, Cash/GPay flow, stock list, outstanding, stock value, loss, expenses
- [ ] Retailer WhatsApp account message
- [ ] Export my data (CSV)

## Phase 8 - Web, responsive, speed, security
- [ ] Side menu on tablet/laptop, bottom bar on mobile
- [ ] Wake server on open + "Starting up" message, home summary in one request, paged lists
- [ ] Security check (CORS, rate limit, secrets)

## Phase 9 - Ship
- [ ] GitHub Actions APK build with a permanent signing key
- [ ] Push to `main`, Render deploys
- [ ] Install APK on phone over USB; owner checks one by one
