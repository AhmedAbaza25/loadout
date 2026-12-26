// Saves the pictures of the READMEs from tiles.html. Needs Playwright, and Pillow for the .webp files.
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'readme-')), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2040, height: 1000 } });
  await p.goto('file://' + path.join(__dirname, 'tiles.html')); await p.waitForTimeout(1500);
  for (const id of await p.evaluate(() => [...document.querySelectorAll('.t')].map(e => e.id))) await p.locator('#' + id).screenshot({ path: path.join(to, id + '.png'), omitBackground: true });
  await b.close();
  execFileSync('python3', ['-c', 'import sys,os\nfrom PIL import Image\nfor f in os.listdir(sys.argv[1]): Image.open(sys.argv[1]+"/"+f).convert("RGBA").save(sys.argv[2]+"/"+f[:-4]+".webp",quality=88,method=6)', to, path.join(__dirname, '..')], { stdio: 'inherit' });
})();
