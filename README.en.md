# Rhythm — My Subscriptions

**Rhythm is a free, open-source app for tracking subscriptions and recurring bills.** Start without an account or bank connection. Optional Telegram sign-in lets you transfer records between devices.

Check what’s left to pay this month, record the actual charge and export calendar reminders. The optional Rhythm skill is free to download. Access to ChatGPT and Codex depends on your plan and settings. The web app supports English and Russian.

[**Open the free app**](https://rhythm-payments.chundaev.chatgpt.site/) · [**Install the skill**](SKILL-INSTALL.md#english) · [Skill ZIP](https://raw.githubusercontent.com/Chundaev/rhythm-payments/skill-v1.1.0/downloads/rhythm-payments.zip) · [Русская версия](README.md) · [MIT](LICENSE) · [Release history](CHANGELOG.md)

![Sample bills in Rhythm. Record an actual charge, check the balance and compare two rates](media/rhythm-en.gif)

**Start with the browser demo.** Open an upcoming payment, enter a different amount and check your remaining balance. To compare plans in chat, try the [skill or standalone prompt](SKILL-INSTALL.md#english). [Share feedback](https://github.com/Chundaev/rhythm-payments/issues/new?template=feedback.md).

## Try a forecast without sharing personal data

> Today is January 1, 2027. Payday is January 15. Keep internet at 850 RUB monthly from January 15. A movie trial renews at 399 RUB every 28 days from January 5. What is due before payday? What would I save in 2027 by switching to 199 RUB every 28 days from the first charge? Leave my plan unchanged.

Internet falls on payday itself. The amount due before payday drops from 399 to 199 RUB. Over 2027 there are 13 movie charges. The annual plan costs 12 × 850 + 13 × 399 = 15,387 RUB. Savings of 13 × (399 − 199) = 2,600 RUB bring that down to 12,787 RUB. [Run this example](plugins/rhythm/skills/rhythm-payments/references/usage.md#audit-and-compare) · [Tests](skill.test.js)

## What the skill does

- Draft a schedule from text or a cropped screenshot in a vision-enabled chat. Review dates, prices and possible duplicates before saving.
- Flag trial conversions and potential overlap. Protect essentials and compare scenarios without editing history. Each currency stays separate. Paid and skipped bills are excluded from future savings.
- Continue with the latest JSON file in a private project or attach it again. A client with a persistent private folder can keep versioned snapshots. Browser transfers are manual. Restore replaces the full list.

[Installation and examples](SKILL-INSTALL.md#english) · [Read the skill](plugins/rhythm/skills/rhythm-payments/SKILL.md) · [Contribute](CONTRIBUTING.md)

![Monthly dashboard with sample data](overview.en.png)

## Try it

[Download the desktop ZIP](https://raw.githubusercontent.com/Chundaev/rhythm-payments/main/downloads/Rhythm.zip), extract it and open Rhythm.html in your browser. You can also host the [PWA build](https://raw.githubusercontent.com/Chundaev/rhythm-payments/main/downloads/rhythm-pwa.zip) or build from source. The first screen contains sample data. Select a bill, enter the amount actually charged and choose **Mark as paid** to mark it paid. Use **Add** to create your first personal entry and replace the demo. Choose a currency beside the amount. **More options** contains the account label, end date, trial and notes.

## Appearance

Rhythm uses your device’s light or dark theme on first launch. Open Settings to choose a theme manually. The browser remembers that choice. On mobile, tabs float at the bottom and payment details open in a sheet. Transitions respect your reduced motion preference.

## Choose a logo

Tap the pencil icon next to a payment name to search 56 built-in choices in Russian or English. Select a service, a generic icon, the first letter or Auto. Manual choices survive renaming. Logos work offline and only a short identifier is added to your JSON backup. Older backups default to Auto. [Sources and brand rights](logos/README.md).

## What the totals mean

- The dashboard shows the remaining balance for the selected month and currency. An elapsed due date never marks a payment as paid. Skipped charges are excluded.
- For a planned 500 bill paid at 470 and another 800 still due, the monthly total is 470 + 800 = 1,270. The remaining balance is 800. Early payments count toward their scheduled month.
- A monthly schedule anchored to January 31 falls on the last day of February, then March 31. Four weeks means exactly 28 days. The end date is inclusive.
- Changes to a recurring price affect unconfirmed dates. Confirmed amounts stay in the history. To change the cadence after a payment, end the original schedule and add another.
- A trial starts billing on the first date you provide. Ending a schedule in Rhythm does not cancel the underlying service.
- Export upcoming charges as a 12-month ICS snapshot. Import into a separate calendar and replace it when the schedule changes. Alerts at 06:00 UTC depend on calendar support.

## Build and test

Use Node.js 24+ and npm. Use Python 3.9+ for the skill tests and the example static server.

```sh
npm ci
npm test
npm run build
python3 -m http.server 3000 --directory dist
```

Open http://localhost:3000. Serve the contents of dist on a dedicated HTTPS origin for PWA installation. A service worker caches the application shell for offline use.

## Privacy and support

**[Telegram sign-in and sync](https://rhythm-payments.chundaev.chatgpt.site/telegram#account)** are available on the hosted web app. Choose **Sign in** in the top right, then **Sign in with Telegram**. After sign-in, select **Account** in the same place. Sign-in alone never uploads records. Allow sync separately in each session. Upload on the first device, then download on the second. Confirm the record count before replacing a list. Transfers are manual and replace the entire list.

Rhythm stores a single encrypted copy up to 1 MB per account. The server holds the decryption key. Telegram does not receive payment records. Sign-out keeps local data. [Sync and deletion guide](TELEGRAM.md#english). The offline HTML and static PWA builds work locally without sign-in.

Browser storage belongs to one profile and origin. Clearing site data can remove all records. Local file storage varies by browser. Export a JSON backup from settings before moving devices or switching origins. Restore replaces existing data after confirmation. JSON and ICS files are unencrypted. Keep them private.

See [Contributing](CONTRIBUTING.md) to report bugs or propose changes. Original code is [MIT licensed](LICENSE). See [third-party notices](THIRD-PARTY.txt) for Manrope, Lucide and Simple Icons. Brand marks belong to their owners.
