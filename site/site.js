/* The page's own script. The stones and the widget are drawn by the app's code: gem.js, widget-view.js and widget.css are copies from prototype/. */
{
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)');

/* the version that people get now, when GitHub answers */
fetch('https://raw.githubusercontent.com/AhmedAbaza25/loadout-releases/main/latest.json').then(r => r.json()).then(v => { if (/^[\d.]+$/.test(v.version)) $('#ver').textContent = `, version ${v.version}` }).catch(() => {});

/* pages of the app */
const PAGES = {
  home: ['The game you played last is on top, with a note of where you stopped.', $('#win img').alt],
  library: ['Every launcher and folder together. Filter by launcher, drive, genre or how far you got.', 'Loadout’s Library page: covers of games from every launcher on shelves such as Playing now and Ready to play, with collections and filters above'],
  game: ['One page for each game, even when you have it in two launchers.', 'A game’s page: hours, last time played, achievements, progress and rating'],
};
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  const p = b.dataset.p, w = $('#win'), i = w.querySelector('img');
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-pressed', x == b));
  w.classList.remove('swap'); w.querySelector('source').srcset = `img/${p}-phone.webp`; i.src = `img/${p}.webp`; i.alt = PAGES[p][1]; $('#cap').textContent = PAGES[p][0]; void w.offsetWidth; w.classList.add('swap');
}));

/* the widget. A press on a game starts its clock, the way a game that opens does in the app */
const GAMES = [['eldenring', 'Elden Ring', 64], ['cyberpunk', 'Cyberpunk 2077', 33], ['stardew', 'Stardew Valley', 44], ['hollowknight', 'Hollow Knight', 70], ['hades', 'Hades', 78], ['rdr2', 'Red Dead Redemption 2', 31]];
let on = 0, from = Date.now() - 4128e3;
const drawWidget = () => {
  const f = new FormData($('#wf')), wide = innerWidth > 1140, few = innerWidth <= 640;
  $('#wdg').innerHTML = WIDGET({ look: f.get('look'), clear: +$('#w-clear').value, dir: 'row', shape: f.get('shape'), size: wide ? 'xl' : few ? 'm' : 'l', line: innerWidth <= 860 ? 3 : 0, names: 0, hot: '#c6ff00', round: 'soft', gap: 'm', bars: 1, time: 1, logo: 0, tap: 'play',
    games: GAMES.map(([id, t, pct], i) => ({ id, t, pct, img: [`img/covers/${id}.webp`], from: i == on ? from : 0, off: 0 })) });
};
$('#wf').addEventListener('input', drawWidget);
$('#wdg').addEventListener('click', e => { const b = e.target.closest('button[data-id]'), i = b ? GAMES.findIndex(g => g[0] == b.dataset.id) : -1; if (i < 0) return; if (i == on) on = -1; else { on = i; from = Date.now() } drawWidget(); $(`#wdg button[data-id="${b.dataset.id}"]`)?.focus() });
let wide; addEventListener('resize', () => { const k = (innerWidth > 1140) + (innerWidth > 860) + (innerWidth > 640); if (k != wide) { wide = k; drawWidget() } }); drawWidget();

/* stones: a rock until it is opened. The gem is drawn live when the graphics card is quick enough, and is a picture otherwise */
const STONES = { century: ['Century', 'Play one game for 100 hours', '#4a78ff'], firstfinish: ['First finish', 'Finish your first game', '#4df59a'], perfectionist: ['Perfectionist', 'Get every achievement in a game', '#ff7a26'], collector: ['Collector', 'Have 25 games in your library', '#b27bff'], saga: ['Whole saga', 'Finish every game of a series', '#5cf0d0'] };
const std = $('#std'), rock = $('#rock'), img = $('#gemimg'), opened = new Set; let now = 'century', loop = 0, turn = 0, slow = 0;
const say = () => { const [n, d] = STONES[now], o = opened.has(now); $('#gemsay').innerHTML = o ? `<b>${n}</b>${d}` : '<b>Ready to open</b>Press the rock'; rock.setAttribute('aria-label', o ? `${n}: ${d}` : 'Open the stone') };
const picks = () => { $('#picks').innerHTML = Object.entries(STONES).map(([k, [n]]) => `<button data-k="${k}" aria-pressed="${k == now}" aria-label="${n}"><img src="img/stone-${k}${opened.has(k) ? '' : '-rock'}.webp" alt="" width="64" height="64"></button>`).join('') };
const stop = () => { cancelAnimationFrame(loop); turn++; std.querySelector('canvas')?.remove(); img.hidden = false };
async function live() {
  if (still.matches || slow || !window.gemReady) return; const me = ++turn, G = await gemReady(); if (!G || me != turn) return;
  const px = Math.min(640, Math.round(rock.clientWidth * Math.min(2, devicePixelRatio))); G.cv.width = G.cv.height = px; G.draw(GEMS[now], { rx: -7, ry: 9, aa: 1 }); if (await G.done() > 60) { slow = 1; return } if (me != turn) return;
  img.hidden = true; img.after(G.cv); let x = 0, y = 0, tx = 0, ty = 0, seen = 1; const t0 = performance.now();
  const move = e => { const r = rock.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.x - r.width / 2) / r.width)); ty = Math.max(-1, Math.min(1, (e.clientY - r.y - r.height / 2) / r.height)) };
  addEventListener('pointermove', move, { passive: true }); const io = new IntersectionObserver(a => { seen = a[0].isIntersecting }); io.observe(rock);
  const f = n => { if (me != turn) { removeEventListener('pointermove', move); io.disconnect(); return } loop = requestAnimationFrame(f); if (!seen) return; const s = (n - t0) / 1e3; x += (tx - x) * .07; y += (ty - y) * .07; G.draw(GEMS[now], { rx: -7 - y * 24 + Math.sin(s * .7) * 3, ry: 9 + x * 34 + Math.sin(s * .5) * 9, aa: px > 430 ? 1 : 2, t: s }) };
  loop = requestAnimationFrame(f);
}
const show = k => { stop(); now = k; const o = opened.has(k); std.style.setProperty('--gc', STONES[k][2]); std.className = 'std' + (o ? ' open' : ''); img.src = `img/stone-${k}${o ? '' : '-rock'}.webp`; say(); picks(); if (o) live() };
rock.addEventListener('click', () => {
  if (opened.has(now) || std.classList.contains('crack')) return; const k = now, big = new Image; big.src = `img/stone-${k}.webp`; std.classList.add('crack');
  setTimeout(() => { opened.add(k); if (now != k) return picks(); show(k); std.classList.add('land') }, still.matches ? 0 : 620);
});
$('#picks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(b.dataset.k); $(`#picks [data-k="${b.dataset.k}"]`).focus() } });
show(now);
}
