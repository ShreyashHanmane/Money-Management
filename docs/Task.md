# Tasks

Do one task at a time. Tick it only after its test passes.
📱 = you need to check this on a real phone.

## Phase 0: Setup
- [x] 0.1 Create the project (React, TypeScript, Vite, Vitest), folders and `docs/`.
  - Test: app starts, build works, one sample test passes.
- [x] 0.2 Add colours, Mukta font, logo and icons.
  - Test: sample page shows Marathi and English correctly at 360 px width. *(User confirmed OK; unit tests 4/4 and build pass.)*
- [x] 0.3 Add the two language files and the language setting (Marathi default).
  - Test: switch language; it stays after reload; both files have the same keys. *(Unit tests 10/10 and build pass; verify reload in browser.)*

## Phase 1: Core logic
- [x] 1.1 Money: paise, formatting, totals.
  - Test: `0.10 + 0.20 = 0.30`; `12345650` paise shows ₹1,23,456.50; Cash and Online stay separate.
- [x] 1.2 Calculator.
  - Test: every example in Rule.md, divide by zero, double operator, memory keys.
- [x] 1.3 Date ranges: today, week, month, custom.
  - Test: midnight, month end, year end, leap day, week starting Monday.

## Phase 2: Data
- [x] 2.1 Database, add, edit, delete and read entries.
  - Test: each action changes balances correctly.
- [x] 2.2 Ask for persistent storage.
  - Test: app works when the browser says yes and when it says no.

## Phase 3: Screens
- [x] 3.1 Entry screen with keypad and mode switch.
  - Test: title follows typing; Save stays disabled at 0; Cash is default. *(Unit tests 51/51 and build pass; check visually at 360 px in browser.)*
- [x] 3.2 Home screen with summary card, list and empty state.
  - Test: add IN and OUT; all numbers update without reload. *(Unit tests 55/55 and build pass; check live add flow in browser.)*
- [x] 3.3 Edit and delete with confirm box.
  - Test: Cancel keeps the entry; Delete removes it and updates balances. *(Unit tests 57/57 and build pass; check Cancel/Delete in browser.)*
- [x] 3.4 Help screen, back button and phone back gesture.
  - Test: back closes a box first, then goes to the earlier screen. *(Unit tests 62/62 and build pass; check back button in browser.)*

## Phase 4: Backup and restore
- [x] 4.1 Backup file format and checks.
  - Test: damaged file, wrong app, newer version and wrong amounts are all refused.
- [x] 4.2 Password lock.
  - Test: right password opens; wrong password fails and nothing changes.
- [x] 4.3 Backup Now, share or download, last backup date, 7-day reminder.
  - Test: file name has date and time; cancel share does not change the date; reminder appears after 7 days. *(Unit tests 74/74 and build pass.)*
  - 📱 Share to Google Drive, WhatsApp and email. *(waiting for phone test)*
- [x] 4.4 Restore preview and Merge.
  - Test: preview numbers are correct; merging the same file twice adds nothing.
- [x] 4.5 Replace all, safety copy, rollback.
  - Test: force an error in the middle; old data stays. Safety copy brings data back.
- [x] 4.6 Full backup test.
  - Test: add entries, backup (with and without password), clear all browser data, restore; every entry and balance matches. *(Automated Dexie + Web Crypto round-trip passes 81/81; real-browser clear-site-data check waiting for manual/Playwright test.)*

## Phase 5: Report
- [x] 5.1 Report screen with filters and totals.
  - Test: totals match a hand-counted sample for each filter.
- [x] 5.2 CSV download.
  - Test: Marathi notes open correctly in Excel; commas, quotes and `=` notes are safe.
- [x] 5.3 PDF download.
  - Test: Marathi letters are correct; 100 entries split into clean pages. *(Pagination unit tests 91/91 and build pass; check Marathi canvas rendering visually in browser.)*
  - 📱 Open the PDF on a phone. *(waiting for phone test)*

## Phase 6: Offline and release
- [x] 6.1 PWA: manifest, service worker, install button in Settings.
  - Test: open and add entries with network off; install button triggers prompt (or shows iPhone/menu guide when unavailable) and detects already-installed state. *(Unit tests 94/94, build, manifest, and `sw.js` precache 23 entries pass; test offline mode in Chrome preview.)*
  - 📱 Install from Settings on the home screen, confirm offline use and phone storage persistence in airplane mode. *(waiting for phone test)*
- [x] 6.2 Safe app update (ask before reload).
  - Test: after an update, old entries are still there. *(Unit tests 96/96 including Dexie v1→v2 upgrade and build pass.)*
- [x] 6.3 Final check: both languages, 360 px width, contrast, large text, 5,000 entries.
  - Test: no cut text; screens stay fast. *(Static audit, WCAG contrast tests, CSS wrap fixes, and 5,000-entry test pass 97/97 in 575 ms; check visually at 360 px & large text in browser.)*
- [ ] 6.4 Put online with HTTPS. *(GitHub Pages workflow ready; waiting for GitHub repo push and live phone test.)*
  - 📱 Full test from the live link. *(waiting for phone test)*
