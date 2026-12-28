/* Requeue on a TV: one game at a time over the whole screen, read from the sofa and moved with a controller, the arrow keys or a mouse.
   Everything on it is sized by `--t`, a share of the screen, so it reads the same on a 1080p and a 4K TV.
   pad.js hands every press to `press` while this is open. Load before app.js, which calls TVMODE once with the parts it shares. */
const TVMODE = X => {
const { esc, ic, A, dlg, game, games, pic, cover, title, hrsText, agoText, clock, ico, ach, unlocked, still, save, toast, face, counts, offline } = X, S = () => X.S;
const Q = (k, v) => v === undefined ? S().ui.tv[k] : (S().ui.tv[k] = v, save());
const RM = ROOM(X), LOOKS = { box: 'Game boxes', deck: 'Icons on top', row: 'A row', wall: 'A wall' }, look = () => LOOKS[Q('look')] ? Q('look') : 'box';
let box = null, turned = 0, cur = '', was = null, row = 0, at = {}, view = 'home', sub = { r: 0, c: 0 }, id = '', q = '', idle = 0, asleep = 0, beat = 0, sig = '', done = null, bgWas = '', doneT = 0;
const $ = s => box?.querySelector(s), $$ = s => [...(box?.querySelectorAll(s) || [])];

/* ---------- what stands on the shelves ---------- */
const ready = g => g.inst == 'installed' && !g.lost && !offline(g);
function shelves() {
  const all = S().games.filter(g => !g.tool && !g.left), last = [...all].sort(X.byLast), here = last.filter(ready);
  return [['Keep playing', here.filter(g => X.played(g) && g.stat != 'done' && g.stat != 'archived').slice(0, 16)], ['Ready to play', here], [X.monName(), X.slots().filter(Boolean)], ...X.colOrder().map(c => [c.n, X.inCol(c)]), ['Completed', last.filter(g => g.stat == 'done')], ['All games', [...all].sort((a, b) => a.t.localeCompare(b.t))]].filter(x => x[1].length);
}
let shelf = [];
const list = () => shelf[row]?.[1] || [], pos = () => Math.min(at[shelf[row]?.[0]] || 0, Math.max(0, list().length - 1)), here = () => view == 'game' ? game(id) : view == 'find' ? (cur[0] == '#' && game(cur.slice(1))) || found()[0] : list()[pos()];

/* ---------- the sound of moving ---------- */
let ac = null;
function snd(k) {
  if (!Q('snd') || !box) return; const hiss = () => { const b = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), d = b.getChannelData(0), g = ac.createGain(), s = ac.createBufferSource(); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); s.buffer = b; g.gain.value = .035; s.connect(g).connect(ac.destination); s.start() }; try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state == 'suspended') ac.resume(); const t = ac.currentTime + .005;
    const n = (f, d, v, w = 0, to = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t + w); o.frequency.exponentialRampToValueAtTime(to, t + w + d); g.gain.setValueAtTime(0, t + w); g.gain.linearRampToValueAtTime(v, t + w + .004); g.gain.exponentialRampToValueAtTime(.0001, t + w + d); o.connect(g).connect(ac.destination); o.start(t + w); o.stop(t + w + d + .02) };
    if (k == 'move') n(620, .05, .05, 0, 560); else if (k == 'row') { n(440, .07, .06, 0, 520); n(660, .08, .04, .04) } else if (k == 'end') n(170, .07, .07, 0, 140); else if (k == 'in') { n(523, .1, .06); n(784, .16, .06, .06) } else if (k == 'out') { n(660, .09, .05); n(440, .14, .05, .06) }
    else if (k == 'play') [392, 523, 659, 784, 1047].forEach((f, i) => n(f, .5 - i * .04, .07, i * .07)); else if (k == 'turn') { n(300, .14, .05, 0, 520); n(180, .1, .05, .12, 120) } else if (k == 'drop') n(880, .5, .03, 0, 440); else if (k == 'lid') n(140, .4, .06, 0, 260); else if (k == 'seat') { n(1500, .03, .06); n(210, .08, .08, .02, 120) } else if (k == 'click') { n(2300, .02, .07); n(120, .09, .1, 0, 70) } else if (k == 'tv') { n(70, .7, .09, 0, 110); n(5200, .5, .012, 0, 9000); hiss() } else if (k == 'off') { n(900, .22, .04, 0, 60); n(90, .2, .08, 0, 40) }
    else if (k == 'open') [131, 262, 392, 523, 784].forEach((f, i) => n(f, 1.1 - i * .1, .07, i * .1));
  } catch {}
}

/* ---------- the pictures behind ---------- */
function back(g) {
  const k = g?.id || ''; if (k == bgWas) return; bgWas = k; clearTimeout(back.t); clearTimeout(back.f);
  /* a fast run along the shelf does not draw every picture it passes */
  back.t = setTimeout(() => {
    if (!box || !g) return; const e = document.createElement('div'); e.className = 'tv-art'; e.innerHTML = pic(g, 1); const old = $$('.tv-art'); $('.tv-bg').append(e);
    const show = () => { e.classList.add('on'); setTimeout(() => old.forEach(x => x.remove()), 750) }, i = e.querySelector('img'); if (i && !i.complete) { i.addEventListener('load', show, { once: true }); setTimeout(show, 900) } else requestAnimationFrame(show);
    /* a moment on one game, and its trailer starts without sound */
    back.f = setTimeout(() => { const h = view != 'find' && !X.playing && X.film(g); if (h && box && bgWas == k) { e.insertAdjacentHTML('beforeend', h); const v = e.querySelector('video'); X.watch.observe(v) } }, 2600);
  }, 130);
}

