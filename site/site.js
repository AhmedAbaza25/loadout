/* The page's own script. The stones and the widget are drawn by the app's code: gem.js, widget-view.js and widget.css are copies from prototype/. */
{
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)');

/* the version that people get now, when GitHub answers */
/* the small download button shows between the first screen and the last */
/* the slim header, with the download in it: it comes when you scroll up, and goes when you scroll down or a large download button is in view */
{ const bar = $('#slim'), near = new Set; let was = scrollY, up = 0; const show = on => { bar.classList.toggle('on', on); document.documentElement.classList.toggle('slimmed', on) };
const eye = new IntersectionObserver(l => { for (const e of l) near[e.isIntersecting ? 'add' : 'delete'](e.target); if (near.size) show(false) }); for (const q of ['#top', '.glass']) eye.observe($(q));
addEventListener('scroll', () => { const d = scrollY - was; was = scrollY; if (d > 0) { up = 0; if (d > 2) show(false) } else if ((up -= d) > 24 && !near.size) show(true) }, { passive: true }) }
/* a phone cannot open the installer, so there the buttons send the page to the PC */
const PHONE = /Android|iPhone|iPad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent), OS = PHONE ? '' : /Macintosh/.test(navigator.userAgent) ? 'mac' : /Linux|X11/.test(navigator.userAgent) && !/CrOS/.test(navigator.userAgent) ? 'linux' : '';
if (PHONE && navigator.share) for (const a of document.querySelectorAll('.dl')) { a.lastChild.textContent = a.matches('.get') ? 'Send to my PC' : 'Send it to my PC'; a.querySelector('use').setAttribute('href', '#i-send'); a.addEventListener('click', e => { e.preventDefault(); navigator.share({ title: document.title, url: location.href.split('#')[0] }).catch(() => {}) }) }
/* nor can a Mac or a Linux PC: a Mac copies the link for the PC, and Linux says that its version is coming and leads to the page it will be on */
if (OS) { document.documentElement.dataset.os = OS; const say = (a, long, short) => a.lastChild.textContent = a.matches('.get') ? short : long, words = { mac: ['For Windows PCs only. ', 'Loadout is for Windows only'], linux: ['Ready for Windows now. ', 'Windows now, Linux soon'] }[OS]; $('.hero .fine').prepend(words[0]); $('.glass .ask').textContent = words[1];
for (const a of document.querySelectorAll('.dl')) if (OS == 'linux') { say(a, 'Coming soon to Linux', 'Linux: soon'); a.querySelector('svg').remove(); a.href = 'https://github.com/AhmedAbaza25/loadout-releases' } else { say(a, 'Copy the link for my PC', 'Copy link'); a.querySelector('use').setAttribute('href', '#i-send'); let back = 0;
a.addEventListener('click', async e => { e.preventDefault(); const link = document.querySelector('[rel=canonical]').href; let ok = 1; try { await navigator.clipboard.writeText(link) } catch { const t = document.createElement('textarea'); t.value = link; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); a.focus() }
say(a, ok ? 'Link copied' : 'Open this page on your PC', ok ? 'Copied' : 'Open on a PC'); clearTimeout(back); back = setTimeout(() => say(a, 'Copy the link for my PC', 'Copy link'), 2600) }) } }
/* where the page is online, make/online.sh adds Vercel's counter, which uses no cookies. A press on a download button shows there as a page of its own, because the free plan counts pages only. Nothing is counted anywhere else */
{ const name = OS ? { mac: '/copy-link', linux: '/coming-to-linux' }[OS] : PHONE && navigator.share ? '/send-to-my-pc' : '/download'; for (const a of document.querySelectorAll('.dl')) a.addEventListener('click', () => window.va?.('pageview', { route: name, path: name })) }
fetch('https://raw.githubusercontent.com/AhmedAbaza25/loadout-releases/main/latest.json').then(r => r.json()).then(v => { if (/^[\d.]+$/.test(v.version)) $('#ver').textContent = `, version ${v.version}` }).catch(() => {});

