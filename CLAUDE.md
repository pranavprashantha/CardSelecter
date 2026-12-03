# Card Choice MVP — CLAUDE.md

## What this is
A demo app for our CSCE 436 (HCI) final presentation. Team: Bam > Kobe.
The app helps someone with several rewards credit cards pick which card to use at checkout.

It only needs to work for the demo. No real card data, no database, no logins.

## Goal
- Looks and feels like a **mobile app** (iPhone-sized screens).
- Has a **real backend** that takes input and sends back answers.
- All answers come from **preset data** in `data.json`.
- Must match the mockups in `design/` as closely as possible.

## Code rules (important)
- Keep every file **simple and student-level**: plain loops, plain if/else, plain functions.
- No frameworks on the front end (no React, no Tailwind). Plain HTML, CSS, JS.
- No clever tricks, no extra libraries beyond Express.
- Short comments explaining what each part does.

## Stack
- **Backend:** Node.js + Express. One file: `server.js`.
- **Front end:** `public/index.html`, `public/style.css`, `public/app.js`.
- **Data:** `data.json` (read once when the server starts).

## Folder layout
```
card-choice-mvp/
  CLAUDE.md
  package.json
  server.js
  data.json
  public/
    index.html
    style.css
    app.js
  design/
    slides/    ← full slides from our presentations (for context)
    screens/   ← cropped phone mockups — BUILD FROM THESE
```

## Design reference — look at these images before building
| File | What it shows |
|---|---|
| `design/screens/B1-store-shortcuts.png` | **Home screen.** "Your store shortcuts" list. Selected row is solid blue. |
| `design/screens/B2-suggested-card.png` | **Suggested card screen.** Warning bar, big dark card, explanation, info box, "See other cards" link. |
| `design/screens/A1-choose-a-store.png` | **Look up a store screen** (reached from "Look up another store"). Dropdown + big blue button. |
| `design/screens/A2-card-comparison.png` | **Card comparison screen.** Store name + category chip, card list (best one highlighted), status box, "Why this card?" link. |
| `design/slides/design-B-wallet-shortcuts.png` | Full slide for Design B (our main design). |
| `design/slides/design-A-purchase-lookup.png` | Full slide for Design A. |

Match the mockups: same text, same layout order, same colors, same rounded corners.

## Design tokens (sampled from the mockups)
- Page background: `#FFFFFF`
- Primary blue (selected row, buttons, links): `#0A45E0`
- Dark card: `#1B1B1B` with a blue `#0246EB` curve in the bottom right and a light `#D8E2FD` circle top right
- Second card (Card B in comparison): `#4A4A4A` with the same blue curve
- Highlighted card row background: `#E4EDFE`, border: primary blue
- Info box / category chip background: `#E0E8FB`, text: primary blue
- Warning bar background: `#EBEBEB`, black text, ⚠ icon
- Row border: `#E5E5E5`, 1px
- Text: near-black `#111111`, gray subtitle `#777777`
- Font: system sans-serif (`-apple-system, "SF Pro Display", "Inter", sans-serif`). Titles are very bold (800), ~30px.
- Corner radius: rows/boxes ~12px, cards ~14px.
- Screen size: 390 × 844 (iPhone). On a laptop, center it inside a phone-shaped frame with a notch and the "9:41" status bar, like the mockups. On a real phone (width under 500px), drop the frame and fill the screen.

## Screens and flow
Main flow = **Design B (store shortcuts)**.

1. **Home — "Your store shortcuts"** (B1)
   - Subtitle "Sample cards".
   - Rows: Campus Café, Corner Market Café, Online shop. Each has a round icon (cup / cup / cart) and "Check rewards".
   - Tapping a row → calls `POST /api/recommend` → goes to screen 2.
   - Link at bottom: "Look up another store" → screen 3.
2. **Suggested card** (B2)
   - Title = store name, subtitle "Sample cards".
   - Status bar: "Category not verified" (⚠, gray) or "Dining confirmed" (blue).
   - Big card: card name + reward (e.g. "Card B / 1.5% cash back").
   - One-line reason (e.g. "A flat rate without a category bonus.").
   - Info box (e.g. "Suggested while category is unverified").
   - Link "See other cards" → screen 4 for this store.
   - Back arrow to home.
3. **Choose a store** (A1)
   - Dropdown of all stores, text "We check the category for you.", blue "Compare cards" button → screen 4.
