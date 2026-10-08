"""Generate supabase/migrations/20261008000100_reference_data.sql:
discount cards + rules (researched 2026-10-07, see DISCOUNTS.md), Lithuanian public holidays and the
station lists behind the VIADA "Lokali akcija" and Baltic Petroleum CASH PRICE+ flags (scraped live).

Usage:  python scripts/gen-reference-sql.py
"""
import html, os, re, urllib.request

OUT = os.path.join(os.path.dirname(__file__), "..", "supabase", "migrations", "20261008000100_reference_data.sql")

CARDS = [  # id, network, name
    ("viadastudy", "viada", "VIADA Study"), ("viadaplus", "viada", "ViadaPLUS"), ("ckextra", "ck", "Circle K extra"),
    ("neste", "neste", "NESTE kortelė"), ("seimos", "viada", "Šeimos kortelė"), ("pola", "viada", "POLA"),
    ("aciu", "ck", "Maxima AČIŪ"), ("rimi", "neste", "Mano RIMI"), ("bp", "bp", "BP nuolaidų kortelė"),
    ("emsi", "emsi", "EMSI kortelė"), ("emsistud", "emsi", "EMSI studento"),
]
# id, card, network, ct, fuel_ct, days, holidays, station_flag, exclude_flag, valid_until, verified, label, source
RULES = [
    ("viada-base", "viadaplus", "viada", 3, None, None, False, None, None, None, True, "Kasdien", "https://www.viada.lt/korteles-ir-lojalumas/viadaplus-lojalumas/"),
    ("viada-local", "viadaplus", "viada", 10, None, None, False, "promo_local", None, None, True, "35 degalinėse", "https://www.viada.lt/lokali-akcija/"),
    ("viada-weekend", "viadaplus", "viada", 10, None, [6, 0], True, None, None, None, False, "Savaitgaliais", "https://www.viada.lt/"),
    ("viada-study", "viadastudy", "viada", 10, None, None, False, None, None, None, True, "Kasdien", "https://www.viada.lt/korteles-ir-lojalumas/study/"),
    ("viada-seimos", "seimos", "viada", 6, None, None, False, None, None, None, True, "Kasdien", "https://www.viada.lt/korteles-ir-lojalumas/partneriu-nuolaidu-korteles/"),
    ("viada-pola", "pola", "viada", 10, None, None, False, None, None, None, True, "Kasdien", "https://www.viada.lt/korteles-ir-lojalumas/partneriu-nuolaidu-korteles/"),
    ("ck-base", "ckextra", "ck", 3.5, None, None, False, None, None, None, True, "Kasdien", "https://www.circlek.lt/privatiems/extra"),
    ("ck-weekend", "ckextra", "ck", 10, None, [5, 6, 0], False, None, None, "2026-11-04", True, "Penkt., šešt., sekm.", "https://www.circlek.lt/10ct"),
    ("ck-aciu", "aciu", "ck", 3.5, '{"snd": 4.3}', None, False, None, None, None, True, "Kasdien", "https://www.circlek.lt/aciu"),
    ("neste-wed", "neste", "neste", 7, None, [3], False, None, None, None, False, "Trečiadieniais", "https://www.neste.lt/"),
    ("neste-rimi", "rimi", "neste", 2.9, None, None, False, None, None, "2026-12-31", True, "Kasdien", "https://www.rimi.lt/mano-rimi/mano-rimi-lojalumo-programa/dviguba-nauda-neste-degalinese"),
    ("bp-card", "bp", "bp", 3, None, None, False, None, "cash_price_plus", None, True, "Kasdien", "https://balticpetroleum.lt/korteles-privatiems"),
    ("emsi-card", "emsi", "emsi", 3, None, None, False, None, None, None, True, "Kasdien", "https://emsi.lt/lojalumas/"),
    ("emsi-student", "emsistud", "emsi", 3, None, None, False, None, None, None, True, "Kasdien", "https://emsi.lt/lojalumas/"),
]
HOLIDAYS = [  # Lithuanian public holidays (Easter, Mother's and Father's day move each year)
    "2026-01-01", "2026-02-16", "2026-03-11", "2026-04-05", "2026-04-06", "2026-05-01", "2026-05-03", "2026-06-07",
    "2026-06-24", "2026-07-06", "2026-08-15", "2026-11-01", "2026-11-02", "2026-12-24", "2026-12-25", "2026-12-26",
    "2027-01-01", "2027-02-16", "2027-03-11", "2027-03-28", "2027-03-29", "2027-05-01", "2027-05-02", "2027-06-06",
    "2027-06-24", "2027-07-06", "2027-08-15", "2027-11-01", "2027-11-02", "2027-12-24", "2027-12-25", "2027-12-26",
]

