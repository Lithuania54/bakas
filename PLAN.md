# Bakas — Lithuanian fuel-price app: research, naming, design & build plan

_Researched 2026-10-07._

---

## 1. TL;DR

- **Use the LEA API as the data source, not one of the three repos.** The official LEA map (`degalukainos.ena.lt`) loads all prices as clean JSON from `api-degalukainos.ena.lt/api/v1/read/prices/latest`. Today that returned **764 stations and 2,081 price rows** (95, diesel, LPG) with coordinates, brand, address and logo. **93 stations had already updated their prices after 10:00.** That is the "as live as possible" data you're after.
- **Of your three links, World Monitor is the better reference.** Links 1 and 2 are the same project: worldmonitor.app is the hosted version of `koala73/worldmonitor`. I downloaded it and it runs. **Don't build your app on it**, though: it's an AGPL-licensed desktop "global intelligence" dashboard. Treat it as a design and architecture playground.
- **Recommended name:** **Bakas** ("fuel tank"). Alternatives are in §4. "Pilk Pigiau" is already taken by a competing site (`pilkpigiau.lt`).
- **Stack:** Expo (React Native) + MapLibre on the phone. Supabase (Postgres/PostGIS + cron) as the backend. A Cloudflare CDN in front, so only *your* server ever talks to LEA.
- **The prototype** in `prototype/` already shows the proposed design working on today's real LEA data.

---

## 2. Source comparison (the three links)

| | **worldmonitor.app** (site) | **koala73/worldmonitor** (repo) | **bilawalsidhu/gods-eye-view** |
|---|---|---|---|
| What it is | Hosted version of the repo | Real-time global intelligence dashboard: 2D map + 3D globe, ~460 feeds, markets, energy, conflicts | 3D photoreal globe (CesiumJS + Google 3D Tiles): planes, ships, satellites, CCTV, voice control |
| Stack | — | Vanilla TS + Vite, **deck.gl + MapLibre**, globe.gl, Tauri desktop, Vercel Edge, Upstash Redis | Vanilla JS + Vite, **CesiumJS**, Google Photorealistic 3D Tiles, OpenAI Realtime |
| License | — | **AGPL-3.0** (copyleft) | MIT |
| Size | — | ~8.3k commits, 88k★, 214 MB checkout, 1,648 npm packages | ~670 commits, 48k★ |
| Keys needed | — | None for the basics | Google/Cesium tokens (Google 3D Tiles is paid at scale), OpenAI key for voice |
| Fit for a "where's the cheapest fuel near me" phone app | ★★ | ★★ (best *reference*) | ★ |

**Why World Monitor wins as a reference:**
- **Similar data shape.** Its 2D layer (deck.gl + MapLibre) handles thousands of live geo-points, heatmaps and clusters, which is exactly the shape of fuel-station data. MapLibre is also what I recommend for your app, so lessons carry over.
- **UX patterns worth copying:**
  - freshness timestamps on every panel
  - ▲▼ delta indicators
  - "ticker" summary bars
  - layer toggles
  - zero-signup, data-on-first-paint
- **Architecture worth copying:** a 3-tier cache (edge → Redis → origin) and one server-side fetcher fanned out to many clients. It also has a `consumer-prices-core/` package and fuel panels (`src/components/FuelShortagePanel.ts`) worth reading.

**Why neither should be your app's base:**
- **Licensing.** AGPL-3.0 requires you to open-source any modified code you distribute *or serve over a network*. That makes it a poor base for a closed-source App Store or Play Store product. Read it, learn from it, but don't copy code into the app.
- **Wrong UX.** Both are desktop analyst tools. A driver needs one answer in under 3 seconds: *"Where should I fill up?"*
- **Wrong rendering.** Gods-eye-view's 3D photoreal globe is beautiful but expensive (Google tile billing, GPU-heavy) and adds nothing to a fuel price.

---

## 3. Data sources (better than any of the three)

