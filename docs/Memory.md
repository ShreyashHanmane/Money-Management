# Memory

Read all six files at the start of every new chat.

## Current status
- Date: 31 Dec 2026
- Plan approved with default choices.
- Task 0.1 done: project setup (React, TypeScript, Vite, Vitest), folders, `docs/` kept in place, sample test passes, build passes, dev server starts (HTTP 200).
- Task 0.2 done: user confirmed OK on `Money Diary / मनी डायरी` and keeping the cash-drawer + brass coin logo.
- Task 0.3 done: added `src/i18n/mr.json` and `src/i18n/en.json` (same 57 keys), `src/i18n/t.ts`, `src/data/settings.ts` (saved in `localStorage` under `money-diary:language`, wrapped in `try/catch`, Marathi default), `tests/i18n.test.ts`, and wired the language switcher into `src/App.tsx` (zero hardcoded UI text). Unit tests pass (10/10) and strict TypeScript + Vite build pass.
- Task 1.1 done: added `src/core/money.ts` (whole-paise parsing, exact arithmetic, Indian comma formatting with true minus `−`, Cash/Online/Today totals) and `tests/money.test.ts` (11 tests). All unit tests pass (21/21) and strict TypeScript + Vite build pass.
- Task 1.2 done: added `src/core/calculator.ts` (`BigInt` 6-decimal math, half-up rounding at the end only, no `eval`/`new Function`, `×`/`÷` before `+`/`-`, all percent rules, divide-by-zero, bounds check, keypad actions, `M+`/`M-`/`MR`/clear memory) and `tests/calculator.test.ts` (10 tests). All unit tests pass (31/31) and strict TypeScript + Vite build pass.
- Task 1.3 done: added `src/core/dates.ts` (local-time `dayKey`, strict calendar validation, today/week-Monday-start/month/custom ranges, `HH:MM` and backup filename stamp) and `tests/dates.test.ts` (7 tests). All unit tests pass (38/38) and strict TypeScript + Vite build pass. Phase 1 complete.
- Task 2.1 done: added `dexie` (`^4.4.7`) and `fake-indexeddb` (`^6.2.9`), `src/data/db.ts` (`entries`, `settings`, `safetyCopies`), `src/data/entries.ts` (add, edit, delete, read, range query, balance snapshot, `try/catch` + `STORAGE_FULL` classification), Dexie sync in `src/data/settings.ts` (carries over `localStorage` language), and `tests/entries.test.ts` (4 tests). All unit tests pass (42/42) and strict TypeScript + Vite build pass.
- Task 2.2 done: added `src/data/storage.ts` (`requestPersistentStorage` and `getStoragePersistenceStatus` wrapped in `try/catch`, handles granted, denied, already-persisted, unsupported, and errors safely), called on app startup in `src/App.tsx`, and added `tests/storage.test.ts` (5 tests). All unit tests pass (47/47) and strict TypeScript + Vite build pass. Phase 2 complete.
- Task 3.1 done: added `TopBar`, `AmountBox`, `ModeSwitch`, `Keypad` (`M+`/`M-`/`MR`, 600 ms long-press `MR` clear), `Toast`, `entryHelpers.ts`, `EntryScreen.tsx`, `components.css`, `entry.css`, local `datetime-local` helpers in `dates.ts`, matching i18n keys in `mr.json`/`en.json`, and `tests/entryScreen.test.ts` (4 tests). Wired temporary IN/OUT + language bar in `App.tsx` for checking 3.1. All unit tests pass (51/51) and strict TypeScript + Vite build pass.
- Task 3.2 done: added `react-router-dom` (`^7.18.8`, hash mode) and `dexie-react-hooks` (`^4.4.0`), `BigButton`, `SummaryCard`, `EntryRow`, `EmptyState` (original `4:3` notebook + pen + brass coins SVG), `homeHelpers.ts`, `HomeScreen.tsx` (live query, no back button on Home), minimal `SettingsScreen.tsx` (language switch), `home.css`, and `tests/homeScreen.test.ts` (4 tests). Fixed single safe-area inset application and removed temporary `sample.css`. All unit tests pass (55/55) and strict TypeScript + Vite build pass.
- Task 3.3 done: added `ConfirmDialog.tsx` (`role="alertdialog"`, focus defaults to Cancel, Escape/backdrop close, double-tap protection), Delete action in `EntryScreen.tsx`, `EditEntryRoute.tsx` (`/edit/:id`), tapped rows in `HomeScreen.tsx`, matching i18n keys in `mr.json`/`en.json`, and `tests/editDelete.test.ts` (2 tests). All unit tests pass (57/57) and strict TypeScript + Vite build pass.
- Task 3.4 done: added `overlayStack.ts` (`OverlayBackController`, LIFO back gesture closes dialogs/sheets before navigating away, `shouldNavigateBack`), `useOverlayBack.ts`, wired into `ConfirmDialog.tsx` and `EntryScreen.tsx`, added `HelpIllustrations.tsx` (5 original `4:3` SVGs: add, edit, report, backup, install), `HelpScreen.tsx`, `/help` route + `goBack()`/`goBackAfterOverlay()` in `App.tsx`, matching i18n keys, and `tests/navigation.test.ts` (5 tests). All unit tests pass (62/62) and strict TypeScript + Vite build pass. Phase 3 complete.
- Task 4.1 done: added `src/backup/format.ts` (JSON inside `.txt`, `app: "money-diary"`, `formatVersion: 1`, 50 MB cap, canonical SHA-256 checksum via Web Crypto, strict entry/amount/duplicate-ID/date/note/settings checks, encrypted envelope parser, step-by-step version upgrade hook) and `tests/backupFormat.test.ts` (5 tests). All unit tests pass (67/67) and strict TypeScript + Vite build pass.
- Task 4.2 done: added `src/backup/crypto.ts` (PBKDF2 SHA-256 600,000 rounds + AES-GCM 256 via Web Crypto, chunked Base64, `unlockBackupFile` for plain/encrypted backups, never saves or logs passwords) and `tests/backupCrypto.test.ts` (3 tests). All unit tests pass (70/70) and strict TypeScript + Vite build pass.
- Task 4.3 done (phone share test pending): added `src/backup/backup.ts` (`shouldShowBackupReminder`, `canShareBackupFile`, `buildBackupFile`, `runBackupAction` — updates `lastBackupAt` only after share/download succeeds, never on cancel/error, never saves password), `ReminderStrip.tsx`, `BottomSheet.tsx` (with `useOverlayBack`), live 7-day reminder on `HomeScreen.tsx`, Backup Now sheet in `SettingsScreen.tsx` (optional password + warning, Share when supported + Download), matching i18n keys, and `tests/backupFlow.test.ts` (4 tests). All unit tests pass (74/74) and strict TypeScript + Vite build pass. Real-phone share test (`📱`) waiting for phone test.
- Task 4.4 done: added `src/backup/restore.ts` (`buildBackupPreview`, `prepareRestoreFile`, `mergeBackupData` in one transaction skipping duplicate IDs and keeping phone copy + phone settings), Restore button + file picker + unlock + preview card + Merge inside `SettingsScreen.tsx`, matching i18n keys, and `tests/restoreMerge.test.ts` (3 tests). All unit tests pass (77/77) and strict TypeScript + Vite build pass.
- Task 4.5 done: added `replaceAllWithSafetyCopy` and `restoreSafetyCopy` in `src/backup/restore.ts` (single atomic Dexie transaction across `entries`, `settings`, and `safetyCopies`; fault-injection hook verifies full rollback; syncs `localStorage` language only after commit), wired **Replace all** + **Restore safety copy** (shown only when a safety copy exists) with `ConfirmDialog` in `SettingsScreen.tsx` and `App.tsx`, matching i18n keys, and `tests/replaceRollback.test.ts` (3 tests). All unit tests pass (80/80) and strict TypeScript + Vite build pass.
- Task 4.6 done (real-browser clear-site-data test pending): added `tests/fullBackupFlow.test.ts` (diverse Marathi/English entries, 200-char note, empty note, max amount, paise; plain + 600,000-round password-locked backups; full DB + `localStorage` wipe; wrong password refusal; Replace all & Merge restore verified field-for-field and balance-for-balance). All unit/integration tests pass (81/81) and strict TypeScript + Vite build pass. Phase 4 complete (Playwright not installed yet; real-phone share test in 4.3 still pending).
- Task 5.1 done: added `reportHelpers.ts`, `ReportScreen.tsx` (Today, Week Monday-start, Month, Custom dates with validation, Cash/Online/Total table with double line, filtered entry list with dates, disabled PDF/CSV buttons ready for 5.2/5.3), optional `dateText` on `EntryRow.tsx`, wired `/report` from Home (cleaned unused toast from `HomeScreen.tsx`), matching i18n keys, and `tests/report.test.ts` (4 hand-counted filter tests). All unit tests pass (85/85) and strict TypeScript + Vite build pass.
- Task 5.2 done: added `src/report/csv.ts` (UTF-8 BOM for Excel Marathi support, exact BigInt plain decimals, RFC 4180 escaping, formula-injection guard prefixing `'` before `=`/`+`/`-`/`@`/tab/CR/leading-space formulas), enabled **Download CSV** in `ReportScreen.tsx`, matching i18n keys, and `tests/csv.test.ts` (3 tests). All unit tests pass (88/88) and strict TypeScript + Vite build pass.
- Task 5.3 done (phone PDF check pending): added `jspdf` (`^4.2.1`, lazy-loaded chunk), `src/report/pdf.ts` (A4 canvas rendering in Mukta so Marathi letters shape properly, summary box with double line, JPEG compression, clean multi-page split: 21 rows page 1 + 26 rows continuation pages = 5 clean pages for 100 entries), enabled **Download PDF** in `ReportScreen.tsx` with pending state & image-PDF note, matching i18n keys, and `tests/pdf.test.ts` (3 tests). All unit tests pass (91/91) and strict TypeScript + Vite build pass. Phase 5 complete.
- Task 6.1 done (phone airplane-mode test pending): added `vite-plugin-pwa` (`^2.0.0`, `registerType: 'prompt'`, `base: './'`, manifest, Workbox precache of 23 entries including Mukta `.woff2` fonts and lazy `jspdf` chunks), generated crisp PNG app icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), added `src/ui/pwaInstall.ts` (captures `beforeinstallprompt` early, detects standalone/installed & iOS), wired **Install app** section in `SettingsScreen.tsx`, matching i18n keys, and `tests/pwaInstall.test.ts` (3 tests). All unit tests pass (94/94) and strict TypeScript + Vite PWA build pass.
- Task 6.2 done: switched `vite-plugin-pwa` to manual `useRegisterSW` (`injectRegister: null`, `registerType: 'prompt'`), added `UpdateBanner.tsx` + `updateHelpers.ts` (asks **Later** or **Update now**, never force-reloads while typing), added `vite-plugin-pwa/react` types in `src/vite-env.d.ts`, wired into `App.tsx`, matching i18n keys, and `tests/appUpdate.test.ts` (2 tests including Dexie v1→v2 upgrade preserving entries). All unit tests pass (96/96) and strict TypeScript + Vite PWA build pass.
- Task 6.3 done: full `Rule.md` static audit passed (0 `eval`, `new Function`, `innerHTML`, `any`, `console.*`, `fetch`, external URLs, leftover `Galla`, hard-coded CSS hex outside `tokens.css`, or physical `left`/`right` CSS; `src/core/` isolated), polished 360 px / large-text wrapping (`entry.css` `.entry-action-row`, `home.css` `.big-btn`, `.report-custom-dates`, `.sheet-password-row`), and added `tests/scale5000.test.ts` (5,000 entries stored, totaled, filtered, exported to CSV, paginated, backed up & verified in 575 ms). All unit tests pass (97/97) and strict TypeScript + Vite PWA build pass.
- Task 6.4 prep done: user chose **GitHub Pages**. Added `.github/workflows/deploy-pages.yml` (Node 24, `npm ci`, `npm test`, `npm run build`, deploys `dist/` on push to `main`/`master`) and `public/.nojekyll`. Live site deployed (`HTTP 200`): `https://shreyashhanmane.github.io/Money-Management/`.
- Monochrome redesign (31 Dec 2026): switched palette to grey / black / white (`#F4F4F5` bg, `#FFFFFF` surface, `#18181B` charcoal brand/IN, `#52525B` graphite OUT/soft text, `#09090B` text, `#E4E4E7` silver accent/dividers/warning strip, `#71717A` borders) + regenerated monochrome PNG icons, SVG logo, PDF colors, manifest `theme_color`, and alignment fixes.

