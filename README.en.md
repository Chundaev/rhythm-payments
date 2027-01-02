# Rhythm — My Subscriptions

[**Open Rhythm**](https://rhythm-payments.chundaev.chatgpt.site/) · [Русская версия](README.md)

Rhythm is an offline-first web app for tracking recurring bills and subscriptions. Switch between English and Russian in the header. No account, banking credentials or backend required.

![Monthly dashboard with sample data](overview.en.png)

## Skill for ChatGPT and Codex

[Install from GitHub or download a ZIP](SKILL-INSTALL.md#english) · [Read SKILL.md](plugins/rhythm/skills/rhythm-payments/SKILL.md)

Ask for a three-month forecast or an updated Rhythm JSON backup. Start from text or attach a backup you choose to share. Restoring replaces the current list. No MCP server or browser access required.

## Try it

[Download the desktop ZIP](https://raw.githubusercontent.com/Chundaev/rhythm-payments/main/downloads/Rhythm.zip), extract it and open Rhythm.html in your browser. You can also host the [PWA build](https://raw.githubusercontent.com/Chundaev/rhythm-payments/main/downloads/rhythm-pwa.zip) or build from source. The first screen contains sample data. Select a bill, enter the amount actually charged and choose **Mark as paid** to mark it paid. Use **Add** to create your first personal entry and replace the demo.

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

Use Node.js 22+ and npm. Use Python 3.9+ for the skill tests and the example static server.

```sh
npm ci
npm test
npm run build
python3 -m http.server 3000 --directory dist
```

Open http://localhost:3000. Serve the contents of dist on a dedicated HTTPS origin for PWA installation. A service worker caches the application shell for offline use.

## Privacy and support

Browser storage belongs to one profile and origin. Clearing site data can remove all records. Local file storage varies by browser. Export a JSON backup from settings before moving devices or switching origins. Restore replaces existing data after confirmation. JSON and ICS files are unencrypted. Keep them private.

See [Contributing](CONTRIBUTING.md) to report bugs or propose changes. Original code is [MIT licensed](LICENSE). See [third-party notices](THIRD-PARTY.txt) for Manrope, Lucide and Simple Icons. Brand marks belong to their owners.
