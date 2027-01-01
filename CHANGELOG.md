# Changelog

What changed in each release. The APK version is `1.0.<build number>` (the GitHub
Actions run number), shown at the bottom of the login page.

## Unreleased
- Import from CSV: the result stays on the page, under its Import button: how many parts came in, how many pieces and what they cost, the file and the time, with a link to Stock. If something is wrong it says "Nothing was saved" and why; an Excel file is told how to become a CSV file.
- After an import Stock, Retailers and Suppliers show the new entries at once.
- Importing is much faster: a file with hundreds of parts used to take longer than the app waited. If the server does not answer, the app says to look in Stock before importing again.
- After the first opening in the morning, which still wakes the server (up to a minute), the server is kept awake until about 10 PM, so the app opens without that wait for the rest of the day. A timer on cron-job.org does it; the GitHub job that ran only a few times a day is removed.
- Capital letters no longer make a second name: "oppo", "mercury" or "aaa" is saved as the Oppo, Mercury or AAA the shop has already, in Add part, purchases, the price list and the stock import.
- Edit name: changing only the capital letters is saved now, and puts the name right on every part and price that has it. Old bills, repairs and history keep the name they were saved with.
- Stock and prices sort A to Z without looking at capital letters, and suggestions show each name once.
- Stock shows a model once, with the total of all its marks. Tap it to see each mark with its average cost and pieces, and "+ Add mark" at the end. The same on the phone and in the computer's table, for Display and Battery. A model with one mark looks as before.
- Add part: category, company and model once, then one line for each mark (mark, quality, pieces, cost), saved together. The selling price and the low limit are folded below. The same form is behind "+ New" in a purchase.
- Sales, purchases and repairs choose parts from one kind of list: the model once, its marks below, and + on the mark you want. In a bill the + becomes the quantity.
- Price list: a model stands there once, with its qualities below.
- Prices, average cost, bills and history work as before: the average is kept for each mark, the price for each model and quality.
- New login page: a phone in its parts, with the shop's name above it and the form below (beside it on a computer), in light and dark. When you sign in, the parts close up, the phone turns to you and its screen becomes the app. Logging out plays it backwards.
- Login: the server line says what is going on ("Waking the server, up to a minute"), a wrong password marks the two fields, and Show password keeps the keyboard open.
- Phone: the login page offers a new version of the app too, with Update, before you sign in.
- Retailers and Suppliers show how many there are, under the title ("15 retailers · ₹68,050 to collect"). The number follows the filter and the search.
- Phone: the app looks for a new version each time it comes back to the screen, not only when it is started, and a new version is offered about a minute after it is released.
- New look, "Midnight and champagne": deep midnight blue with a little champagne gold instead of plain black. Green, orange and red are only for money and stock.
- Light or dark: Settings → Appearance (Light, Dark, or Auto like the phone). Each phone and computer keeps its own choice.
- The main number of a page stands on a dark card; thin bars and rings show the shares.
- Cancel of a payment, an expense or another entry moved into its details: tap the entry, then Cancel at the bottom. It is no longer a small red button in every row.
- Pages, menus, lists and pop-ups open and close with one short, soft movement. A new page can be tapped at once. The phone's "reduce motion" setting is respected.
- Phone: details that come up from below close with a swipe down from anywhere, not only from their title. A form still closes only from its title.
- Going back to a list returns to the place where you were.
- While a page loads it shows its own shape in grey, so nothing jumps when the data comes. What could not be loaded says so in its place, with Retry.
- A saved bill, payment or delivery shows a green tick.
- When the app starts it shows the logo, and says so if the server cannot be reached.
- Computer: the head of a long table stays in view while you scroll, and the details beside a list use the full width. Tablet: pages with one column stand in the middle.
- Small phones (360px wide): Home is no longer a little wider than the screen.
- Repairs board: a card you drop goes straight to its new place and stays coloured for a moment. The estimate and the note of a repair are saved with Enter.
- Bottom bar is now Home, Repairs, Retailers, Stock. Prices is a tab inside Stock (Stock | Damaged | Prices) and still in the menu.
- One name for each thing: Sale, Sales & purchases (was Bills), Payment received / Payment paid, Money.
- Home shows Today's sales: total, number of sales, the latest ones, See all and New sale. It replaces the four buttons on the phone; New repair, Receive and Expense are on the + button.
- Retailers can be sorted: Most recent (the usual order now), A–Z or Highest balance. The phone remembers the choice.
- Retailer page: tap the name to see the details, tap any field to edit them all with one Save (no pencil). WhatsApp and Call are icons beside the name.
- Stock list on the phone shows the part and its count, not the cost (cost is in the part's details, the total at the top and Table with cost). List / table and Export CSV moved into Filter.
- Money on the phone: Cash and GPay in one small card (tap Details for opening, in and out); By day starts folded.
- Sales & purchases opens without cancelled bills; the Cancelled button shows only those.
- Computer: the top bar has six pages and More (Suppliers, Prices, Reports), Settings is in the shop menu; Home shows the last 7 days instead of Monday to Sunday.
- New repair has shorter help lines; Reports opens on Stock value.
- Retailers: new optional Owner name (add, edit, Excel import). The list shows "Shop | Owner" with "Mobile | Address" below; the retailer page, pickers and the chosen retailer show the owner too.
- Retailer search finds a shop name, owner name or mobile number. The same shop name is still allowed only once.
- Retailer form is shorter: Shop name and Owner side by side, Mobile and Address side by side.
- New sale and Receive from a retailer's page show that retailer at once instead of waiting for it to load.
- Cleanup: removed unused files (old Dockerfile, components.json, sample Android tests).
- Opening setup no longer has the "Open suppliers" link (Suppliers is in the bottom bar and the menu).
- The side menu no longer has a Backup row; back up from Settings (Export my data) or the reminder on Home.
- Main colour back to black (the client did not like cobalt blue): black buttons and selection, light grey highlights, black and grey chart shades.
- Phone sizes back to compact (36px buttons, 40px boxes, 14px text): the bigger 44px controls made the app look zoomed in.
- New look ("Counter Ink"): ink colours, flat cards, clear focus outline. Home keeps its order; the bottom bar is unchanged.
- Amounts are exact everywhere, with paise (₹1,250.50), also in WhatsApp messages. Ledgers say Added / Paid and Balance instead of + / - and Bal.
- Low stock says "3 Low" or "0 Out" in words; stock rows read "Realme 9 · Display".
- Money: money in green with +, money out in ink with −; no more −₹0; cancelled entries get a Cancelled tag instead of fading; bigger Cancel buttons.
- A Save button that is turned off says what is missing; a screen that cannot load says so with Retry.
- The phone's 'reduce motion' setting keeps short fades but no sliding or zooming.
- Behind the scenes: code tidied into a clean structure (each area has its own data file, settings in one place, shared paging). The app looks and works the same.
- If a screen hits a bug it shows 'Something went wrong on this screen' with Reload / Home instead of a blank page; no internet gets its own message; server errors answer politely.
- Smoother app: pop-ups, menu, pages and buttons move with one soft motion; no background blur on the phone (less stutter).
- Dialogs: bigger round close button, swipe a sheet down to close it on the phone; Choose retailer / part have + New beside the search.
- Search bars: clear (x) button, Search key on the phone keyboard; same rounded look for inputs, Filter and Dates; Bills filters on one row.
- Computer: neater layout. Soft gradient top bar lined up with the page, same edges on every page, more on Home without scrolling, Repairs filters on one line, Stock search and buttons on one row, tidier Money page, wider bill and repair forms.
- Update button downloads the new version inside the app (with %), then Android's Install screen opens.
- Saved files (samples, backups, PDFs) show a 'Download complete' notification in the phone's bar; tap it to open the file.
- Adding a part that is already in stock with pieces is refused instead of counting them twice.
- Phone Home shows the RepairStock name and mark at the top.
- Safer saves: clear message for a bad date; very large amounts or quantities are refused; no new bills or repairs for inactive retailers or suppliers; a sale or purchase line needs a typed rate; one name per retailer or supplier.
- Correct count on a part at 0 stock values the found pieces at the last cost paid (or asks for the cost).
- Print on a computer opens its tab right away; if the browser blocks it, the PDF is saved instead.
- Server API documentation pages are off; login tokens handled by PyJWT; axios and React Router upgraded.
- Security: the website and phone app only talk to the shop's own server; Capacitor and server packages with known flaws upgraded.
- Changing the password logs out every other phone and computer; this one stays signed in.
- Expense dates must be real and not in the future.
- The backup reminder resets only once the backup file is really saved or shared.
- Long lists (Money, Bills, retailer and supplier ledgers) load in pages with Load more; their totals and counts cover everything, not just the first 300 rows.
- Repairs: delivering for Rs 0 asks for a second tap; a delivered repair can be undone (amount and money reversed, back to Ready).
- Importing stock for parts already in stock is refused, so importing the same file twice no longer doubles the counts.
- The WhatsApp message for an old bill shows the balance of that bill's day.
- New phone menu (☰): pages grouped with live numbers (open repairs, low stock, to get, to pay, Cash and GPay), backup button, app version; Logout now asks first.
- The phone app tells you when a new version is ready and downloads it with one tap (Update / Later).
- Fixed: renaming a stock part no longer leaves a duplicate in the price list. New phone bottom bar: sliding white pill on the open tab and a separate round + button.
- Sale and purchase bills: tick several parts at once, each with - / + quantity. Stock item box made compact with icon buttons and - / + controls.
- Phone: one header per screen, lighter and smaller text, more fits on each screen, calmer animations; the font is built into the app. Computer: RepairStock name and mark at the top left.
- New black-and-white look and a black app icon. On a computer: top pill menu, new Home with this week at a glance, "Where the money went" on Money, round pill buttons. On the phone: the bottom bar has a floating circle that glides to the open tab.
- On a computer: Repairs board with drag and drop, search everything in the top bar, keyboard shortcuts (press ?), count buttons on retailers and suppliers, new Money, Reports, Settings and Prices layouts, neater scrollbars.
- On a computer: Repairs, Retailers, Suppliers and Bills show the list and the details side by side; New repair and bill forms use two columns.
- The app now works as a website on a computer, with its own layout: side menu, + New, dashboard Home, Stock and Bills tables.
- Login lock: only the device with 5 wrong passwords waits 15 minutes; the owner account is never locked everywhere.
- New bottom bar: coffee gradient, sliding highlight, bigger labels; + menu in a new order.
- Fixed: the "Last month" date button now picks the whole previous month.
- Messages stay light when the phone is in dark mode; the wrench icon is gone from the top bar; unused code removed.
- App icon in coffee brown with a white border.
- Bills: date button beside the search box; bill actions in one row with icons.
- Pop-ups and the Save button slide smoothly with the keyboard; the bottom bar hides while typing.
- Stock rows show the brand first on the grey line.
- Stock page made compact: two-line rows, a Filter sheet, filter chips; part name, mark and quality can be edited.
- Pop-ups open from the bottom and stay above the keyboard.
- A thin loading line and "Saving…" buttons instead of repeated "Server is waking up" messages.
- New calendar and choice lists in the brown theme.
- New phone layout: gradient money card and quick buttons on Home, repair progress bar, initials badges in lists, search that stays at the top, Save button that stays at the bottom of forms, friendlier empty screens.
- New brown theme (espresso, coffee, linen) and light animations: screens fade in, lists appear one after another, buttons press in, loading placeholders shimmer, Home totals count up.
- Code restructured into standard layers (backend: routes / schemas / services;
  frontend: features / shared). No change in behaviour.
- Docs split into architecture, deployment, runbook and user guide.

## 2026-12-08 - Round 6
- Bills screen: every sale bill and purchase, search by bill number or name, dates, status.
- Retailers / suppliers: correct a wrong opening balance (correction line in the ledger); make inactive.
- Opening Cash / GPay: after the first real entry a change is saved as a correction.
- Damaged parts keep the company, like stock.
- Export my data now holds a full backup; Home reminds after 7 days; restore script.

## 2026-12-08 - Round 5 (audit fixes)
- New login page: shop name and logo, remembered username, server status, app version.
- New colours: cream, blue-grey and navy. Buttons follow the theme.
- No double saves after a timeout or a double tap.
- Login lock per device (5 wrong passwords = 15 minutes), so others cannot lock the owner out.
- Email password reset removed (not possible on the free server); reset script instead.
- In-app "Are you sure?" dialog; "Server is waking up" bar; Stock total row and CSV export.
- Unused files and packages removed; Android back button fixed (was handled twice).

## 2026-12-08 - Rounds 3 and 4
- Stock List / Table views with filters and sorting; categories managed in Settings.
- Company and model kept separately.
- Owner Add / Take money; Cash <-> GPay transfer; warning before a balance goes minus.
- Selling price can be set while adding a part and from the stock item.

## 2026-12-03 - Round 2
- Repairs: estimate at intake, final amount at delivery (lower = discount).
- WhatsApp or WhatsApp Business choice; slip / receipt PDF straight to the customer's chat.
- Simpler back button; new Settings profile card.
- App kept below the phone status bar.

## 2026-12-03 - First release (1.0.1)
- Backend and frontend rebuilt on the new data model; signed APK built by GitHub Actions.
