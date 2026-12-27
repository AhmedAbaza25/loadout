"""Turns the pictures of the arcade into pixel art (make/desk/pixel.py), and cuts out what moves when somebody plays: the stick, straight and to four sides, and four buttons held down. The dots of the stick, and those that differ, are kept, so a part lies on the loop without an edge, and on what is drawn on the glass."""
import sys, runpy, os
from PIL import Image
g = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../desk/pixel.py')); w, h = g['w'], g['h']
at = {k: g['dots'](Image.open(f'{sys.argv[1]}/z-{k}.png').convert('RGB')).convert('RGB') for k in ['off', 'lit', 'l', 'r', 'u', 'd', '0', '1', '2', '3']}; px = {k: a.load() for k, a in at.items()}
def cut(k, *bases): return {(x, y): px[k][x, y] for y in range(h) for x in range(w) if any(px[k][x, y] != px[b][x, y] for b in bases)}
def box(*parts): xs = [x for p in parts for x, y in p]; ys = [y for p in parts for x, y in p]; return min(xs), min(ys), max(xs) + 1, max(ys) + 1
solid = {k: Image.open(f'{sys.argv[1]}/stick-{k}.png').convert('L').load() for k in 'lrudn'}; px['n'] = px['off']
stick = [cut(k, 'off') | {(x, y): px[k][x, y] for y in range(h) for x in range(w) if solid[k][x, y] > 128} for k in 'lrudn']; S = box(*stick); sw, sh = S[2] - S[0], S[3] - S[1]
near = [box(cut(k, 'off')) for k in '0123']; bw, bh = max(b[2] - b[0] for b in near), max(b[3] - b[1] for b in near); press = [cut(k, 'off', 'lit') for k in '0123']
sheet = Image.new('RGBA', (sw * 5 + bw * 4, max(sh, bh)))
for i, p in enumerate(stick):
    for (x, y), c in p.items(): sheet.putpixel((i * sw + x - S[0], y - S[1]), c + (255,))
for i, p in enumerate(press):
    for (x, y), c in p.items():
        a, b = x - near[i][0], y - near[i][1]
        if 0 <= a < bw and 0 <= b < bh: sheet.putpixel((sw * 5 + i * bw + a, b), c + (255,))
sheet.save(sys.argv[2].replace('.png', '-parts.png'), optimize=True)
print(os.path.basename(sys.argv[2]), 'stick', S[:2], (sw, sh), 'buttons', [b[:2] for b in near], (bw, bh), 'sheet', sheet.size)
