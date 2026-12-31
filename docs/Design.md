# Design

## 1. Idea
An account book written in blue ink, with a brass coin. Clean, big and easy to read. Under each total there is a thin double line, like in a hand-written cash book. This is the app's own style.

**Logo:** an open cash drawer with one round coin above it, brass on ink blue.
**Pictures:** our own simple SVG drawings. Empty state: an open notebook, a pen and coins. Icons: our own simple line icons.

## 2. Colours and semantic tokens
All screens and components use CSS variables from `src/ui/styles/tokens.css`, not hard-coded colours. Version 1 is **light theme only** (no dark mode in PRD), using clean **monochrome grey / black / white** shades with flat paper surfaces and no decorative gradients.

| Token | Value | Role | Contrast check (WCAG 2.1) |
|---|---|---|---|
| `--color-bg` | `#F4F4F5` | soft grey page background | base |
| `--color-surface` | `#FFFFFF` | crisp white cards, inputs, sheets | base |
| `--color-surface-pressed` | `#E4E4E7` | pressed rows and keypad operators | 15.68:1 with `--color-text` |
| `--color-text` | `#09090B` | primary near-black text | 18.10:1 on bg · 19.90:1 on surface |
| `--color-text-soft` | `#52525B` | time, helper text, labels | 7.03:1 on bg · 7.73:1 on surface |
| `--color-divider` | `#E4E4E7` | subtle hairline row/card lines | decorative only |
| `--color-border` | `#71717A` | input/button interactive borders | 4.40:1 on bg · 4.83:1 on surface |
| `--color-brand` | `#18181B` | charcoal — top bar, main buttons | 17.72:1 with white |
| `--color-brand-pressed` | `#09090B` | pressed main buttons | 19.90:1 with white |
| `--color-brand-accent` | `#E4E4E7` | silver-white logo & update accent | 13.96:1 on brand |
| `--color-focus` | `#18181B` | focus ring on light surfaces | 16.12:1 on bg |
| `--color-focus-on-brand` | `#FFFFFF` | focus ring on charcoal surfaces | 17.72:1 on brand |
| `--color-in` / `--color-success` | `#0F7652` | IN button/screen (emerald), In totals | 5.62:1 with white · 5.12:1 on bg |
| `--color-in-pressed` | `#0B5C40` | pressed IN button | 8.02:1 with white |
| `--color-out` | `#B91C1C` | OUT button/screen (crimson), Out totals | 6.47:1 with white · 5.89:1 on bg |
| `--color-out-pressed` | `#991B1B` | pressed OUT button | 8.31:1 with white |
| `--color-error` | `#27272A` | neutral error text | 14.89:1 on white |
| `--color-warning-bg` | `#E4E4E7` | silver reminder strip with dark accent bar | 15.68:1 with `--color-warning-text` |
| `--color-warning-pressed` | `#D4D4D8` | pressed reminder strip | — |
| `--color-warning-text` | `#09090B` | text on warning strip | 15.68:1 on warning bg |
| `--color-disabled-bg` | `#E4E4E7` | disabled button surface | base |
| `--color-disabled-text` | `#52525B` | disabled button label | 6.09:1 on disabled bg |
| `--color-topbar-pressed` | `rgba(255, 255, 255, 0.16)` | pressed icon buttons on charcoal top bar | overlay |
| `--color-backdrop` | `rgba(9, 9, 11, 0.52)` | dialog and bottom-sheet scrim | overlay |

Colour is never the only sign. IN and OUT are also written (`IN`/`OUT`, `जमा`/`खर्च`), amounts show `+` or `−`, and warnings/errors include clear words and an icon.

## 3. Fonts, copy and sizes
Font: **Mukta** (400, 600, 700), stored locally inside the app, then `sans-serif`.

| Token | Use | Size |
|---|---|---|
| `--text-amount` | Balance and typed amount | 32 px bold (`tabular-nums`) |
| `--text-title` | Screen title | 20 px semi-bold |
| `--text-section` | Section heading | 16 px semi-bold |
| `--text-body` | Normal text | 16 px regular |
| `--text-small` | Small text, time, metadata | 14 px regular |

**Short, clear copy:** Headings, buttons, and helper text stay short, specific, and task-focused in both Marathi and English (no marketing filler). Keep essential safety notes (forgotten password warning, backup check reminder, delete confirmation). Let text wrap naturally for long Marathi words and large text sizes without clipping or oversized empty boxes.

## 4. Spacing, alignment, cards and radii
- **Spacing tokens:** `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 24px`, `--space-6: 32px`.
  - Related text (label + value, title + metadata): 4–8 px.
  - Inside components and list rows: 12–16 px.
  - Between separate sections: 24–32 px.
  - Screen side padding: 16 px (`padding-inline: var(--space-4)`).
