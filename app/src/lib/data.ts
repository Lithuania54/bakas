import type { Fuel, Network, Rule } from '@shared/pricing';
import { kv } from './kv';
import { supabase } from './supabase';

export interface Station {
  id: string; brand: string; company: string; municipality: string | null; address: string;
  lat: number; lon: number; promo_local: boolean; cash_price_plus: boolean;
  p: Partial<Record<Fuel, number>>;      // cash price per fuel
  t: Partial<Record<Fuel, string>>;      // submitted_at (ISO) per fuel
}
export interface Card { id: string; network: Network; name: string }
export interface Dataset {
  stations: Station[]; rules: Rule[]; cards: Card[]; holidays: string[];
  fetchedAt: string;           // when this device fetched it
  pricesAt: string | null;     // newest submitted_at in the data
}

const CACHE_KEY = 'bakas.dataset.v1';

/** PostgREST caps responses at 1000 rows; read whole tables page by page. */
async function selectAll<T>(table: string, columns: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

export async function fetchDataset(): Promise<Dataset> {
  // station_feed: one row per station with its prices folded in (a single request for the whole map)
  const [stationRows, ruleRows, cardRows, holidayRows] = await Promise.all([
    selectAll<Station>('station_feed', 'id, brand, company, municipality, address, lat, lon, promo_local, cash_price_plus, p, t'),
    selectAll<Record<string, any>>('discount_rules', '*'),
    selectAll<Card & { sort: number }>('discount_cards', 'id, network, name, sort'),
    selectAll<{ day: string }>('holidays', 'day'),
  ]);
  let pricesAt: string | null = null;
  for (const s of stationRows) {
    for (const f in s.p) s.p[f as Fuel] = Number(s.p[f as Fuel]);
    for (const at of Object.values(s.t)) if (at && (!pricesAt || at > pricesAt)) pricesAt = at;
  }
  const rules: Rule[] = ruleRows.map((r) => ({
    id: r.id, card: r.card_id, network: r.network, ct: Number(r.ct), fuelCt: r.fuel_ct, days: r.days, holidays: r.holidays,
    stationFlag: r.station_flag, excludeFlag: r.exclude_flag, validUntil: r.valid_until, verified: r.verified, label: r.label,
  }));
  return {
    stations: stationRows,
    rules,
    cards: cardRows.sort((a, b) => a.sort - b.sort).map(({ id, network, name }) => ({ id, network, name })),
    holidays: holidayRows.map((h) => h.day),
    fetchedAt: new Date().toISOString(),
    pricesAt,
  };
}

export async function loadCachedDataset(): Promise<Dataset | null> {
  try {
    const raw = await kv.get(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Dataset) : null;
  } catch {
    return null;
  }
}
export const saveCachedDataset = (d: Dataset) => kv.set(CACHE_KEY, JSON.stringify(d)).catch(() => {});
