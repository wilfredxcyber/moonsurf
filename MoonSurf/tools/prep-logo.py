#!/usr/bin/env python3
"""
Optional tool: turn a supplied logo image into src/06-logo.js (the base64 mark the game embeds).

    python tools/prep-logo.py <logo.png> [src/06-logo.js] [tile-size]

Needs Python 3 + Pillow (pip install pillow). The game build itself only needs Node.

What it does, using only the pixels of YOUR file (nothing is invented):
  1. finds the background colour (the most common colour) and the mark (the first block of ink at the left of the image;
     a wordmark to its right is ignored),
  2. turns the mark into a coverage map (how white each pixel is). Compression halos around the mark are clamped away,
  3. if the mark is made of circles (the MoonPay mark is two), it measures each circle's centre and radius from ALL of
     its pixels (sub-pixel accurate) and renders those circles crisply at high resolution. Otherwise it upscales the
     coverage map and sharpens the edge,
  4. places the mark, centred, on a rounded square in the file's own background colour and writes a PNG data URL.

A small source image (the supplied mark is only 25 px wide) limits fidelity. A high-resolution file or an SVG would be
better: run this tool on it, or paste its data URL into src/06-logo.js.
"""
import sys, base64, io, collections, math
from PIL import Image, ImageDraw, ImageFilter

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else 'src/06-logo.js'
T = int(sys.argv[3]) if len(sys.argv) > 3 else 384          # tile size in px
MARK_FRAC = 0.56                                              # the mark spans this share of the tile
RADIUS = 0.26                                                 # corner radius as a share of the tile
SS = 4                                                        # supersampling for smooth edges

im = Image.open(src).convert('RGB')
W, H = im.size
px = im.load()
bg = collections.Counter(px[x, y] for x in range(W) for y in range(H)).most_common(1)[0][0]
white = (255, 255, 255)
vec = [white[i] - bg[i] for i in range(3)]
den = float(sum(v * v for v in vec))

def coverage(p):
    c = sum((p[i] - bg[i]) * vec[i] for i in range(3)) / den
    return max(0.0, min(1.0, c))

# ---- find the mark: the first run of columns that contain ink ----
cols = [any(coverage(px[x, y]) > 0.2 for y in range(H)) for x in range(W)]
x0 = cols.index(True)
x1 = x0
while x1 + 1 < W and cols[x1 + 1]:
    x1 += 1
ys = [y for y in range(H) for x in range(x0, x1 + 1) if coverage(px[x, y]) > 0.2]
y0, y1 = min(ys), max(ys)
pad = 3
x0, x1, y0, y1 = x0 - pad, x1 + pad, y0 - pad, y1 + pad
cw, ch = x1 - x0 + 1, y1 - y0 + 1
cov = [[coverage(px[x0 + x, y0 + y]) for x in range(cw)] for y in range(ch)]

