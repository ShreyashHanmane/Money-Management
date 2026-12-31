# Design

## 1. Idea
An account book written in blue ink, with a brass coin. Clean, big and easy to read. Under each total there is a thin double line, like in a hand-written cash book. This is the app's own style.

**Logo:** an open cash drawer with one round coin above it, brass on ink blue.
**Pictures:** our own simple SVG drawings. Empty state: an open notebook, a pen and coins. Icons: our own simple line icons.

## 2. Colours
| Name | Value | Use |
|---|---|---|
| Ink | `#1F2A5C` | top bar, main buttons |
| Brass | `#E3A62F` | logo, reminder strip (with dark text) |
| In green | `#17703A` | IN button, In totals |
| Out red | `#B3261E` | OUT button, Out totals |
| Page | `#F4F6FB` | background |
| Card | `#FFFFFF` | cards, lists |
| Text | `#171C2B` | main text |
| Soft text | `#525B70` | time, labels |

Colour is never the only sign. IN and OUT are also written, and amounts show `+` or `−`.

## 3. Fonts and sizes
Font: **Mukta** (400, 600, 700), then `sans-serif`.

| Use | Size |
|---|---|
| Balance and typed amount | 32 px bold |
| Screen title | 20 px semi-bold |
| Normal text | 16 px |
| Small text | 14 px |

## 4. Spacing
- Steps: 4, 8, 12, 16, 24, 32 px. Screen side padding: 16 px.
- Corners: 12 px for cards, 8 px for buttons and keys.
- Touch targets: at least 48 px.
- Bottom buttons stay above the phone's gesture bar.
- On a wide screen, the app stays in a centre column of 480 px.

## 5. Screens

### Home
```
[<]  [logo] Galla                 [settings] [?]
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
Language, last backup date, "Backup Now", "Restore", "Restore safety copy" (only if one exists).

### Help
Short steps with small pictures: add, edit, report, backup, install.

## 6. Components
TopBar, SummaryCard, EntryRow, BigButton, ModeSwitch, AmountBox, Keypad, BottomSheet, ConfirmDialog, Toast, EmptyState, ReminderStrip.

## 7. Words in both languages
| Key | English | मराठी |
|---|---|---|
| appName | Galla | गल्ला |
| totalBalance | Total balance | एकूण शिल्लक |
| todayBalance | Today's balance | आजची शिल्लक |
| cash | Cash | रोख |
| online | Online | ऑनलाइन |
| viewReport | View Report | अहवाल पहा |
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
| backupNow | Backup Now | आत्ता बॅकअप घ्या |
| share | Share | शेअर करा |
| download | Download | डाउनलोड करा |
| lastBackup | Last backup | शेवटचा बॅकअप |
| never | Never | अजून नाही |
| backupReminder | Your backup is more than 7 days old | शेवटच्या बॅकअपला ७ दिवसांपेक्षा जास्त झाले आहेत |
| password | Password (optional) | पासवर्ड (ऐच्छिक) |
| passwordWarn | A forgotten password cannot be recovered | पासवर्ड विसरल्यास तो परत मिळवता येत नाही |
| restore | Restore | बॅकअप परत आणा |
| merge | Merge (skip duplicates) | एकत्र करा (दुबार नोंदी वगळा) |
| replaceAll | Replace all | सर्व बदला |
| safetyCopy | Restore safety copy | सुरक्षा प्रत परत आणा |
| badFile | This is not a valid backup file | ही योग्य बॅकअप फाइल नाही |
| updateApp | Please update the app | कृपया अ‍ॅप अपडेट करा |

More keys are added while building, always in both languages.
