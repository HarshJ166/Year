# Year

One app for a year of better days: habits, a nightly journal, to-dos and spending. It runs on Android and in the browser, and keeps both in step.

It is a personal app. Sign-in and backup on the live server work only for its owner's Google account. Anyone else can use it without signing in, with everything kept on their own device, or run their own server (below).

## Download

| | |
|---|---|
| **Android app** | [Download Year.apk](https://github.com/HarshJ166/Year/releases/latest/download/Year.apk) (35 MB) or see [all releases](https://github.com/HarshJ166/Year/releases) |
| **Web app** | [year.work-harsh268.workers.dev](https://year.work-harsh268.workers.dev) |

To install on Android, open the link on the phone, download the APK, and allow installing from your browser when asked. From version 1.1.0, most updates arrive by themselves: the app downloads them when it opens and shows them the next time it starts. For the rest, install the new APK over the old one. Uninstalling first erases anything not backed up.

## Screens

<p>
  <img src="docs/screenshots/today.png" width="240" alt="Today, with the year in dots and today's habits">
  <img src="docs/screenshots/add-menu.png" width="240" alt="The add button's four options">
  <img src="docs/screenshots/habits.png" width="240" alt="Habits across the year">
</p>
<p>
  <img src="docs/screenshots/spending.png" width="240" alt="Spending by day">
  <img src="docs/screenshots/journal.png" width="240" alt="Tonight's journal entry">
  <img src="docs/screenshots/profile.png" width="240" alt="Profile and settings">
</p>

The names and amounts shown are made up.

## What it does

- **Habits:** daily, on chosen days, or a number of times a week. The year is a grid of dots. A missed day never resets anything, and days can be skipped.
- **Widget and reminders (Android):** tick habits from the home screen, with morning and night reminders.
- **Journal and notes:** a mood and a few lines each night. It saves as you type.
- **Spending:** budgets by category, what is safe to spend each day, refunds, transfers between your own accounts, and alerts at 80% and 100%. All in ₹.
- **Payment screenshots:** share one from a payment app, or upload it. The details are filled in for you to check, and nothing is saved until you press save. Repeats are flagged.
- **Fingerprint lock (Android):** off by default. Locks after a minute away and hides the app in the recent apps view.
- **Weekly note:** on Monday, a short AI reflection on the journal entries you chose to include. If an entry sounds like you may be in danger, it shows helplines instead.
- **Works offline:** everything is stored on the device first and syncs when it can. Export it all as one spreadsheet file at any time.

Not built yet: a wider layout for large screens.

## Privacy

- Synced data is stored in the owner's own Cloudflare account. It is not end-to-end encrypted.
- Screenshots are sent to Cloudflare Workers AI to be read. The app and its server do not store them.
- Journal entries go to Workers AI only when “Include in weekly note” is on for them.
- The Android app asks Expo's update service for a new version when it starts. No journal, habit or spending data is sent.
- No keys or passwords are in this repository.

## Run it

You need Node 24 or newer.

```bash
npm install
npm run web        # the app in a browser
npm test           # rules for habits, money, receipts and the lock
npm run check      # types and tests
npm run lint
```

The widget, reminders and lock need an Android build. With your own Expo account, change `owner`, `extra.eas.projectId`, `updates.url` and `android.package` in `app.json`, then:

```bash
npx eas-cli build -p android --profile phone
```

## Run your own server

The server is a Cloudflare Worker with a D1 database, and it also serves the web app.

1. `cd server && npm install`
2. Create a database with `npx wrangler d1 create year`.
3. In `server/wrangler.jsonc`, set your own `account_id`, `database_id` and `BASE_URL`. In `src/sync.ts`, set `SERVER` to the same address.
4. Create the tables with `npx wrangler d1 migrations apply year --remote`.
5. Create a Google OAuth web client with the redirect address `<BASE_URL>/api/auth/callback/google`.
6. Set the four secrets with `npx wrangler secret put <NAME>`:
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
   - `ALLOWED_EMAIL`, the one Google address that may sign in
   - `BETTER_AUTH_SECRET`, at least 32 random characters
7. Build the web app and publish both, from the main folder:

```bash
npx expo export -p web --output-dir dist
cd server && npm test && npx wrangler deploy
```

## Where things are

| Folder | What is in it |
|---|---|
| `src/app` | Screens (Expo Router) |
| `src/lib` | Rules for days, habits, money, receipts and the lock, with their tests |
| `src/ui`, `src/widget` | Shared parts, and the Android widget |
| `src/db.ts`, `src/sync.ts` | On-device storage, and sync |
| `server` | Sign-in, sync and screenshot reading |
| `docs/design` | The original designs |

Built with Expo, React Native, SQLite, Cloudflare Workers, D1, Workers AI and Better Auth.
