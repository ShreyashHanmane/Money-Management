# Rules

## 1. Coding
- TypeScript strict mode. No `any`.
- Small files and small functions, one job each.
- Logic goes in `core`, `data`, `backup`, `report`. Screens only show and collect.
- No text written directly in screens. Every label comes from `mr.json` and `en.json`.
- Both language files must have the same keys. A test checks this.
- Names in code are in simple English.
- Add a new library only if needed, and write why in Memory.md.

## 2. Money
- Store and add money as whole paise. ₹10.50 is `1050`.
- Never use decimal (floating point) math for money.
- The calculator works with `BigInt`, using 6 hidden decimal places. It rounds only at the end, to the nearest paisa (half goes up).
- Balance = total In - total Out, separately for Cash and Online.
- Total balance = Cash balance + Online balance.
- Today's balance = today's In - today's Out.
- A balance may be negative. Show it with a minus sign.
- An entry amount is from ₹0.01 to ₹99,99,99,999.99.
- Show amounts with Indian commas: ₹1,23,456.50. Show paise only if not zero.
- Dates use the phone's local time. A week starts on Monday.

## 3. Calculator
- Never use `eval()` or `new Function()`.
- × and ÷ are done before + and -. So `100 + 50 × 2 = 200`.
- Each typed number has up to 2 decimals and one decimal point.
- Pressing an operator twice replaces the first one.
- An operator at the end is ignored.
- Percent:
  - `500 - 10%` = 450 (10% of 500)
  - `500 + 10%` = 550
  - `500 × 10%` = 50
  - `500 ÷ 10%` = 5000
  - `10%` alone = 0.1
- Divide by zero shows a message and disables Save.
- A result of 0 or less disables Save.
- `M+` adds the result to memory. `M-` subtracts it. `MR` puts the memory in the amount. Long press `MR` clears memory.

## 4. Error handling
- Every database and file action is inside `try/catch`.
- Show a short message that says what happened and what to do, in the chosen language.
- Never clear the screen or typed data after a failed save.
- If storage is full, say so and ask the user to take a backup.
- Do not put notes, amounts or passwords in console logs.

## 5. Backup safety
- Check the whole file before changing any data.
- Replace and merge run in one transaction.
- Never save the password anywhere.
- Warn clearly: a forgotten password cannot be recovered.
- Changing the file shape means a new `formatVersion`, an upgrade step and a test with an old file.
- Changing the database shape means a Dexie version upgrade that keeps old data.

## 6. Testing
- Unit tests for money, calculator, dates, totals, file checks, merge and CSV.
- Full flow test: add entries, backup, clear all, restore, compare every entry and balance.
- Test at 360 px width, in both languages, and in airplane mode.
- A task is done only when its test passes. If a test needs a real phone, mark it "waiting for phone test".

## 7. Never do
- Never use `eval()`.
- Never delete data without asking.
- Never send user data to a server.
- Never add ads, tracking or analytics.
- Never store money as a decimal number.
- Never show a note as HTML.
- Never write a CSV cell that starts with `=`, `+`, `-` or `@` from a note without adding `'` first.
- Never copy another brand's name, logo, icons or pictures.
- Never say a test passed if it was not run.
- Never start the next task before updating Task.md and Memory.md.