/* the inventory on the first screen: five slots, like a player's item bar. It goes from one to the next until somebody picks one */
{ const box = $('#inv'), all = [...box.querySelectorAll('button')], [name, text] = box.querySelector('p').children; let n = 0, timer = 0;
const pick = i => { n = i; all.forEach((b, k) => b.setAttribute('aria-pressed', k == i)); name.textContent = all[i].getAttribute('aria-label'); text.textContent = all[i].dataset.t };
all.forEach((b, i) => { for (const e of ['click', 'pointerenter']) b.addEventListener(e, () => { clearInterval(timer); pick(i) }) });
if (!still.matches) timer = setInterval(() => document.hidden || pick((n + 1) % all.length), 2600) }

/* a folder that Loadout reads: a light goes down the list, and each name turns into its game. It runs when the list comes into view and on the button */
{ const box = $('#dir'), rows = [...box.querySelectorAll('li')], path = box.querySelector('.path span'); let timers = [];
const read = () => { timers.forEach(clearTimeout); box.classList.remove('done'); rows.forEach(r => r.classList.remove('got')); path.textContent = 'Reading'; void box.offsetWidth; box.classList.add('go');
timers = [...rows.map((r, i) => setTimeout(() => r.classList.add('got'), 420 + i * 368)), setTimeout(() => { box.classList.replace('go', 'done'); path.textContent = '4 games found' }, 560 + rows.length * 368)] };
if (matchMedia('(prefers-reduced-motion:reduce)').matches) { rows.forEach(r => r.classList.add('got')); path.textContent = '4 games found'; $('#scan').remove() } else { box.classList.add('wait'); new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); read() } }, { threshold: .45 }).observe(box); $('#scan').addEventListener('click', read) } }

/* pages of the app: the window stays in view while you scroll, and the pages pass through it in a stream, like the cartridges: one turns away to the upper left while the next turns to face you from the lower right. With reduced motion, or on a very low screen, they stand one under another */
{
const box = $('#pages'), wins = [...box.querySelectorAll('.win')], caps = [...box.querySelectorAll('.cap')], last = wins.length - 1, hero = $('.hero'); let at = 0, far = 1, raf = 0, shown = -2;
const ease = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
const place = () => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / (r.height - innerHeight - parseFloat(getComputedStyle(box).paddingBottom)))) * last };
/* from the first screen to here: far goes from 1 to 0 while this section comes up. The first screen fades and sinks back, and the first window stands up out of its tilt and fades in */
const away = () => Math.max(0, Math.min(1, box.getBoundingClientRect().top / innerHeight));
const paint = () => { hero.style.setProperty('--out', ease(1 - far, .06, .8).toFixed(3)); wins.forEach((w, i) => {
  const t = at - i, s = Math.sign(t) * ease(Math.abs(t), .12, 1), a = Math.abs(s); // 0 is in place, -1 is still to come, 1 is gone
  w.style.cssText = `z-index:${s > 0 ? 1 : 2};visibility:${a < .995 ? 'visible' : 'hidden'};--dim:${(a * .6).toFixed(3)};transform:perspective(1700px) translate3d(${(-s * 118).toFixed(2)}vw,${(-s * 72).toFixed(2)}vh,${(-a * 620).toFixed(1)}px) rotateX(${(a * 14).toFixed(2)}deg) rotateY(${(s * 46).toFixed(2)}deg) rotateZ(${(a * 13).toFixed(2)}deg)`;
  if (!i && far) { const e = ease(far, .04, .9); w.style.cssText += `;opacity:${(1 - ease(far, .42, .96)).toFixed(3)};transform-origin:50% 0;transform:perspective(1500px) translate3d(0,${(e * 9).toFixed(2)}vh,0) rotateX(${(e * 48).toFixed(2)}deg) scale(${(1 - e * .14).toFixed(3)})` }
}) };
const step = () => {
  const to = place(), d = to - at, gone = away(), g = gone - far; at = Math.abs(d) < .0006 ? to : at + d * .16; far = Math.abs(g) < .0006 ? gone : far + g * .2; paint(); const n = far > .3 ? -1 : Math.abs(at - Math.round(at)) < .24 ? Math.round(at) : -1; if (n != shown) { shown = n; caps.forEach((c, i) => c.classList.toggle('on', i == n)) }
  raf = at == to && far == gone ? 0 : requestAnimationFrame(step);
};
const low = matchMedia('(max-height:480px)'); // a phone on its side has no room for a name and a window at once
const set = () => { const on = !still.matches && !low.matches; box.classList.toggle('roll', on); if (on) { at = place(); far = away(); step() } else { hero.style.removeProperty('--out'); for (const w of wins) w.style.cssText = '' } };
const wake = () => { if (box.classList.contains('roll')) raf ||= requestAnimationFrame(step) }; addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); still.addEventListener('change', set); low.addEventListener('change', set); set();
}

