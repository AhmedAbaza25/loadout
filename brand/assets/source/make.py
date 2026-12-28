"""Makes every Requeue logo file: python3 make.py <folder>, then node png.js <folder>, then python3 make.py <folder> ico"""
import sys, os
from mark import mark
from word import word
LIME, DARK, TEXT = '#C6FF00', '#0B0C0D', '#F4F5F2'
def svg(box, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img" aria-label="Requeue">{body}</svg>\n'
def symbol(col, at=''):
    d, size = mark()
    return f'<path fill="{col}" fill-rule="evenodd"{at} d="{d}"/>', size
def main(out):
    os.makedirs(out + '/png', exist_ok=True)
    put = lambda n, s: open(f'{out}/{n}.svg', 'w').write(s)
    for n, c in (('lime', LIME), ('white', '#FFFFFF'), ('black', DARK)):
        g, (w, h) = symbol(c); put('requeue-symbol-' + n, svg(f'{-w/2:.1f} {-h/2:.1f} {w:.1f} {h:.1f}', g))
    d, wide = word()
    k = 148 / symbol('')[1][1]; sw = symbol('')[1][0] * k; gap = 44          # the symbol beside the word, centred on its small letters
    for n, c, t in (('on-dark', LIME, TEXT), ('on-light', DARK, DARK), ('white', '#FFFFFF', '#FFFFFF')):
        g, _ = symbol(c, f' transform="translate({sw/2:.2f} 74) scale({k:.4f})"')
        put('requeue-lockup-' + n, svg(f'0 0 {sw+gap+wide:.1f} 148', g + f'<path fill="{t}" transform="translate({sw+gap:.2f} 22.5)" d="{d}"/>'))
    put('requeue-word-white', svg(f'0 9 {wide} 106', f'<path fill="{TEXT}" d="{d}"/>'))
    tile = f'<rect width="100" height="100" rx="22" fill="{DARK}"/>'
    put('requeue-app-icon', svg('0 0 100 100', tile + symbol(LIME, ' transform="translate(50 50) scale(.25)"')[0]))
def ico(out):
    from PIL import Image
    im = [Image.open(f'{out}/png/requeue-app-icon-{s}.png') for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)]
    im[-1].save(out + '/requeue.ico', sizes=[i.size for i in im], append_images=im[:-1])
if __name__ == '__main__':
    ico(sys.argv[1]) if sys.argv[2:] == ['ico'] else main(sys.argv[1])
