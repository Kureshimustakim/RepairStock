# RepairStock build progress

Spec: [plan.md](plan.md) (32 client items). Fresh start from `main` (ca23473) on 2026-12-03.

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
- [x] Remove offline mode, retailer portal, staff/users, signup, old pages and unused backend endpoints/models
- [x] Owner-only login (admin role) and env bootstrap of the first admin (email reset removed in Round 5: no SMTP on free Render)
- [x] Backend tests set up (pytest, throwaway DB)

## Phase 2 - Data model and core services
- [x] Money helpers (paise), transaction helper
- [x] Services: stock (with history, average cost), ledger (balance after), cash (Cash/GPay), token counter
- [x] Indexes
- [x] Service tests

## Phase 3 - Shop profile
- [x] Shop name, owner name, mobile, address, email, UPI ID, logo

## Phase 4 - Stock, prices, import
- [x] Phone models, part types, stock tree (Display: mark+quality, Battery: mark, others: count), low-stock limit
- [x] Price list (Retailer/Direct, part price + fitting)
- [x] CSV import with sample files (retailers, stock), opening setup (supplier balances, opening Cash/GPay)

## Phase 5 - Retailers, suppliers, money
- [x] Retailers + ledger + receive payment
- [x] Suppliers + ledger + pay supplier
- [x] Sales bill (retailers only, many parts, paid now Cash/GPay)
- [x] Purchase bill (many parts, cost per piece, paid now)
- [x] Expenses by category; Cash and GPay screen
- [x] Cancel (reversal) for sale, purchase, payment

## Phase 6 - Repairs
- [x] Intake (direct or retailer), token, hidden encrypted password, slip
- [x] Statuses Received / In Repair (note) / Ready / Delivered / Returned without repair
- [x] Parts from stock, total from price list (editable), deliver with payment, return puts parts back
- [x] Receipt; Share/Print; WhatsApp token / ready buttons

## Phase 7 - Damaged parts, home, reports, export
- [x] Damaged parts: Loss / Waiting for replacement / Replaced
- [x] Home: 4 cards in client order; + button order
- [x] Reports: ledgers, Cash/GPay flow, stock list, outstanding, stock value, loss, expenses
- [x] Retailer WhatsApp account message
- [x] Export my data (CSV)

## Phase 8 - Web, responsive, speed, security
- [x] Side menu on tablet/laptop, bottom bar on mobile
- [x] Wake server on open + "Starting up" message, home summary in one request, paged lists
- [x] Security check (CORS, rate limit, secrets)

