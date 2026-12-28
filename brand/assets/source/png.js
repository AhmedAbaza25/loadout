// Turns the SVG files of a folder into PNG files.
const { chromium } = require('playwright'), fs = require('fs');
const dir = require('path').resolve(process.argv[2]);
const jobs = [['symbol-lime', 1024], ['symbol-white', 1024], ['symbol-black', 1024], ['lockup-on-dark', 1600], ['lockup-on-light', 1600], ['lockup-white', 1600]];
for (const s of [16, 20, 24, 32, 40, 48, 64, 128, 256, 300, 512, 1024]) jobs.push(['app-icon', s, 'app-icon-' + s]);
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [n, w, as] of jobs) {
    const s = fs.readFileSync(`${dir}/requeue-${n}.svg`, 'utf8'), [, , bw, bh] = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), h = Math.round(w * bh / bw);
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${w}px;height:${h}px}</style>${s}`);
    await p.screenshot({ path: `${dir}/png/requeue-${as || n + '-' + w}.png`, omitBackground: true });
  }
  await b.close();
})();