4. **Card comparison** (A2)
   - Store name + chip (e.g. "Dining · Checked by app").
   - List of cards from the backend, best one highlighted.
   - Status box + "Why this card?" link (shows the reason text).
5. **Preferences** (no mockup — match the same style)
   - Toggle: Cash back / Travel points. Default = Cash back.
   - Saved in a JS variable and sent to the backend with each request.
6. **My cards** (no mockup — match the same style)
   - Each card with its reward rules and "Updated Nov 11, 2026 · Sample study data".

Put Preferences and My cards behind small buttons at the top right of Home (or a simple bottom tab bar). Keep it light.

### Added after the presentation ("real app" gaps)
- **Near you card (Home):** the app finds the store you're standing at (`GET /api/nearby`) and shows the answer right away ("Use Card A · 3% cash back on dining"). For the demo, the location is picked on Preferences under "Demo: where you are". If the store isn't a shortcut yet, there's a "+ Add to shortcuts" link.
- **Editable shortcuts:** "Edit" on Home → remove (red −), move up (↑), "+ Add a store" (opens search in add mode). Kept in a JS variable, so a refresh resets them.
- **Pay with this card:** "Pay with Card X" button on the suggested-card and comparison screens opens a pay sheet (card art with last 4 digits → "Hold near reader" → "Paid"). Pretend only. On the comparison screen, tapping any card pays with that card.
- **Search instead of a dropdown:** "Choose a store" is a search box (`GET /api/stores?q=`), shows Recent stores when empty, and offers "Use "<name>" anyway" for unknown stores → flat-rate card (rule 3).

## Preset data (`data.json`) — must match our user study
Cards:
- **Card A** — 3% cash back on qualifying dining, 1% on everything else.
- **Card B** — 1.5% cash back on all purchases (flat rate).
- **Card C** — 2 travel points per dollar on all purchases. No point-to-dollar value is given.
- Update date for all cards: November 11, 2026.

Stores:
- **Campus Café** — category: dining, status: **confirmed**.
- **Corner Market Café** (inside a grocery store) — category: unknown, status: **unverified**.
- **Online shop** — category: other, status: confirmed.
- Extra stores only for search and "Near you" (not part of the study): Blue Bean Coffee, Noodle House (dining), Food Truck Park (unverified), Fresh Mart Grocery, Quick Fuel, Campus Bookstore (other). Stores with a place have `lat`/`lng`; cards have made-up `last4` digits.

## Backend (`server.js`)
Serve `public/` as static files, plus:
- `GET /api/cards` → all cards.
- `GET /api/stores` → all stores. `?q=cafe` → only stores whose name or category matches (ignores case and accents).
- `GET /api/nearby?lat=..&lng=..` → `{ store }`, the store within 100 m (or `null`).
- `GET /api/locations` → the pretend demo locations.
- `POST /api/recommend` with `{ storeId, preference }` where preference is `"cashback"` or `"points"`.
  Returns `{ store, status, suggested, reason, note, allCards }`.
  For a store not in our list, send `{ storeName, preference }` instead → treated as unverified (rule 3).

Recommendation rules (plain if/else):
1. If preference is `"points"` → suggest **Card C**. Reason: "Earns travel points, which matches your goal." Note: "Points value in dollars isn't shown."
2. Else if store status is **confirmed** and category is **dining** → suggest **Card A** (3%). Reason: "Dining confirmed by the app."
3. Else if store status is **unverified** → suggest **Card B** (1.5%). Reason: "A flat rate without a category bonus." Note: "Suggested while category is unverified." Never claim Card A's 3% is guaranteed here.
4. Else → suggest **Card B** (1.5% beats Card A's 1% on other purchases).

`allCards` = every card with the rate it earns at that store, best first (used by the comparison screen).

## Run it
```
npm install
node server.js
```
Open http://localhost:3000. To use a real phone, open `http://<laptop-ip>:3000` on the same Wi-Fi.

## Demo script (for the presentation)
1. Campus Café → Card A, 3%, dining confirmed.
2. Corner Market Café → "Category not verified" → Card B, 1.5% flat rate.
3. Switch preference to Travel points → Online shop → Card C.
4. "Look up another store" → comparison view.

## Not in scope
Real issuer data, live merchant checking, accounts, payments, a database.