## Phase 9 - Ship
- [x] GitHub Actions APK build with a permanent signing key (key in AppData/Local/RepairStock/signing, outside the repo)
- [x] Add the two signing secrets on GitHub (needs the owner's GitHub login)
- [x] Push to `main`, Render deploys
- [ ] Install APK on phone over USB; owner checks one by one

### Where things stand (2026-12-03)
- All code committed locally on `main` (a5dec06), not pushed yet.
- Waiting on the owner to add the two GitHub secrets (Settings > Secrets and variables > Actions).
  Base64 text: AppData/Local/RepairStock/signing/keystore-base64.txt; password in keystore-password.txt.
- adb ready at AppData/Local/RepairStock/tools/platform-tools; phone SM-N970F shows as connected.
- Next: push main, wait for the "Build Android APK" run, download the artifact, uninstall the old app once, adb install.
- 2026-12-03: APK 1.0.1 (build #1) installed on the phone over USB; old app backed up to AppData/Local/RepairStock/old-app-backup. Owner is now testing screen by screen.

## Round 2 - Repair changes (agreed and built 2026-12-03; waiting for APK #3 test)
- [x] WhatsApp choice: normal / Business, asked once with "Remember on this device", changeable in Settings; used by all WhatsApp buttons
- [x] Estimated amount on New repair; printed on slip and in token message; not counted in money
- [x] Android back goes to the parent screen; never back into a saved form; Home asks "Press back again to exit"
- [x] Delivery: Total box removed; Final amount prefilled (estimate, else parts price-list total), editable; direct pays it (lower = discount); retailer pays any, rest to account; Cash/GPay
- [x] Price list as suggestion: part picker shows price; missing price hint
- [x] Receipt/slip share opens the customer's WhatsApp chat with the PDF attached (jid intent), share sheet fallback
- [x] Settings: Samsung-style shop profile card (logo/initials), tap to expand read-only details, pen to edit; missing UPI/mobile hint; other sections as icon rows
- Sales, purchases, stock, reports unchanged.

## Round 3 - Stock view, categories, company, Cash/GPay (built 2026-12-08; waiting for APK #4 test)
- [x] Categories in DB (Settings: add / rename / delete-if-unused, has Mark / has Quality). Start: Display (mark+quality), Battery (mark), Middle (none). UI says "Category" (API keeps part_type)
- [x] Company + Model split (free text with suggestions) in Add part, purchase, prices, pickers, CSV
- [x] Stock screen: List | Table switch (remembered), filters (category, company, low, search), sort (category, company, model, count, value)
- [x] Cash/GPay: warn before going minus (continue/cancel); owner Add/Take money; Transfer Cash<->GPay; minus in red (Home, Money); new entries cancellable
- [x] Push the committed workflow v5 change with this batch

## Round 4 - Price at Add part (built 2026-12-08; waiting for APK #5 test)
- [x] Add part form: optional Selling price (retailer / direct, part + fitting); auto-filled when Company+Model+Category+Quality already has a price; saved with the part
- [x] Stock item: Price section showing the price (or "No price set") with edit

## Round 5 - Audit fixes
Audit report (2026-12-08). Order agreed: 5. leftovers, then 4. UI/UX, then the rest.

### 5. Leftovers (done)
- [x] Removed 38 unused UI component files + use-toast hook, and 34 unused npm packages (radix, recharts, zod, react-hook-form...)
- [x] App.css (old app styles) removed; the few rules still in effect moved into index.css (same look)
- [x] Service worker removed (old ones are unregistered on start)
- [x] Duplicate Android back-button handler in index.js removed (backNav.js is the only one)
- [x] Unused security helpers, dev cert script, local certs, empty uploads folder removed
- Removed (2026-12-28): backend/Dockerfile and .dockerignore (Render runs Python directly), frontend/components.json, the two sample Android tests

### 4. UI/UX (done)
- [x] One in-app "Are you sure?" dialog (lib/confirm.js + ConfirmDialog) replaces all browser pop-ups, incl. the minus-balance warning; Cancel dialogs explain "The original stays in history"
- [x] "Server is waking up" bar when a request takes more than 3 seconds
- [x] Stock: Total row in the table; Export CSV of the current (filtered, sorted) list
- [x] Screens already share one Card style (Settings keeps its Samsung-style look)
- [x] Darker red/amber/green text for readability; dark-mode leftovers removed; label on the password show/hide button

### #11 #16 #17 (done)
- [x] #11 No double saves: the app sends X-Request-Id with every save (same id when the same save is sent again); transaction() stores it (request_ids, kept 2 days) and answers 409 "already saved". Deliver / Return / Cancel bill / Cancel payment / Damaged replaced+loss claim their status as the first write. Two saves at the same moment: one is undone with a clear message
- [x] #16 Login lock per account + device address (5 wrong = 15 min, never longer); 30 wrong in an hour from all addresses locks the account 15 min; real address from X-Forwarded-For (Render proxy); 423 no longer logs the app out
- [x] #17 Email reset removed (no SMTP on free Render, and the link could not open the APK): Forgot password? shows "ask the person who set up RepairStock"; backend/scripts/reset_owner_password.py resets it by hand

### Colours (done)
- [x] New palette: cream #F6F3ED background, blue-grey #C2CBD3 borders/inputs, navy #313851 primary (buttons, active nav, + button); white cards; cream status bar on Android. Purple removed everywhere

### Login page (done)
- [x] Navy header with the shop logo + name (remembered on the phone after the first login; fresh install shows RepairStock), white card on cream
- [x] Username remembered; password field focused; errors shown under the form; server status dot (connecting / waking / ready / cannot reach + Try again); app version at the bottom (APK build number)
- [x] Desktop-only half-moon panel and hard-coded "Real Mobile Care" removed
- [x] Fix: the shared Button used a fixed blue (#0066CC) instead of the theme; fixed colour scales removed from tailwind.config.js, label colour themed

## Round 6 - Audit items #3 #6 #8 #10 #14 #22 (built 2026-12-08)
- [x] #3 Bills screen (menu → Bills): Sales / Purchases, search by bill no., supplier bill no. or name, date range, All / Active / Cancelled
- [x] #6 Party Edit: correct the opening balance (adds an "Opening balance corrected" ledger line, old line stays); Make inactive (balance must be zero) / active again; Inactive chip on the list
- [x] #8 Opening Cash/GPay: before the first real entry it is replaced; after, a change adds a correction entry (opening_fix) instead of rewriting
- [x] #10 Damaged parts store company + model like stock; old entries filled from their stock row; category rename relabels them
- [x] #14 Export my data now also holds a full backup (backup/*.json, all collections except users and short-lived ones); server remembers the last export; Settings shows "Last backup: N days ago"; Home reminds after 7 days with a Back up button; backend/scripts/restore_backup.py restores into an empty database
- [x] #22 Default DB_NAME is repairstock (same as Render)

## Restructure - standard layout (2026-12-08)
- [x] Root: .gitattributes (LF), .editorconfig, CHANGELOG.md; docs split into architecture, deployment, runbook, user guide (lower-case names)
- [x] Backend: api/v1/routes (thin, no route imports another), schemas/ (all request models), services/ (all rules, one file per area), core/ (config, security, errors, constants, middleware), db/ (session, indexes), utils/ (money, text, dates, ids, csvfile); services/common.py split up
- [x] Tests split: test_helpers, test_auth, test_flows (the shop-day story stays in one file, in order); 26 pass
- [x] Frontend: app/, features/<area>/, shared/{api,components,lib,ui}; Settings, Pickers and common split into small files with index barrels; every import uses @/
- [x] No behaviour change; Render settings, APK workflow, Android package and signing untouched

## Round A - Brown theme and light animations (2026-12-08)
- [x] Colours: espresso #2D1E17 (text, login header), coffee #523F31 (buttons, + button, active items), mocha #796254 (secondary text), taupe #9D8A7C (placeholders), sand #C4B6AB (inputs), linen #EADDD3 (chips, tiles); background #F7F2EE; Android status bar and web theme colour follow
- [x] Animations (CSS only, 150-250 ms, off when the phone's "reduce motion" is on): screen fade-up, cards and list rows appear one after another, button press, + button turns into x and quick actions pop in, dock highlight, smoother dialogs and sheets, shimmer placeholders instead of the spinner, Home totals count up

## Round B - Phone layout (2026-12-08)
- [x] Home: espresso gradient "To collect" card (count-up, top 3 retailers) and quick buttons (New repair, New sale, Receive, Expense)
- [x] Repair page: progress bar Received → In repair → Ready → Delivered (red Returned step when returned without repair)
- [x] Lists: initials badges (repairs, retailers, suppliers, bills); stock counts in a coloured badge
- [x] Search and filters stay at the top while scrolling (Repairs, Retailers, Suppliers, Bills, Stock)
- [x] Save stays at the bottom on form screens (New repair, New sale/purchase, Receive payment, Add expense); the bottom bar is hidden there; bill Save shows the total
- [x] Empty screens with an icon, a line and an action button

## Feedback round (2026-12-08)
- [x] Stock rows on two lines: company, model and mark; then category, quality, Avg and Value; count in a badge
- [x] Compact Stock page: Stock | Damaged switch, list/table and export icons on one row; search with a Filter sheet (show, category, company, sort) and removable filter chips
- [x] Pop-ups are bottom sheets that stay above the keyboard (Capacitor keyboard plugin, adjustResize); the tapped field scrolls into view
- [x] Edit name on a stock part: company, model, mark, quality (`PUT /catalog/stock/{id}/details`); refused if that part already exists
- [x] Thin loading line on every request; save buttons show "Saving…"; "Server is waking up" only after 14+ minutes without an answer and an 8-second wait
- [x] Espresso calendar (one date and date range with quick chips) and choice sheets replace the phone's plain date and dropdown pickers
- [x] App icon: white border around the black square everywhere (launcher and Downloads)

## Feedback round 2 (2026-12-08)
- [x] Keyboard: sheets and the Save bar slide up and down with the keyboard in one move (the plugin's instant resize is smoothed); bottom bar hidden while typing; the tapped field scrolls into view once
- [x] Stock rows: brand first on the grey line (`Vivo · Display · AAA · Avg · Value`)
- [x] App icon: thin white ring, shaped for Samsung's squircle

## Feedback round 3 (2026-12-09)
- [x] App icon: coffee (#523F31) square, white triangle, the wider white border from 1.0.12
- [x] Bills: calendar button beside the search box (coffee when dates are set) and a removable date chip
- [x] Bill and purchase page: actions in one row (sale: WhatsApp, Share, Print icons, then Open ledger and Cancel bill; purchase: Open ledger and Cancel purchase)

## Check-up round (2026-12-09)
- [x] Top bar: wrench (Repairs) icon removed; New repair is on Home, Repairs in the menu
- [x] Fix: "Last month" date chip picked 1 Dec – "0 Dec"; now the whole previous month
- [x] Toast messages always light (no dark toasts on phones in dark mode); `next-themes` removed
- [x] Removed unused code: 14 old security helpers, Label component and `@radix-ui/react-label`, `Row`, `selectClass`, `WHATSAPP_APPS`, `GET /repairs/counts`, `get_db()`

## Bottom bar round (2026-12-09)
- [x] Bottom bar: coffee gradient, five equal slots, sliding linen pill for the open tab, icon pop, gradient + button set into the bar; labels 11 px, icons 22 px
- [x] + menu: order New sale, New repair, Add expense, New purchase, Receive payment; buttons fit their text and form a "mountain" centred over the +; fan-in over a blurred background

## Login lock change (2026-12-09)
- [x] Only the device address that typed 5 wrong passwords (any username) is locked for 15 minutes; the account-wide lock is gone, so nobody can lock the owner out everywhere
- [x] Device address read from Cloudflare's CF-Connecting-IP / True-Client-IP; X-Forwarded-For is ignored (Render keeps what the sender put there, so it could be faked)
- [x] Reset script clears every lock; 4 new login tests (30 tests in total)

## Round C1 - Computer layout, part 1 (2026-12-09)
- [x] Website published as a Render Static Site (created by hand, not from the Blueprint); noindex; rewrite and security headers
- [x] Coffee side menu in groups (Daily, People, Stock, Money, Setup) with the shop logo; top bar with the date and a + New menu
- [x] Home dashboard on a computer: four key numbers, then three columns; phone Home unchanged
- [x] Stock opens as a table on a computer; Bills gets a sortable table

## Round C2 - Computer layout, part 2 (2026-12-09)
- [x] Repairs, Retailers and Suppliers: list on the left, details on the right; the list keeps its search and filter; selected row highlighted
- [x] Bills: full-width sortable table until a bill is opened, then list and bill side by side
- [x] New repair in two columns (customer | phone); New sale / New purchase with items on the left and the total and Save on the right
- [x] Phone layout unchanged

## Round C3 - Computer layout, part 3 (2026-12-09)
- [x] Repairs: List | Board switch; board columns Received, In Repair, Ready, Delivered; drag to change status, drop on Delivered opens the Deliver box; card opens the details in a side panel
- [x] Retailers / suppliers: count buttons (bills, repairs, payments with the last payment) that filter the ledger
- [x] Money in two columns with a sortable entries table; Reports total tiles, cards side by side, share bars
- [x] Settings: section menu on the left, chosen section on the right; Prices: wide sortable table (part, fitting, total for Retailer and Direct)
- [x] Search everything in the top bar (repairs, retailers, suppliers, bills); shortcuts / N Esc ?
- [x] Side menu scrollbar hidden; thin coffee scrollbars elsewhere
- [x] Phone layout unchanged

## Round D - Monochrome look (2026-12-13)
- [x] Black-and-white theme everywhere: light grey page, white cards, black selection; black app icon
- [x] Computer: top pill menu instead of the side menu (More on small laptops), search button, + New, shop menu
- [x] Computer Home: today's money, this week's 7 days with rings, Phones in shop, To collect, Cash and GPay, Low stock
- [x] Money: "Where the money went" bar; Home report gives this week's figures
- [x] Computer: round pill buttons, search and date fields, softer inputs and pop-ups
- [x] Phone: floating notch on the bottom bar that glides to the open tab; layout otherwise unchanged
- [x] Computer top bar: RepairStock mark and name at the top left; shop logo in the shop menu
- [x] Phone polish: one header per screen (menu beside the title), lighter fonts, Inter bundled, compact lists, forms and cards, no scrollbar lines, calmer motion
- [x] Bills: tick several parts at once with - / + quantity; - / + on each bill line
- [x] Stock item box: compact numbers strip, price line, six icon actions, - / + for limit, correction and damaged
- [x] Fix: renaming a stock part moves its price instead of leaving a duplicate in the price list
- [x] Phone bottom bar: black pill with a sliding white pill on the open tab, separate round + on the right
- [x] In-app update: APK builds published as releases of this public repository (workflow token, no extra secret); the app shows "New version ready" with Update / Later
- [x] Phone menu: shop header, Work / People / Money groups with live numbers, backup, Logout asks first, app version and update
- [x] APK workflow: Gradle downloads kept between runs; build retried when Maven Central answers 429
- [x] Undone on 2026-12-15 (owner's choice): the floating menu redesign and the in-app download/install; the app is back to 1.0.28. Releases 1.0.29 and 1.0.31 deleted.

## Audit fixes (2026-12-18; audit score 74/100, groups 1-3 done, LOW items wait for the owner)
- [x] H1 released builds ignore `?api=`; H3 Capacitor 7.6.11; H2 server packages with known flaws upgraded
- [x] M1 expense date must be real and not in the future
- [x] M2 backup reminder resets only after the file is downloaded or shared (`?record=false` + `POST /data/backup-done`; old apps unchanged)
- [x] M3 password change logs out every other device (token `iat` vs `password_changed_at`); this device gets a new token
- [x] M4 Money, Bills, ledger load in pages (Load more); totals from the server (`/sales/totals`, `/purchases/totals`, ledger `summary`, money `out_by`)
- [x] M5 Rs 0 delivery needs a second tap; Undo delivery (`POST /repairs/{id}/undo-delivery`)
- [x] M6 stock import refuses parts already in stock
- [x] M7 WhatsApp bill message uses the balance of the bill's own day
- [x] H4 Update button: the new version downloads inside the app (with %), then Android's Install screen opens; asks once to allow installs from RepairStock
- [x] Group 4 (owner chose the suggested ones): L1 bad date message; L2 limits on amounts (Rs 100 crore) and quantities (100,000); L3 no new bills or repairs for inactive parties; L4 API docs off unless `SHOW_API_DOCS=true`; L5 bill lines need a typed rate; L6 found pieces at 0 stock valued at the last cost; L8 Print opens its tab on the tap; L9 unique retailer / supplier names in the database; L13 PyJWT instead of python-jose, axios 1.22, React Router 7.18
- [ ] Left for later: L7 login scrambling tied to screen size, L10 phone passwords tied to the secret key, L11 small speed items, L12 receipt font for Hindi / Gujarati, L14 accessibility, L15 tidying
- [x] Saved files show a 'Download complete' notification in the phone's bar (tap to open); Android 13+ asks once for notifications
- [x] Duplicate check: adding a part already in stock with a count is refused (no double counting); all other saves already deduped
- [x] Phone Home: RepairStock name and mark at the top; the menu stays as it was (owner's choice)
- [x] Computer layout tidy-up (owner kept the black-and-white look): soft gradient top bar lined up with the page; same left and right edges on every page; shorter Home top box and equal-height cards; Repairs filters on one line; full-height details box; Stock toolbar on one row, Mark / Quality hidden when unused; Money title, Cancel column, By day spacing; sale, purchase and repair forms full width
- [x] Dialogs, search and motion (2026-12-23): big round close button, swipe down to close on the phone, title on the left, + New beside the search in pickers, clear (x) and Search key in search bars, one rounded style for inputs and filter buttons, Bills chips on one row, no blur on the phone, one soft ease-out for pop-ups, pages and buttons

## Code refactor (2026-12-23; the app looks and works the same)
- [x] Phase 1 clean-up: shared/ split into lib, native, hooks, api/session; unused code removed; one ChooseButton
- [x] Phase 2 settings: backend env read once in core/config.py (pydantic settings, start-up checks); frontend build settings only in shared/config.js; .env.example files complete
- [x] Phase 3 errors: polite logged 500 on the server; ErrorBoundary per page and for the app; one toast for a failed load; no-internet message
- [x] Phase 4 API: PDFs built in services/documents.py; deps.paging for every list route
- [x] Phase 5 frontend: features/<area>/api.js holds every server call; sums in billSums.js / delivery.js; usePagedList for Load more lists; React Query stays the only store
- [x] Phase 6 docs: architecture.md updated, new conventions.md

## UI redesign "Counter Ink" (2026-12-24; UI only, logic unchanged)
- [x] Phase 1 audit (P1 / P2 findings); Phase 2 DESIGN.md approved: cobalt, paise shown, ledger words, P1 and P2 together; Home order and bottom bar kept
- [x] Phase 3 every screen: tokens, 44px phone controls, Badge / StockLevel / LoadError, exact amounts, no side bars, no uppercase labels, Save says what is missing
- [x] Phase 4 motion: 120-220ms, dialogs 220 / 160ms, reduced motion keeps fades only
- [x] Phase 5 final check: clean build, phone and computer screenshots on a local test database
- [x] Follow-up (2026-12-24): phone sizes back to compact (buttons 36px, fields 40px, 14px text, chips 32px); the 44px controls looked zoomed in to the owner
- [x] Follow-up (2026-12-24): accent back to black #111111 (client did not like cobalt); light grey highlights; Money and computer Home charts in black and grey

## Samsung Health style (2026-12-24; UI only, logic unchanged; mockup approved first)
- [x] Reverted (2026-12-24): not what the client asked for; app back to the look of 4744450 (black accent). The work stays in git history (20f4508 to 8b017f7) if it is ever wanted again
- [x] Phase 1 base: light grey page, borderless round cards (22 / 28px), grey pill buttons (Save too), grey selected chips and segments, soft blue accent #4271E3, frosted white floating bar with a grey pill on the open tab, white round +
- [x] Phase 2 Home: pastel sky behind phone Home, blue To collect card with Receive / All retailers, coloured quick actions, 2-column tiles (Low stock, Phones rings, Cash, GPay); computer Home blue highlights
- [x] Phase 3 Quick add page behind the + (Owner money, Cash ↔ GPay, Add part open their dialogs) and Edit home (drag or arrow keys to reorder, switches to hide, saved on the phone only)
- [x] Phase 4 Stock: Stock value card, quick chips (All / category / Low), white list with Out / N left and ›; part sheet grey tiles
- [x] Phase 5 Retailers / suppliers: page with Owes you (red), Added / Paid this month, grey actions (New repair starts with the retailer chosen), Account lines under day headings with colour circles; list rows with ›
- [x] Phase 6 Money, Repairs, Bills, Reports, Settings: Money actions in one white tile with colour circles; Repairs white list with status-tinted phone icons and pill status buttons; Bills rows with ›; Reports grey selected tile; Settings soft colour per item, no shadows
- [x] Follow-up: shop details on their own page (Home shop circle, computer shop menu), Home title RepairStock, floating ⋮ menu card, ⋮ on every page

## Client requests (2026-12-28)
- [x] Phase 0: New sale and Receive opened from a retailer page show the retailer at once
- [x] Phase 1: optional owner name (form, import, page, pickers); list rows Shop | Owner and Mobile | Address; search by shop, owner or mobile; shorter retailer form
- [x] Phase 1b: tap the retailer name for a details panel, all fields editable at once (no pencil icon)
- [x] Phase 2: sort chips Most recent (default), A-Z, Highest balance, remembered on the phone
- [x] Phase 3: Today's sales card on Home
- [ ] Idea, not approved yet: a date box on purchases (and maybe sales) for entries made a day late

## Simpler app (2026-12-29; from the simplification report, nothing removed from the data)
- [x] Step 1: bottom bar Home, Repairs, Retailers, Stock; Prices tab inside Stock; one name for each thing
- [x] Step 2: Today's sales card on Home in place of the four phone buttons
- [x] Step 3: calmer Stock, Money, Sales & purchases and Repairs on the phone
- [x] Step 4: computer top bar with More; Home shows the last 7 days
- [x] Step 5: retailer details and sort (client Phases 1b and 2), shorter New repair help, Reports opens on Stock value

## Look, theme and movement upgrade (2026-12-29; UI only: no change to calculations, saving, the API or the data; no new package)
- [x] Phase 1 theme: midnight and champagne in light and dark (Settings, Appearance), all colours in index.css, one style for buttons, fields, tables, badges and pop-ups, small charts in one checked colour set
- [x] Phase 2 movement: page changes with a direction, lists keep their place, folds, menus and sheets also close softly, press feedback, numbers and bars only while the app opens, reduced motion
- [x] Phase 3 phone: entry details (with Cancel) in a sheet from below, forms with the keyboard, nothing wider than a 320px screen
- [x] Phase 4 computer and tablet: table heads and filters stay in view, details use the full width, single columns in the middle on a tablet, board drop
- [x] Phase 5 states: loading shapes like the finished page, empty and failed pages with Retry, saved pages with a tick, start picture
- [x] Phase 6 check on test shops (empty, small, busy): 7 widths in light and dark, every daily task on phone and computer checked against the server, jumps while loading measured before and after, a slowed-down processor, every page with the server down
- [ ] To confirm on a real phone after the GitHub build: status bar colours, Auto theme, keyboard, swipe, page changes in the Android WebView

## Login page "Parts" (2026-12-30; the owner chose it from several drawn ideas; side menu and bottom bar stay as they are)
- [x] A phone in its parts on warm cream, in the dark look on midnight. Signing in closes it and its screen becomes the app, log out plays it backwards. Only CSS and the browser's own functions, no new package; signing in itself works as before
- [x] The login page also offers a new version of the phone app
- [x] Checked on phone and computer: wrong password, server asleep or away, keep me signed in, timed-out session, keyboard, 20 screen sizes, long shop name and logo, reduced motion, a slowed-down processor, and every daily task afterwards
- [x] Two smaller ones before it: the number of retailers and suppliers under the title; the app asks for a new version each time it comes back to the screen
- [ ] To confirm on a real phone: how smoothly the phone closes in the Android WebView, the bar colours on the login, the keyboard over the form

## Several marks of one model (2026-12-30; approved from drawn pictures, simple version; prices, average cost, bills and history unchanged)
- [x] Stock, phone and computer: a model once with its total, tap for its marks with average cost and pieces, "+ Add mark"
- [x] Add part: the model once, one line per mark, saved together (new `POST /catalog/stock/many`, all or nothing; the old one stays)
- [x] Sale, purchase and repair choose from the same list: the model once, + on each mark
- [x] Price list: the model once, its qualities below
- [x] Checked in local test shops on phone and computer, light and dark, 360px to 1280px: several marks added together, the same mark twice refused, bought, sold and used in a repair with the right average for each mark, Battery and Middle, CSV file, sorting, keyboard only
- [x] Pushed 2026-12-30, server and app together
- [ ] To confirm on a real phone: Add part with the keyboard open, choosing marks in a sale

## Capital letters in names (2026-12-31; server only, the phone app needs no update)
- [x] A name the shop has already keeps its spelling when typed again in other capitals: company, mark, quality (Add part, purchase, price list, CSV import)
- [x] Edit name with only the capitals changed: saved, and put right on every part and price; old bills, repairs and history stay
- [x] Lists sort without looking at capitals; suggestions and the report by mark show a name once
- [x] Tests in `test_name_capitals.py`, run with and without transactions; by hand on the phone screen in a local test shop
- Names that were split before are not changed by themselves: open the part with the wrong spelling, Edit name, change the capitals

## Server awake in shop hours (2026-12-31)
- [x] cron-job.org opens `/health` every 10 minutes from 9 AM to 10 PM; checked that the server was still awake 25 minutes after the last other visit
- [x] Old GitHub job removed: it ran 3 to 5 times a day instead of every 10 minutes, and often failed
- The timer cannot wake a sleeping server (503 on 2027-01-01 until the app was opened). The owner accepts one wait each morning, so the schedule stays

## Import says what happened (2027-01-01; the client saw "Checking" and then nothing)
- [x] The result of an import stays on the page, on the phone and on the computer: added, wrong rows, wrong file, or not sure because the server did not answer
- [x] All lists are fresh after an import
- [x] The server reads and writes an import many rows at a time: about 10 database calls for a file instead of 10 for each row. Same rules and same records as before, compared file by file with the old import
- [x] Tests in `test_import.py`, run with and without transactions; by hand in a local test shop on phone and computer, light and dark, also with the answer of the server lost on the way
- [ ] To confirm on a real phone: choosing the file from Downloads or Google Drive in the Android app
