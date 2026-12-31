# PRD: Money Diary (मनी डायरी), a simple cashbook

"Money Diary" is a working name (changed from "Galla"). Search the Play Store and the web before a public launch.

## 1. Problem
Small shop owners, families and students get and spend money many times a day, in cash and online. Paper notes get lost, adding up takes time, and it is hard to know how much is left.

## 2. Users
- Small shop owner who records sales and payments all day.
- Home user who tracks daily spending.
- Student who tracks pocket money.

They use a phone, may have weak internet, and may like Marathi more than English.

## 3. Goals
- Add an entry in a few taps.
- See the Cash and Online balance at once.
- Work fully without internet.
- Never lose data without a way to get it back.

## 4. Features in version 1

### Cashbook (home)
- Top bar: back, app name, settings, help.
- Summary card: total balance and today's balance, each split into Cash and Online.
- "View Report" button.
- Today's date, number of entries, total Out (red), total In (green).
- Today's entries with time, amount, Cash/Online and note.
- Empty state with a picture and "Add your first entry".
- Large OUT (red) and IN (green) buttons fixed at the bottom.
- Tap an entry to edit or delete it.

### Entry screen (IN and OUT)
- One screen. Colour and title change with the type.
- Title shows the amount as you type.
- Cash (default) or Online switch.
- Optional note.
- Built-in calculator.
- Save is disabled until the amount is more than 0.

### Report
- Filter: today, week, month, custom dates.
- Total In, total Out and balance, split by Cash and Online.
- List of entries in the chosen period.
- Download as PDF and CSV.

### Backup and restore
- "Backup Now" saves all entries, notes and settings in one file.
- File name has date and time.
- Share to Google Drive, WhatsApp or email if the phone allows it. If not, download.
- Optional password lock.
- Shows the last backup date. Reminds you after 7 days.
- Restore with file check, preview, and Merge or Replace all.
- Safety copy before Replace all, and a button to bring it back.

### General
- Marathi (default) and English.
- Currency ₹.
- Can be installed on the phone from an **"Install app" button in Settings** (PWA).
- Runs offline using the phone's own local storage (IndexedDB). No account/login needed. To move data to another device (PC to phone or new phone), use Backup and Restore.

## 5. User stories
| No. | As a user, I want to... | So that... |
|---|---|---|
| 1 | add money received | my balance stays correct |
| 2 | add money spent | I know where it went |
| 3 | choose Cash or Online | I know both balances |
| 4 | calculate while typing the amount | I do not need another app |
| 5 | fix or delete a wrong entry | my records are true |
| 6 | see today, week or month totals | I can check my business |
| 7 | download a PDF or CSV | I can share or print it |
| 8 | back up to a file | I do not lose data if the phone is lost |
| 9 | lock the backup with a password | others cannot read it |
| 10 | restore on a new phone | I can continue my cashbook |
| 11 | use the app in Marathi | I understand every button |
| 12 | use the app offline | it works anywhere |

## 6. Not included in version 1
- Login, accounts or cloud sync.
- Automatic backup to Google Drive.
- Reading bank or UPI messages, or making payments.
- More than one cashbook.
- Categories, budgets or charts.
- Customer credit (udhari) records.
- GST or invoices.
- Photos of bills.
- Transfer between Cash and Online as one action.
- App lock (PIN or fingerprint).
- Dark mode.

## 7. Success checks
- A new user can add the first entry without help.
- The app opens and saves entries in airplane mode.
- After backup, clear and restore, every entry and balance is the same.