/* ---------- the pages ---------- */
const key = (k, n) => `<button type="button" class="tv-k" data-tk="${k}" tabindex="-1">${X.glyph(k)}${n}</button>`;
const bracket = '<i class="tv-gl" aria-hidden="true"></i>';
const facts = g => {
  const u = ach(g) ? unlocked(g).size : 0, n = ach(g)?.length || g.tot || 0, got = ach(g) ? u : g.got || 0;
  return `<p class="tv-facts">${g.hrs ? `<span>${ic('clock')}${hrsText(g.hrs)}</span>` : ''}${n ? `<span>${ic('cup')}${got} of ${n}</span>` : ''}${g.last ? `<span>Played ${agoText(g.last)}</span>` : g.hrs ? '' : '<span>Not played yet</span>'}</p>`;
};
const state = g => g.lost ? 'Its files were not found' : offline(g) ? 'Its drive is not connected' : g.inst == 'setup' ? 'Only the setup file is here' : g.inst == 'installed' ? '' : 'Not installed on this PC';
const hero = (g, about = '', bare = 0) => { const s = g.stops?.[0]; return `<div class="tv-hero" data-key="${g.id}">${bare ? `<h1 class="sr">${esc(g.t)}</h1>` : title(g, 'h1')}${about ? '' : facts(g)}${done?.id == g.id ? `<p class="tv-note new"><b>You played ${clock(done.ms)}</b>${done.got > 0 ? `, and unlocked ${done.got} achievement${done.got == 1 ? '' : 's'}` : ''}</p>` : state(g) ? `<p class="tv-note">${state(g)}</p>` : s && !about ? `<p class="tv-note"><small>Where you stopped</small><span dir="auto">${esc(s.t)}</span></p>` : ''}${about && !state(g) ? `<p class="tv-about">${esc(about)}</p>` : ''}</div>` };
// Moves only the row of tabs. scrollIntoView moved the whole screen aside as well when the last tab could not reach the middle.
const mid = (e, now) => { if (!e) return; const p = e.parentElement; p.scrollTo({ left: e.offsetLeft + e.offsetWidth / 2 - p.clientWidth / 2, behavior: now || still.matches ? 'instant' : 'smooth' }) };
const COLS = () => Math.max(3, Math.floor((innerWidth / unit() - 9) / 10.6)), unit = () => parseFloat(getComputedStyle(box).getPropertyValue('--px')) || Math.max(7, Math.min(innerWidth / 100, innerHeight / 56.25));

