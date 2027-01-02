# Using the Rhythm helper

The examples use paths relative to this skill. Resolve the script to an absolute path when running from another directory. Requires Python 3.9+ with only the standard library. Choose new filenames and pass arguments separately, not as shell fragments from user text.

## Reports

```sh
python3 scripts/rhythm.py --input current.json --from 2027-01-01 --to 2027-01-31 --as-of 2027-01-10
```

All dates are ISO YYYY-MM-DD. Both endpoints are included. Choose at most 366 days at a time. Use the actual reference date for --as-of. JSON output contains only selected charges, IDs and per-currency totals. Amounts in reports are decimal strings in major units. Overdue is a subset of remaining and only covers the requested dates. Logs use scheduled dates even when paid early. Use --list to list IDs, names, prices and schedules with no date restrictions. Leave out --from, --to and --as-of for --list.

## Create or edit

Write a JSON array of actions into a temporary file. Amounts in actions are strings in major currency units, using a decimal point or comma. Never use a thousands separator.

```json
[
  {"action":"add","name":"Home internet","amount":"850","currency":"RUB","start":"2027-01-31","unit":"month","step":1,"cat":"Дом и связь"},
  {"action":"add","name":"Storage","amount":"12.50","currency":"USD","start":"2027-02-01","unit":"day","step":28,"trial":true}
]
```

```sh
python3 scripts/rhythm.py --new --actions changes.json --output plan.json
```

Use --new only for an explicitly new plan. For an existing backup use --input instead, including all unrelated records. A successful edit validates the full output before writing a new file. Reopen it with --input and run a report for the affected dates.

```sh
python3 scripts/rhythm.py --input plan.json --list
python3 scripts/rhythm.py --input plan.json --actions updates.json --output updated.json
```

Actions for existing records (replace example IDs with actual IDs from --list):

```json
[
  {"action":"paid","id":"abc","date":"2027-01-31","amount":"830.50"},
  {"action":"skip","id":"abc","date":"2027-02-28"},
  {"action":"undo","id":"abc","date":"2027-02-28"},
  {"action":"end","id":"abc","end":"2027-05-31"}
]
```

A paid action without an amount uses the scheduled amount. Undo removes one mark. To correct an existing paid or skipped mark use undo then the new action. End is inclusive. To cancel one upcoming charge use skip. Never delete an entire history to stop future bills.

## Record details

- Unit is month, day or once. Step is a positive integer from 1 to 365. Quarterly = month 3, yearly = month 12, weekly = day 7. A one-off uses once 1.
- Currency codes: RUB, USD, EUR, KZT, AED, GBP, TRY, BYN, GEL, AMD, KGS, UZS, UAH. Do not guess exchange rates or map unsupported currencies.
- Optional add fields: cat, end, trial, remind, account, note. Default category is Другое. Russian category keys in all locales: Развлечения (entertainment), Сервисы (services), Дом и связь (home & mobile), Работа (work), Здоровье (health), Другое (other). Reminder lead days can be 0, 1, 2, 3, 7, 14 or 30. A reminder setting alone does not deliver notifications.
- If a same-name entry in the same currency is intentional, include "allowDuplicate": true after confirming. The helper does not overwrite existing output files.
- If no runtime is available, count recurring dates from the first scheduled date, clip to the last day of shorter months, then restore the original day. Total by currency using integer hundredths. Example: two charges of 850 RUB, one actually paid at 830.50 RUB and one due, give 830.50 + 850.00 = 1680.50 RUB.

## Drafts from text or an image

Use the add action format above. The host reads the image. Only pass the extracted rows to Python. Substitute --new for --input plan.json for an explicitly new plan.

```sh
python3 scripts/rhythm.py --input plan.json --preview --actions changes.json --as-of 2027-01-01
```

This validates the draft without writing it. checkMatches ignores case, spaces and punctuation. It also checks earlier draft rows. Resolve uncertain matches and get approval for image data before using the edit command. A receipt dated January 10 with no renewal date is insufficient for a new recurring schedule.

## Audit and compare

Run the fictional demo from the skill folder.

```sh
python3 scripts/rhythm.py --input examples/plan.json --audit --as-of 2027-01-01 --payday 2027-01-15 --scenario examples/scenario.json
```

The movie trial renews on January 5 for 399 RUB every 28 days. Internet is due on payday and excluded from the pre-payday figure. The lower movie price changes the cash needed before payday from 399 to 199 RUB. Over 2027 there are 13 charges. The saving is 13 × (399 − 199) = 2,600 RUB. Baseline 12 × 850 + 13 × 399 = 15,387 RUB. Projected 15,387 − 2,600 = 12,787 RUB.

Use --audit alone with --as-of for a baseline. The window begins on that date and ends the day before its anniversary, through February 28 for a February 29 start. Only unmarked dates count. The optional --payday is exclusive. For an itemized list run a report ending one day earlier. When payday is today the pre-payday balance is zero. Show any overdue amounts in a separate report.

The optional scenario JSON has three arrays. All amounts use major units as strings.

- keep holds protected IDs.
- changes takes at most one reduction per unprotected ID. Match its currency and cadence. Set effective to the first day the new amount applies and amount to "0" to model stopping. Confirm cancellation deadlines with the provider.
- add takes add actions starting inside the window. To model changing cadence, stop the old schedule hypothetically and add the replacement at its actual price and start. For an intentional name collision confirm and use allowDuplicate. Never pass scenario actions to an edit command.

Baseline − reductions + additions = projected. Compare each currency separately. Items show annual cost at the original rate for existing records and added cost for hypothetical records. Category matches only flag candidates for review.

## Continue across sessions

In ChatGPT, use the latest accessible file in the user's private project or current conversation. If a new copy is created, tell the user which version to keep in the project or attach next time. For a file-capable client with an existing user-approved private persistent folder outside Git, use the following instead. Files contain plaintext financial data. Use a separate folder per plan and avoid shared folders.

```sh
python3 scripts/rhythm.py --vault /private/plan --actions changes.json --revision 0
python3 scripts/rhythm.py --vault /private/plan --list
python3 scripts/rhythm.py --vault /private/plan --audit --as-of 2027-01-01
python3 scripts/rhythm.py --vault /private/plan --actions updates.json --revision 1
```

Revision 0 is only for a new plan. To seed an empty folder with an existing backup, validate it with --input and --list, then copy it once as rhythm-000001.json without overwriting anything. Read back with --vault and --list. A vault result wraps the usual response in revision and result. Use the exact revision reviewed before edits. If it changed, reload and reconcile before retrying. Never fall back to an older copy silently. Each successful edit writes a fresh full snapshot with the next six-digit number. Earlier versions remain in that folder. There is no cloud sync or encryption by the helper.