def page_lines(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    t = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "ignore")
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", t)).replace("�", "")
    return [l.strip(" ;. ") for l in t.split("\n") if l.strip()]

def viada_local():
    L = page_lines("https://www.viada.lt/lokali-akcija/"); i = L.index("Lokali akcija vyksta:"); out = []
    for l in L[i + 1:]:
        if l.upper().startswith("KONTAKTAI"): break
        out.append(l)
    return out

def bp_cash_price():
    return [l for l in page_lines("https://balticpetroleum.lt/cash-price-plius") if re.search(r"(g|pr|pl)\.\s*\d|\bk\.", l) and "," in l and len(l) < 120]

def key(entry):  # same matching rule as scripts/build-prototype-data.py
    last = entry.split(",")[-1].strip().lower()
    m = re.search(r"([a-ząčęėįšųūž\-]+)\s*(?:g|pr|pl)?\.?\s*(\d+[a-z]?)\b", last)
    if m: return m.group(1)[:5], m.group(2)
    m = re.search(r"([a-ząčęėįšųūž]+)\s+k\b", entry.lower())
    return ((m.group(1) if m else last.split()[0])[:5], None)

q = lambda v: "null" if v is None else "'" + str(v).replace("'", "''") + "'"
arr = lambda v: "null" if v is None else "'{" + ",".join(map(str, v)) + "}'"
sql = ["-- generated by scripts/gen-reference-sql.py; re-run it to refresh the promo station lists", ""]
sql.append("insert into public.discount_cards (id, network, name, sort) values")
sql.append(",\n".join(f"  ({q(i)}, {q(n)}, {q(nm)}, {k})" for k, (i, n, nm) in enumerate(CARDS)) + ";\n")
sql.append("insert into public.discount_rules (id, card_id, network, ct, fuel_ct, days, holidays, station_flag, exclude_flag, valid_until, verified, label, source_url, checked_at) values")
sql.append(",\n".join(f"  ({q(r[0])}, {q(r[1])}, {q(r[2])}, {r[3]}, {q(r[4])}, {arr(r[5])}, {str(r[6]).lower()}, {q(r[7])}, {q(r[8])}, {q(r[9])}, {str(r[10]).lower()}, {q(r[11])}, {q(r[12])}, '2026-10-07')" for r in RULES) + ";\n")
sql.append("insert into public.holidays (day) values " + ", ".join(f"('{d}')" for d in HOLIDAYS) + ";\n")
locs = [("viada", "promo_local", *key(e)) for e in viada_local()] + [("bp", "cash_price_plus", *key(e)) for e in bp_cash_price()]
locs = [l for l in locs if re.fullmatch(r"[a-ząčęėįšųūž]{3,5}", l[2])]  # drop company codes and other noise
sql.append("insert into public.promo_locations (network, flag, name_stem, number) values")
sql.append(",\n".join(f"  ({q(n)}, {q(f)}, {q(s)}, {q(num)})" for n, f, s, num in locs) + ";")
open(OUT, "w", encoding="utf-8").write("\n".join(sql) + "\n")
print(f"{len(CARDS)} cards, {len(RULES)} rules, {len(HOLIDAYS)} holidays, {len(locs)} promo locations -> {OUT}")
