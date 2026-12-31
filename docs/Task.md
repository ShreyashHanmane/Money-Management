# Tasks

Do one task at a time. Tick it only after its test passes.
📱 = you need to check this on a real phone.

## Phase 0: Setup
- [x] 0.1 Create the project (React, TypeScript, Vite, Vitest), folders and `docs/`.
  - Test: app starts, build works, one sample test passes.
- [ ] 0.2 Add colours, Mukta font, logo and icons.
  - Test: sample page shows Marathi and English correctly at 360 px width.
- [ ] 0.3 Add the two language files and the language setting (Marathi default).
  - Test: switch language; it stays after reload; both files have the same keys.

## Phase 1: Core logic
- [ ] 1.1 Money: paise, formatting, totals.
  - Test: `0.10 + 0.20 = 0.30`; `12345650` paise shows ₹1,23,456.50; Cash and Online stay separate.
- [ ] 1.2 Calculator.
  - Test: every example in Rule.md, divide by zero, double operator, memory keys.
- [ ] 1.3 Date ranges: today, week, month, custom.
  - Test: midnight, month end, year end, leap day, week starting Monday.

## Phase 2: Data
- [ ] 2.1 Database, add, edit, delete and read entries.
  - Test: each action changes balances correctly.
- [ ] 2.2 Ask for persistent storage.
  - Test: app works when the browser says yes and when it says no.

## Phase 3: Screens
- [ ] 3.1 Entry screen with keypad and mode switch.
  - Test: title follows typing; Save stays disabled at 0; Cash is default.
- [ ] 3.2 Home screen with summary card, list and empty state.
  - Test: add IN and OUT; all numbers update without reload.
- [ ] 3.3 Edit and delete with confirm box.
  - Test: Cancel keeps the entry; Delete removes it and updates balances.
- [ ] 3.4 Help screen, back button and phone back gesture.
  - Test: back closes a box first, then goes to the earlier screen.

## Phase 4: Backup and restore
- [ ] 4.1 Backup file format and checks.
  - Test: damaged file, wrong app, newer version and wrong amounts are all refused.
- [ ] 4.2 Password lock.
  - Test: right password opens; wrong password fails and nothing changes.
- [ ] 4.3 Backup Now, share or download, last backup date, 7-day reminder.
  - Test: file name has date and time; cancel share does not change the date; reminder appears after 7 days.
  - 📱 Share to Google Drive, WhatsApp and email.
- [ ] 4.4 Restore preview and Merge.
  - Test: preview numbers are correct; merging the same file twice adds nothing.
- [ ] 4.5 Replace all, safety copy, rollback.
  - Test: force an error in the middle; old data stays. Safety copy brings data back.
- [ ] 4.6 Full backup test.
  - Test: add entries, backup (with and without password), clear all browser data, restore; every entry and balance matches.

## Phase 5: Report
- [ ] 5.1 Report screen with filters and totals.
  - Test: totals match a hand-counted sample for each filter.
- [ ] 5.2 CSV download.
  - Test: Marathi notes open correctly in Excel; commas, quotes and `=` notes are safe.
- [ ] 5.3 PDF download.
  - Test: Marathi letters are correct; 100 entries split into clean pages.
  - 📱 Open the PDF on a phone.

## Phase 6: Offline and release
- [ ] 6.1 PWA: manifest, service worker, install.
  - Test: open and add entries with network off.
  - 📱 Install on the home screen and use in airplane mode.
- [ ] 6.2 Safe app update (ask before reload).
  - Test: after an update, old entries are still there.
- [ ] 6.3 Final check: both languages, 360 px width, contrast, large text, 5,000 entries.
  - Test: no cut text; screens stay fast.
- [ ] 6.4 Put online with HTTPS.
  - 📱 Full test from the live link.
