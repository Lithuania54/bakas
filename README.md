<p align="center">
  <img src="docs/icon.png" width="96" alt="Bakas app icon" />
</p>

<h1 align="center">bakas.</h1>
<p align="center"><b>Pilk pigiau, važiuok toliau.</b><br/>Fill up cheaper, drive further.</p>

Bakas is a mobile app for Lithuanian drivers. It shows today's fuel prices at every station in Lithuania on a map and recalculates them with **your own discount cards** (VIADA, Circle K, Neste, Baltic Petroleum, Maxima AČIŪ and more), so you see the price you will actually pay and the one station worth driving to.

![Bakas screens](docs/screenshots/overview.jpg)

## What was built

- **Price map.** Every station with its price pin and logo. The best station for you is shown at the bottom with one tap to navigate.
- **Your price, not the board price.** Pick your loyalty cards once. Bakas applies the best discount for each station, day of the week, holiday and local promotion. Discounts never stack, the biggest one wins.
- **List, search and station pages.** Cheapest and nearest lists, offline search by city or street, a station page with all fuels, a price history chart and how the price compares to the rest of Lithuania.
- **Accounts.** Email, Google and Apple sign in, or continue as a guest. Signed in users keep their cards, favourites and alerts.
- **Price alerts.** "Tell me when this station drops to 1,75 €". The server checks after every price update and sends a push notification.
- **Home screen widgets** for iOS and Android with the cheapest price near you.
- **Comments.** Short reviews per station with likes, dislikes, report and block.
- **Server.** Prices are imported automatically every 15 minutes on working days and stored with full history.

| Map | Station | Cheapest list | My cards | Sign in |
| --- | --- | --- | --- | --- |
| <img src="docs/screenshots/map.jpg" width="160"/> | <img src="docs/screenshots/station.jpg" width="160"/> | <img src="docs/screenshots/list.jpg" width="160"/> | <img src="docs/screenshots/cards.jpg" width="160"/> | <img src="docs/screenshots/sign-in.jpg" width="160"/> |

## Tech stack

| Part | Technology |
| --- | --- |
| Mobile app | [Expo](https://expo.dev) SDK 57, React Native 0.86, TypeScript, Expo Router |
| Map | MapLibre GL with free [OpenFreeMap](https://openfreemap.org) tiles |
| Backend | [Supabase](https://supabase.com): Postgres with row level security, Auth, Edge Functions, `pg_cron` |
| Price import | Supabase Edge Function `ingest-prices` (Deno), runs on a schedule |
| Discount engine | One TypeScript module shared by the app and the server, with unit tests |
| Push and widgets | Expo Notifications, `expo-widgets` (iOS), `react-native-android-widget` (Android) |
| Font and design | Archivo (condensed weights), dark and light themes |

Price data comes from the daily fuel price feed published for Lithuanian stations (see `.env.example`).

## Project structure

```
app/                     the Expo app (iOS, Android, web preview)
  src/app/               screens
  src/components/        map, sheets, comments, UI kit
  src/state/app.tsx      data, account, cards, location, favourites, alerts
  src/widgets/           home screen widgets
supabase/
  migrations/            database schema, discount rules, schedule
  functions/             ingest-prices + shared pricing engine and tests
prototype/               the clickable HTML design prototype
scripts/                 data, logo and icon helpers
PLAN.md                  research and product plan
DISCOUNTS.md             discount card research
LAUNCH.md                how to publish to the App Store and Google Play
TESTING.md               a usability test kit for real drivers
```

## Run it on your computer

**You need:** [Node.js](https://nodejs.org) 20 or newer and [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.

**1. Get the code and install**

```bash
git clone https://github.com/Lithuania54/bakas.git
cd bakas/app
npm install
```

**2. Start the local backend** (from the repo root, first start downloads Docker images and takes a few minutes)

```bash
cd ..
npx supabase start
```

When it finishes it prints an API URL (`http://127.0.0.1:58321`) and a publishable key.

**3. Configure**

- Copy `app/.env.example` to `app/.env.local` and paste the API URL and publishable key.
- Copy `supabase/functions/.env.example` to `supabase/functions/.env`, add the price API token and any long random `CRON_SECRET`.
- Restart the backend so the function picks up the secrets: `npx supabase stop` then `npx supabase start`.

**4. Load today's prices**

```bash
curl -X POST http://127.0.0.1:58321/functions/v1/ingest-prices -H "x-cron-secret: YOUR_CRON_SECRET"
```

You should see about 760 stations imported.

**5. Open the app**

```bash
cd app
npx expo start --web
```

Open http://localhost:8081. On a desktop browser the app is shown inside a phone frame; add `?full` to the address to see it full width.

**On a real phone:** the map, accounts and comments work in a development build. Widgets, push alerts, Apple sign in and location need one too. See [LAUNCH.md](LAUNCH.md), section 3.

## Checks

```bash
cd app
npm test            # discount engine unit tests
npx tsc --noEmit    # type check
npx expo lint       # lint
```
