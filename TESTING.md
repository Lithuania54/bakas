# Bakas driver test kit

A ready to run usability test for 5 to 10 drivers. One session takes about 25 minutes. You run it; the app runs on the tester's own phone (EAS development build or TestFlight / Play internal testing, see LAUNCH.md).

## Who to invite

Aim for a mix, not friends who already know the app.

| Slot | Profile | Why |
| --- | --- | --- |
| 2 | Commuters who fill up weekly, own at least one fuel card | Core audience, card logic matters most to them |
| 2 | Students (VIADA Study, CK student deals) | Biggest discounts, most price sensitive |
| 1 | Diesel driver | Checks the fuel switch and diesel prices |
| 1 | LPG (dujos) driver | Fewer stations, edge cases |
| 1 | Taxi / Bolt / delivery driver | Fills up daily, judges speed |
| 1 | Driver 55+ | Readability, font size, plain language |
| 1 to 2 | Anyone who has never used a fuel price app | First impressions, onboarding |

Ask in advance which fuel cards they really have, and to bring the phone they actually use.

## Before the session

- Install the build on their phone, do not open it yet.
- Location permission is NOT pre-granted (we want to see that moment).
- Delete any earlier Bakas install so onboarding runs from scratch.
- Have one observation sheet per tester (below), a timer and a pen.
- Ask permission to screen record or take notes. No recording without a clear yes.

## What you say at the start (read it out)

> Ačiū, kad padedate. Testuojame programėlę, ne jus, todėl klaidų nėra. Galvokite garsiai: sakykite, ką matote, ko tikitės ir kas stebina. Aš beveik nepadėsiu, nes noriu pamatyti, kaip būtų be manęs.

## Tasks

Read one task at a time. Do not use the words that appear on the buttons. Stop a task after 3 minutes and mark it as failed.

| # | Task (say this) | Success means | Watch for |
| --- | --- | --- | --- |
| 1 | "Atidarykite programėlę ir pasiruoškite ją sau." | Finishes onboarding with their real fuel and cards | Do they register or go guest? Do they understand the card step? Do they find long press for card rules? |
| 2 | "Kur šiandien pigiausia jums pasipilti?" | Points at the recommended station and says the price | Do they read the board price as THEIR price? Do they trust the recommendation? |
| 3 | "Ar ta kaina su jūsų kortele, ar be?" | Correct answer without opening help | Is the discount line clear? |
| 4 | "Pasirodo, šiandien važiuojate tik po miestą. Parodykite tik arčiausias degalines." | Changes radius or opens the list sorted by distance | Radius control discoverable? |
| 5 | "Raskite degalinę Kaune." (or another city) | Uses search, lands on a Kaunas station | Diacritics: do they type "Kaunas" or "kaunas"? |
| 6 | "Norite, kad programėlė praneštų, kai ši degalinė atpigs." | Creates an alert | Do they find the bell? Do they understand the stepper? |
| 7 | "Palikite trumpą komentarą apie šią degalinę." | Posted comment (guests must log in first) | Is the login wall annoying or expected? |
| 8 | "Įsidėkite šią degalinę į mėgstamas ir vėliau ją raskite." | Star on, then finds it in the list's ★ tab or profile | Is the star obvious? |
| 9 | "Nuvažiuokite iki jos." (do not actually drive) | Taps Vesti and the maps app opens | Correct maps app? |
| 10 | "Įdėkite Bakas į pagrindinį ekraną kaip valdiklį." | Widget added and shows a price | Most people do not know how; note whether they would ever do it |
| 11 | "Pakeiskite, kokias korteles turite." | Changes cards in profile, prices on map update | Do they notice the prices change? |

## Observation sheet (one per tester)

```
Tester #__   Age band ____   Fuel ______   Cards ____________   Phone ______________
Registered / guest: ______                Location allowed: yes / no / later

Task | Done? (Y / help / N) | Time | Hesitations, quotes, wrong taps
  1  |                      |      |
  2  |                      |      |
  3  |                      |      |
  4  |                      |      |
  5  |                      |      |
  6  |                      |      |
  7  |                      |      |
  8  |                      |      |
  9  |                      |      |
 10  |                      |      |
 11  |                      |      |

Moments of delight:

Moments of confusion:

Bugs (screen, what happened, can it be repeated):
```

## Questions after the tasks

1. Savais žodžiais: ką ši programėlė daro?
2. Kiek pasitikite rodoma kaina? Kas padidintų pasitikėjimą?
3. Ar kortelių nuolaidos buvo teisingos jūsų kortelėms? (compare to what they actually pay)
4. Kas buvo labiausiai erzinantis dalykas?
5. Ko trūko?
6. Kaip dažnai ją atsidarytumėte? Kada?
7. Ar rekomenduotumėte draugui? 0 to 10.
8. Ar mokėtumėte 1,99 € per mėnesį už versiją be reklamų? Kodėl taip / ne?

## Price spot check (very important)

Ask each tester to photograph the price board at the next station they visit that week and send it to you. Compare with what Bakas showed at that time:

| Date / time | Station | Fuel | Board | Bakas cash | Bakas "your price" | Real paid with card | Diff |
| --- | --- | --- | --- | --- | --- | --- | --- |

Ten real checks tell you more about trust than any interview. Prices change during the day, so note the time.

## Scoring and what to do with it

- Task success rate per task. Anything under 80% gets redesigned before launch.
- Count the same complaint from 3 or more testers as a must fix.
- Any price that was wrong by more than 2 ct is a must investigate (wrong card rule, stale data, or a station that changed price after 10:00).
- Write the top 5 findings into PLAN.md under a new "Testing round 1" section, each with the fix you chose.

## Things this app cannot be tested on in the browser

Widgets (iOS and Android), push alerts, Apple sign in, location prompts and the native maps hand off only work in a real build. Run the kit on phones, not on the web preview.
