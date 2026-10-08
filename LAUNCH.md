# Bakas launch guide

From this folder to the App Store and Google Play. Everything runs from Windows; EAS builds iOS in the cloud, so no Mac is needed.

Commands assume PowerShell or Git Bash in `fuel-app-lt` (Supabase) or `fuel-app-lt/app` (Expo).

## 0. Decisions only you can make

| Topic | Status | Notes |
| --- | --- | --- |
| Price source attribution | **Open** | You asked to hide LEA from the UI. LEA's terms ask for attribution, and Apple / Google reviewers sometimes ask where data comes from. Lowest risk: a single line in the store description and in Apie (about), nothing on the main screens. Your call. |
| API token | **Open** | The app uses the token from LEA's public website. It can be rotated at any moment, which would stop new prices (the app keeps showing the last ones). Keep `scripts/fetch-lea.mjs` and the yearly Excel import as a fallback. |
| Brand logos | **Open** | Logos are trademarks of the fuel networks. Showing them to identify a station is usually fine (nominative use), but never style them as an endorsement. If a network complains, switch to the initials tile, which already exists in code. |
| Comments moderation | Ready | Report, auto hide after 3 reports, block user, 5 per hour rate limit, delete own. You still need someone to read reports within 24 h (Apple 1.2, EU DSA). |
| Privacy policy URL | **Needed** | Both stores require one. Must cover: email, name, comments, saved cards, push token, location used only on the device. |
| Domain | Optional | `bakas.lt` for the privacy page and the Apple / Google auth redirect page. |

## 1. Supabase cloud project

1. Create a project at supabase.com (region: Frankfurt `eu-central-1`, closest to Lithuania). Save the database password.
2. Link and push the schema:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <project-ref>
```

```bash
npx supabase db push
```

3. Enable the extensions the cron migration needs (Dashboard > Database > Extensions): `pg_cron`, `pg_net`. Vault is on by default. If `db push` failed on the cron migration, enable them and push again.
4. Function secrets:

```bash
npx supabase secrets set LEA_TOKEN=<token> CRON_SECRET=<long random string>
```

   Optional: `EXPO_ACCESS_TOKEN` if you turn on "enhanced push security" in Expo.
5. Deploy the price importer:

```bash
npx supabase functions deploy ingest-prices --no-verify-jwt
```

6. Tell the database how to call it (SQL editor, run once):

```sql
select vault.create_secret('https://<project-ref>.supabase.co/functions/v1', 'bakas_functions_url');
select vault.create_secret('<same CRON_SECRET as above>', 'bakas_cron_secret');
select public.trigger_ingest();
```

   After a few seconds `select * from ingest_runs order by id desc limit 1;` should show about 760 stations.
7. Auth settings (Dashboard > Authentication):
   - Site URL: your privacy / landing page, e.g. `https://bakas.lt`.
   - Redirect URLs: `bakas://auth-callback`.
   - Email: turn on "Confirm email". Set up a real SMTP sender (Resend, Postmark, Brevo); the built in one is limited to a few emails per hour.
   - Translate the email templates to Lithuanian.
8. Put the production keys in `app/.env.production` (not committed):

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

   For EAS cloud builds set the same two values as EAS environment variables (`npx eas-cli@latest env:create`) for the preview and production environments.

## 2. Sign in providers

**Apple** (required by Apple because Google sign in is offered)
1. Apple Developer > Identifiers: `lt.bakas.app` with "Sign in with Apple" enabled (EAS does this on first build because `usesAppleSignIn` is set).
2. Supabase > Auth > Providers > Apple: enable it, and in "Client IDs" add `lt.bakas.app`. Native sign in only needs the bundle ID; no Services ID or key is required unless you also want Apple sign in on the web.

**Google**
1. Google Cloud console > APIs & Services > Credentials: create an OAuth client of type "Web application".
2. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Supabase > Auth > Providers > Google: paste the client ID and secret.
4. OAuth consent screen: app name Bakas, support email, privacy policy URL; publish it (otherwise only test users can sign in).

## 3. Expo / EAS

1. Create an Expo account, then in `app/`:

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

   This writes `extra.eas.projectId` into the app config, which push alerts need.
2. Push credentials:
   - iOS: EAS creates the APNs key during the first build when you say yes.
   - Android: create a Firebase project, add the Android app `lt.bakas.app`, download `google-services.json` into `app/`, set `"googleServicesFile": "./google-services.json"` under `android` in `app.json`, and upload the FCM V1 service account key with `npx eas-cli@latest credentials`.
3. A development build for your own phone (needed for widgets, push, Apple sign in, location):

```bash
npx eas-cli@latest build --profile development --platform android
```

```bash
npx eas-cli@latest build --profile development --platform ios
```

   iOS asks you to register your iPhone first (`npx eas-cli@latest device:create`). Then run `npx expo start` on the PC and open the project in the installed app.
4. Testing on a phone against your local Supabase: in `app/.env.local` replace `127.0.0.1` with the PC's LAN IP (`ipconfig`), and allow port 58321 through Windows Firewall. Easier: point the dev build at the cloud project.
5. Builds for testers (no dev tools): `--profile preview`. Android gives you an APK link; iOS gives an ad hoc install for registered devices. For more than a handful of iPhones use TestFlight (step 5).

## 4. Before the first store build

- [ ] Run the driver test kit (TESTING.md) and fix what it finds.
- [x] App icon, Android adaptive layers, splash and favicon: the "b." mark, generated by `scripts/build-icons.py`. Swap in a designer's version any time by rerunning it with new art.
- [ ] Privacy policy page live; link it in Apie and both store listings.
- [ ] `version` in `app.json` to `1.0.0`.
- [ ] Check widgets on a real iPhone and Android phone (add, resize, update after the app opens).
- [ ] Check a price alert arrives (set one 1 ct above today's price, then trigger the importer).
- [ ] Delete account works from Profilis and removes comments, favourites and alerts.
- [ ] Test with location denied, with no internet (cached prices show), and in light mode.

## 5. Store submission

**Accounts:** Apple Developer Program (99 USD per year, individual or organisation; organisation needs a D-U-N-S number). Google Play Console (25 USD once). A new personal Play account must run a closed test with at least 12 testers for 14 days before production access.

**Build and submit:**

```bash
npx eas-cli@latest build --profile production --platform all
```

```bash
npx eas-cli@latest submit --platform ios
```

```bash
npx eas-cli@latest submit --platform android
```

**Listing (Lithuanian first, English second):**
- Name: Bakas. Subtitle: Pilk pigiau, važiuok toliau.
- Category: Navigation (iOS), Maps & Navigation (Play).
- Screenshots: 6.9" iPhone and a phone size for Play. Map with the answer card, station page, cards step, widget, alert.
- Age rating: user generated content is present (comments), so answer yes; the report and block features satisfy the questionnaire.
- App privacy (Apple) and Data safety (Play): email, name, user content, device ID (push token), approximate location not collected (it stays on the device). Not used for tracking.
- Review notes for Apple: give a demo account (create one in the cloud project) and explain that prices update on weekdays around 10:00.

## 6. After launch

- Watch `ingest_runs` daily for a week. If `error` fills up or `stations` drops, the token or the API changed.
- Comment reports: `select * from comments where hidden order by created_at desc;` until there is an admin screen.
- Backups: Supabase Pro (25 USD per month) adds daily backups; worth it once people rely on alerts.
- Price history grows about 2,000 rows per day; free tier is fine for years.
- Update discount rules when campaigns change (`discount_rules` table, `valid_until` column). The app picks them up on next refresh; no store update needed.
