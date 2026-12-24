# RepairStock design system: "Counter Ink"

Status: **approved 2026-12-24** (accent changed from cobalt to black on 2026-12-24 because the client did not like cobalt; paise as ₹1,250.50; ledger words
instead of +/-; P1 and P2 fixes together). Applied to the whole app on 2026-12-24
(Phases 3–5). UI only: no change to calculations, saving, APIs or data.

## 1. Who it is for, and where

- One shop owner (sometimes a helper), at the repair counter, all day.
- Mostly an **Android phone held in one hand**, in bright shop light, between customers.
  They glance, tap and look away. The computer is for bills, stock tables and reports.
- What they check most: **how much is to collect, cash and GPay in hand, phones waiting /
  ready, low stock**. What they do most: new repair, deliver, new sale, receive money.

## 2. Direction

A calm counter ledger. Warm paper-white page, white working surfaces, near-black ink
for text and numbers, and **one accent, black**, for "you can act here": the main
button, the selected tab, links and focus. Every other colour has a meaning: green =
money in / paid / ready, red = money out / due / problem, amber = waiting / low.

Why black: the client did not like cobalt and preferred the earlier monochrome look.
Black stays readable in bright light and never looks like a money status (green / red / amber).

What stays: the current layout and navigation, Inter, the black "To collect" card as
the one dark surface, and the **phone bottom bar exactly as it is** (owner's decision).

Principles:

1. **Numbers first.** Each screen has one big number at the top, written out exactly
   (₹22,380, not ₹22.4K). Labels are small and grey; values are large and black.
2. **One accent, meaning colours only.** Black means "tap here". Green, red and amber
   only mean money and stock states. Zero is never red.
3. **Same shapes everywhere.** One radius set, one button set, the same on phone and
   computer.
4. **Thumb first.** Compact sizes (the owner found 44px too big): buttons 36px, fields 40px; main actions at the
   bottom (Save bar, + button); risky actions never sit right next to an amount.
5. **Every state is designed.** Loading, empty and failed screens each have a look, and
   a failed one always offers Retry.

## 3. Colour

Values for `frontend/src/index.css` (HSL tokens, names kept so existing classes still
work). Contrast is measured against white (#FFFFFF) and the page colour (#F5F4F1).

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--background` (page) | #F5F4F1 | page behind cards | |
| `--card` (surface) | #FFFFFF | cards, sheets, inputs | |
| `--muted` (sunken) | #EFEEEA | tiles inside cards, table header, totals row | |
| `--border` | #E4E2DD | card and row lines | |
| `--input` | #CFCCC5 | input and control borders | 1.6:1 (lines, not text) |
| `--foreground` (ink) | #16181D | text, key numbers, dark card | 17:1 |
| ink-2 (new) | #474C55 | secondary text, form labels | 8.6:1 |
| `--muted-foreground` (ink-3) | #686D76 | small labels, dates, meta | 5.0:1 white · 4.6:1 page |
| `--placeholder` | #8E929A | placeholders only (never as a label) | 3.2:1 |
| `--primary` (black) | #111111 | main button, selected tab, links, focus ring | 18:1 |
| grey-soft (`--primary-soft`) | #E8E7E3 | selected row, active chip, received badge | |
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
- The dark "To collect" card and the phone bottom bar keep the ink gradient.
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
- Radius: **controls 12px** (buttons, inputs, choose fields, segmented controls),
  **cards 16px**, **sheets and dialogs 20px**, **chips, badges, count bubbles: full
  pill**. The same on both sizes (the global `.rounded-2xl` override and the
  button "pill on computer" switch go away).
- Depth: cards are flat (white + 1px border, at most a 1px shadow). Real shadows only for
  things that float: menus, dialogs, toasts, the bottom bar.

## 6. Components

### Buttons
| Kind | Look | Use |
|---|---|---|
| Primary | black fill, white text | one per screen or dialog: Save, Deliver, Receive |
| Secondary | white, 1px `--input` border, ink text | other actions |
| Quiet | no border, ink-2 text, sunken on hover | toolbars, "Show all" |
| Danger | red fill (confirm dialogs only); red text on white elsewhere | cancel entry, delete |

- Height: **44 phone / 40 computer**; small **36** (inside cards only). Icon buttons
  are 44×44 on the phone.
- Pressed: scale 0.97. Disabled: sunken fill + ink-3 text, and the form says **why**
  under the Save button ("Choose a retailer", "Add at least one part").
- Loading: spinner + "Saving…" (as today).
- Focus (every control, including chips, toggles and list rows): 2px black ring with
  2px offset.

### Cards
- **Key number card:** label (label, ink-3) → value (display or number, ink) → one
  context line (caption) → optional link at the bottom right ("See all ›").
- **List card:** title row (heading + one quiet action), then rows divided by 1px
  lines, with no inner boxes.
- At most one dark card per screen (To collect on Home).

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
  focus = black border + ring.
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
| Received | grey-soft / black |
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

- **Home (phone):** keep the client's order exactly: brand line, shop name and date,
  backup reminder, dark To collect card, quick actions, Low stock, Phones, Cash and
  GPay. (No extra row of numbers at the top: client requirement.) Restyle only: exact
  amounts, Low stock as one line when it is 0, Low / Out words.
  Computer Home uses the same colours and status tokens as the phone.
- **Stock:** rows read "Company Model · Category"; count bubble with Low / Out words;
  same filter dialog in sentence case.
- **Money:** the two balances (Cash, GPay) first as key number cards; the four actions
  below in one row of secondary buttons (Receive included); By day becomes a list on
  the phone.
- **Ledgers:** big "Owes you ₹X" with a black Receive button; rows with words instead
  of +/-; payment rows open a small detail with Cancel inside.
- **Forms:** labels above, 40px fields, the reason when Save is grey.
- **Reports:** tabs only switch reports; "Ledgers" and "Cash and GPay" become links
  in their own row.

## 10. Avoid

Decorative gradients beyond the one dark card, glow, colourful icon tiles, three-card
rows of fake stats, UPPERCASE labels, colour as the only signal, tiny red text links,
more than one primary button per screen, and abbreviations ("Bal", "pcs" become
"Balance", "pieces").
