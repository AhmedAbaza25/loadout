"""Turns the small renders into pixel art: one palette of 40 colours and a light ordered dither. Saves the first as a PNG and all of them as a loop."""
import sys, glob
from PIL import Image
f = [Image.open(x).convert('RGB') for x in sorted(glob.glob(sys.argv[1] + '/[0-9]*.png'))]; w, h = f[0].size
both = Image.new('RGB', (w, h * 2)); both.paste(f[0]); both.paste(f[len(f) // 2], (0, h)); pal = both.quantize(40, method=Image.Quantize.MAXCOVERAGE, kmeans=4)
B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
def dots(a):
    p = a.load()
    for y in range(h):
        for x in range(w):
            d = (B[(y % 4) * 4 + x % 4] - 7.5) * .5; p[x, y] = tuple(max(0, min(255, round(c + d))) for c in p[x, y])
    return a.quantize(palette=pal, dither=Image.Dither.NONE)
out = [dots(a) for a in f]
out[0].save(sys.argv[2], optimize=True)
if len(out) > 1:
    r = [o.convert('RGB') for o in out]; r[0].save(sys.argv[2].replace('.png', '.webp'), save_all=True, append_images=r[1:], duration=130, loop=0, lossless=True, quality=60, method=4)