/* the widget, with the app's ready looks (WPRE in prototype/app.js) and its sizes. Surprise me mixes the rest of the app's options too. A press on a game starts its clock, the way a game that opens does in the app */
{
const GAMES = [['eldenring', 'Elden Ring', 64], ['cyberpunk', 'Cyberpunk 2077', 33], ['stardew', 'Stardew Valley', 44], ['hollowknight', 'Hollow Knight', 70], ['hades', 'Hades', 78], ['rdr2', 'Red Dead Redemption 2', 31]];
const base = { look: 'glass', clear: 20, shape: 'tall', size: 'm', dir: 'row', names: 0, round: 'soft', gap: 'm', bars: 0 }, READY = { Shelf: {}, Dock: { look: 'solid', clear: 0, shape: 'square', size: 's', round: 'round', gap: 's' }, Posters: { look: 'art', clear: 15, size: 'l', names: 1, bars: 1 }, Column: { look: 'solid', clear: 30, shape: 'square', dir: 'col' } };
const SIZES = { s: 'S', m: 'M', l: 'L' };
const form = $('#wf'), stage = $('#wdg'); let W = { ...base }, look = 'Shelf', spot = 4, on = 0, from = Date.now() - 4128e3;
const seg = (k, name, o) => `<fieldset><legend>${name}</legend><div>${Object.entries(o).map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>`;
form.innerHTML = seg('look', '<span class="sr">Look</span>', Object.fromEntries(Object.keys(READY).map(k => [k, k]))) + seg('size', '<span class="sr">Size</span>', SIZES) + '<button type="button" data-mix>Surprise me</button>';
const draw = () => {
  for (const e of form.elements.look) e.checked = e.value == look; form.elements.size.value = W.size;
  /* one line when the place has room for five or six, and two even lines when it has not */
  const w = { s: 52, m: 76, l: 108 }[W.size], g = 1 + { s: .07, m: .14, l: .26 }[W.gap], col = W.dir == 'col', room = (col ? stage.clientHeight : stage.clientWidth) - 28, one = col ? w * (W.shape == 'tall' ? 1.5 : 1) + w * (g - 1) + (W.names ? 24 : 0) : w * g;
  const fit = Math.floor((room + w * (g - 1)) / one), show = fit == 5 ? 5 : 6, old = stage.firstElementChild?.getBoundingClientRect(); stage.style.placeItems = `${['start', 'center', 'end'][spot / 3 | 0]} ${['start', 'center', 'end'][spot % 3]}`;
  stage.innerHTML = WIDGET({ ...W, line: fit > 4 ? show : Math.max(col ? 1 : 2, Math.min(3, fit)), hot: '#c6ff00', time: 1, logo: 0, tap: 'play', art: 'img/covers/eldenring-l.webp', games: GAMES.slice(0, show).map(([id, t, pct], i) => ({ id, t, pct, img: [`img/covers/${id}.webp`], from: i == on ? from : 0, off: 0 })) });
  /* a widget that is larger than its place is drawn smaller, so the desktop never changes its height */
  const e = stage.firstElementChild, z = Math.min(1, stage.clientWidth / e.offsetWidth, stage.clientHeight / e.offsetHeight); if (z < 1) e.style.zoom = z;
  const n = e.getBoundingClientRect(), x = old ? old.x + old.width / 2 - n.x - n.width / 2 : 0, y = old ? old.y + old.height / 2 - n.y - n.height / 2 : 0; if (!still.matches && Math.abs(x) + Math.abs(y) > 2) e.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1)' });
};
form.addEventListener('input', e => { const { name: k, value: v } = e.target; if (k == 'look') { look = v; spot = 4; W = { ...base, ...READY[v] } } else W.size = v; draw() });
form.addEventListener('click', e => { if (!e.target.closest('[data-mix]')) return; const any = a => a[Math.random() * a.length | 0], was = JSON.stringify([W, spot]); look = ''; do { W = { look: any(['glass', 'solid', 'art']), clear: any([0, 10, 20, 35, 50, 100]), shape: any(['tall', 'square']), size: any(['s', 'm', 'l']), dir: any(['row', 'row', 'col']), names: any([0, 0, 1]), round: any(['sharp', 'soft', 'round']), gap: any(['s', 'm', 'l']), bars: any([0, 1]) }; spot = any([0, 1, 2, 3, 4, 5, 6, 7, 8]) } while (JSON.stringify([W, spot]) == was); draw() });
stage.addEventListener('click', e => { const b = e.target.closest('button[data-id]'), i = b ? GAMES.findIndex(g => g[0] == b.dataset.id) : -1; if (i < 0) return; if (i == on) on = -1; else { on = i; from = Date.now() } draw(); stage.querySelector(`button[data-id="${b.dataset.id}"]`)?.focus() });
let was = 0; new ResizeObserver(() => { const w = stage.clientWidth; if (w != was) { was = w; draw() } }).observe(stage);
}

