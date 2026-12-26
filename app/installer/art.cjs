// Draws the pictures of the Windows installer: the logo filling with light, and the buttons.
// node installer/art.cjs   (needs Playwright, and Python with Pillow). The result is kept in src-tauri/nsis/art.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const out = path.join(__dirname, '../src-tauri/nsis/art'), STEPS = 8;
const src = fs.readFileSync(path.join(__dirname, '../../prototype/app.js'), 'utf8'), [a, b] = [...src.match(/const LOCKUP=\[(.*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const page = `<style>*{margin:0;box-sizing:border-box}body{background:#0B0C0D;font:600 15.5px "Segoe UI","Instrument Sans",system-ui,sans-serif}
#l{position:absolute;left:0;top:0;width:160px;height:160px;background:#0B0C0D;overflow:hidden}#l i{position:absolute;inset:0;background:radial-gradient(closest-side,#C6FF00,transparent);opacity:calc(var(--v)*.17)}
svg{position:absolute;left:30px;top:30px;width:100px;height:100px;fill:#24282b}svg+svg{fill:#C6FF00;clip-path:inset(calc(92% - var(--v)*84%) 0 0 0)}
.b{position:absolute;left:0;width:200px;height:46px;background:#0B0C0D}.b span{display:grid;place-items:center;height:46px;border-radius:23px;background:#C6FF00;color:#0B0C0D}</style>
<div id="l"><i></i>${[1, 2].map(() => `<svg viewBox="0 0 100 100"><path d="${a}"/><path d="${b}"/></svg>`).join('')}</div>${['Install', 'Update', 'Open Loadout'].map((t, i) => `<div class="b" id="b${i}" style="top:${200 + i * 60}px"><span>${t}</span></div>`).join('')}`;
(async () => {
  fs.rmSync(out, { recursive: true, force: true }); const w = await chromium.launch();
  await Promise.all([100, 125, 150, 175, 200].map(async z => {
    const d = path.join(out, String(z)); fs.mkdirSync(d, { recursive: true }); const p = await w.newPage({ deviceScaleFactor: z / 100, viewport: { width: 400, height: 420 } }); await p.setContent(page);
    for (let i = 0; i <= STEPS; i++) { await p.evaluate(v => document.body.style.setProperty('--v', v), i / STEPS); await p.locator('#l').screenshot({ path: path.join(d, `logo${i}.png`) }) }
    for (const [i, n] of ['install', 'update', 'open'].entries()) await p.locator('#b' + i).screenshot({ path: path.join(d, n + '.png') });
  }));
  await w.close();
  execFileSync('python3', ['-c', `import sys,glob,os
from PIL import Image
for f in glob.glob(sys.argv[1]+'/*/*.png'):
    Image.open(f).convert('RGB').quantize(256, dither=Image.Dither.NONE).save(f[:-4]+'.bmp'); os.remove(f)`, out]);
})();
