"""App icon set for Bakas: the "b." mark (ArchivoTitle Black, paper on ink, sun dot).
Run from fuel-app-lt/app:  python ../scripts/build-icons.py"""
from PIL import Image, ImageDraw, ImageFont

INK = (18, 18, 18, 255); PAPER = (243, 241, 236, 255); SUN = (255, 194, 26, 255); WHITE = (255, 255, 255, 255)
FONT = 'assets/fonts/ArchivoTitle-Black.ttf'
SS = 4  # supersampling


def mark(size, scale, fg, dot, bg=None):
    im = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, int(size * scale))
    bb = d.textbbox((0, 0), 'b', font=f)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    r = int(size * scale * 0.085); gap = int(size * scale * 0.035)
    x = (size - (bw + gap + 2 * r)) // 2 - bb[0]; y = (size - bh) // 2 - bb[1]
    d.text((x, y), 'b', font=f, fill=fg)
    cx, cy = x + bb[2] + gap + r, y + bb[3] - r
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=dot)
    return im


def hi(size, *a, **k):
    return mark(size * SS, *a, **k).resize((size, size), Image.LANCZOS)


hi(1024, 0.78, PAPER, SUN, INK).save('assets/images/icon.png')
hi(512, 0.58, PAPER, SUN).save('assets/images/android-icon-foreground.png')
Image.new('RGBA', (512, 512), INK).save('assets/images/android-icon-background.png')
hi(432, 0.58, WHITE, WHITE).save('assets/images/android-icon-monochrome.png')
# splash and favicon: a rounded ink tile, so it reads on both the light and the dark splash
tile = hi(512, 0.78, PAPER, SUN, INK)
m = Image.new('L', (512 * SS, 512 * SS), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, 512 * SS - 1, 512 * SS - 1), radius=int(512 * SS * 0.23), fill=255)
tile.putalpha(m.resize((512, 512), Image.LANCZOS))
tile.save('assets/images/splash-icon.png')
tile.resize((48, 48), Image.LANCZOS).save('assets/images/favicon.png')
print('icons written')