const tabs = () => `<div class="tv-tabs" role="tablist">${shelf.map(([n, l], i) => `<button type="button" role="tab" tabindex="-1" data-tr="${i}" aria-selected="${i == row}">${esc(n)}<small>${l.length}</small></button>`).join('')}</div>`;
/* the look with icons on top keeps three facts at the foot of the screen, where the row has its covers. The achievements glow in the colours of their own pictures, and the bars are the hours of the last ten weeks */
function weeks(g) { const now = Date.now() / 1e3, w = Array(10).fill(0); for (const x of S().log || []) if (x[0] == g.id) { const n = 9 - Math.floor((now - x[1]) / 6048e2); if (n >= 0 && n < 10) w[n] += x[2] } const m = Math.max(...w); return w.filter(Boolean).length > 1 ? `<span class="tv-wk" role="img" aria-label="Hours in the last ten weeks">${w.map(v => `<i style="height:${Math.max(6, v / m * 100)}%"${v ? ' class="on"' : ''}></i>`).join('')}</span>` : '' }
function cards(g) {
  const l = ach(g), u = l ? unlocked(g) : new Set, n = l?.length || g.tot || 0, got = l ? u.size : g.got || 0, s = g.stops?.[0], top = l ? l.map((a, i) => i).filter(i => u.has(i)).sort((a, b) => (l[a][2] || 0) - (l[b][2] || 0)).slice(0, 5) : [];
  return `<div class="tv-cs">${n ? `<div class="tv-ca">${top.length ? `<i class="tv-ag">${ico(g, top[0], true)}</i>` : ''}<svg class="tv-ri" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/>${got ? `<circle cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="${got / n * 100} 100"/>` : ''}</svg><em>${ic('cup')}</em><p><b>${got}<small> of ${n}</small></b><small>Achievements</small></p>${top.length ? `<span>${top.map(i => ico(g, i, true)).join('')}</span>` : ''}</div>` : ''}${g.hrs ? `<div class="tv-ct"><em>${ic('clock')}</em><p><b>${hrsText(g.hrs)}</b><small>${g.last ? `Last played ${agoText(g.last)}` : 'Time played'}</small></p>${weeks(g)}</div>` : ''}${s ? `<div class="tv-cw"><em>${ic('pin')}</em><p><small>Where you stopped</small><span dir="auto">${esc(s.t)}</span></p></div>` : ''}</div>`;
}
function top(g) { if (!g) return ''; const v = look(); return v == 'deck' ? hero(g, X.about(g)) + cards(g) : v == 'box' ? hero(g, '', 1) : hero(g) }
const HOME = { box: 'tv-x', deck: 'tv-d', row: 'tv-r', wall: 'tv-w' };
function home() { const v = look(); return `<div class="tv-home ${HOME[v]}"><div class="tv-top">${top(here())}</div>${tabs()}<div class="tv-rail" role="listbox" aria-label="${esc(shelf[row]?.[0] || '')}"></div></div>` }
/* a game as a box: the cover in front, a spine made from the same picture, and a back with the owner's own numbers. The back is only filled for the box that is turned over, and in place: drawing the box again would lose its turn */
const bx = g => `<div class="bx"><div class="bx-in"><i class="bx-disc">${pic(g)}</i></div><i class="bx-l">${logo('')}</i><div class="bx-f"><span class="bx-t">${logo('')}<b>requeue</b></span>${cover(g)}</div><div class="bx-s">${pic(g)}<b dir="auto">${esc(g.t)}</b>${logo('')}</div><i class="bx-e"></i><i class="bx-u"></i><i class="bx-u dn"></i><div class="bx-b"></div></div>`;
/* the box comes off the shelf, turns past its spine and goes back. Each side is darker while it stands edge on */
function flip(b, over) {
  if (still.matches || !b.animate) return; const o = { duration: 950, easing: 'linear' }, t = parseFloat(getComputedStyle(box).fontSize) / 1.35, at = (y, z, x, k) => ({ transform: `translateZ(${z * t}px) rotateX(${x}deg) rotateY(${y}deg)`, offset: k });
  const f = [at(0, 0, 0, 0), at(-9, 3, 1, .13), at(38, 10, -7, .36), at(98, 13, -10, .54), at(158, 8, -5, .74), at(186, 1.5, 0, .9), at(180, 0, 0, 1)], sides = over ? f : f.map(k => ({ ...k, offset: 1 - k.offset })).reverse();
  sides.forEach(k => k.easing = 'cubic-bezier(.4,.1,.6,.9)'); b.animate(sides, o);
  const lit = (q, a) => b.querySelector(q)?.animate(a.map(v => ({ filter: `brightness(${v})` })), o), F = [1, 1.25, .4, .4, .4], B = [.4, .4, .4, 1.3, 1]; lit('.bx-f', over ? F : [...F].reverse()); lit('.bx-b', over ? B : [...B].reverse()); lit('.bx-s', [.5, .9, 1.35, .9, .5]);
}
function rear(g) {
  const l = ach(g), n = l?.length || g.tot || 0, got = l ? unlocked(g).size : g.got || 0, s = g.stops?.[0];
  return `<span class="bx-pic">${pic(g, 1)}</span><h2 dir="auto">${esc(g.t)}</h2>${s ? `<p dir="auto"><small>Where you stopped</small>${esc(s.t)}</p>` : X.about(g) ? `<p>${esc(X.about(g))}</p>` : ''}<div class="bx-n"><span><b>${g.hrs ? hrsText(g.hrs) : 'None yet'}</b>Time played</span>${n ? `<span><b>${got} of ${n}</b>Achievements</span>` : ''}${g.last ? `<span><b>${agoText(g.last)}</b>Last played</span>` : ''}</div>${n ? `<i class="tv-bar"><i style="width:${got / n * 100}%"></i></i>` : ''}<span class="bx-m">${logo('')}${Array.from({ length: 22 }, (_, i) => `<i style="width:${1 + (g.t.charCodeAt(i % g.t.length) + i) % 3}px"></i>`).join('')}</span>`;
}
/* boxes stand in a circle once there are enough of them, so neither side is ever empty */
const round = l => l.length > 8;
/* only the covers near the chosen one are in the page, so a library of thousands moves as easily as ten. A cover that stays keeps its element and glides */
function rail() {
  const e = $('.tv-rail'); if (!e) return; const l = list(), p = pos(), v = look(), wall = v == 'wall', n = COLS(), r = Math.floor(p / n), old = new Map([...e.children].map(x => [x.dataset.id, x])), keep = new Set;
  l.forEach((g, i) => {
    const d = v == 'box' && round(l) ? (i - p + l.length * 1.5 | 0) % l.length - (l.length >> 1) : i - p, dr = Math.floor(i / n) - r; if (wall ? dr < -1 || dr > 2 : v == 'box' ? Math.abs(d) > 4 : d < -2 || d > 13) return; keep.add(g.id);
    let c = old.get(g.id); if (!c) { c = document.createElement('div'); c.className = 'tv-c'; c.dataset.id = g.id; c.setAttribute('role', 'option'); c.setAttribute('aria-label', g.t); e.append(c) }
    const on = d == 0, h = v == 'box' ? bx(g) : `${cover(g)}${bracket}`; if (c.had != h) { c.innerHTML = h; c.had = h; c.rear = '' } c.setAttribute('aria-selected', on); c.classList.toggle('away', !ready(g)); const over = on && v == 'box' && !!turned, txt = over ? rear(g) : c.rear; if (c.rear != txt) { c.querySelector('.bx-b').innerHTML = txt; c.rear = txt } if (over != c.classList.contains('turn')) { c.classList.toggle('turn', over); if (on) flip(c.firstChild, over) }
    const a = Math.abs(d), side = Math.sign(d); c.style.cssText = wall ? `--x:${i % n * 10.6};--y:${dr * 15.6};--s:1;--o:${dr < 0 ? 0 : 1}` : v == 'box' ? `--x:${d ? side * (26 + (a - 1) * 13.5) : 0};--z:${d ? -5 - a * 2.5 : 4};--r:${side * (d ? 46 + a * 3 : 0)};--b:${on ? 1 : Math.max(.22, .72 - a * .14)};z-index:${9 - a}` : v == 'deck' ? `--x:${d < 0 ? d * 8 : d ? 11.4 + (d - 1) * 8 : 0};--y:0;--s:${on ? 1 : .68};--o:${d < 0 ? .35 : 1}` : `--x:${d < 0 ? d * 12.7 - .2 : d ? 14.8 + (d - 1) * 12.7 : 0};--y:0;--s:${on ? 1 : .86};--o:${d < 0 ? .35 : 1}`;
  });
  for (const [k, c] of old) if (!keep.has(k)) c.remove();
}
/* one game: what can be done with it, how far it is, and its achievements */
const acts = g => [ready(g) ? ['play', 'play', 'Play'] : null, ['desk', 'scr', 'Open its page']].filter(Boolean);
function page(g) {
  const l = ach(g), u = l ? unlocked(g) : new Set, order = l ? l.map((a, i) => i).sort((a, b) => u.has(b) - u.has(a) || (l[b][2] || 0) - (l[a][2] || 0)) : [], s = g.stops || [];
  return `<div class="tv-page"><div class="tv-top">${title(g, 'h1')}${facts(g)}${X.about(g) ? `<p class="tv-about">${esc(X.about(g))}</p>` : ''}</div><div class="tv-acts" data-r>${acts(g).map(([k, i, n]) => `<button type="button" tabindex="-1" class="tv-b" data-ta="${k}">${ic(i)}${n}</button>`).join('')}</div>
 ${s.length ? `<section><h2>Where you stopped</h2><div class="tv-line" data-r>${s.slice(0, 6).map(x => `<div class="tv-stop" data-f><small>${agoText(x.at)}</small><span dir="auto">${esc(x.t)}</span></div>`).join('')}</div></section>` : ''}
 ${l?.length ? `<section><h2>Achievements<small>${u.size} of ${l.length}</small></h2><div class="tv-line" data-r>${order.slice(0, 40).map(i => `<div class="tv-a${u.has(i) ? '' : ' no'}" data-f>${u.has(i) ? `<i class="tv-ag">${ico(g, i, true)}</i>` : ''}${ico(g, i, u.has(i))}<b dir="auto">${esc(l[i][0])}</b><small>${u.has(i) ? 'Unlocked' : l[i][3] ? 'Hidden until you unlock it' : esc(l[i][1] || '')}</small></div>`).join('')}</div></section>` : ''}</div>`;
}
/* search, like a TV: the keys and the names that fit stand on the left, and what was found fills the right */
const KEYS = 'abcdefghijklmnopqrstuvwxyz1234567890', LAST = [['space', 'Space'], ['del', 'Delete'], ['clear', 'Clear']];
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const mine = () => S().games.filter(g => !g.tool && !g.left), starts = (t, w) => t.split(/[\s:'-]+/).some((_, i, a) => plain(a.slice(i).join(' ')).startsWith(w));
/* the start of a name first, then the start of a word in it, then anywhere, then a kind or a collection */
function found() {
  const w = plain(q); if (!w) return mine().sort(X.byLast).slice(0, 18); const cols = X.colOrder().filter(c => plain(c.n).startsWith(w)), rank = g => plain(g.t).startsWith(w) ? 0 : starts(g.t, w) ? 1 : plain(g.t).includes(w) ? 2 : w.length > 2 && ((g.tags || []).some(t => plain(t).startsWith(w)) || cols.some(c => X.inCol(c).includes(g))) ? 3 : 9;
  return mine().map(g => [rank(g), g]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || X.byLast(a[1], b[1])).map(x => x[1]).slice(0, 30);
}
/* what the owner may be writing: names, then kinds and collections */
function guess() { const w = plain(q); if (!w) return []; const n = [...mine().sort(X.byLast).map(g => g.t).filter(t => starts(t, w)), ...new Set([...mine().flatMap(g => g.tags || []), ...X.colOrder().map(c => c.n)])].filter((t, i, a) => starts(t, w) && a.indexOf(t) == i && plain(t) != w); return n.sort((a, b) => plain(b).startsWith(w) - plain(a).startsWith(w)).slice(0, 5) }
/* the rest of the best name, in grey after what was typed */
const rest = t => { if (!t || !plain(t).startsWith(plain(q))) return ''; let i = 0, n = plain(q).length; while (i < t.length && n > 0) { if (plain(t[i])) n--; i++ } return t.slice(i) };
const search = () => { const l = found(), s = guess(); return `<div class="tv-find"><div class="tv-fl"><div class="tv-q" dir="auto">${ic('find')}<span>${q ? esc(q) + `<i>${esc(rest(s[0]))}</i>` : '<em>Type a name</em>'}</span></div><div class="tv-keys">${[...KEYS].map(k => `<button type="button" tabindex="-1" data-tl="${k}">${k}</button>`).join('')}${LAST.map(([k, n]) => `<button type="button" class="wide" tabindex="-1" data-tl="${k}">${n}</button>`).join('')}</div><div class="tv-sg">${s.map(t => `<button type="button" tabindex="-1" dir="auto" data-ts="${esc(t)}">${ic('find')}<span>${esc(t)}</span></button>`).join('')}</div></div><div class="tv-fr"><h2>${q ? l.length ? `${l.length} ${l.length == 1 ? 'game' : 'games'}` : '' : 'Played lately'}</h2><div class="tv-hits">${l.map(g => `<div class="tv-hit" data-id="${g.id}">${cover(g)}<b dir="auto">${esc(g.t)}</b></div>`).join('') || `<p class="tv-none">Nothing in your library fits that. Try fewer letters.</p>`}</div></div></div>` };
const spotOf = e => e.dataset.tl ? e.dataset.tl : e.dataset.ts ? '=' + e.dataset.ts : '#' + e.dataset.id, spots = () => $$('.tv-find [data-tl],.tv-find [data-ts],.tv-hit');
function markF() { const l = spots(), e = l.find(e => spotOf(e) == cur) || l[0]; $$('.on1').forEach(e => e.classList.remove('on1')); if (!e) return; cur = spotOf(e); e.classList.add('on1'); e.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' }); if (e.matches('.tv-hit')) $('.tv-say').textContent = game(e.dataset.id)?.t || '' }
/* to the nearest thing on that side */
function goF(dx, dy) {
  const e = $('.on1'), a = e?.getBoundingClientRect(); if (!a) return markF(); const mid = r => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = mid(a);
  const n = spots().filter(o => o != e).map(o => { const r = o.getBoundingClientRect(), [u, v] = mid(r), along = dx ? dx > 0 ? r.left - a.right : a.left - r.right : dy > 0 ? r.top - a.bottom : a.top - r.bottom, off = dx ? Math.max(0, r.top - y, y - r.bottom) : Math.max(0, r.left - x, x - r.right); return [along, off, Math.abs(dx ? v - y : u - x), o] }).filter(o => o[0] > -4 && (dx || o[3].matches('.tv-hit') == e.matches('.tv-hit'))).sort((a, b) => a[0] + a[1] * 3 + a[2] * .05 - (b[0] + b[1] * 3 + b[2] * .05))[0];
  if (!n) return nudge(0); cur = spotOf(n[3]); snd('move'); markF(); if (cur[0] == '#') back(here());
}
const MENU = () => [['any', 'dice', 'Surprise me', 'Something ready to play'], ['look', 'grid', 'Look', LOOKS[look()]], ['snd', 'music', 'Sounds', Q('snd') ? 'On' : 'Off'], ['scene', 'img', 'Open with the room', Q('scene') ? 'On' : 'Off'], ['idle', 'img', 'Screen saver', Q('idle') ? 'After 2 minutes' : 'Off'], ['first', 'tv', 'Open Requeue like this', Q('first') ? 'On' : 'Off'], ['leave', 'x', 'Leave TV mode', '']];
const menu = () => `<div class="tv-menu"><h1>Menu</h1>${MENU().map(([k, i, n, v]) => `<div data-r><button type="button" tabindex="-1" data-tm="${k}">${k == 'snd' ? SPK : ic(i)}<b>${n}</b><span>${v}</span></button></div>`).join('')}</div>`;
const SPK = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500a4 4 0 0 1 0 5M18.500 7a8 8 0 0 1 0 10"/></svg>';
const live = g => `<div class="tv-live"><small>Playing now</small>${title(g, 'h1')}<b class="tv-time" role="timer"></b><p class="tv-facts"></p></div>`;
const none = () => `<div class="tv-live"><h1>Your library is empty</h1><p class="tv-note">Add your games in the window first. They stand here as soon as they arrive.</p></div>`;

/* ---------- drawing ---------- */
const HINT = { home: [['a', 'Play'], ['x', 'More'], ['y', 'Search'], ['start', 'Menu']], game: [['a', 'Choose'], ['b', 'Back']], find: [['a', 'Choose'], ['x', 'Delete'], ['y', 'Space'], ['rb', 'Finish the name'], ['b', 'Back']], box: [['a', 'Play'], ['x', 'Turn it over'], ['y', 'Search'], ['start', 'Menu']], rear: [['a', 'Play'], ['y', 'More'], ['x', 'Turn it back']], menu: [['a', 'Choose'], ['b', 'Back']], live: [['b', 'Leave TV mode']] };
function draw(how = '') {
  if (!box) return; shelf = shelves(); row = Math.max(0, Math.min(row, shelf.length - 1)); const p = X.playing && game(X.playing.id), v = p ? 'live' : view, g = p || here(), m = $('.tv-main');
  box.dataset.v = v; if (v != 'home' || box.dataset.drawn != 'home' + look() || how == 'row') { m.innerHTML = p ? live(p) : v == 'game' ? page(g) : v == 'find' ? search() : v == 'menu' ? menu() : shelf.length ? home() : none(); m.className = `tv-main ${how}` }
  else if (g && $('.tv-hero')?.dataset.key != g.id || how == 'hero') $('.tv-top').innerHTML = top(g);
  box.dataset.drawn = v + look(); if (v == 'home') { rail(); mid($('.tv-tabs [aria-selected=true]'), how == 'row') } else if (v == 'find') markF(); else if (v != 'live') mark(); box.dataset.look = look();
  const bk = v == 'home' && look() == 'box', H = bk ? turned ? HINT.rear : HINT.box : HINT[v], h = v == 'home' && g && !ready(g) ? [['a', 'More'], ...H.slice(1)].filter(x => x[1] != 'More' || x[0] == 'a') : H; $('.tv-hints').innerHTML = h.map(x => key(...x)).join(''); if (g && v != 'menu') back(g);
  $('.tv-say').textContent = v == 'home' && g ? `${g.t}, ${pos() + 1} of ${list().length} in ${shelf[row][0]}` : ''; sig = now(); tick();
}
const rows = () => $$('[data-r]').map(r => [...r.children]).filter(r => r.length);
function mark() {
  const R = rows(); sub.r = Math.max(0, Math.min(sub.r, R.length - 1)); const r = R[sub.r] || []; sub.c = Math.max(0, Math.min(sub.c, r.length - 1)); $$('.on1').forEach(e => e.classList.remove('on1')); const e = r[sub.c]; if (!e) return; e.classList.add('on1');
  e.scrollIntoView({ block: 'nearest', inline: 'center', behavior: still.matches ? 'auto' : 'smooth' }); if (e.hasAttribute('data-f')) $('.tv-say').textContent = e.textContent || game(e.dataset.id)?.t || '';
}
/* what is on screen now, in one line: a cover that arrived or a game that was added changes it */
const now = () => { const g = here(); return [X.playing?.id, view, shelf.length, ...list().slice(Math.max(0, pos() - 2), pos() + 14).map(g => g.id + g.inst + pic(g).length), g && title(g).length + facts(g)].join() };
function tick() {
  if (!box) return; $('.tv-clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); const p = X.playing && game(X.playing.id);
  if (p && view1() == 'live') { const s = Math.floor(X.since() / 1e3), n = x => String(x).padStart(2, '0'); $('.tv-time').textContent = `${Math.floor(s / 3600)}:${n(Math.floor(s / 60) % 60)}:${n(s % 60)}`; const got = p.got - X.playing.got; $('.tv-facts').innerHTML = got > 0 ? `<span>${ic('cup')}${got} new achievement${got == 1 ? '' : 's'}</span>` : '' }
}
const view1 = () => box?.dataset.v;
function pulse() { if (!box || box.classList.contains('intro') || box.classList.contains('go')) return; if (!!X.playing != (view1() == 'live')) return draw('in'); if (view1() == 'home' && !asleep) { shelf = shelves(); if (now() != sig) { sig = ''; draw('hero') } } tick(); if (!X.playing && !asleep && Q('idle') && !document.hidden && document.hasFocus() && Date.now() - idle > 12e4) sleep() }

/* ---------- nobody is there: the owner's games go by, slowly ---------- */
function sleep() { asleep = 1; box.classList.add('zz'); const l = S().games.filter(g => X.hasArt(g) && !g.tool).sort(() => Math.random() - .5).slice(0, 40); let i = 0; const next = () => { if (!asleep || !l.length) return; const g = l[i++ % l.length]; back(g); $('.tv-zz').innerHTML = title(g, 'h1'); sleep.t = setTimeout(next, 11e3) }; next() }
function wake() { idle = Date.now(); if (!asleep) return false; asleep = 0; clearTimeout(sleep.t); box.classList.remove('zz'); $('.tv-zz').innerHTML = ''; draw('hero'); return true }

/* ---------- moving ---------- */
function press(k) {
  if (!box) return; if (box.classList.contains('intro')) return RM.skip(); if (box.classList.contains('go')) return; if (wake()) return; if (X.playing) { if (k == 'b') close(); return }
  const dx = { left: -1, right: 1 }[k] || 0, dy = { up: -1, down: 1 }[k] || 0;
  if (view == 'home') {
    if (k == 'b' && turned) { turned = 0; snd('turn'); return draw() } if (k == 'start' || k == 'b') return to('menu'); if (!shelf.length) return; const l = list(), p = pos(), v = look(), wall = v == 'wall', n = COLS(), set = i => { turned = 0; at[shelf[row][0]] = i; snd('move'); done = null; draw() };
    if (dx && v == 'box' && round(l)) return set((p + dx + l.length) % l.length); if (dx) return p + dx < 0 || p + dx >= l.length ? nudge(dx) : set(p + dx);
    if (dy && wall) { const i = p + dy * n; if (i >= 0 && i < l.length) return set(i); if (dy > 0 && Math.floor(p / n) < Math.floor((l.length - 1) / n)) return set(l.length - 1) }
    if (dy || k == 'lb' || k == 'rb') { const d = dy || (k == 'rb' ? 1 : -1), r = row + d; if (r < 0 || r >= shelf.length) return nudge(0); row = r; turned = 0; if (wall) at[shelf[row][0]] = 0; snd('row'); return draw('row') }
    const g = here(); if (k == 'a') return ready(g) ? play(g) : open1(g); if (k == 'x') { if (v != 'box') return open1(g); turned = turned ? 0 : 1; snd('turn'); return draw() } if (k == 'y') return turned && v == 'box' ? open1(g) : to('find'); return;
  }
  if (k == 'b' || k == 'start') return to(view == 'game' && open1.from == 'find' ? 'find' : 'home'); if (view == 'find' && k == 'x') return type('del'); if (view == 'find') { if (k == 'y') return type('space'); if (k == 'rb') return type('all'); if (dx || dy) return goF(dx, dy) }
  const R = rows(); if (dx) { const n = sub.c + dx; if (n < 0 || n >= (R[sub.r]?.length || 0)) return nudge(0); sub.c = n; snd('move'); return mark() }
  if (dy) {
    const n = sub.r + dy; if (n < 0 || n >= R.length) return nudge(0); const a = R[sub.r][sub.c].getBoundingClientRect(), x = a.left + a.width / 2; sub.r = n;
    /* straight up or down, to whatever is nearest */
    sub.c = R[n].map((e, i) => [Math.abs(e.getBoundingClientRect().left + e.offsetWidth / 2 - x), i]).sort((a, b) => a[0] - b[0])[0][1]; snd('move'); return mark();
  }
  if (k == 'a') $('.on1')?.click();
}
function nudge(d) { snd('end'); if (d && !still.matches) $('.tv-c[aria-selected=true]')?.animate([{ translate: '0' }, { translate: `${d * 10}px 0` }, { translate: '0' }], { duration: 190, easing: 'ease-out' }) }
function to(v) { snd(v == 'home' ? 'out' : 'in'); view = v; turned = 0; sub = { r: 0, c: 0 }; if (v == 'find' && open1.from != 'find') cur = 'a'; if (v == 'find' && open1.from != 'find') q = ''; open1.from = ''; draw('in') }
function open1(g) { const from = view == 'find' ? 'find' : ''; id = g.id; to('game'); open1.from = from }
function type(k, t) { q = k == 'all' ? t || guess()[0] || q : k == 'del' ? q.slice(0, -1) : k == 'clear' ? '' : k == 'space' ? (q && !q.endsWith(' ') ? q + ' ' : q) : (q + k).slice(0, 60); snd('move'); draw() }
/* a box opens and its disc goes down to the console before the game shows. In the app the game is started at once, behind it */
function play(g) { if (!ready(g) || box.classList.contains('go')) return; const v = view == 'home' && look() == 'box' && !still.matches, ms = v ? 1500 : 1200; if (turned) { turned = 0; draw(); if (v) { snd('turn'); setTimeout(() => { if (box && here()?.id == g.id) play(g) }, 800); return } } snd('play'); if (v) setTimeout(() => snd('seat'), 1150); box.classList.add('go'); setTimeout(() => { box?.classList.remove('go'); pulse() }, ms); setTimeout(() => A.play({ id: g.id, now: 1 }), still.matches ? 0 : v ? X.own ? 60 : 1400 : 520) }
function choose(k) {
  if (k == 'leave') return close(); if (k == 'any') { const l = S().games.filter(g => ready(g) && counts(g) && g.stat != 'done' && !g.ns); if (!l.length) return nudge(0); return open1(l[Math.random() * l.length | 0]) }
  if (k == 'look') { const l = Object.keys(LOOKS); Q('look', l[(l.indexOf(look()) + 1) % l.length]) } else Q(k, Q(k) ? 0 : 1); snd('move'); draw();
}
const act = (k, g) => k == 'play' ? play(g) : k == 'desk' ? (close(1), X.go('game-' + g.id)) : null;

/* ---------- opening and closing ---------- */
const LOGO = 'M55.32 71.96A4.51 4.51 0 0 0 52.76 71.17L28.64 71.17A17.65 17.65 0 0 1 10.99 53.52L10.99 30.01A17.65 17.65 0 0 1 28.64 12.36L35.97 12.36A2.71 2.71 0 0 1 38.5 14.1L43.02 25.93A4.51 4.51 0 0 0 44.68 28.04L45.02 28.15L44.47 29.74L44.13 29.63A2.72 2.72 0 0 0 42.59 29.15L32.41 29.15A4.96 4.96 0 0 0 27.46 34.1L27.46 50.77A4.96 4.96 0 0 0 32.41 55.73L46.65 55.73A4.51 4.51 0 0 1 50.87 58.63L54.87 69.1A2.72 2.72 0 0 0 55.87 70.37Z|M44.68 28.04A4.51 4.51 0 0 0 47.24 28.83L71.36 28.83A17.65 17.65 0 0 1 89.01 46.48L89.01 69.99A17.65 17.65 0 0 1 71.36 87.64L64.03 87.64A2.71 2.71 0 0 1 61.5 85.9L56.98 74.07A4.51 4.51 0 0 0 55.32 71.96L54.98 71.85L55.53 70.26L55.87 70.37A2.72 2.72 0 0 0 57.41 70.85L67.59 70.85A4.96 4.96 0 0 0 72.54 65.9L72.54 49.23A4.96 4.96 0 0 0 67.59 44.27L53.35 44.27A4.51 4.51 0 0 1 49.13 41.37L45.13 30.9A2.72 2.72 0 0 0 44.13 29.63Z'.split('|');
const logo = c => `<svg class="${c}" viewBox="10 11 80 78" aria-hidden="true">${LOGO.map(d => `<path d="${d}"/>`).join('')}</svg>`;
function show(d) {
  if (box) return; if (dlg.open) dlg.close(); was = document.activeElement; view = 'home'; row = 0; at = {}; done = null; bgWas = ''; turned = 0; idle = Date.now(); asleep = 0;
  document.querySelector('#tv')?.remove(); box = document.createElement('div'); box.id = 'tv'; box.className = 'intro'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'TV mode'); box.setAttribute('aria-modal', 'true');
  const room = Q('scene') && !still.matches; box.innerHTML = `<div class="tv-all"><div class="tv-bg"></div><div class="tv-shade"></div><header class="tv-head">${logo('tv-mark')}<span class="tv-me">${face()}</span><b class="tv-clock"></b></header><div class="tv-main"></div><footer class="tv-hints"></footer><div class="tv-zz"></div></div><p class="tv-say sr" aria-live="polite"></p>${room ? '' : `<div class="tv-in" aria-hidden="true"><i></i><i></i>${logo('')}</div>`}`;
  document.body.append(box); document.body.dataset.tv = 1; document.querySelector('.app').inert = true; X.quiet(); box.focus({ preventScroll: true }); box.addEventListener('click', click); box.addEventListener('wheel', wheel, { passive: true }); beat = setInterval(pulse, 1000); addEventListener('resize', size);
  if (!d?.stay) X.full(true); draw(); const b = box, end = () => { b.classList.remove('intro'); idle = Date.now(); if (box == b) { pulse(); rail() } };
  if (room) { const g = shelf[0]?.[1][0], i = document.createElement('div'); i.innerHTML = g ? pic(g) : ''; RM.play(b, $('.tv-all'), { way: 'full', pace: Q('seen') ? 1.35 : 1, cover: i.querySelector('img')?.src, logo: LOGO, snd }).then(end, end); Q('seen', 1) } else { snd('open'); setTimeout(end, still.matches ? 0 : 1250) }
}
async function close(fast) {
  if (!box || box.classList.contains('bye')) return; const b = box; clearTimeout(back.f);
  /* back out through the glass, and the TV goes off */
  if (fast !== 1 && Q('scene') && !still.matches && !b.classList.contains('intro')) { b.classList.add('intro', 'bye'); await RM.play(b, $('.tv-all'), { way: 'out', snd }).catch(() => {}); if (box != b) return } else snd('out'); box = null; clearInterval(beat); clearTimeout(sleep.t); clearTimeout(back.t); clearTimeout(back.f); removeEventListener('resize', size); delete document.body.dataset.tv; document.querySelector('.app').inert = false; X.full(false); const end = () => b.remove();
  if (still.matches) end(); else b.animate([{ opacity: 1 }, { opacity: 0, scale: '1.02' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.then(end); X.drawNow(); X.render(1); was?.isConnected && was.focus?.({ preventScroll: true });
}
const size = () => { if (view1() == 'home') rail() };
function click(e) {
  if (box.classList.contains('intro')) return RM.skip(); if (wake()) return; const b = e.target.closest('[data-tk],[data-tr],[data-tl],[data-ts],[data-tm],[data-ta],.tv-hit,.tv-c,[data-f]'); if (!b) return; const d = b.dataset;
  if (d.tk) return press(d.tk); if (d.tr) { row = +d.tr; snd('row'); return draw('row') }
  if (view == 'find' && (d.tl || d.ts || d.id)) { cur = spotOf(b); markF() }
  const R = rows(), r = R.findIndex(x => x.includes(b)); if (r >= 0) { sub = { r, c: R[r].indexOf(b) }; mark() }
  if (d.ts) return type('all', d.ts); if (d.tl) return type(d.tl); if (d.tm) return choose(d.tm); if (d.ta) return act(d.ta, game(id)); if (b.matches('.tv-hit')) return open1(game(d.id));
  if (b.matches('.tv-c')) { const i = list().findIndex(g => g.id == d.id); if (i == pos()) return press('a'); at[shelf[row][0]] = i; turned = 0; snd('move'); done = null; draw() }
}
let wheelAt = 0; const wheel = e => { if (view1() != 'home' || e.timeStamp - wheelAt < 90) return; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 8) return; wheelAt = e.timeStamp; press(d > 0 ? 'right' : 'left') };
const WAY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b', PageUp: 'lb', PageDown: 'rb', q: 'lb', e: 'rb', x: 'x', y: 'y', '/': 'y', m: 'start', F10: 'start' };
addEventListener('keydown', e => {
  if (e.key == 'F11' && X.own) { e.preventDefault(); return box ? close() : show() } if (!box || dlg.open || e.ctrlKey || e.metaKey || e.altKey) return; e.stopPropagation(); const k = e.key;
  if (view == 'find' && !X.playing) { if (k == 'Backspace') { e.preventDefault(); return type('del') } if (/^[\p{L}\p{N}]$/u.test(k) || k == ' ' && q) { e.preventDefault(); return type(k == ' ' ? 'space' : k.toLowerCase()) } }
  const w = WAY[k] || WAY[k.toLowerCase()]; if (w) { e.preventDefault(); if (e.repeat && !/up|down|left|right/.test(w)) return; press(w) }
}, true);

/* a game closed. The result stands under its name for a while, and no question is asked from the sofa */
function closed(g, ms, got) { if (!box) return false; done = { id: g.id, ms, got }; view = 'home'; row = 0; at = {}; turned = 0; clearTimeout(doneT); doneT = setTimeout(() => { done = null; draw('hero') }, 2e4); idle = Date.now(); if (X.own) X.full(true); draw('in'); return true }
const pv = l => `<span class="tv-pv">${l[0] ? pic(l[0], 1) : ''}<i>${l.slice(0, 5).map(g => cover(g)).join('')}</i></span>`;
/* only the box opening, for the guide */
const preview = () => { const b = box; if (!b) return; snd('play'); b.classList.add('go'); setTimeout(() => snd('seat'), 1150); setTimeout(() => b.classList.remove('go'), 1700) };
return { preview, show, close, press, closed, pv, get on() { return !!box }, get look() { return view1() }, sleep: () => box && sleep(), A: { tv(d) { show(d) }, tvfirst() { Q('first', Q('first') ? 0 : 1); X.render(1) }, tvsnd() { Q('snd', Q('snd') ? 0 : 1); X.render(1) }, tvidle() { Q('idle', Q('idle') ? 0 : 1); X.render(1) }, tvlook(d) { Q('look', d.id); X.render(1) }, tvscene() { Q('scene', Q('scene') ? 0 : 1); if (Q('scene')) Q('seen', 0); X.render(1) } } };
};