/* the clock of the desktop */
const tick = () => { const d = new Date; $('#now').innerHTML = `${d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}<br>${d.toLocaleDateString('en', { day: 'numeric', month: 'short' })}` }; tick(); setInterval(tick, 15e3);

/* the mood tile: a mood and a length, and a game that fits. The moods are the app's */
const MOOD = {
  chill: ['Calm', ['stardew', 'Stardew Valley', 'Farming, relaxing'], ['subnautica', 'Subnautica', 'Underwater, exploration']],
  rush: ['Rush', ['hades', 'Hades', 'Hack and slash, fast'], ['forza5', 'Forza Horizon 5', 'Racing, open world']],
  hard: ['Challenge', ['celeste', 'Celeste', 'Precise jumps, difficult'], ['eldenring', 'Elden Ring', 'Souls-like, difficult']],
  story: ['Story', ['outerwilds', 'Outer Wilds', 'Mystery, space'], ['disco', 'Disco Elysium', 'Story rich, detective']],
  think: ['Think', ['portal2', 'Portal 2', 'Puzzle, first person'], ['factorio', 'Factorio', 'Automation, building']],
  roam: ['Explore', ['ori', 'Ori and the Will of the Wisps', 'Metroidvania, beautiful'], ['rdr2', 'Red Dead Redemption 2', 'Open world, western']],
  coop: ['Together', ['halo', 'Halo Infinite', 'Shooter, multiplayer'], ['seaofthieves', 'Sea of Thieves', 'Pirates, co-op']],
};
{
const box = $('#mood'), deck = box.querySelector('.deck'); let m = 'chill', l = 0;
box.querySelector('.moods').innerHTML = Object.entries(MOOD).map(([k, [n]]) => `<button data-m="${k}" aria-pressed="${k == m}"><svg aria-hidden="true"><use href="#i-${k}"/></svg>${n}</button>`).join('');
box.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) m = b.dataset.m; else l = +b.dataset.l;
  for (const x of box.querySelectorAll('button')) x.setAttribute('aria-pressed', x.dataset.m ? x.dataset.m == m : +x.dataset.l == l);
  const g = MOOD[m][1 + l], [under, top] = deck.children; box.querySelector('.ans').innerHTML = `<b>${g[1]}</b><span>${g[2]}</span>`;
  if (top.src.includes(`/${g[0]}-l.`)) return; under.src = `img/covers/${g[0]}-l.webp`; deck.prepend(top); under.className = 'deal'; top.className = '';
});
}

