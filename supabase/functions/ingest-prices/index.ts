// ingest-prices: the only thing in Bakas that talks to the price source.
// Fetch latest prices -> upsert stations -> store price changes -> evaluate price alerts -> Expo push.
// Called by pg_cron (see migrations/*_cron.sql) with the x-cron-secret header.
import { createClient } from "npm:@supabase/supabase-js@2";
import { dayContext, haversineKm, networkOf, personalPrice, type Fuel, type Rule } from "../_shared/pricing.ts";

const SOURCE_API = Deno.env.get("LEA_API_BASE") ?? "https://api-degalukainos.ena.lt/api/v1";
const SOURCE_TOKEN = Deno.env.get("LEA_TOKEN") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const EXPO_ACCESS_TOKEN = Deno.env.get("EXPO_ACCESS_TOKEN") ?? "";
const ALERT_COOLDOWN_H = 20;
const FUEL_LABEL: Record<Fuel, string> = { benzinas_95: "95 benzinas", dyzelinas: "Dyzelinas", snd: "Dujos" };

interface SourceRow {
  company_name: string; gas_station_name: string; municipality: string; address: string;
  latitude: string | null; longitude: string | null; fuel_type: Fuel; price: string | null; submitted_at: string;
}
interface Station {
  id: string; brand: string; company: string; municipality: string | null; address: string;
  lat: number; lon: number; promo_local: boolean; cash_price_plus: boolean;
}

const sha1 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 20);

/** Source timestamps are Lithuanian local time without an offset. */
function vilniusToIso(local: string): string {
  const asUtc = new Date(local.replace(" ", "T") + "Z");
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Vilnius", hour: "2-digit", hourCycle: "h23" });
  const offsetH = (Number(fmt.format(asUtc)) - asUtc.getUTCHours() + 24) % 24; // 2 in winter, 3 in summer
  return new Date(asUtc.getTime() - offsetH * 3600e3).toISOString();
}

