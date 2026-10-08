// Fetches the latest LEA fuel prices and saves a dated snapshot + compact per-station file.
// Usage:  node --env-file=.env scripts/fetch-lea.mjs
// Run it once per working day (e.g. 10:30) to start building your own price history.
import { mkdir, writeFile } from "node:fs/promises";

const API = process.env.LEA_API_BASE ?? "https://api-degalukainos.ena.lt/api/v1";
const TOKEN = process.env.LEA_TOKEN;
if (!TOKEN) throw new Error("Set LEA_TOKEN in .env (see .env.example)");

const res = await fetch(`${API}/read/prices/latest`, {
  headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/json" },
});
if (!res.ok) throw new Error(`LEA API ${res.status}`);
const { data, last_updated } = await res.json();

// One row per station+fuel -> one object per station
const stations = new Map();
for (const r of data) {
  if (!r.latitude) continue;
  const key = `${r.latitude},${r.longitude}`;
  const s = stations.get(key) ?? {
    brand: r.gas_station_name, company: r.company_name, municipality: r.municipality,
    address: r.address, lat: +r.latitude, lon: +r.longitude, logo: r.logo_url, prices: {}, at: {},
  };
  if (r.price) { s.prices[r.fuel_type] = +r.price; s.at[r.fuel_type] = r.submitted_at; }
  stations.set(key, s);
}

const day = last_updated.slice(0, 10);
await mkdir("data/history", { recursive: true });
await writeFile(`data/history/${day}.json`, JSON.stringify({ last_updated, data }));
await writeFile("data/stations-latest.json", JSON.stringify({ last_updated, stations: [...stations.values()] }, null, 1));
console.log(`${last_updated}: ${data.length} price rows, ${stations.size} stations`);