/* the cut between two sections slides along its edge while you scroll, and the clock of the play time tile runs */
const cuts = [...document.querySelectorAll('.cut')]; let due = 0;
const slide = () => { due = 0; for (const c of cuts) { const y = c.parentElement.getBoundingClientRect().top / innerHeight; if (y > -.2 && y < 1.3) c.style.setProperty('--x', `${((y - .5) * 52).toFixed(2)}vw`) } };
if (!still.matches) { addEventListener('scroll', () => due ||= requestAnimationFrame(slide), { passive: true }); slide() }
const t0 = Date.now() - 4132e3, two = n => String(n).padStart(2, '0');
setInterval(() => { if (document.hidden) return; const s = (Date.now() - t0) / 1e3 | 0; $('#clock').textContent = `${s / 3600 | 0}:${two((s / 60 | 0) % 60)}:${two(s % 60)}` }, 1e3);

/* the card of the year: it leans to the pointer and catches the light, and sways when nobody touches it */
{
const box = $('#tilt'), card = box.querySelector('.card'); let x = 0, y = 0, tx = 0, ty = 0, on = false, seen = false, raf = 0;
const lean = n => {
  raf = seen ? requestAnimationFrame(lean) : 0; if (!on) { tx = Math.sin(n / 1700) * .42; ty = Math.cos(n / 2300) * .32 }
  x += (tx - x) * .09; y += (ty - y) * .09; card.style.cssText = `--rx:${(-y * 13).toFixed(2)}deg;--ry:${(x * 17).toFixed(2)}deg;--gx:${(50 + x * 48).toFixed(1)}%;--gy:${(50 + y * 48).toFixed(1)}%;--sx:${(-x * 26).toFixed(1)}px;--sy:${(34 - y * 20).toFixed(1)}px`;
};
if (!still.matches) {
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); on = true; tx = Math.max(-1, Math.min(1, (e.clientX - r.x) / r.width * 2 - 1)); ty = Math.max(-1, Math.min(1, (e.clientY - r.y) / r.height * 2 - 1)); box.classList.add('on') });
  box.addEventListener('pointerleave', () => { on = false; box.classList.remove('on') });
  new IntersectionObserver(a => { seen = a[0].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(lean) }).observe(box);
}
}

/* the question. The hours are the ones on the card beside it */
$('#quiz').addEventListener('click', e => {
  const b = e.target.closest('button'), q = $('#quiz'), all = [...q.querySelectorAll('.opts button')]; if (!b) return;
  if (b.className == 'again') { q.classList.remove('told'); for (const x of all) { x.className = ''; x.disabled = false; x.querySelector('b').textContent = '' } q.querySelector('.res').textContent = 'Press a game to guess.'; all[0].focus(); return }
  const right = b.dataset.h == 106; q.classList.add('told');
  for (const x of all) { x.disabled = true; x.className = (x.dataset.h == 106 ? 'top ' : '') + (x == b ? 'mine' : ''); const to = +x.dataset.h, n = x.querySelector('b'), s = performance.now(), up = t => { const k = still.matches ? 1 : Math.min(1, (t - s) / 900); n.textContent = `${Math.round(to * (1 - (1 - k) ** 3))} h`; if (k < 1 && x.disabled) requestAnimationFrame(up) }; up(s) }
  q.querySelector('.res').innerHTML = `${right ? 'You got it.' : 'Not that one.'} Elden Ring took 106 hours. <button class="again">Ask me again</button>`;
});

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
/* the chest beside "Your library stays on your PC": it plays once when it comes into view, and again when pressed */
{ const box = $('#chest'), LAST = 44, at = f => { box.style.backgroundPosition = `${f % 9 / 8 * 100}% ${Math.floor(f / 9) / 4 * 100}%` }; let raf = 0;
if (still.matches) box.disabled = true; else { const play = () => { cancelAnimationFrame(raf); let t0 = 0; const step = t => { t0 ||= t; const f = Math.min(LAST, Math.floor((t - t0) / 68)); at(f); if (f < LAST) raf = requestAnimationFrame(step) }; raf = requestAnimationFrame(step) };
at(0); box.addEventListener('click', play); const io = new IntersectionObserver(a => { if (a[0].isIntersecting) { io.disconnect(); play() } }, { threshold: .75 }); io.observe(box) } }
}
