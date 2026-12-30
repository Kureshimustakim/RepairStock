# RepairStock design system: "Midnight and champagne"

Built 2026-12-29. The owner asked for a premium look, not black only. It replaces
"Counter Ink" (black, 2026-12-24). UI only: calculations, saving, the API and the data
are the same. One look for the website and the Android app, in light and dark.

## 1. Who it is for, and where

- One shop owner (sometimes a helper), at the repair counter, all day.
- Mostly an **Android phone held in one hand**, in bright shop light, between customers.
  They glance, tap and look away. The computer is for bills, stock tables and reports.
- What they check most: **how much is to collect, cash and GPay in hand, phones waiting or
  ready, low stock**. What they do most: new repair, deliver, new sale, receive money.

## 2. Direction

Calm grey-white pages, white cards, deep midnight blue for whatever you press or have
chosen, and a little champagne gold for what belongs to the shop itself. Every other
colour has a meaning.

1. **Numbers first.** A screen has at most one big number. It stands on the midnight card
   and is written out in full (₹22,380, not ₹22.4K).
2. **Colours have jobs.** Midnight means "press here" or "chosen". Champagne means "this
   one is open" or "today", and marks icons and small links. Green, orange and red only
   ever mean money and stock states. No bright blue: the client did not like cobalt.
3. **The same shapes everywhere.** One set of corners, buttons and fields on phone and
   computer.
4. **Compact.** Buttons 36px, fields 40px, text 14px. The owner found 44px too big.
5. **Every state is designed:** loading, nothing there, not loaded, saved.

Fixed by the owner: the order of the cards on Home (Cash and GPay never at the top), the
bottom bar with Home, Repairs, Retailers, Stock and the round +, the triangle logo, no
side bar on the computer.

## 3. Colours

