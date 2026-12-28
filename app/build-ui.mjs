/* Puts the app's screens together in dist/: the approved prototype, without its samples, and the bridge in ui/.
   `node build-ui.mjs --watch` does it again after every change. */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), proto = join(here, '../prototype'), dist = join(here, 'dist');
// family, package, weights, and the scripts it is needed for
const FONTS = [
  ['Instrument Sans', 'instrument-sans', [400, 500, 600, 700], ['latin', 'latin-ext']],
  ['IBM Plex Sans Arabic', 'ibm-plex-sans-arabic', [400, 600], ['arabic']],
];
const swap = (s, a, b) => { if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) throw new Error(`index.html changed, and this is not in it: ${a}`); return s.replace(a, b) };

async function build() {
  await mkdir(join(dist, 'fonts'), { recursive: true });
  let css = '';
  for (const [name, pkg, weights, sets] of FONTS) for (const w of weights) for (const set of sets) {
    const f = `${pkg}-${set}-${w}-normal.woff2`;
    await cp(join(here, 'node_modules/@fontsource', pkg, 'files', f), join(dist, 'fonts', f));
    const range = { arabic: 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF', 'latin-ext': 'U+0100-02FF,U+1E00-1EFF,U+20A0-20CF' }[set];
    css += `@font-face{font-family:"${name}";font-weight:${w};font-display:swap;src:url(fonts/${f}) format("woff2")${range ? `;unicode-range:${range}` : ''}}\n`;
  }
  await writeFile(join(dist, 'fonts.css'), css);
  let html = await readFile(join(proto, 'index.html'), 'utf8');
  html = swap(html, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts.css">');
  html = swap(html, /<script>try\{if\(sessionStorage[^]*?<\/script>\n/, '');
  html = swap(html, /<script src="data\.js">[^]*<script src="app\.js"><\/script>/, '<script src="hls.js"></script>\n<script src="scores.js"></script>\n<script src="live.js"></script>');
  await writeFile(join(dist, 'index.html'), html);
  await cp(join(here, 'node_modules/hls.js/dist/hls.light.min.js'), join(dist, 'hls.js'));
  await cp(join(here, 'ui/years.js'), join(dist, 'years.js'));
  await Promise.all([...['app.js', 'room.js', 'room', 'tv.js', 'gem.js', 'sound.js', 'cards.js', 'cards', 'widget-view.js', 'series.js', 'wrap.js', 'wrap2.js', 'tips.js', 'stuck.js', 'playnite.js', 'story.js', 'start.js', 'fresh.js', 'whatif.js', 'mood.js', 'look.js', 'daily.js', 'keep.js', 'twin.js', 'pad.js', 'scores.js', 'widget.css', 'style.css', 'stones', 'ranks', 'avatars'].map(f => cp(join(proto, f), join(dist, f), { recursive: true })), ...['live.js', 'widget.html', 'widget.js'].map(f => cp(join(here, 'ui', f), join(dist, f)))]);
  /* an inline <style> makes the app refuse every style="" on that page, which broke the widget once */
  for (const f of ['widget.html', 'index.html']) if (/<style/.test(await readFile(join(dist, f), 'utf8').catch(() => ''))) throw Error(`${f} has an inline <style>`);
}

await rm(dist, { recursive: true, force: true });
await build();
console.log('dist is ready');
if (process.argv.includes('--watch')) {
  let t; const again = () => { clearTimeout(t); t = setTimeout(() => build().then(() => console.log('updated'), e => console.error(e.message)), 150) };
  for (const d of [proto, join(here, 'ui')]) watch(d, { recursive: true }, again);
}
