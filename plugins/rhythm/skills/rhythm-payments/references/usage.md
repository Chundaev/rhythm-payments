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