## Decisions
- App name: Money Diary / मनी डायरी (changed from Galla / गल्ला on 31 Dec 2026; working name). Backup ID: `money-diary`.
- React, TypeScript, Vite, Dexie, vite-plugin-pwa.
- Backup file is `.txt` with JSON inside, so it can be shared from Chrome on Android.
- PDF pages are drawn as pictures, so Marathi looks correct. PDF text cannot be searched.
- Balances are counted from entries, never saved.
- Added a settings button on the top bar for language, backup and restore.
- Added an `MR` key, because `M+` and `M-` need a way to show the saved number.
- Safety copy is kept inside the app, with a button to restore it.
- Merge compares IDs only. It keeps the phone's copy of an entry. An entry deleted on the phone can come back from an old backup; the preview says so.
- Week starts on Monday.
- Confirmed default choices (31 Dec 2026):
  1. Today's balance = today's In - today's Out. (yes)
  2. `MR` key added. (yes)
  3. Date and time of an entry can be changed. (yes)
  4. Back button is hidden on the home screen. (yes)
  5. Numbers in Marathi look like 1,250, not १,२५०. (yes)
  6. Name Money Diary / मनी डायरी (updated from Galla / गल्ला). (yes)
- Libraries added for task 0.1 (all listed in Architecture.md):
  - `react` (^19.3.1), `react-dom` (^19.3.1): UI.
  - `typescript` (^7.1.2), `@types/react` (^19.3.4), `@types/react-dom` (^19.3.0): strict type checking.
  - `vite` (^8.4.6), `@vitejs/plugin-react` (^6.4.0): dev server and build.
  - `vitest` (^5.1.2): unit tests.
