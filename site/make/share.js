// Takes img/share.jpg, the picture that a link to the page shows in a chat: the first screen without its menu and button. node site/make/share.js (needs Playwright)
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
(async () => { const site = path.join(__dirname, '..'), s = spawn('python3', ['-m', 'http.server', '8143'], { cwd: site, stdio: 'ignore' }), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try { await new Promise(r => setTimeout(r, 700)); const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.addInitScript(() => { window.HERO_TEST = { dpr: 2 } }); await p.goto('http://localhost:8143/');
    await p.addStyleTag({ content: 'nav span,.lead,.cta,.fine,.play,.tag{display:none!important}.hero{min-height:630px!important;padding-bottom:44px!important}.say{font-size:74px!important;width:640px!important}.logo{height:42px!important}' });
    await p.waitForFunction(() => window.HERO_TEST.ready, null, { timeout: 60000 }); await p.evaluate(async () => { (await HERO_TEST.ready).at(0) }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(site, 'img/share.jpg'), type: 'jpeg', quality: 86 }) }
  finally { await b.close(); s.kill() } })();
