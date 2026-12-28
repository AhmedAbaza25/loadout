"""Draws the Requeue symbol, traced from the maker's own drawing. The centre is 0,0 and turning it by 180 degrees gives the same shape."""
from math import hypot, acos, tan
W, T, B, R, C, M, R1, R2, X, YT, YB, RI, CI, R3, R4 = 130.04, 125.46, 70.56, 58.84, 7.38, 0.382, 9.04, 15.05, 75.14, 69.51, 19.1, 16.52, 8.1, 9.07, 15.05
def fillet(pts):
    d = []; n = len(pts)
    for i, (x, y, r) in enumerate(pts):
        ax, ay, _ = pts[i - 1]; bx, by, _ = pts[(i + 1) % n]
        ux, uy, vx, vy = ax - x, ay - y, bx - x, by - y
        lu, lv = hypot(ux, uy), hypot(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv
        k = r / tan(acos(ux * vx + uy * vy) / 2)
        d.append(f"{'L' if i else 'M'}{x+ux*k:.2f} {y+uy*k:.2f}A{r} {r} 0 0 {int(ux*vy < uy*vx)} {x+vx*k:.2f} {y+vy*k:.2f}")
    return ''.join(d) + 'Z'
def mark():
    turn = lambda l: l + [(-x, -y, r) for x, y, r in l]
    out = turn([(-W, -T, R), (C - M * T, -T, R1), (C - M * B, -B, R2), (W, -B, R)])
    hole = turn([(-X, -YT, RI), (CI - M * YT, -YT, R3), (CI - M * YB, -YB, R4), (X, -YB, RI)])
    return fillet(out) + fillet(hole), (2 * W, 2 * T)