### 3.1 Primary: the LEA JSON API ✅ verified today
```
GET https://api-degalukainos.ena.lt/api/v1/read/prices/latest
Authorization: Bearer <token>
→ { last_updated: "2026-10-07 11:30:53", data: [ { uuid, company_name, gas_station_name,
     municipality, address, latitude, longitude, fuel_types[], fuel_type, price,
     submitted_at, logo_url }, ... ] }
```
- **Fuel types:** `benzinas_95`, `dyzelinas`, `snd` (LPG).
- **Today's ranges:**
  - 95: 1.785–2.050 € (average 1.923)
  - Diesel: 2.089–2.350 € (average 2.218)
  - LPG: 0.730–0.959 €
- **Updates:** every station reports its 10:00 price on working days. *Some stations report more often, in real time.* The `submitted_at` field tells you which ones, so use it for the "gyvai" (live) badge.
- **⚠ The token is LEA's public website token, not an official API key.**
  - **Before launch, email LEA** to ask for permission, a key and rate limits. The contact on the map site is `kokybe@ena.lt`.
  - Agencies usually welcome apps that spread their data, and an official "LEA duomenys" partnership is also great marketing.
- **Attribution is mandatory:** cite **LEA** and the **company that runs each station**. The prototype already does this.
- **Gaps:**
  - No data on weekends or holidays. Show the last working day's prices with a clear banner.
  - Loyalty discounts aren't included.

