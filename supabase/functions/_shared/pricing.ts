// Bakas pricing engine: cash price minus the best discount a user's cards give at a station on a given day.
// Pure TypeScript with no imports, shared by the Expo app (via the @shared alias) and the Deno edge functions.

export type Fuel = "benzinas_95" | "dyzelinas" | "snd";
export const FUELS: Fuel[] = ["benzinas_95", "dyzelinas", "snd"];

export type Network = "viada" | "ck" | "neste" | "bp" | "emsi";
const NETWORK_PATTERNS: [Network, RegExp][] = [
  ["viada", /viada/i],
  ["ck", /circle k/i],
  ["neste", /neste/i],
  ["bp", /baltic petroleum/i],
  ["emsi", /emsi/i],
];
export function networkOf(company: string): Network | null {
  for (const [n, re] of NETWORK_PATTERNS) if (re.test(company)) return n;
  return null;
}

export interface Rule {
  id: string;
  card: string;
  network: Network;
  ct: number;                                   // cents per litre off the cash price
  fuelCt?: Partial<Record<Fuel, number>> | null; // per fuel override, e.g. LPG
  days?: number[] | null;                       // 0 = Sunday … 6 = Saturday; null = every day
  holidays?: boolean;                           // also applies on public holidays
  stationFlag?: "promo_local" | null;           // only at stations carrying this flag
  excludeFlag?: "cash_price_plus" | null;       // never at stations carrying this flag
  validUntil?: string | null;                   // inclusive, YYYY-MM-DD
  verified: boolean;
  label: string;
}

export interface StationFlags {
  company: string;
  promo_local?: boolean | null;
  cash_price_plus?: boolean | null;
}

export interface DayCtx { dow: number; date: string; holiday: boolean }

/** Day context in Lithuanian time, independent of the device or server time zone. */
export function dayContext(at: Date = new Date(), holidays: string[] = []): DayCtx {
  let y: string, m: string, d: string, wd: string;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Vilnius", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
    }).formatToParts(at);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    y = get("year"); m = get("month"); d = get("day"); wd = get("weekday");
  } catch {
    const v = new Date(at.getTime() + 3 * 3600e3); // fallback: summer time offset
    y = String(v.getUTCFullYear()); m = String(v.getUTCMonth() + 1).padStart(2, "0"); d = String(v.getUTCDate()).padStart(2, "0");
    wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][v.getUTCDay()];
  }
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
  const date = `${y}-${m}-${d}`;
  return { dow, date, holiday: holidays.includes(date) };
}

export function ruleApplies(r: Rule, s: StationFlags, day: DayCtx, includeUnverified = true): boolean {
  if (networkOf(s.company) !== r.network) return false;
  if (r.stationFlag && !s[r.stationFlag]) return false;
  if (r.excludeFlag && s[r.excludeFlag]) return false;
  if (r.days && r.days.length && !(r.days.includes(day.dow) || (r.holidays && day.holiday))) return false;
  if (r.validUntil && day.date > r.validUntil) return false;
  if (!r.verified && !includeUnverified) return false;
  return true;
}

export const ruleCt = (r: Rule, fuel: Fuel) => r.fuelCt?.[fuel] ?? r.ct;

export interface Discount { rule: Rule; ct: number }

/** Discounts never stack at the till: the single biggest applicable one wins. */
export function bestDiscount(s: StationFlags, fuel: Fuel, cards: Iterable<string>, rules: Rule[], day: DayCtx, includeUnverified = true): Discount | null {
  const own = new Set(cards);
  let best: Discount | null = null;
  for (const r of rules) {
    if (!own.has(r.card) || !ruleApplies(r, s, day, includeUnverified)) continue;
    const ct = ruleCt(r, fuel);
    if (!best || ct > best.ct) best = { rule: r, ct };
  }
  return best;
}

export const round3 = (v: number) => Math.round(v * 1000) / 1000;

export interface Priced { cash: number; you: number; discount: Discount | null }
export function personalPrice(cash: number, s: StationFlags, fuel: Fuel, cards: Iterable<string>, rules: Rule[], day: DayCtx): Priced {
  const discount = bestDiscount(s, fuel, cards, rules, day);
  return { cash, discount, you: round3(cash - (discount ? discount.ct / 100 : 0)) };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371, r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Cost of a full tank including the fuel burned driving there and back (l/100 km). */
export function tripCost(price: number, distKm: number, tankL = 40, consumption = 7): number {
  return price * tankL + distKm * 2 * (consumption / 100) * price;
}
