# Fuel discount research — Lithuania (checked 2026-10-07)

**Why this matters:** LEA publishes **cash prices without loyalty discounts**. Most drivers pay with a card or app, so the price they actually pay can be 3–10 ct/l lower. Nobody else shows *your* price. This is Bakas's core differentiator.

**Rule that holds across every network:** discounts **do not stack** ("nuolaidos nesumuojamos"). The till applies the single biggest one, so the app does the same: *your price = cash price − biggest discount you're eligible for*.

---

## What you remembered vs. what I found

| Your note | What the official sources say |
|---|---|
| VIADA "trečiadienis – pigiadienis", −10 ct | ❌ **Not found** on viada.lt, in their news or in search. The **Wednesday** deal is actually **Neste's "Nuolaidadienis": −7 ct/l** with the NESTE app or card. That may be what you're thinking of. |
| Baltic Petroleum Monday discount | ❌ **Not found.** BP has a flat **−3 ct/l** card, which doesn't work at its **CASH PRICE+** stations (61 of them). Possibly an old or local campaign. Worth asking BP: 0 700 55588. |
| VIADA −10 ct on weekends | ⚠️ **Partly confirmed.** A ViadaPLUS "−10 ct/l on Sat, Sun and holidays" campaign existed, but its page now returns 404. Treat as "check". |
| Students −10 ct any day at VIADA | ✅ **Confirmed:** **VIADA Study**, −10 ct/l on all fuels incl. LPG, every day. Apply in the VIADA app; approval takes up to 10 days. |

---

## Full rule table (what the prototype uses)

| Network | Card / app | ct/l | When | Notes | Status | Source |
|---|---|---|---|---|---|---|
| VIADA | ViadaPLUS | 3 (3.5 if >70 l last month) | daily | tier based on last month's litres | ✅ | [viada.lt](https://www.viada.lt/korteles-ir-lojalumas/viadaplus-lojalumas/) |
| VIADA | ViadaPLUS | **10** | daily | **"Lokali akcija": only at 35 listed stations.** The build script matches all 35 to LEA stations. | ✅ | [viada.lt/lokali-akcija](https://www.viada.lt/lokali-akcija/) |
| VIADA | ViadaPLUS | 10 | Sat, Sun, holidays | campaign page gone | ⚠️ | — |
| VIADA | VIADA Study | **10** | daily | students and pupils (LT or abroad) | ✅ | [viada.lt/study](https://www.viada.lt/korteles-ir-lojalumas/study/) |
| VIADA | Šeimos kortelė | 6 | daily | cash or bank card | ✅ | [partner cards](https://www.viada.lt/korteles-ir-lojalumas/partneriu-nuolaidu-korteles/) |
| VIADA | POLA kortelė | 10 | daily | oncology patients' association | ✅ | same |
| Circle K | extra (app) | 3.5 → higher | daily | higher tier after 10 and 20 visits in 90 days (amounts shown only in the app) | ✅ | [circlek.lt/extra](https://www.circlek.lt/privatiems/extra) |
| Circle K | extra (app) | **10** | **Fri–Sun** | Activate the reward in the app each Friday and pay with the app. **Ends 2026-11-04.** | ✅ | [circlek.lt/10ct](https://www.circlek.lt/10ct) |
| Circle K | Maxima AČIŪ | 3.5 (LPG 4.3) | daily | card must be linked to extra | ✅ | [circlek.lt/aciu](https://www.circlek.lt/aciu) |
| Neste | NESTE app / card | **7** | **Wednesday** | "Nuolaidadienis" | ⚠️ page 404, search snippet only | — |
| Neste | Mano RIMI | 2.9 (+0.9 back to RIMI card) | daily, until 2026-12-31 | private persons only | ✅ | [rimi.lt](https://www.rimi.lt/mano-rimi/mano-rimi-lojalumo-programa/dviguba-nauda-neste-degalinese) |
| Baltic Petroleum | discount card | 3 | daily | **not at CASH PRICE+ stations.** The build script tags 52 of the 61 listed stations. | ✅ | [balticpetroleum.lt](https://balticpetroleum.lt/korteles-privatiems) |
| EMSI | discount card | 3 | daily | free, activated by QR code | ✅ | [emsi.lt/lojalumas](https://emsi.lt/lojalumas/) |
| EMSI | student card (LSP/ISIC) | 3 | daily | +20 % off coffee | ✅ | same |
| Alauša | — | — | — | discount cards discontinued since 2022-01-01 | ✅ | [alausa.lt](https://www.alausa.lt/svarbi-informacija-apie-nuolaidu-korteles/) |
| Orlen, Saurida, Jozita, others | — | ? | — | no current consumer programme found | ❓ | — |

### Week at a glance (best common deal, ct/l)
|  | Pr | A | T | K | Pn | Š | S |
|---|---|---|---|---|---|---|---|
| VIADA (Study / POLA) | 10 | 10 | 10 | 10 | 10 | 10 | 10 |
| VIADA (ViadaPLUS only) | 3 | 3 | 3 | 3 | 3 | 10⚠️ | 10⚠️ |
| Circle K extra | 3.5 | 3.5 | 3.5 | 3.5 | **10** | **10** | **10** |
| Neste | 2.9 | 2.9 | **7⚠️** | 2.9 | 2.9 | 2.9 | 2.9 |
| Baltic Petroleum | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| EMSI | 3 | 3 | 3 | 3 | 3 | 3 | 3 |

---

## How to keep this accurate in production
1. **Store rules as data, not code.** Use a `discount_rules` table with: network, card, ct, per-fuel overrides, days, holidays flag, valid from/until, station include/exclude lists, `verified_at`, source URL. The prototype's `RULES` array has the same shape.
2. **Weekly automated check.** A cron job re-fetches each source page and flags rules whose page changed or disappeared, like the VIADA weekend and Neste Wednesday pages today. A human confirms before publishing.
3. **Station lists are scraped.** `scripts/build-prototype-data.py` already matches VIADA's 35 local-promo stations and BP's CASH PRICE+ stations to LEA addresses. Re-run it whenever the lists change.
4. **Crowd confirmation.** Add a "Did you get this discount? ✓/✗" prompt after navigation. Fast signal when a promo ends.
5. **Honesty in the UI.** Unverified rules carry a "tikrinti" badge, and users can switch them off in *Mano kortelės → Įskaičiuoti nepatvirtintas akcijas*.
6. **Partnerships later.** Networks may want to push their own deals into Bakas (sponsored but clearly labelled, never changing the ranking). That's a revenue stream.