function matchesLocation(address: string, stem: string, num: string | null): boolean {
  const a = address.toLowerCase();
  if (!a.includes(stem)) return false;
  return num === null || new RegExp(`\\b${num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(a);
}

/** PostgREST caps responses (1000 rows by default), so read whole tables page by page. */
// deno-lint-ignore no-explicit-any
async function selectAll<T>(db: any, table: string, columns: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "unauthorized" }, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: run } = await db.from("ingest_runs").insert({}).select("id").single();
  const finish = (fields: Record<string, unknown>) => db.from("ingest_runs").update({ finished_at: new Date().toISOString(), ...fields }).eq("id", run!.id);

  try {
    // 1. fetch
    const res = await fetch(`${SOURCE_API}/read/prices/latest`, { headers: { Authorization: `Bearer ${SOURCE_TOKEN}`, Accept: "application/json" } });
    if (!res.ok) throw new Error(`source ${res.status}`);
    const { data: rows, last_updated } = (await res.json()) as { data: SourceRow[]; last_updated: string };

    // 2. stations
    const { data: locs } = await db.from("promo_locations").select("network, flag, name_stem, number");
    const stations = new Map<string, Station>();
    const priceRows: { station_id: string; fuel: Fuel; price: number; submitted_at: string }[] = [];
    for (const r of rows) {
      if (!r.latitude || !r.longitude) continue;
      const id = await sha1(`${r.company_name}|${r.address}`);
      if (!stations.has(id)) {
        const net = networkOf(r.company_name);
        const flag = (f: string) => (locs ?? []).some((l) => l.network === net && l.flag === f && matchesLocation(r.address, l.name_stem, l.number));
        stations.set(id, {
          id, brand: r.gas_station_name, company: r.company_name, municipality: r.municipality, address: r.address,
          lat: Number(r.latitude), lon: Number(r.longitude), promo_local: flag("promo_local"), cash_price_plus: flag("cash_price_plus"),
        });
      }
      if (r.price) priceRows.push({ station_id: id, fuel: r.fuel_type, price: Number(r.price), submitted_at: vilniusToIso(r.submitted_at) });
    }
    const stationList = [...stations.values()].map((s) => ({ ...s, updated_at: new Date().toISOString() }));
    for (let i = 0; i < stationList.length; i += 500) {
      const { error } = await db.from("stations").upsert(stationList.slice(i, i + 500));
      if (error) throw error;
    }

    // 3. prices: history only when the price changes, latest always
    const latest = await selectAll<{ station_id: string; fuel: Fuel; price: string }>(db, "latest_prices", "station_id, fuel, price");
    const prev = new Map(latest.map((l) => [`${l.station_id}|${l.fuel}`, Number(l.price)]));
    const changed = priceRows.filter((p) => prev.get(`${p.station_id}|${p.fuel}`) !== p.price);
    for (let i = 0; i < changed.length; i += 1000) {
      const { error } = await db.from("prices").insert(changed.slice(i, i + 1000));
      if (error) throw error;
    }
    for (let i = 0; i < priceRows.length; i += 1000) {
      const { error } = await db.from("latest_prices").upsert(priceRows.slice(i, i + 1000));
      if (error) throw error;
    }

    // 4. alerts
    const alertsSent = await evaluateAlerts(db, stations, priceRows);
    await finish({ source_updated_at: last_updated, stations: stations.size, rows: priceRows.length, changed: changed.length, alerts_sent: alertsSent });
    return json({ ok: true, stations: stations.size, rows: priceRows.length, changed: changed.length, alertsSent });
  } catch (e) {
    await finish({ error: String((e as Error)?.message ?? e) });
    return json({ ok: false, error: String((e as Error)?.message ?? e) }, 500);
  }
});

// deno-lint-ignore no-explicit-any
async function evaluateAlerts(db: any, stations: Map<string, Station>, prices: { station_id: string; fuel: Fuel; price: number }[]): Promise<number> {
  const { data: alerts } = await db.from("price_alerts").select("*").eq("active", true);
  if (!alerts?.length) return 0;
  const [{ data: ruleRows }, { data: hol }, { data: profiles }, { data: tokens }] = await Promise.all([
    db.from("discount_rules").select("*"),
    db.from("holidays").select("day"),
    db.from("profiles").select("id, prefs").in("id", [...new Set(alerts.map((a: { user_id: string }) => a.user_id))]),
    db.from("push_tokens").select("token, user_id").in("user_id", [...new Set(alerts.map((a: { user_id: string }) => a.user_id))]),
  ]);
  const rules: Rule[] = (ruleRows ?? []).map((r: Record<string, unknown>) => ({
    id: r.id, card: r.card_id, network: r.network, ct: Number(r.ct), fuelCt: r.fuel_ct, days: r.days, holidays: r.holidays,
    stationFlag: r.station_flag, excludeFlag: r.exclude_flag, validUntil: r.valid_until, verified: r.verified, label: r.label,
  }) as Rule);
  const day = dayContext(new Date(), (hol ?? []).map((h: { day: string }) => h.day));
  const priceOf = new Map(prices.map((p) => [`${p.station_id}|${p.fuel}`, p.price]));
  const cardsOf = new Map((profiles ?? []).map((p: { id: string; prefs: { cards?: string[] } }) => [p.id, p.prefs?.cards ?? []]));
  const messages: { to: string; title: string; body: string; data: Record<string, string>; sound: "default" }[] = [];
  const notified: number[] = [];
  const now = Date.now();

  for (const a of alerts) {
    if (a.last_notified_at && now - new Date(a.last_notified_at).getTime() < ALERT_COOLDOWN_H * 3600e3) continue;
    const pool = a.station_id ? [stations.get(a.station_id)].filter(Boolean) as Station[]
      : [...stations.values()].filter((s) => haversineKm(a.lat, a.lon, s.lat, s.lon) <= Number(a.radius_km));
    let best: { s: Station; you: number } | null = null;
    for (const s of pool) {
      const cash = priceOf.get(`${s.id}|${a.fuel}`);
      if (!cash) continue;
      const { you } = personalPrice(cash, s, a.fuel, cardsOf.get(a.user_id) ?? [], rules, day);
      if (!best || you < best.you) best = { s, you };
    }
    if (!best || best.you > Number(a.max_price)) continue;
    const street = best.s.address.split(",")[1]?.trim() ?? best.s.address;
    for (const t of (tokens ?? []).filter((t: { user_id: string }) => t.user_id === a.user_id)) {
      messages.push({
        to: t.token, sound: "default",
        title: `${FUEL_LABEL[a.fuel as Fuel]} ${best.you.toFixed(3).replace(".", ",")} €`,
        body: `${best.s.brand}, ${street}`,
        data: { stationId: best.s.id },
      });
    }
    notified.push(a.id);
  }

  for (let i = 0; i < messages.length; i += 100) {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
  }
  if (notified.length) await db.from("price_alerts").update({ last_notified_at: new Date().toISOString() }).in("id", notified);
  return notified.length;
}