All of them live in `frontend/src/index.css`, light under `:root`, dark under `.dark`.
`tailwind.config.js` gives them their class names. No screen names a colour itself, so
changing these lines changes the whole app. A few places outside the CSS repeat the page
colour or midnight and must follow by hand: `shared/lib/theme.js` (the login's colour too),
`public/index.html`, `public/manifest.json` and `android/app/src/main/res/values/styles.xml`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | #F4F5F8 | #0B0E15 | the page |
| `card` | #FFFFFF | #141924 | cards, lists, fields |
| `popover` | #FFFFFF | #1B2130 | menus, dialogs, sheets |
| `muted` | #EDEFF4 | #222938 | tiles in a card, hover, table head |
| `primary-soft` | #E3E7EF | #2D3548 | tray of a switch, initials, neutral badge, empty part of a bar |
| `border` / `input` | #E3E6ED / #C3C9D5 | #262D3C / #414A5E | lines / edges of fields |
| `foreground` | #131A2B | #F1F3F8 | text and numbers |
| `ink-2` | #434B5D | #BDC4D3 | form labels, second text |
| `muted-foreground` | #5D6578 | #99A2B5 | dates, small notes |
| `primary` | #16203A | #DDBF87 | main button, whatever is chosen, bars with one series |
| `brand` | #D8B67A | #DDBF87 | champagne fills: the round +, New, the logo |
| `brand-ink` | #7A5A1E | #E2C893 | champagne for text and icons |
| `brand-soft` | #F6EFDF | #2C2719 | the open row, today, round icons |
| `success` / `-soft` | #137638 / #E4F5EA | #4CC389 / #12291F | money in, paid, ready |
| `warning` / `-soft` | #B0440A / #FDEEE3 | #FF9F5F / #37210F | in repair, low, still to pay |
| `destructive` / `-soft` | #B42218 / #FDE9E7 | #FF8B80 / #3B1A18 | out of stock, cancelled, errors |
| `chart-1`, `-2`, `-3` | #364B8F, #B0852F, #8D5A9A | #7688CC, #C09139, #AE78B0 | kinds of money in a chart |
| `login` / `login-line` | #F5F0E5 / #D8CFC0 | #161D2F / #404A64 | the login page / the edge of its fields |

- Text has a contrast of at least 5:1 on every surface it stands on, in both looks.
- `.surface-hero` is the midnight card. Inside it the tokens change to a dark set, so
  normal parts (buttons, lines, text) work there without extra classes. Its soft fills are
  see-through white, so never write `/60` behind their names there.
- The chart colours keep this order (brass between indigo and plum) and belong to the
  thing, not to its place in the list. They were checked for colour-blind eyes on every
  surface. Status colours are never used for a series.
- Light, dark or like the phone: Settings, Appearance (`shared/lib/theme.js`).

## 4. Type

Inter Variable, built into the app. Money and counts always use `tabular-nums`, so columns
line up and nothing shakes while a number changes.

| Size | Use |
|---|---|
| 32/40 bold (computer 36 to 40) | the one big number, on the midnight card |
| 26/32 bold | the total of a bill or a repair |
| 22/28 semibold | second numbers: Cash, GPay, counts |
| 20/25 semibold (computer 24) | page title |
| 15 semibold | card title |
| 14 | text, fields, buttons, tables |
| 13 | labels, chips, small links, table heads |
| 12 | dates, hints, second lines |

Sentence case everywhere. No capitals-only headings.

## 5. Space, corners, depth

- Steps of 4px. Page edges 16px on the phone, 32px on a computer. Between cards 12px on the
  phone, 16 to 20px on a computer. Inside cards 16px and 20px.
- Corners: controls 12px, cards 16px, dialogs and sheets 20px, chips, badges and search
  boxes fully round.
- A card has a thin border **or** a shadow, never both. Only what floats has a shadow:
  menus, dialogs, messages, the bottom bar. No card inside a card.

## 6. Parts

Everything is in `frontend/src/shared/components` and `shared/ui`. Look there first; a
screen should not need its own version.

- **Buttons** (`ui/button.jsx`): one filled button per screen (midnight, champagne in the
  dark look), the others outlined. Save is 40px high. What is repeated in every row is
  outlined and quiet. A Save that is off says what is missing **above** it (`Hint`).
- **Choosing** (`Segmented`, `Chip`, `Tray`): filled with `primary`. Content that is open
  or chosen: `brand-soft`, a card also gets a `brand` border.
- **Cards** (`Card`): title, one small link on the right, content. `hero` makes it the
  midnight card; at most one on a screen.
- **Lists** (`ListBody`): one component for loading, not loaded, empty, rows and "Load
  more". The whole row is the target. Amount first, date after it; an amount is never cut.
- **Tables** (`.data-table`, computer): grey head that stays in view, rows 44px, numbers on
  the right. Where two texts can be long, both get `max-w-0`, a share of the width and
  `truncate`, so the table never grows out of its card.
- **Parts** (`lib/parts.js`): a model stands in a list once, its marks (or qualities, in
  the price list) in plain lines below it. No box inside a box. Stock opens a model with a
  tap; where a part is picked, all marks are open and each has its +. A model with one mark
  is one line. A form for several marks asks for the model once, then one line per mark.
- **Details of an entry** (`EntrySheet`): tap the entry. Cancel is in there, away from the
  amounts, and asks once more.
- **Pop-ups** (`ui/dialog.jsx`): a sheet from below on the phone, a window in the middle on
  a computer. Swipe the sheet down to close it: from anywhere, or only from its title when
  it has a field in it, so nothing typed is lost by a slip.
- **Badges** (`Badge`, `StatusBadge`, `StockLevel`): always a word, never only a colour:
  "3 Low", "0 Out". Received and Delivered neutral, In repair orange, Ready and Paid green,
  Returned red. Cancelled is neutral in a list and red on the bill itself.
- **Charts** (`charts.jsx`): thin bars, rings and one split bar. Always with the number
  beside them.

### States

- **Loading** (`loading.jsx`): grey lines in the *same* cards and rows that come later, at
  the same place and height, so nothing jumps. They show after 0.3 seconds. A new screen
  needs such a shape too.
- **Nothing there** (`Empty`): an icon, one sentence that says what to do, one button.
- **Not loaded** (`LoadError`): what is missing, and Retry, in place of the content. A
  message at the top comes only when the page can't say it itself.
- **Saved** (`SavedMark`): the next page says it with a green tick, or a short message at
  the top. Never both.

### The login

The one page with a drawing: a phone in its parts, between the shop's name and the form, or
beside the form on a computer. It stands on warm cream, in the dark look on midnight. Its two
fields are 46px high and its button 44px, a little bigger than in the app.

- The drawing is four flat pictures (`features/auth/PhoneParts.jsx`), laid one above the
  other in `index.css` (`.parts`), with colours of their own (`--art-...`). It takes the room
  that is left, and is not there when there is none.
- Signing in closes the phone, it turns to the owner, and its screen becomes the app, which
  is loading behind it meanwhile. Log out plays this backwards (`phoneMove.js`).
- Its screen then shows the picture the app starts with. That picture is in three places:
  `public/index.html`, `StartingUp` in `App.jsx` and `.parts-screen`. Change them together.
- An error or the help text opens above the button, so nothing moves away under the finger.

## 7. Money

- In full, Indian grouping: **₹1,25,000**. Paise only when there are any, two digits:
  **₹1,250.50**. Short form (₹1.25 L) only in charts, with the full amount beside it.
- Money in is green with "+", money out is normal ink with "−". Going out is not an error.
- Ledgers use words: Added, Paid, Balance.
- Zero is grey, never red. A cancelled entry keeps its contrast, with the word "Cancelled"
  and a line through the amount.

## 8. Movement

Movement shows where something came from, or that a tap was heard. Nothing moves for
decoration. CSS transitions and the browser's own functions, no animation library
(`index.css` and `shared/lib/motion.js`).

| What | How long |
|---|---|
| Press | 90ms in, 220ms out, 3% smaller |
| Colour, hover | 160 to 200ms |
| Menu | 200ms in, 120ms out, from its button |
| Fold | 260ms open, 220ms closed |
| Window (computer) | 220ms in, 160ms out |
| Sheet (phone) | 300ms in, 200ms out |
| Page | 240ms, from the right when going into something, from the left on the way back |
| Numbers counting, bars and rings drawing | 600ms and 500ms, only while the app is opening |
| Login | the phone closes in 840ms and lets the app through in 160ms; it opens in 900ms, and the form can be used meanwhile |

- Always ease-out; only the login's phone, which has a long way to go, also starts softly.
  Leaving is faster than coming. Only position and opacity move (a fold is the one
  exception).
- Everything can be interrupted. The new page takes taps from its first moment, the app
  behind the login as soon as it can be seen.
- A page picked in a menu or a pop-up is simply there; only the menu slides away.
- A menu opened with a key is there at once, without moving.
- With the phone's "reduce motion" only short fades stay.

## 9. Phone, tablet, computer

The colours, type and parts are the same. The layout is not.

- **Phone** (below 1024px): bottom bar, sheets from below, lists. Search and filters stay at
  the top. Save stays in reach above the keyboard. Back brings a list to where it was.
- **Tablet:** the phone layout, forms and single columns in the middle, cards in two
  columns.
- **Computer** (from 1024px): the top bar, a list beside its details, tables instead of
  rows, the repairs board, keyboard shortcuts (press ?).

## 10. Not here

Bright blue, gradients except on the midnight card, glow, blur, coloured icon tiles,
capitals-only labels, colour as the only signal, small red links next to an amount, more
than one filled button for the same screen.
