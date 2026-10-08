"""Build prototype/data.js from data/stations-latest.json and tag stations that have
station-specific discount rules (VIADA "Lokali akcija", Baltic Petroleum "CASH PRICE+").

Usage:  python scripts/build-prototype-data.py
"""
import html, json, re, urllib.request

def page_lines(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    t = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", t)).replace("�", "")
    return [l.strip(" ;. ") for l in t.split("\n") if l.strip()]

def viada_local():
    L = page_lines("https://www.viada.lt/lokali-akcija/")
    i = L.index("Lokali akcija vyksta:")
    out = []
    for l in L[i + 1:]:
        if l.upper().startswith("KONTAKTAI"): break
        out.append(l)
    return out

def bp_cash_price():
    L = page_lines("https://balticpetroleum.lt/cash-price-plius")
    return [l for l in L if re.search(r"(g|pr|pl)\.\s*\d|\bk\.", l) and "," in l and len(l) < 120]

def key(entry):
    """'Kaunas, Baltijos g. 90B' -> ('baltijos', '90b'); village entries -> ('kampiškių', None)."""
    last = entry.split(",")[-1].strip().lower()
    m = re.search(r"([a-ząčęėįšųūž\-]+)\s*(?:g|pr|pl)?\.?\s*(\d+[a-z]?)\b", last)
    if m: return m.group(1), m.group(2)
    m = re.search(r"([a-ząčęėįšųūž]+)\s+k\b", entry.lower())
    return (m.group(1), None) if m else (last.split()[0], None)

def matches(addr, k):
    a = addr.lower()
    name, num = k
    if name[:5] not in a: return False
    return num is None or re.search(rf"\b{re.escape(num)}\b", a) is not None

src = json.load(open("data/stations-latest.json", encoding="utf-8"))
local_keys = [key(e) for e in viada_local()]
cash_keys = [key(e) for e in bp_cash_price()]

stations, n_lk, n_cp = [], 0, 0
for s in src["stations"]:
    o = {"b": s["brand"], "c": s["company"], "m": s["municipality"], "a": s["address"],
         "y": round(s["lat"], 5), "x": round(s["lon"], 5),
         "p": s["prices"], "t": {f: v[11:16] for f, v in s["at"].items()}}
    if "Viada" in s["company"] and any(matches(s["address"], k) for k in local_keys):
        o["lk"] = 1; n_lk += 1
    if "Baltic Petroleum" in s["company"] and any(matches(s["address"], k) for k in cash_keys):
        o["cp"] = 1; n_cp += 1
    stations.append(o)

with open("prototype/data.js", "w", encoding="utf-8") as f:
    f.write("window.LEA=" + json.dumps({"updated": src["last_updated"], "stations": stations},
                                      ensure_ascii=False, separators=(",", ":")) + ";")
print(f"{len(stations)} stations; VIADA local promo: {n_lk}/{len(local_keys)}; BP CASH PRICE+: {n_cp}/{len(cash_keys)}")
