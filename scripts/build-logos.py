"""Turn the raw brand logos in prototype/logos/ into uniform square tiles and write
prototype/logos.js  ->  window.LOGOS = {"<company name from LEA>": "logos/tiles/<file>.png"}

Usage:  python scripts/build-logos.py
"""
import json, os
from PIL import Image, ImageChops

ROOT = os.path.join(os.path.dirname(__file__), "..", "prototype")
RAW = os.path.join(ROOT, "logos")
OUT = os.path.join(RAW, "tiles")
os.makedirs(OUT, exist_ok=True)

# LEA company name -> raw logo file (LEA uploads + brand-site icons for the big networks LEA has none for)
mapping = json.load(open(os.path.join(RAW, "index.json"), encoding="utf-8"))
mapping.update({
    "UAB Circle K Lietuva": "circle-k.ico",
    "UAB Neste Lietuva": "neste.png",
    "UAB Emsi": "emsi.webp",
    "UAB Jozita": "jozita.png",
    "UAB Alauša": "alausa.png",
})

def trim(im):
    """Crop away a flat background colour taken from the top-left pixel (and transparent edges)."""
    rgba = im.convert("RGBA")
    bg = Image.new("RGBA", rgba.size, rgba.getpixel((0, 0)))
    diff = ImageChops.difference(rgba, bg).convert("L").point(lambda v: 255 if v > 18 else 0)
    box = diff.getbbox()
    return rgba.crop(box) if box else rgba

def tile(src, size=96, pad=0.14):
    im = trim(Image.open(src))
    inner = int(size * (1 - 2 * pad))
    im.thumbnail((inner, inner), Image.LANCZOS)
    t = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    t.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    return t

out, done = {}, {}
for company, fn in mapping.items():
    if fn not in done:
        name = os.path.splitext(fn)[0] + ".png"
        tile(os.path.join(RAW, fn)).save(os.path.join(OUT, name))
        done[fn] = "logos/tiles/" + name
    out[company] = done[fn]

with open(os.path.join(ROOT, "logos.js"), "w", encoding="utf-8") as f:
    f.write("window.LOGOS=" + json.dumps(out, ensure_ascii=False) + ";")
print(f"{len(done)} tiles for {len(out)} companies")