# ---- connected pieces of the mark ----
seen = set()
regions = []
for y in range(ch):
    for x in range(cw):
        if cov[y][x] > .5 and (x, y) not in seen:
            st = [(x, y)]; seen.add((x, y)); reg = []
            while st:
                qx, qy = st.pop(); reg.append((qx, qy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = qx + dx, qy + dy
                    if 0 <= nx < cw and 0 <= ny < ch and (nx, ny) not in seen and cov[ny][nx] > .5:
                        seen.add((nx, ny)); st.append((nx, ny))
            regions.append(reg)

def roundish(reg):
    xs = [p[0] for p in reg]; ys2 = [p[1] for p in reg]
    w = max(xs) - min(xs) + 1; h = max(ys2) - min(ys2) + 1
    return abs(w - h) <= 1.5 and 0.70 <= len(reg) / float(w * h) <= 0.86

circles = None
if regions and all(roundish(r) for r in regions):
    # give every partly-covered pixel to the nearest piece, then fit centre and radius from the coverage-weighted pixels
    acc = [[0.0, 0.0, 0.0] for _ in regions]
    for y in range(ch):
        for x in range(cw):
            c = cov[y][x]
            if c <= 0.02:
                continue
            d = [min((x - px_) ** 2 + (y - py_) ** 2 for px_, py_ in reg) for reg in regions]
            k = d.index(min(d))
            acc[k][0] += c; acc[k][1] += c * (x + .5); acc[k][2] += c * (y + .5)
    circles = [(a[1] / a[0], a[2] / a[0], math.sqrt(a[0] / math.pi)) for a in acc]

if circles:
    minx = min(c[0] - c[2] for c in circles); maxx = max(c[0] + c[2] for c in circles)
    miny = min(c[1] - c[2] for c in circles); maxy = max(c[1] + c[2] for c in circles)
    bx, by = (minx + maxx) / 2.0, (miny + maxy) / 2.0
    side = max(maxx - minx, maxy - miny)
    s = MARK_FRAC * T / side
    m = Image.new('L', (T * SS, T * SS), 0)
    d = ImageDraw.Draw(m)
    laid = []
    for cx, cy, r in circles:
        u = ((cx - bx) * s + T / 2.0); v = ((cy - by) * s + T / 2.0); rr = r * s
        laid.append((u / T, v / T, rr / T))
        d.ellipse([(u - rr) * SS, (v - rr) * SS, (u + rr) * SS, (v + rr) * SS], fill=255)
    alpha = m.resize((T, T), Image.LANCZOS)
    method = 'measured %d circles' % len(circles)
else:
    # general marks: upscale the coverage map smoothly, then sharpen the edge back to a crisp anti-aliased line
    covimg = Image.new('L', (cw, ch))
    covimg.putdata([int(round(cov[y][x] * 255)) for y in range(ch) for x in range(cw)])
    pts = [(x, y) for y in range(ch) for x in range(cw) if cov[y][x] > .5]
    minx = min(p[0] for p in pts); maxx = max(p[0] for p in pts) + 1
    miny = min(p[1] for p in pts); maxy = max(p[1] for p in pts) + 1
    bx, by = (minx + maxx) / 2.0, (miny + maxy) / 2.0
    side = max(maxx - minx, maxy - miny)
    s = MARK_FRAC * T / side
    a = 1.0 / s
    big = covimg.transform((T, T), Image.AFFINE, (a, 0, bx - (T / 2.0) * a, 0, a, by - (T / 2.0) * a), resample=Image.BICUBIC)
    sigma = 0.55 * s
    big = big.filter(ImageFilter.GaussianBlur(sigma))
    k = math.sqrt(s * s + (2.355 * sigma) ** 2) / 1.5
    alpha = big.point(lambda v: int(max(0.0, min(1.0, (v / 255.0 - 0.5) * k + 0.5)) * 255))
    laid = []
    method = 'sharpened upscale'

# ---- rounded tile in the file's own background colour + the white mark ----
m2 = Image.new('L', (T * SS, T * SS), 0)
ImageDraw.Draw(m2).rounded_rectangle([0, 0, T * SS - 1, T * SS - 1], radius=RADIUS * T * SS, fill=255)
mask = m2.resize((T, T), Image.LANCZOS)
tile = Image.new('RGBA', (T, T), bg + (0,))
tile.paste(Image.new('RGBA', (T, T), bg + (255,)), (0, 0), mask)
mark = Image.new('RGBA', (T, T), white + (0,))
mark.putalpha(alpha)
tile = Image.alpha_composite(tile, mark)

buf = io.BytesIO()
tile.save(buf, 'PNG', optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode('ascii')
js = ('/* The MoonPay mark used throughout the game, prepared from the logo image supplied for this fan project by tools/prep-logo.py\n'
      '   (background colour #%02X%02X%02X taken from that file). Generated: do not edit by hand. MoonPay and its logo belong to MoonPay;\n'
      '   this is a fan-made game, not an official MoonPay product. */\n'
      "const MP_B64='data:image/png;base64,%s';\n") % (bg[0], bg[1], bg[2], b64)
open(out, 'w', encoding='utf8').write(js)
print('wrote %s  (%d bytes PNG, %d bytes base64)  tile %dpx  bg #%02X%02X%02X  [%s]' %
      (out, len(buf.getvalue()), len(b64), T, bg[0], bg[1], bg[2], method))
for u, v, r in laid:
    print('  circle in tile (fractions): cx %.4f cy %.4f r %.4f' % (u, v, r))