- **Radius and shadow tokens:** `--radius-sm: 8px` (buttons, keys, inputs, toast), `--radius-md: 12px` (cards, sheets, dialogs, update banner), `--shadow-none: none`, `--shadow-card: 0 1px 2px rgba(9, 9, 11, 0.06)`, `--shadow-sheet: 0 -4px 16px rgba(9, 9, 11, 0.14)` (bottom-anchored sheets/toasts), `--shadow-overlay: 0 6px 20px rgba(9, 9, 11, 0.16)` (centered dialogs and top update banner).
- **Cards vs flat sections:** Avoid unnecessary or nested rounded cards. Use cards only for distinct grouped items (`SummaryCard`, `AmountBox`, report summary table, dialogs, bottom sheets). Entry lists, restore preview inside the sheet, Settings sections, callout strips, and Help steps use flat sections with thin `--color-divider` lines and whitespace.
- **Text alignment (RTL-ready):** Use logical CSS properties (`text-align: start/end`, `margin-inline`, `padding-inline`, `inset-inline`), never hard-coded `left`/`right`.
  - Leading edge (`start`): top bar title, headings, form labels, row text, help steps.
  - Trailing edge (`end`): amounts in rows, totals, calculator display (`tabular-nums`).
  - Centered: only `EmptyState`, short `ConfirmDialog` messages, and standalone logo/splash.
- **Touch targets and layout:** Every tap target is at least `48×48 px`. Bottom buttons respect `env(safe-area-inset-bottom)` without double-applying insets. Avoid horizontal overflow at `360 px` and large text sizes. On wide screens, keep the app in a centred column of `480 px`.

## 5. Screens

### Home
```
[<]  [logo] Money Diary           [settings] [?]
[ reminder: take a backup (only when needed)    ]
+-----------------------------------------------+
| Total balance                        ₹12,500  |
|   Cash ₹8,000            Online ₹4,500        |
| --------------------------------------------- |
| Today's balance                       ₹1,200  |
|   Cash ₹700              Online ₹500          |
+-----------------------------------------------+
[               View Report                     ]
31 Dec 2026 · 3 entries      Out ₹300  In ₹1,500
10:15   Cash     milk sale              +₹500
11:40   Online                        +₹1,000
12:05   Cash     tea                    −₹300
                 (scrolls)
[        OUT         ] [         IN          ]
```

### Entry (IN is green, OUT is red)
```
[<]  IN  ₹250
+-----------------------------------------------+
|                               200 + 50        |
|                                   ₹250        |
+-----------------------------------------------+
[   Cash (selected)   |        Online          ]
[ Note (optional)                              ]
[ Date and time: Now                    change ]
[                    Save                      ]
  C      ⌫      %      ÷
  7      8      9      ×
  4      5      6      -
  1      2      3      +
  .      0      00     =
  M+     M-     MR
```
When the note box is open, the phone keyboard shows and the keypad hides.

### Edit
Same as Entry, filled with the old values, plus a "Delete" button. Delete opens a confirm box.

### Report
Filter buttons (Today, Week, Month, Custom), then a table of In, Out and Balance for Cash, Online and Total, then the entry list, then "Download PDF" and "Download CSV".

### Settings
Language, **"Install app"** (PWA — opens install prompt on Android Chrome, shows short steps on iPhone/other browsers, or shows "Installed" when already installed), last backup date, "Backup Now", "Restore", "Restore safety copy" (only if one exists).

### Help
Short steps with small pictures: add, edit, report, backup, install.

## 6. Components and UI quality rules
Shared components: `TopBar`, `SummaryCard`, `EntryRow`, `BigButton`, `ModeSwitch`, `AmountBox`, `Keypad`, `BottomSheet`, `ConfirmDialog`, `Toast`, `EmptyState`, `ReminderStrip`, `Icon`, `Logo`.

- **Icons (`Icon.tsx`):** One original SVG line-icon set (no extra icon library). `24×24` viewBox, `2 px` stroke, rounded caps and joins, `fill="none"` (filled variant only when needed for selected state). Default `24 px`, inline `20 px`. Decorative icons use `aria-hidden="true"`; icon-only buttons carry localized `aria-label` and `48×48 px` tap area.
- **Logo and illustrations (`Logo.tsx`, `public/`):** Original SVGs with explicit `width`/`height` so layout never jumps, never stretched (`object-fit: contain`).
  - Logo mark: `1:1` (`32×32 px` in `TopBar`).
  - `EmptyState` illustration: `4:3` (rendered `180×135 px`, `max-width: 100%`).
  - Help step illustrations: `4:3` (rendered `96×72 px`).