- Library added for task 0.2:
  - `@fontsource/mukta` (^6.0.0): offline Mukta font (weights 400, 600, 700; Devanagari + Latin subsets, which include `₹` and `−`). No external Google Fonts call.
- Libraries added for task 2.1 (listed in Architecture.md):
  - `dexie` (^4.4.7): IndexedDB database with safe transactions.
  - `fake-indexeddb` (^6.2.9, dev): unit-test IndexedDB without a browser.
- Libraries added for task 3.2 (listed in Architecture.md):
  - `react-router-dom` (^7.18.8): hash-mode navigation (`#/`).
  - `dexie-react-hooks` (^4.4.0): live IndexedDB queries so balances update at once.
- Library added for task 5.3 (listed in Architecture.md):
  - `jspdf` (^4.2.1): on-device PDF generation from canvas pages (lazy-loaded).
- Library added for task 6.1 (listed in Architecture.md):
  - `vite-plugin-pwa` (^2.0.0, dev): manifest and Workbox offline service worker. Note: npm reports 4 moderate transitive dev-dependency notices (`glob` warning from build toolchain); do not run `npm audit fix --force`.
- Testing note: `vitest.config.ts` sets `css: true` so `tests/design.test.ts` can read `tokens.css?raw` and verify tokens and WCAG AA contrast ratios. `tsconfig.test.json` type-checks `tests/` separately so `npm.cmd run build` checks app, node configs, and tests without adding `@types/node`.
- Windows note: PowerShell blocks `npm.ps1`, so run commands with `npm.cmd`.
- Starter note: `src/App.tsx` temporarily shows the task 0.2/0.3 style sample using `mr.json` / `en.json` (zero hardcoded UI text). Preview-only keys (`previewNotice`, `sampleMilkSale`, `sampleTea`, `fontSample`, `logoLabel`, `coloursLabel`, `buttonsLabel`, `iconsLabel`, `disabledLabel`) can be trimmed when real screens are built in Phase 3.
- Task 0.3 note: `language` is in `localStorage` (`money-diary:language`); carry it over into Dexie `settings` in task 2.1.
- Install button requirement (31 Dec 2026): user wants an "Install app" button in Settings so the web app can be installed on mobile, run offline, and use mobile local storage. Confirmed: **no login needed** — open the app directly and use local phone storage only (no server, no cloud sync). Added to `PRD.md`, `Architecture.md`, `Design.md`, and task `6.1` in `Task.md`. Note: this is a PWA (not an `.apk` file); use Backup & Restore to move data between PC and phone.
- UI/UX rules (31 Dec 2026): added all 10 guidelines to `docs/Design.md` before building task 0.2. Keep light theme only (dark mode excluded in v1), use original inline SVG icons in `Icon.tsx` (no extra icon package), no decorative gradients, and keep preview/test fixtures separate from real IndexedDB data.
- Task 0.2 note: `src/App.tsx` and `src/ui/styles/sample.css` are a temporary visual check page (not real cashbook data). Labels move to `mr.json` and `en.json` in task 0.3.

## Known bugs
None.

## Next step
Task 6.4: Create/connect GitHub repo, push code, enable Settings → Pages → Source: GitHub Actions, then run the 4 `📱` real-phone checks on the live HTTPS link.
