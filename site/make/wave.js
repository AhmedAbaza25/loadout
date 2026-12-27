// Takes img/wave.webp, the picture that stands in for the cartridges of the first screen: node site/make/wave.js (needs Playwright and Pillow)
const { chromium } = require('playwright'), { execFileSync, spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
(async () => { const site = path.join(__dirname, '..'), s = spawn('python3', ['-m', 'http.server', '8131'], { cwd: site, stdio: 'ignore' }), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { await new Promise(r => setTimeout(r, 700)); const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.addInitScript(() => { window.HERO_TEST = { dpr: 2 } }); await p.goto('http://localhost:8131/');
    await p.waitForFunction(() => window.HERO_TEST.ready, null, { timeout: 60000 }); const u = await p.evaluate(async () => { const h = await HERO_TEST.ready; h.at(0); return document.querySelector('.wave canvas').toDataURL() });
    const t = path.join(os.tmpdir(), 'wave.png'); fs.writeFileSync(t, Buffer.from(u.split(',')[1], 'base64')); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=80,method=6)', t, path.join(site, 'img/wave.webp')]) }
  finally { await b.close(); s.kill() } })();
