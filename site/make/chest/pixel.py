"""Turns the small renders into pixel art on nothing: one palette and a light ordered dither. Saves them in one sheet, 9 in a line, that the page steps through."""
import sys, glob
from PIL import Image
f = [Image.open(x).convert('RGBA') for x in sorted(glob.glob(sys.argv[1] + '/*.png'))]; w, h = f[0].size
pick = [f[0], f[len(f) * 6 // 10], f[-1]]; seen = Image.new('RGB', (w, h * len(pick)), '#2b5a24')
for i, a in enumerate(pick): seen.paste(a, (0, i * h), a)
pal = seen.quantize(40, method=Image.Quantize.MAXCOVERAGE, kmeans=4); B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
sheet = Image.new('RGBA', (w * 9, h * -(-len(f) // 9)))
for i, a in enumerate(f):
    m = a.getchannel('A').point(lambda v: 255 if v > 127 else 0); c = a.convert('RGB'); p = c.load()
    for y in range(h):
        for x in range(w):
            d = (B[(y % 4) * 4 + x % 4] - 7.5) * .5; p[x, y] = tuple(max(0, min(255, round(v + d))) for v in p[x, y])
    sheet.paste(c.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB'), (i % 9 * w, i // 9 * h), m)
sheet.save(sys.argv[2], lossless=True, quality=100, method=6)