- **Keyboard-aware layouts:** Use `100dvh` (with `100vh` fallback). Apply safe-area insets once. Scroll focused fields into view so `Save` / confirm actions stay reachable above the phone keyboard (never hidden behind a fixed footer). Keep logical focus order, `Escape` to close sheets/dialogs, appropriate `type`/`inputmode` attributes (`inputmode="none"` where the custom keypad owns input). Check note entry, date inputs, and backup password fields on small screens.
- **Interaction feedback:** Every control shows immediate `:active` (pressed), `:focus-visible` (visible `2 px` outline with `2 px` offset), selected, and `disabled` states. Show real pending states during IndexedDB writes, backup lock/unlock (PBKDF2 600,000 rounds), restore, CSV, and PDF export, and block double taps while pending. Show success toasts only after real completion; never clear user input on failure. Use `120–200 ms` transitions and respect `@media (prefers-reduced-motion: reduce)`. Announce errors with `role="alert"` and status/toasts with `role="status"` / `aria-live="polite"`.
- **Realistic fixtures and demo data:** Any preview or test fixture data stays separate from user IndexedDB data. Use realistic Marathi and English notes (`दूध विक्री`, `चहा`, `Milk sale`, `Tea`), Indian amounts (`₹500`, `₹1,250.50`, `₹1,23,456.50`), and dates. Test edge cases: 200-char notes, empty notes, negative balances, and `₹99,99,99,999.99`. Always use real `EmptyState`, loading, and error states instead of fake records.

## 7. Words in both languages
| Key | English | मराठी |
|---|---|---|
| appName | Money Diary | मनी डायरी |
| totalBalance | Total balance | एकूण शिल्लक |
| todayBalance | Today's balance | आजची शिल्लक |
| cash | Cash | रोख |
| online | Online | ऑनलाइन |
| viewReport | View report | अहवाल पहा |
| entries | entries | नोंदी |
| in | IN | जमा |
| out | OUT | खर्च |
| totalIn | Total In | एकूण जमा |
| totalOut | Total Out | एकूण खर्च |
| addFirst | Add your first entry | तुमची पहिली नोंद करा |
| note | Note (optional) | टीप (ऐच्छिक) |
| dateTime | Date and time | तारीख आणि वेळ |
| now | Now | आत्ता |
| save | Save | जतन करा |
| delete | Delete | काढून टाका |
| confirmDelete | Delete this entry? | ही नोंद काढून टाकायची? |
| cancel | Cancel | रद्द करा |
| divideZero | Cannot divide by zero | शून्याने भागता येत नाही |
| report | Report | अहवाल |
| today | Today | आज |
| week | Week | आठवडा |
| month | Month | महिना |
| custom | Choose dates | तारखा निवडा |
| balance | Balance | शिल्लक |
| pdf | Download PDF | PDF डाउनलोड करा |
| csv | Download CSV | CSV डाउनलोड करा |
| settings | Settings | सेटिंग्ज |
| language | Language | भाषा |
| help | Help | मदत |
| backupNow | Backup now | आत्ता बॅकअप घ्या |
| share | Share | शेअर करा |
| download | Download | डाउनलोड करा |
| lastBackup | Last backup | शेवटचा बॅकअप |
| never | Never | अजून नाही |
| backupReminder | Backup is over 7 days old | बॅकअपला 7 दिवसांपेक्षा जास्त झाले |
| password | Password (optional) | पासवर्ड (ऐच्छिक) |
| passwordWarn | A forgotten password cannot be recovered | पासवर्ड विसरल्यास तो परत मिळवता येत नाही |
| restore | Restore | बॅकअप परत आणा |
| merge | Merge (skip duplicates) | एकत्र करा (दुबार नोंदी वगळा) |
| replaceAll | Replace all | सर्व बदला |
| safetyCopy | Restore safety copy | सुरक्षा प्रत परत आणा |
| badFile | Invalid backup file | बॅकअप फाइल योग्य नाही |
| updateApp | Please update the app | कृपया अ‍ॅप अपडेट करा |
| installSectionTitle | Phone app | फोन अ‍ॅप |
| installApp | Install app | अ‍ॅप इन्स्टॉल करा |
| appInstalled | Installed on this device | या फोनवर इन्स्टॉल आहे |
| installIosHint | On iPhone: tap Share, then Add to Home Screen | iPhone वर: शेअर दाबा, नंतर Add to Home Screen निवडा |
| installMenuHint | Open browser menu and tap Install app | ब्राउझर मेनू उघडा आणि Install app निवडा |
| localStorageNote | Data stays on this phone. Use Backup to move to another device. | डेटा याच फोनवर राहतो. दुसऱ्या फोनवर नेण्यासाठी बॅकअप घ्या. |

More keys are added while building, always in both languages.