### 3.2 Fallbacks
- **Excel file.** LEA publishes a yearly consolidated Excel file ("2026 m. degalų kainos", daily rows), linked from [ena.lt/dk-pr-pr-duomenys](https://www.ena.lt/dk-pr-pr-duomenys/). Good for **backfilling history** since April 2026.
- **PDF reports.** Daily and weekly PDF summaries are at `ena.lt/uploads/Degalu-kainos-pokyciai/…`, useful for national averages.

### 3.3 Enrichment (what makes your app more "live" and useful than LEA's own map)
| Source | What it adds |
|---|---|
| **Your own history DB** (snapshot every run) | Trend charts, "price dropped" alerts, "best day to fill" — LEA's map has no history at all. This is your moat; start collecting **now** (`scripts/fetch-lea.mjs`). |
| **Crowd reports** | "The price changed" button + photo of the price board → read by a vision model → verified by 2 users. Fills the gap between 10:00 updates. |
| **OpenStreetMap (Overpass, `amenity=fuel`)** | Opening hours, 24/7, car wash, shop, toilets, AdBlue, EV chargers — match to LEA stations by distance. |
| **Loyalty settings** | Users tick "I have a Circle K / Viada / Neste card" → the app subtracts known cents-off discounts. LEA explicitly excludes these, so nobody else shows them. |
| **Neighbour countries** ([fuel-prices.eu](https://www.fuel-prices.eu/lang/lt), PL/LV sources) | "Lenkijoje −0,25 €/l" for drivers near the Polish/Latvian border. |
| **Brent crude + EUR/USD** (ECB/EIA) | "Prices likely to rise/fall this week" hint. |

### 3.4 Competitors to beat
- **degalukainos.ena.lt** (official). Web only, no history, no alerts.
- **kurokainoszemelapis.lt.** Web, uses LEA data.
- **pilkpigiau.lt.** Web, "Pilk Pigiau — Degalų kainos".
- **I found no polished native iOS/Android app with LEA data.** That's your opening. Native wins on **widgets, push alerts, CarPlay/Android Auto and speed**.

---

## 4. Name ideas (Lithuanian, unique)

| Name | Meaning / why | Quick check (.lt DNS) |
|---|---|---|
| **Bakas** ⭐ | "Fuel tank". Short, slangy, everyone says *"pilnas bakas"*. Easy for foreigners. Tagline: *"Bakas — pilk pigiau, važiuok toliau."* | bakas.lt: no DNS record |
| **Dešimta** | "Ten o'clock". A nod to LEA's 10:00 updates. Tagline: *"Kainos nuo dešimtos."* | desimta.lt: no DNS record |
| **Žibalas** | Old word for kerosene. Retro, memorable, fun branding. | zibalas.lt: no DNS record |
| **Degalius** | Personified "degalai" (fuel). Friendly mascot potential. | degalius.lt: no DNS record |
| **Kuro radaras** | "Fuel radar". Very descriptive, good for app-store search. | kurradaras.lt: no DNS record |
| **Pylimas** | From *pilti* (to pour). Also a famous Vilnius street, a local wink. | not checked |
| Lašas | "Drop". Nice icon, but lasas.lt is taken. | taken |
| ~~Pilk / Pilk Pigiau~~ | Already a competing fuel site. | **taken** |

No DNS record doesn't mean the name is free. Before committing, check:
- **domreg.lt**
- the **Lithuanian trademark register (VPB)** and **EUIPO**
- the App Store and Play Store for the exact name

Use an LT title plus an EN subtitle in the stores for search, e.g. *"Bakas – degalų kainos / Fuel prices LT"*.

---

## 5. Design

### Principles
1. **One answer first.** On open, show the single best station near you, with its price, distance and euros saved. The map is secondary.
2. **The price is the hero.** Use big monospace numbers with a comma decimal (`1,819 €`, Lithuanian style). Never make users tap to see a price.
3. **Colour means cheap or dear, nothing else.** Green, amber and red tiers relative to all of Lithuania. Each tier is always paired with a rank number for colour-blind users.
4. **Honest freshness.** Every price shows its time; a blue **"gyvai"** dot marks stations that updated after 10:00. Show a weekend banner when data is from Friday.
5. **Thumb zone.** Controls go at the bottom: bottom sheet, segmented fuel switch, big "Vesti" (navigate) button.
6. **Zero signup.** Location permission is the only ask; login is only needed for alerts and sync.

### Unique features
- **Your price, not the cash price (core feature).** Users pick their discount cards (ViadaPLUS, VIADA Study, Circle K extra, NESTE, Mano RIMI, Maxima AČIŪ, BP, EMSI…). Every price on the map then becomes *cash − your best discount*, with day rules (Neste Wednesday, Circle K Fri–Sun) and station rules (VIADA's 35 local-promo stations, BP CASH PRICE+ exclusions). A card advisor shows which card would save you the most. Full research: [DISCOUNTS.md](DISCOUNTS.md).
- **"Verta" / true cost.** Ranks stations by the cost of filling 40 L plus the fuel burned driving there and back. A cheaper station 15 km away often isn't actually cheaper. *No competitor does this.*
- **Savings chip.** "−3,24 € pilant 40 l" turns abstract cents into real euros.
- **Home-screen widget.** Shows the cheapest station near home or work, plus a sparkline. This is the #1 reason to install a native app.
- **Price alerts.** "Tell me when 95 at my Viada drops below 1,80 €" or "LPG fell 3 ct nationally".
- **Lithuania percentile.** "Pigiau nei 99 % Lietuvos degalinių" on every station.
- **Trip mode.** Cheapest station along a Vilnius→Klaipėda route, not just near you.
- **CarPlay / Android Auto** (phase 3). A list of 3 cheapest stations with one-tap navigation.

### Visual system — "Gintaras" (amber)
- **Palette:**
  - Warm paper `#F6F4EF` (light) / asphalt `#0F1115` (dark)
  - Ink `#15171C`
  - **Amber `#F2A900`** for the brand: Baltic amber, and it reads as "fuel"
  - Tiers: green `#0E9F6E`, amber `#D9930B`, red `#D93F44`
  - Live blue `#2F6FEB`
- **Type:** Manrope for UI, JetBrains Mono for prices (tabular, so digits don't jump).
- **Icon:** an amber drop with a small smile curve (the "fill" moment). Simple enough to work at 16 px.
- **Map:** a muted light/dark vector basemap (OpenFreeMap or MapTiler) so price pills are the only colourful thing on screen.

### Screens
1. **Home.** Map with price pills, plus a peek sheet showing the best station.
2. **List.** Pull up the sheet: radius (5/10/25 km), sort (Verta/Kaina/Arti), ranked rows.
3. **Station.** All 3 fuels, percentile, update time, amenities, "Vesti", "Įspėti" (alert), report a price.
4. **Trends.** National and municipal averages over 7/30/90 days, plus "Savaitės pigiausios" (cheapest of the week).
5. **Alerts and settings.** Fuel type, tank size, consumption, loyalty cards, home/work.

`prototype/index.html` shows screens 1–3 working on today's real data.

---

## 6. Tech stack (as built, v0.8)

| Layer | Choice | Notes |
|---|---|---|
| Mobile app | **Expo SDK 57**, React Native 0.86, TypeScript, Expo Router (`app/src/app`), React Compiler | One codebase for iOS, Android and a web preview. EAS builds iOS in the cloud from Windows. |
| Map | **maplibre-gl 5** inside an Expo DOM component (`MapDom.tsx`), OpenFreeMap positron / dark tiles | Same map code on web and in the native web view. Pins are drawn on a canvas: logo + price in Archivo. v6 is not usable yet (its worker breaks in Metro). |
| Pricing | `supabase/functions/_shared/pricing.ts`, shared by the app (`@shared` alias) and the server | Biggest discount wins, never stacks; days, holidays, campaign end dates, VIADA local and BP CASH PRICE+ flags, per fuel overrides; Vilnius time. 11 unit tests. |
| Backend | **Supabase**: Postgres with RLS, Auth, Edge Function `ingest-prices`, `pg_cron` + `pg_net`, Vault | Stations, latest prices, price history (only changes), cards and rules, holidays, profiles, favourites, alerts, push tokens, comments, votes, reports, blocks. |
| Import | `pg_cron` every 15 min on weekday working hours, every 2 h otherwise | Fetch, upsert stations, store changed prices, evaluate alerts, log `ingest_runs`. |
| Auth | Email + password, Sign in with Apple (iOS), Google (OAuth PKCE) | Guests can browse; nothing is saved for them; comments need an account. |
| Push | `expo-notifications` + Expo push service, sent by the import function | Alert fires once per 20 h when your price (with your cards) drops to the target. |
| Widgets | iOS `expo-widgets` (SwiftUI), Android `react-native-android-widget` | Cheapest price near you, refreshed whenever the app computes a new answer. |
| Local cache | `expo-sqlite` kv store (web: localStorage) | The map paints from cache instantly, then refreshes. |

**Running cost at launch:** Apple 99 USD per year, Google 25 USD once, Supabase free tier (Pro 25 USD per month once backups matter), OpenFreeMap free.

---

## 7. Build status

**Done**
- [x] Research, naming, discount rules (DISCOUNTS.md), HTML prototype v1 to v7.
- [x] Supabase schema, RLS, reference data (11 cards, 14 rules, holidays 2026 to 2027, 94 promo stations), cron, import function.
- [x] Expo app: onboarding (welcome, account, fuel, networks, cards), map with the one answer card, list (cheapest / nearest / favourites), offline search, station page with history chart and comments, profile with cards, favourites, alerts, account deletion.
- [x] Favourites, price alerts with push, home screen widgets (iOS and Android).
- [x] Moderation: report, auto hide after 3 reports, block user, rate limit, delete own comment.
- [x] App icon set, EAS build profiles (`app/eas.json`), dev client.
- [x] Checks: `tsc`, `expo lint`, `expo-doctor` 21/21, pricing tests, native bundle export for iOS and Android.
- [x] Driver test kit (TESTING.md) and launch guide (LAUNCH.md).
- [x] Performance pass: whole map in one request (`station_feed` view), app start went from 14 requests to 7, map props no longer resend logos over the native bridge, haptics, pull to refresh, prices older than 7 days are never recommended, one alert per station and fuel.

**Verified only on the web preview + local Supabase.** Widgets, push delivery, Apple sign in and location prompts still need a real phone build (LAUNCH.md section 3).

**Next**
- [ ] Supabase cloud project + EAS dev build on your own phones.
- [ ] Driver test round (TESTING.md), then fix the top findings.
- [ ] Privacy policy page, store listings, TestFlight + Play closed test (12 testers, 14 days).
- [ ] Unblock list in Profilis; admin screen for reported comments.
- [ ] EN localisation; trends screen; trip mode; CarPlay / Android Auto later.
- [ ] Monetisation: free core; Bakas+ (about 1,99 € per month) for unlimited alerts, history and trip mode.

Removed on purpose: contacting LEA (owner's decision).

**Store gotchas**
- **Apple 4.2 (minimum functionality):** native widgets, alerts and the personal price ranking make this more than a web wrapper.
- **Apple 4.8:** Google sign in requires Sign in with Apple too (done).
- **Apple 1.2 / EU DSA:** user content needs report, block and a 24 h response (report + block done; response is a human task).
- **Apple 5.1.1(v):** account deletion inside the app (done).
- **Location:** "when in use" only, with a Lithuanian purpose string (done).

---

## 8. Risks
| Risk | Mitigation |
|---|---|
| LEA changes or locks the API token | Keep the Excel fallback parser. Phones keep the last prices in their cache, so the app never goes blank; `ingest_runs` shows the failure the same day. |
| Data only at 10:00 on weekdays | Live badge, crowd reports, honest timestamps. |
| Competitors copy the idea | Your history DB, widgets/alerts and brand are hard to copy quickly. |
| AGPL contamination | Don't copy World Monitor code into the app; use it as a reference only. |

---

## 9. What's in this folder
```
fuel-app-lt/
├── PLAN.md, DISCOUNTS.md       research, plan, discount rules
├── TESTING.md                  usability test kit for 5 to 10 drivers
├── LAUNCH.md                   cloud setup, sign in providers, EAS, store submission
├── app/                        the Expo app (iOS, Android, web preview)
│   ├── src/app/                screens (Expo Router)
│   ├── src/components/         map, sheets, comments, alerts, UI kit
│   ├── src/state/app.tsx       data, account, prefs, location, favourites, alerts
│   ├── src/widgets/            iOS and Android home screen widgets
│   ├── eas.json                development / preview / production builds
│   └── .env.local              Supabase URL + key (not committed)
├── supabase/
│   ├── migrations/             schema, reference data, cron, blocks
│   └── functions/              ingest-prices + _shared/pricing.ts (+ tests)
├── prototype/                  HTML prototype v7 (design reference)
├── scripts/                    LEA fetcher, logos, reference SQL, icons
└── argus/                      cloned reference repo (not part of the app)
```
**Local backend:** `npx supabase start` (API on http://127.0.0.1:58321), then `npx supabase functions serve`.
**App on the web:** `cd app` then `npx expo start --web` and open http://localhost:8081.
**Tests:** `cd app` then `npm test`, `npx tsc --noEmit`, `npx expo lint`.

---

## 10. Accounts & comments (added in prototype v6)

**What the prototype does**
- Welcome → *Prisijunk* screen: Sign in with Apple, Google, e-mail registration/login, or *Tęsti kaip svečias*.
- Guests: can browse everything; can't comment or vote; cards and settings are not saved (they reset on the next launch).
- Signed-in users: cards, fuel, radius are saved to the account; can comment (max 280 chars), 👍/👎 vote, delete own comments, report others' comments.
- In the prototype, accounts/comments are stored in the browser (passwords only as a salted SHA-256 hash). Apple/Google buttons are stand-ins.

**Production build**
- **Auth:** Supabase Auth — e-mail + password (with e-mail verification and password reset), Sign in with Apple, Google. *Apple rule 4.8: if the iOS app offers Google login it must also offer Sign in with Apple.*
- **Tables:** `profiles(id, name, prefs jsonb)`, `comments(id, station_id, user_id, body, created_at, hidden)`, `comment_votes(comment_id, user_id, value ±1, primary key(comment_id,user_id))`, `comment_reports(comment_id, user_id, reason, created_at)` — all with row-level security (users write only their own rows).
- **Moderation (required):** Apple guideline 1.2 requires a way to report content, block abusive users and act on reports within 24 h; the EU Digital Services Act requires a notice-and-action process. Plan: report button (done in UI), auto-hide after N reports, profanity filter, rate limit (e.g. 5 comments/hour), admin queue.
- **Account deletion** inside the app (Apple 5.1.1(v)) + GDPR data export.
- **Privacy:** show only first name + initial publicly; never show e-mail.
