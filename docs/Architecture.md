# Architecture

## 1. Tech stack
| Need | Tool | Why |
|---|---|---|
| UI | React + TypeScript | simple screens, fewer mistakes |
| Build | Vite | fast and small |
| Screens | React Router (hash mode) | phone back button works on any host |
| Database | IndexedDB with Dexie | works offline, supports safe transactions |
| Offline and install | vite-plugin-pwa | service worker and manifest |
| Lock backup | Web Crypto API | built into the browser |
| PDF | jsPDF | creates the file on the phone |
| Font | Mukta, stored inside the app | Marathi and English, works offline |
| Unit tests | Vitest + fake-indexeddb | test logic without a phone |
| Full flow tests | Playwright | test backup and restore in a real browser |

No server. No analytics. No user data leaves the phone unless the user shares a file.

## 2. Folders
```
money-diary/
  public/            icons, illustrations
  src/
    core/            pure logic, no React
      money.ts       paise, format, totals
      calculator.ts  keypad logic, no eval
      dates.ts       day, week, month ranges
    data/
      db.ts          Dexie tables
      entries.ts     add, edit, delete, read
      settings.ts    language, last backup
    backup/
      format.ts      file shape, checks, version upgrades
      crypto.ts      lock and unlock
      backup.ts      make, share, download
      restore.ts     preview, merge, replace, safety copy
    report/
      csv.ts
      pdf.ts
    i18n/            mr.json, en.json, t.ts
    ui/
      screens/       Home, Entry, Report, Settings, Help
      components/    TopBar, SummaryCard, EntryList, Keypad, Dialog
      styles/        tokens.css, base.css
  tests/             unit and full flow tests
  docs/              the six .md files
```

Rule: `ui` calls `data`, `backup` and `report`. These call `core`. `core` calls nothing else.

## 3. Data model

### Table: entries
| Field | Type | Note |
|---|---|---|
| id | text | unique ID from `crypto.randomUUID()` |
| type | "IN" or "OUT" | |
| mode | "CASH" or "ONLINE" | |
| amountPaise | whole number | always more than 0 |
| note | text | may be empty, up to 200 characters |
| occurredAt | number | date and time of the entry |
| dayKey | text | local date, like 2026-12-31 |
| createdAt | number | |
| updatedAt | number | |

Index: `id` (primary), `dayKey`, `occurredAt`.

Balances are **not** saved. They are always counted from the entries, so they cannot become wrong.

### Table: settings (one row)
`language`, `lastBackupAt`, `memoryPaise` (calculator memory).

### Table: safetyCopies (one row)
The data as it was before the last "Replace all".

## 4. Data flow
```
Keypad -> calculator.ts -> paise -> entries.ts -> IndexedDB
IndexedDB -> live query -> totals in money.ts -> screen
```
The screen uses a live query, so balances update at once after add, edit, delete or restore.

## 5. Backup file
Name: `money-diary-backup-2026-12-31-1930.txt`

The text inside is JSON. We use `.txt` because Chrome on Android does not allow sharing `.json` files from a web app.

Without password:
```json
{
  "app": "money-diary",
  "formatVersion": 1,
  "createdAt": "2026-12-31T19:30:00+05:30",
  "encrypted": false,
  "checksum": "SHA-256 of data",
  "data": { "entries": [], "settings": {} }
}
```

With password: `data` and `checksum` are replaced by `salt`, `iv`, `iterations` and `payload`. The key is made with PBKDF2 (SHA-256, 600,000 rounds) and the data is locked with AES-GCM 256.

### Backup steps
1. Read entries and settings.
2. Build the file. Lock it if a password is given.
3. Show "Share" (if the phone supports it) and "Download".
4. After a share or download starts, save `lastBackupAt`. If the user cancels sharing, do not save it.

The app cannot check that the file really reached Drive or WhatsApp. The screen tells the user to check.

### Restore steps
1. Read the file. Nothing changes yet.
2. Check size, app name, version, password, checksum and every entry.
3. Show preview: entry count, date range, Cash and Online balance.
4. User picks:
   - **Merge**: add only entries whose ID is not on the phone. Keep the phone's settings.
   - **Replace all**: confirm, save the safety copy, then clear and add in **one transaction**. Use the file's settings.
5. If any step fails, the transaction is cancelled and old data stays.

A file with a newer `formatVersion` than the app is refused with "Please update the app". Older versions are upgraded step by step in `format.ts`.

## 6. PDF and CSV
- **PDF:** jsPDF cannot join Marathi letters and matras correctly. So the app draws each page on a canvas (the browser draws Marathi correctly) and puts that picture in the PDF. Limit: text in the PDF cannot be searched or copied.
- **CSV:** UTF-8 with BOM, so Excel shows Marathi. Columns: date, time, type, mode, amount, note.

## 7. Offline and storage
- The service worker saves all app files, fonts and pictures on first load.
- **Install button in Settings:** Captures the browser's `beforeinstallprompt` event so users can tap "Install app" inside Settings (Android Chrome shows the native install popup). When already installed (`display-mode: standalone`), show "Already installed". On iPhone Safari (or browsers without the install prompt), show short manual steps (*Share → Add to Home Screen* or browser menu *Install app*). This installs a PWA, not an `.apk` file.
- **Same data and mobile storage:** Installed app runs offline and stores entries in the phone's local IndexedDB. On Android Chrome, it uses the same site storage as Chrome on that phone. Because there is no server or login, data does **not** sync between a PC and a phone automatically — use Backup and Restore to move data between devices. (Note: iOS Safari may isolate home-screen app storage from the browser tab.)
- The app asks `navigator.storage.persist()`. The browser may refuse. Then backup is even more important.
- Clearing browser site data deletes the cashbook.

## 8. Hosting
A PWA needs HTTPS. Any free static host works, such as GitHub Pages or Netlify. We choose in the last phase.
