// Takes img/cart-*.webp, the parts of a cartridge for a computer without 3D: node site/make/flat.js (needs Playwright and Pillow)
const { chromium } = require('playwright'), { execFileSync, spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
(async () => { const site = path.join(__dirname, '..'), s = spawn('python3', ['-m', 'http.server', '8134'], { cwd: site, stdio: 'ignore' }), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { await new Promise(r => setTimeout(r, 700)); const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); await p.addInitScript(() => { window.HERO_TEST = { dpr: 1 } }); await p.goto('http://localhost:8134/'); await p.waitForFunction(() => window.HERO_TEST.ready, null, { timeout: 60000 });
    /* 3.4 by 5.2 units, seen from the front and from so far that it has no perspective */
    const all = await p.evaluate(async () => { await HERO_TEST.ready; const { T, R, S, cards } = HERO_TEST.gl, cam = new T.PerspectiveCamera(2 * Math.atan(2.6 / 90) * 57.29578, 3.4 / 5.2, 1, 120), [c] = cards, out = {}; cam.position.z = 90; R.setPixelRatio(1); R.setSize(748, 1144, false); for (const x of cards) x.g.visible = x == c; c.g.position.set(0, 0, 0); c.g.rotation.set(0, 0, 0); c.g.scale.setScalar(1); c.g.parent.rotation.set(0, 0, 0);
      const [glass, hook, label] = c.g.children, take = (n, col, f) => { c.g.children.forEach(m => m.visible = f(m)); c.hook.color.set(col); c.hook.envMapIntensity = col == '#17191a' ? 1.1 : .85; R.render(S, cam); out[n] = R.domElement.toDataURL() };
      take('body', '#17191a', m => m != hook && m != label); take('hook', '#17191a', m => m == hook); take('lime', '#BEF800', m => m == hook);
      return out });
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'cart-')); for (const n in all) fs.writeFileSync(path.join(t, n + '.png'), Buffer.from(all[n].split(',')[1], 'base64'));
    execFileSync('python3', ['-c', `import sys
from PIL import Image
t,o=sys.argv[1:]
for n in('body','hook','lime'):Image.open(f'{t}/{n}.png').save(f'{o}/cart-{n}.webp',quality=84,method=6)
a=Image.open(f'{t}/hook.png').getchannel('A')
for n,c in(('side',(9,11,10)),('rim',(122,163,12))):
 i=Image.new('RGBA',a.size,c+(255,));i.putalpha(a);i.save(f'{o}/cart-{n}.webp',quality=70,method=6)`, t, path.join(site, 'img')], { stdio: 'inherit' }) }
  finally { await b.close(); s.kill() } })();
