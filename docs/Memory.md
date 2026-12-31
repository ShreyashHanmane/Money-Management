# Memory

Read all six files at the start of every new chat.

## Current status
- Date: 31 Dec 2026
- Plan approved with default choices.
- Task 0.1 done: project setup (React, TypeScript, Vite, Vitest), folders, `docs/` kept in place, sample test passes, build passes, dev server starts (HTTP 200).
- Ready for task 0.2.

## Decisions
- App name: Galla / गल्ला (working name).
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
  6. Name Galla / गल्ला. (yes)
- Libraries added for task 0.1 (all listed in Architecture.md):
  - `react` (^19.3.1), `react-dom` (^19.3.1): UI.
  - `typescript` (^7.1.2), `@types/react` (^19.3.4), `@types/react-dom` (^19.3.0): strict type checking.
  - `vite` (^8.4.6), `@vitejs/plugin-react` (^6.4.0): dev server and build.
  - `vitest` (^5.1.2): unit tests.
- Windows note: PowerShell blocks `npm.ps1`, so run commands with `npm.cmd`.
- Starter note: `src/App.tsx` temporarily shows only the app name `Galla · गल्ला`; labels move to `mr.json` and `en.json` in task 0.3.

## Known bugs
None.

## Next step
Task 0.2: Add colours, Mukta font, logo and icons.
