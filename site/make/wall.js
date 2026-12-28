// Takes img/wall.webp, the wallpaper on the monitor: the logo, large and lit. node site/make/wall.js (needs Playwright and Pillow)
const { chromium } = require('playwright'), { execFileSync, spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
(async () => { const site = path.join(__dirname, '..'), s = spawn('python3', ['-m', 'http.server', '8135'], { cwd: site, stdio: 'ignore' }), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { await new Promise(r => setTimeout(r, 700)); const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); await p.addInitScript(() => { window.HERO_TEST = { dpr: 1 } }); await p.addInitScript({ path: path.join(__dirname, 'mark.js') }); await p.goto('http://localhost:8135/'); await p.waitForFunction(() => window.HERO_TEST.ready, null, { timeout: 60000 });
    const u = await p.evaluate(async () => { await HERO_TEST.ready; const { T, R, S, cards } = HERO_TEST.gl, cam = new T.PerspectiveCamera(36, 16 / 9, .1, 60); cam.position.z = 15; R.setPixelRatio(1); R.setSize(2400, 1350, false); const all = cards[0].g.parent; all.rotation.set(0, 0, 0); for (const c of cards) c.g.visible = false;
      const g = new T.Group, m = cards[0].hook.clone(); m.color.set('#BEF800'); m.envMapIntensity = .9; for (const i of [0, 1]) g.add(new T.Mesh(T.toCreasedNormals(new T.ExtrudeGeometry(MARK.shape(T, i, 8.4), { depth: 1, bevelEnabled: true, bevelThickness: .3, bevelSize: .16, bevelOffset: -.16, bevelSegments: 8 }), .6), m)); g.position.set(.7, 0, 0); g.rotation.set(-.14, -.52, -.1); all.add(g); R.render(S, cam); return R.domElement.toDataURL() });
    const t = path.join(os.tmpdir(), 'wall.png'); fs.writeFileSync(t, Buffer.from(u.split(',')[1], 'base64')); execFileSync('python3', ['-c', `import sys
from PIL import Image
a=Image.open(sys.argv[1]);w,h=a.size
g=Image.new('RGB',(64,36));p=g.load()
for y in range(36):
 for x in range(64):
  d=min(1,(((x-36)/34)**2+((y-19)/22)**2)**.5);k=(1-d)**1.6;p[x,y]=(int(6+52*k),int(20+84*k),int(14+10*k))
g=g.resize((w,h),Image.BICUBIC);g.paste(a,(0,0),a);g.resize((1600,900),Image.LANCZOS).save(sys.argv[2],quality=80,method=6)`, t, path.join(site, 'img/wall.webp')], { stdio: 'inherit' }) }
  finally { await b.close(); s.kill() } })();
