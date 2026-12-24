# RepairStock design system: "Counter Ink", Samsung Health style

Status: **approved 2026-12-24**. First applied as "Counter Ink" (Phases 3–5). The client
did not like cobalt, so the accent went to black. Then the client asked for a look like
Samsung Health: a light grey page, white borderless round cards, soft grey pill buttons,
a soft blue accent and a frosted white floating bar. A mockup was approved, and it is being
applied area by area (phase 1 = base, done 2026-12-24). Paise show as ₹1,250.50, and
ledgers use words instead of +/-. UI only: no change to calculations, saving, APIs or data.

## 1. Who it is for, and where

- One shop owner (sometimes a helper), at the repair counter, all day.
- Mostly an **Android phone held in one hand**, in bright shop light, between customers.
  They glance, tap and look away. The computer is for bills, stock tables and reports.
- What they check most: **how much is to collect, cash and GPay in hand, phones waiting /
  ready, low stock**. What they do most: new repair, deliver, new sale, receive money.

## 2. Direction

Like Samsung Health: a light grey page with white round cards that have no border.
Buttons are soft grey pills with dark text, including Save. The selected state is a grey fill.
**Soft blue** (#4271E3) is used for links, focus, the "To collect" card and small
icon circles. Every other colour has a meaning: green = money in / paid / ready, red =
money out / due / problem, amber = waiting / low.

What stays: the current layout and navigation, Inter, compact sizes, the compact top
bar, and the 4-tab phone bottom bar with the + button. The bar is now a frosted white
pill that floats above the page, with a grey pill behind the selected tab.

Principles:

1. **Numbers first.** Each screen has one big number at the top, written out exactly
   (₹22,380, not ₹22.4K). Labels are small and grey; values are large and dark.
2. **One accent, meaning colours only.** Blue marks links and the To collect card. Green, red and amber
   only mean money and stock states. Zero is never red.
3. **Same shapes everywhere.** One radius set, one button set, the same on phone and
   computer.
4. **Thumb first.** Compact sizes (the owner found 44px too big): buttons 36px, fields 40px; main actions at the
   bottom (Save bar, + button); risky actions never sit right next to an amount.
5. **Every state is designed.** Loading, empty and failed screens each have a look, and
   a failed one always offers Retry.

## 3. Colour

Values for `frontend/src/index.css` (HSL tokens, names kept so existing classes still
work). Contrast is measured against white (#FFFFFF) and the page colour (#F2F2F5).

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--background` (page) | #F2F2F5 | light grey page behind cards | |
| `--card` (surface) | #FFFFFF | cards, sheets, inputs | |
| `--secondary` (grey pill) | #E6E7EB | every button, selected tab / chip / segment | |
| `--muted` (sunken) | #EBECEF | tiles inside cards, table header, totals row | |
| `--border` | #E3E4E8 | row lines inside cards (cards themselves have no border) | |
| `--input` | #C9CBD1 | input and outline borders | 1.6:1 (lines, not text) |
| `--foreground` (ink) | #111317 | text, key numbers, button text | 18:1 |
| ink-2 | #484C54 | secondary text, form labels, unselected tabs | 8.6:1 |
| `--muted-foreground` (ink-3) | #6B6F77 | small labels, dates, meta | 5.0:1 white · 4.5:1 page |
| `--placeholder` | #8E929A | placeholders only (never as a label) | 3.2:1 |
| `--primary` (soft blue) | #4271E3 | links, focus ring, To collect card, progress | 4.6:1 |
| blue-soft (`--primary-soft`) | #E8EFFD | icon circles, selected list row, received badge | |
| success | #15803D | money in, paid, ready | 5.0:1 |
| success-soft | #E8F5EC | paid / ready badge background | |
| `--destructive` (danger) | #B42318 | money out, due, out of stock, returned, errors | 6.6:1 |
| danger-soft | #FDECEA | danger badge background, error box | |
| warning | #B45309 | in repair, low stock, pending, backup reminder | 5.0:1 |
| warning-soft | #FEF3E2 | warning badge background, reminder bar | |

Rules:
- Hard-coded colours (`#257de0`, `#f47230`, `#00b894`, `text-[#111111]`,
  `bg-amber-50` and similar) become these tokens. `STATUS_STYLE` and the computer Home
  bars use the same status colours.
- The "To collect" card, the login header and the update banner use the blue
  `.hero-gradient`. The phone bottom bar and + button use `.dock-glass` (frosted white).
- No dark mode for now (not needed in the shop; tokens make it possible later).

## 4. Type

Font: **Inter Variable**, already installed (`@fontsource-variable/inter`). No new font
to download. All money and counts use tabular figures (`tabular-nums`) so columns
line up.

| Step | Phone | Computer | Weight | Use |
|---|---|---|---|---|
| display | 30/36 | 36/44 | 700, -0.02em | the one big number per screen |
| number | 22/28 | 24/32 | 650 | secondary key numbers (Cash, GPay, counts) |
| title | 20/26 | 24/32 | 650, -0.01em | page title |
| heading | 16/22 | 16/24 | 600 | card titles |
| body | 15/22 | 14/20 | 400 | names, rows, text |
| label | 13/18 | 13/18 | 500 | form labels, column heads, chip text |
| caption | 12/16 | 12/16 | 400 | dates, hints, meta lines |

Rules:
- Only these sizes. The scattered `text-[11px]`, `text-[13px]` and `text-[15px]` map
  onto the table.
- Sentence case everywhere. No UPPERCASE mini headings (the Stock filter's "SHOW",
  "CATEGORY" become "Show", "Category").
- Headings use the same weight on phone and computer.

## 5. Space, shape, depth

- Spacing steps (4px base): **4, 8, 12, 16, 20, 24, 32, 48**.
- Page side padding: 16 phone / 32 computer. Gap between cards: 12 phone / 20 computer.
  Card padding: 16 phone / 20 computer.
- Radius: **buttons, chips, badges, count bubbles: full pill**; **inputs and
  segmented choices 12px**; **cards 22px** (`rounded-2xl`); **sheets, dialogs and
  big cards 28px** (`rounded-3xl`). The same on both sizes.
- Depth: cards are flat white with **no border** (`bg-card border-border` turns the border
  transparent), so they stand out from the grey page by colour alone. Real shadows are only for
  things that float: menus, dialogs, toasts, the bottom bar and + button.

## 6. Components

### Buttons
| Kind | Look | Use |
|---|---|---|
| Default | grey pill (#E6E7EB), dark semibold text | every action, including Save, Deliver, Receive |
| Outline | white, 1px border, ink text | rare second choice on a grey area |
| Quiet | no fill, ink-2 text, grey on hover | toolbars, "Show all" |
| Danger | soft red pill, red text | cancel entry, delete |
| On a coloured banner | white pill, dark text | Back up, Update |

- Height: **36** (h-9); Save buttons 40–44; small 32. Icon buttons 36×36.
- Selected (tabs, chips, segmented choices, view toggles): grey fill + dark text, no
  blue outline.
- Pressed: scale 0.97. Disabled: lighter grey + placeholder text, and the form says **why**
  under the Save button ("Choose a retailer", "Add at least one part").
- Loading: spinner + "Saving…" (as today).
- Focus (every control, including chips, toggles and list rows): 2px blue ring with
  2px offset.

### Cards
- **Key number card:** label (label, ink-3) → value (display or number, ink) → one
  context line (caption) → optional link at the bottom right ("See all ›").
- **List card:** title row (heading + one quiet action), then rows divided by 1px
  lines, with no inner boxes.
- At most one solid colour card per screen (blue To collect on Home).

### Lists (phone rows)
- Row at least 56px: title (body, 600) and meta line (caption, ink-3) on the left; value
  on the right (body, 600, tabular), with the state under it (caption).
- Lead with what the owner says aloud: stock rows read **"Realme 9 · Display"**, not "9".
- The whole row is the tap target. Rows that open nothing are not buttons.
- Risky row actions (Cancel entry) go into the row's detail or an overflow (⋯) of 44px,
  never as tiny red text next to the amount.

### Tables (computer)
- Header: label size, ink-3, sentence case, sunken background, sticky.
- Rows 44px; money and counts right-aligned and tabular; text left-aligned.
- Totals row: sunken background, 600 weight.
- Hover: sunken row. Selected: grey-soft row (a tint, never a bar down one side).

### Forms
- Label always above the field (label, ink-2), the same on phone and computer. No
  placeholder-only fields.
- Inputs: 40px on phone and computer, 14px text, 12px radius, `--input` border;
  focus = blue border + soft blue ring.
- Money fields: ₹ inside on the left; numeric keyboard (as today).
- Hint under the field (caption, ink-3). Error under the field (caption, danger, with
  ⚠ icon), replacing the hint.
- Fields are required unless the label says "(optional)".
- Save bar sticky at the bottom (as today), the button showing the amount
  ("Save bill · ₹4,400").

### Badges
Pill, 24px tall, label size 600, soft background + strong text.

| Badge | Colours |
|---|---|
| Received | blue-soft / blue |
| In repair | warning-soft / warning |
| Ready | success-soft / success |
| Delivered | sunken / ink-2 |
| Returned | danger-soft / danger |
| Paid | success-soft / success |
| Due / Pending | warning-soft / warning |
| Cancelled | sunken / ink-3, label "Cancelled" (no faded row) |
| Cash / GPay | sunken / ink-2 |

Stock count bubble: a number plus a word when it matters: **"3 Low"** (warning), **"0
Out"** (danger); plain numbers stay neutral. Colour is never the only signal.

### States
- **Loading:** placeholders shaped like the screen (rows for lists, blocks for cards),
  shown only after 300ms (as today).
- **Empty:** one icon, one sentence that says what to do, one button ("No stock yet ·
  Add part").
- **Failed:** "Couldn't load this · Retry" block in place of the content. It never
  leaves the loading placeholders up forever.
- **Cancelled entries:** full contrast + "Cancelled" badge + strikethrough amount
  (instead of 60% opacity).

## 7. Money (₹) formatting

- Exact amounts everywhere the owner acts or checks: lists, balances, forms, ledgers,
  Home cards. Indian grouping: **₹1,25,000**.
- Short form (**₹1.25 L**, **₹2.4 Cr**) only in charts and the computer week strip, with
  the exact amount beside it or on tap.
- Paise: show two digits when there are paise (**₹1,250.50**, not ₹1,250.5); whole
  rupees show none. Done in `rupee()`, so WhatsApp messages match (approved).
- Direction: Money lists keep **+₹** green for in and **-₹** red for out. Ledgers use
  words instead of signs: an "Added" or "Paid" caption under each amount, and
  "Balance ₹4,400" instead of "Bal".
- Zero is "₹0" in ink-3, never red or green.
- Negative balances (cash went minus): red, with "Below zero" under the amount.
- Money entries: money in is green with "+"; money out is ink with a real minus "−"
  (going out is normal, so not red). Cancelled entries: grey "Cancelled" tag and a
  struck-through amount, never faded rows.
- A turned-off Save always says what is missing under it ("Enter the amount to save.").

## 8. Motion

- Fast and quiet: 120–220ms, one ease-out curve (`--ease-out-soft`); things appear by
  a fade plus a 6–8px rise. Lists stagger 25ms per row, only when a screen first opens.
- Dialogs: open 220ms, close 160ms (closing is faster). Sheets: 300 / 200ms.
- Press: scale 0.97 in 90ms, back in 220ms.
- Animate only what changed: a pressed button, an opening sheet, a toast, a new list
  row.
- Reduced motion (index.css): every entrance becomes a 150ms fade; dialogs keep the
  fade but drop the slide and zoom; no press scale, no hover lift, no shimmer; the top
  loading line pulses in place instead of sliding.

## 9. Screen notes for Phase 3

- **Home (phone, Samsung Health style):** same order as the client asked: shop name and date
  (with logo and ⋮ menu), backup reminder, blue To collect card (with Receive and All
  retailers), quick actions in one tile with soft coloured circles, then 2-column
  tiles: Low stock (count + first three, Out / N left), Phones (three rings in the
  status colours + Deliver ready), Cash and GPay (exact amount + share bar). The page
  behind Home is a pastel sky (`.home-sky`) on the phone only; tiles are `.home-tile`.
  (No extra row of numbers at the top: client requirement.)
  Computer Home keeps its layout; the selected day and To collect bars are blue.
- **Edit home (phone, `/home/edit`):** the owner drags the ≡ handle (or uses the arrow keys) to reorder
  the six Home cards and turns cards off with switches. Saved at once on this phone
  only (`localStorage` key `rs-home-cards`); Reset brings back the first order. On Home a small
  tile with no partner (next to a wide card, or last) takes the full row, so there are no gaps.
- **Quick add (phone, `/quick-add`):** the + button opens this page instead of a pop-up
  list. It has three groups (Phones and sales, Money, Stock) in white cards with grey icon circles.
  While it is open the + turns into × and goes back. Owner money, Cash ↔ GPay and Add part
  open their existing dialogs on Money / Stock (passed in navigation state).
  The computer "+ New" menu is unchanged.
- **Stock (phone, Samsung Health style):** a Stock value card (total at cost, pieces, the
  three biggest categories by pieces; says "filtered" when a filter is on), then search +
  Filter, then one row of quick chips (All / each category / Low, one tap, one at a
  time), then one white list: "Company Model", under it "Category · Mark · Quality · ₹value",
  on the right Out (red) / "N left" (amber) / the count, and a ›. Filter keeps company and
  sort. Computer keeps the table (Low / Out badges). Part sheet numbers are grey tiles.
- **Money:** the two balances (Cash, GPay) first as key number cards; on the phone the four
  actions sit in one white tile with soft colour circles (supplier purple, expense green,
  owner orange, transfer blue); on a computer they stay a row of grey pills. By day
  becomes a list on the phone.
- **Repairs (Samsung Health style):** the phone list is one white card; each row has a phone
  icon in a circle tinted with its status colour, and the open row is grey. On the repair
  page the status buttons are pills: grey when not chosen, status colour when chosen. The
  new token card is soft blue. Board cards are rounded with no blue hover border.
- **Bills:** the phone list is one white card with the amount and a › per row; the meta
  line is cut to one line.
- **Settings:** each item has its own soft colour circle (WhatsApp green, categories purple,
  import blue, opening orange, backup teal, password amber); no shadows or borders; the open
  item on a computer is grey.
- **Retailer / supplier page (Samsung Health style):** header with Call and Edit icons; one
  white card with "Owes you" / "You owe" in red (advance in green, zero grey), Added this
  month and Paid this month (shown only once every line of this month is loaded), and
  grey pill actions (retailer: Receive, Send on WhatsApp, New sale, New repair with the
  retailer already chosen; supplier: Pay, New purchase). Then an Account card: lines
  under Today / Yesterday / date headings, a soft colour circle per kind (bill purple,
  repair orange, payment green, other grey), "Balance ₹X" under each, Added / Paid words
  with the amount, Cancel under live payments. The list of retailers / suppliers is one
  white card with a › per row; the open row on a computer is grey.
- **Forms:** labels above, 40px fields, the reason when Save is grey.
- **Reports:** tabs only switch reports; "Ledgers" and "Cash and GPay" become links
  in their own row.

## 10. Avoid

Decorative gradients beyond the one dark card, glow, colourful icon tiles, three-card
rows of fake stats, UPPERCASE labels, colour as the only signal, tiny red text links,
more than one primary button per screen, and abbreviations ("Bal", "pcs" become
"Balance", "pieces").
