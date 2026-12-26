/* The year in games, the way to play it: flat colour, the two halves of the logo, and a question before each answer.
   Load after wrap.js and before app.js, which calls PLAYYEAR once. The numbers are the same ones as in wrap.js (`yearOf`).
   Nothing moves on without a press, and it ends in a table where the owner makes the card that they share. */
const PLAYYEAR = X => {
const { YEAR, esc, ic, cover, games, toast, save, title, pic, ach, unlocked } = X, { load, urls, cut, nH, how, keepBlob, nameBox, nameFont, drawName, myName, typed } = YEAR.tools;
const still = matchMedia('(prefers-reduced-motion:reduce)'), MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), LONG = 'January February March April May June July August September October November December'.split(' ');
const HALF = ['M56.285 11.144L31.915 25.214A25.616 25.616 0 0 0 19.107 47.398L19.107 61.023A8.539 8.539 0 0 0 36.184 61.023L36.184 47.398A8.539 8.539 0 0 1 40.454 40.003L64.824 25.933A8.539 8.539 0 0 0 56.285 11.144Z', 'M43.715 88.856L68.085 74.786A25.616 25.616 0 0 0 80.893 52.602L80.893 38.977A8.539 8.539 0 0 0 63.816 38.977L63.816 52.602A8.539 8.539 0 0 1 59.546 59.997L35.176 74.067A8.539 8.539 0 0 0 43.715 88.856Z'];
const logo = c => `<svg class="${c}" viewBox="0 0 100 100" aria-hidden="true"><path class="h1" d="${HALF[0]}"/><path class="h2" d="${HALF[1]}"/></svg>`;
let box = null, d = null, list = [], at = 0, st = {}, back = null, busy = 0;
const card = { kind: 'all', ground: 'hot', tex: 'hooks', shape: 'story' };
const q = s => box?.querySelector(s), qa = s => [...(box?.querySelectorAll(s) || [])];
/* the same order for everyone who opens this year again: the answer is not always the first card */
const mix = (a, n) => a.map((x, i) => [(i * 7919 + n * 104729) % 997, x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

/* ---------- the pages ---------- */
const next = (t = 'Go on') => `<button class="ybtn" data-y="next">${t}${ic('next')}</button>`;
function pages() {
  const out = [], put = (id, ground, html) => out.push({ id, ground, html }), top = d.rows, n = d.n, t = X.traits()[0];
  put('open', 'hot', () => `<h1 class="yhuge">${d.y}</h1><p class="ylead">${d.over ? 'One year. Your games. Can you still remember it?' : 'Your year so far. How well do you know it?'}</p><button class="yhold" data-y="hold" aria-label="Open your year">${logo('')}<svg class="yring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/><circle class="arc" cx="50" cy="50" r="47" pathLength="100"/></svg></button><p class="yhint">Hold to open</p>`);
  if (d.h >= 3) { const max = Math.max(50, Math.ceil(d.h * 2.2 / 50) * 50); st.max = max; put('hours', 'ink', () => st.guess == null ? `<p class="ylead">How many hours did you play?</p><output class="yhuge" id="yg">${Math.round(max / 2)}</output><input class="yrange" type="range" min="0" max="${max}" value="${Math.round(max / 2)}" aria-label="Your guess, in hours"><button class="ybtn" data-y="guess">Lock it in</button>`
    : `<p class="ylead">${off(st.guess)}</p><b class="yhuge" data-to="${d.h}">${nH(d.h)}</b><p class="yunit">hours${d.about ? ', about' : ''}</p><div class="ycmp">${[['You said', st.guess], ['It was', d.h]].map(([a, v], i) => `<div class="${i ? 'on' : ''}"><span>${a}</span><i style="--w:${Math.max(2, v / Math.max(st.guess, d.h) * 100)}%"></i><b>${nH(v)}</b></div>`).join('')}</div>${next()}`) }
  put('games', 'paper', () => `<p class="ylead">Behind these tiles: every game you opened.</p><div class="ytiles${st.turn ? ' on' : ''}" style="--n:${Math.min(18, n)}">${top.slice(0, 18).map((r, i) => `<button data-y="tile" data-id="${i}" class="${st.turn || st.tiles?.has(i) ? 'on' : ''}" style="--i:${i}" aria-label="${st.turn || st.tiles?.has(i) ? esc(r.g.t) : `Tile ${i + 1}`}"><span>${logo('')}</span><span>${cover(r.g)}</span></button>`).join('')}</div>${st.turn ? `<p class="ybig"><b>${n}</b> game${n == 1 ? '' : 's'}${d.fresh > 0 && d.fresh < n ? `, ${d.fresh} of them new to you` : ''}</p>${next()}` : `<button class="ybtn" data-y="turn">Turn them all over</button>`}`);
  if (top.length > 2 && top[0].h >= 1) { const three = mix([0, 1, 2], d.y + n).map(i => top[i]), m = top[0].h; put('most', 'hot', () => `<p class="ylead">${st.pick == null ? 'Which one took most of your time?' : top[st.pick] == top[0] ? 'You know yourself.' : `Not quite. It was ${esc(top[0].g.t)}.`}</p><div class="ythree">${three.map((r, i) => `<button data-y="pick" data-id="${top.indexOf(r)}" style="--i:${i}" class="${st.pick != null && r == top[0] ? 'yes' : st.pick != null && top[st.pick] == r ? 'mine' : ''}"${st.pick != null ? ' disabled' : ''}>${cover(r.g)}<strong dir="auto">${esc(r.g.t)}</strong>${st.pick != null ? `<span class="ybar"><i style="--w:${r.h / m * 100}%"></i></span><small>${nH(r.h)} hours</small>` : ''}</button>`).join('')}</div>${st.pick != null ? next() : ''}`) }
  if (d.big >= 0 && d.mon.filter(x => x > 0).length > 1) { const m = Math.max(...d.mon); put('months', 'ink', () => { const k = st.mon ?? d.big, v = d.mon[k]; return `<p class="ylead">${k == d.big ? 'Your biggest month' : LONG[k]}</p><b class="yhuge ymn">${k == d.big ? LONG[k] : `${nH(v)}<small>h</small>`}</b><div class="yslots" role="group" aria-label="Hours in each month">${d.mon.map((h, i) => `<button data-y="mon" data-id="${i}" aria-pressed="${i == k}" aria-label="${LONG[i]}, ${nH(h)} hours" style="--h:${h / m * 100}%;--i:${i}"><i></i><small>${MON[i]}</small></button>`).join('')}</div><p class="ybig">${v >= .1 ? `${nH(v)} hours in ${LONG[k]}` : `No play with a date in ${LONG[k]}`}</p>${next()}` }) }
  if (d.fin.length) put('done', 'paper', () => { const i = Math.min(st.deal || 0, d.fin.length), all = i >= d.fin.length; return `<p class="ylead">${all ? `You finished ${d.fin.length == 1 ? 'a game' : `${d.fin.length} games`}. Every one counts.` : 'Deal the games you finished.'}</p><div class="ydeck">${d.fin.slice(0, 7).map((r, k) => `<span class="yplace"><span class="ycard${k < i ? ' on' : ''}" style="--i:${k};--n:${Math.min(7, d.fin.length)}"><span>${logo('')}</span><span>${cover(r.g)}</span></span></span>`).join('')}</div><p class="ybig" aria-live="polite">${i ? esc(d.fin[i - 1].g.t) + (d.fin[i - 1].full ? ', all of it' : '') : '&nbsp;'}</p>${all ? next() : `<button class="ybtn" data-y="deal">Deal ${i ? 'the next' : 'a card'}</button>`}` });
  if (t?.w) put('type', 'hot', () => `<p class="ylead">All of it says one thing</p><h2 class="yhuge ytype">The ${esc(t.n)}</h2><p class="ybig">${esc(t.d)}</p><div class="ytr">${X.traits().slice(0, 5).map((x, i) => `<div class="${i ? '' : 'on'}" style="--i:${i}"><span>${esc(x.n)}</span><i style="--w:${Math.max(4, x.p)}%"></i></div>`).join('')}</div>${next('Make my card')}`);
  put('card', 'ink', table);
  return out;
}
const off = g => { const x = Math.abs(g - d.h), p = x / Math.max(1, d.h); return p < .04 ? 'Spot on. Were you counting?' : p < .18 ? `So close. Only ${nH(x)} hours off.` : g < d.h ? `More than you think. ${nH(x)} hours more.` : `Less than you think. ${nH(x)} hours less.` };
const KINDS = () => ({ ...(d.rows.length > 1 ? { all: 'All in one' } : {}), year: 'My year', ...(d.rows.length > 2 ? { five: 'Most played' } : {}), ...(d.fin.length ? { done: 'Finished' } : {}), ...(X.traits()[0]?.w ? { type: 'Player type' } : {}) });
const pick1 = (k, o, l) => `<div class="yopt"><span>${l}</span><div role="group" aria-label="${l}">${Object.entries(o).map(([v, n]) => `<button data-y="set" data-k="${k}" data-id="${v}" aria-pressed="${card[k] == v}">${n}</button>`).join('')}</div></div>`;
const table = () => `<div class="ytable"><div class="ystand s-${card.shape}"><div class="ytilt"><canvas aria-label="Your card to share"></canvas><i></i></div></div><div class="yside"><div class="yhd"><h2>Make it yours</h2><button class="ybtn thin" data-y="mix">${ic('shuffle')}Surprise me</button></div>${pick1('kind', KINDS(), 'Card')}${pick1('ground', { hot: '<b class="g-hot"></b>Colour', ink: '<b class="g-ink"></b>Dark', paper: '<b class="g-paper"></b>Light' }, 'Ground')}${pick1('tex', { hooks: 'Hooks', slots: 'Slots', burst: 'Burst', none: 'Plain' }, 'Pattern')}${pick1('shape', { story: 'Story', post: 'Post' }, 'Shape')}${nameBox()}<div class="yend"><button class="ybtn" data-y="keep">${ic('down')}Save picture</button><button class="ybtn thin" data-y="copy">Copy</button><button class="ybtn yfin" data-y="close">${ic('check')}Finish</button></div><details><summary>How this was counted</summary><p>${how(d)}</p></details></div></div>`;

/* ---------- the show ---------- */
function open(y) {
  d = YEAR.yearOf(+y); if (!d.rows.length) return toast(`Nothing from ${y} yet`);
  st = {}; list = pages(); at = 0; busy = 0; if (!KINDS()[card.kind]) card.kind = 'year'; close(1); back = document.activeElement;
  box = document.createElement('div'); box.id = 'yr'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `Your ${y} in games`);
  box.innerHTML = `<div class="ytop" data-tauri-drag-region><div class="yps">${list.map((_, i) => `<button data-y="to" data-id="${i}" aria-label="Part ${i + 1} of ${list.length}"></button>`).join('')}</div><button class="yx" data-y="close" >${ic('x')}Close</button></div>${logo('yhooks')}<div class="ystage" aria-live="polite"></div>`;
  document.body.append(box); document.body.classList.add('wrapping'); YEAR.tools.shut(1);
  box.addEventListener('click', press); box.addEventListener('input', e => { typed(e, () => q('.ytilt canvas') && draw()); if (e.target.type == 'range') { q('#yg').textContent = (+e.target.value).toLocaleString('en-US'); e.target.style.setProperty('--v', e.target.value / e.target.max * 100 + '%') } }); holding(); tilting();
  paint(1); box.focus({ preventScroll: true }); X.S.wseen = { ...(X.S.wseen || {}), [y]: 1 }; save();
}
function close(quiet) { if (!box) return; const b = box; box = null; cancelAnimationFrame(hold.f); document.body.classList.remove('wrapping', 'yink'); YEAR.tools.shut(0); if (quiet || still.matches) b.remove(); else b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.finally(() => b.remove()); if (!quiet) { X.render(1); back?.isConnected && back.focus?.({ preventScroll: true }) } }
function paint(first) {
  const p = list[at]; box.dataset.g = p.ground; box.dataset.p = p.id; document.body.classList.toggle('yink', p.ground != 'ink');
  q('.ystage').innerHTML = `<section class="ypg p-${p.id}${first ? ' in' : ''}">${p.html()}</section>`; qa('.yps button').forEach((b, i) => b.dataset.on = i < at ? 'past' : i == at ? 'now' : '');
  if (p.id == 'card') draw(); if (first) qa('[data-to]').forEach(roll);
}
/* the two halves come from their corners and close into the logo. The next ground opens from its middle, and the logo turns to the new
   colour exactly at that edge, because the ground carries a logo of its own */
function go(i) {
  if (i < 0 || i >= list.length || i == at || busy) return; if (still.matches) { at = i; return paint(1) }
  busy = 1; const g = list[i].ground, w = document.createElement('div'); w.className = 'ywipe'; w.dataset.g = g; w.innerHTML = logo('yhooks'); q('.yhooks').after(w); box.classList.add('shutting');
  q('.ypg').animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .94 }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
  const a = w.animate([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], { duration: 500, delay: 380, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  a.finished.then(() => { if (!box) return; at = i; paint(1); w.remove(); box.classList.remove('shutting'); busy = 0; if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }) }, () => {});
}
/* the same page with its answer: only what is new moves */
const again = () => { paint(); const f = q('.ybtn'); f?.focus({ preventScroll: true }) };
function roll(e) { if (still.matches) return; const to = +e.dataset.to, t0 = performance.now(), f = n => { if (!e.isConnected) return; const t = Math.min(1, (n - t0) / 1300), v = to * (1 - (1 - t) ** 4); e.textContent = t < 1 ? Math.round(v).toLocaleString('en-US') : nH(to); if (t < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }
/* press and keep pressing: the arc that goes round grows until it closes the ring, and the halves come apart with it. Let go, and both
   run back the same way. A key or a screen reader opens it at once */
const hold = { t: 0, f: 0, v: 0 };
function holding() {
  const step = now => {
    const b = q('.yhold'); if (!b) return hold.v = hold.t = 0; const dt = Math.min(50, now - hold.at); hold.at = now; hold.v = Math.max(0, Math.min(1, hold.v + dt / (hold.t ? 800 : -320))); b.style.setProperty('--v', hold.v * hold.v * (3 - 2 * hold.v));
    if (hold.v >= 1) { hold.t = hold.v = 0; b.classList.add('full'); return go(1) } if (hold.v || hold.t) hold.f = requestAnimationFrame(step); else b.classList.remove('held');
  }, stop = () => { if (!hold.t) return; hold.t = 0; const h = q('.yhint'); if (h) h.textContent = 'Keep holding' };
  box.addEventListener('pointerdown', e => { if (!e.button && e.target.closest('.yhold')) { hold.t = 1; hold.at = performance.now(); cancelAnimationFrame(hold.f); q('.yhold').classList.add('held'); hold.f = requestAnimationFrame(step) } }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(k, stop); box.addEventListener('contextmenu', e => e.preventDefault());
}
/* the card leans to the pointer and catches the light */
function tilting() {
  if (still.matches) return;
  box.addEventListener('pointermove', e => { const s = q('.ytilt'); if (!s) return; const r = s.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)), y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)); s.style.cssText = `--rx:${(-y * 9).toFixed(2)}deg;--ry:${(x * 13).toFixed(2)}deg;--lx:${(50 + x * 45).toFixed(1)}%;--ly:${(50 + y * 45).toFixed(1)}%` });
}
function press(e) {
  const b = e.target.closest('[data-y]'); if (!b || busy && b.dataset.y != 'close') return; const k = b.dataset.y, id = +b.dataset.id;
  if (k == 'close') close(); else if (k == 'next') go(at + 1); else if (k == 'to') go(id); else if (k == 'hold') { if (!e.detail || still.matches) go(1) }
  else if (k == 'guess') { st.guess = +q('.yrange').value; again(); qa('[data-to]').forEach(roll) }
  else if (k == 'tile') { (st.tiles ??= new Set).add(id); b.classList.add('on'); b.setAttribute('aria-label', d.rows[id].g.t); if (st.tiles.size >= Math.min(18, d.n)) { st.turn = 1; setTimeout(() => list[at]?.id == 'games' && box && again(), 650) } }
  else if (k == 'turn') { qa('.ytiles button').forEach(x => x.classList.add('on')); st.turn = 1; b.disabled = true; setTimeout(() => list[at]?.id == 'games' && box && again(), still.matches ? 0 : 900) }
  else if (k == 'pick') { st.pick = id; again() } else if (k == 'mon') { st.mon = id; paint(); q(`[data-y=mon][data-id="${id}"]`)?.focus({ preventScroll: true }) }
  else if (k == 'deal') { const c = q(`.yplace:nth-child(${(st.deal || 0) + 1}) .ycard`); st.deal = (st.deal || 0) + 1; c?.classList.add('on'); b.disabled = true; setTimeout(() => list[at]?.id == 'done' && box && again(), still.matches ? 0 : 480) }
  else if (k == 'set') { card[b.dataset.k] = b.dataset.id; qa(`[data-k=${b.dataset.k}]`).forEach(x => x.setAttribute('aria-pressed', x == b)); q('.ystand').className = 'ystand s-' + card.shape; flip() }
  else if (k == 'mix') { const r = o => { const a = Object.keys(o); return a[Math.random() * a.length | 0] }, was = JSON.stringify(card); do { card.kind = r(KINDS()); card.ground = r({ hot: 1, ink: 1, paper: 1 }); card.tex = r({ hooks: 1, slots: 1, burst: 1 }) } while (JSON.stringify(card) == was); qa('[data-y=set]').forEach(x => x.setAttribute('aria-pressed', card[x.dataset.k] == x.dataset.id)); flip() }
  else if (k == 'keep') keepBlob(q('canvas'), `Loadout ${d.y} ${KINDS()[card.kind].toLowerCase()}${card.shape == 'post' ? ' post' : ''}.png`, note); else if (k == 'copy') keepBlob(q('canvas'), '', note);
}
function flip() { const t = q('.ytilt'); if (still.matches) return draw(); t.animate([{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }], { duration: 150, easing: 'ease-in' }).finished.then(async () => { await draw(); t.animate([{ rotate: 'y -90deg' }, { rotate: 'y 0deg' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' }) }, () => {}) }
function note(t) { q('.ynote')?.remove(); if (!box) return toast(t); const e = document.createElement('p'); e.className = 'ynote'; e.setAttribute('role', 'status'); e.textContent = t; box.append(e); setTimeout(() => e.remove(), 3000) }
document.addEventListener('keydown', e => {
  if (!box) return; if (e.target.matches?.('[data-name]') && !/^(Escape|Tab)$/.test(e.key)) return e.stopPropagation(); const t = e.target, step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (e.key == 'Escape') close(); else if (step && t.type != 'range') go(at + step);
  else if (e.key == 'Tab') { const f = qa('button:not([disabled]),input,summary').filter(x => x.offsetWidth), i = f.indexOf(document.activeElement); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus() } else return;
  e.preventDefault(); e.stopPropagation();
}, true);

/* ---------- the card ---------- */
let turn = 0; const seen = new Map, art = async (g, wide) => { const k = g.id + (wide ? 'w' : ''); if (!seen.has(k)) seen.set(k, load(urls(pic(g, wide ? 1600 : undefined)))); return seen.get(k) };
const SANS = '"Instrument Sans","IBM Plex Sans Arabic",system-ui,sans-serif';
async function draw() {
  const c = q('.ytilt canvas'), my = ++turn; if (!c) return; const W = 1080, H = card.shape == 'story' ? 1920 : 1350, tall = H == 1920, cs = getComputedStyle(document.documentElement), hot = cs.getPropertyValue('--hot').trim() || '#c6ff00', hotink = cs.getPropertyValue('--hotink').trim() || '#0b0c0d';
  const G = { hot: { bg: hot, fg: /^#/.test(hotink) ? hotink : '#0b0c0d', pop: '#ffffff', mark: '#0b0c0d' }, ink: { bg: '#0b0c0d', fg: '#f3f4ee', pop: hot, mark: hot }, paper: { bg: '#f1f2ea', fg: '#0b0c0d', pop: '#0b0c0d', mark: '#0b0c0d' } }[card.ground];
  const rows = card.kind == 'done' ? d.fin : d.rows, done = card.kind == 'all' ? await Promise.all(d.fin.slice(0, 8).map(r => art(r.g))) : [], pics = await Promise.all(rows.slice(0, 9).map(r => art(r.g))), wide = await Promise.all(d.rows.slice(0, 2).map(r => art(r.g, 1)));
  await Promise.all(['500', '600', '700'].map(w => document.fonts?.load?.(w + ' 40px "Instrument Sans"'))).catch(() => {}); await nameFont(myName()); if (!box || my != turn || !c.isConnected) return;
  c.width = W; c.height = H; const x = c.getContext('2d'), m = 76, F = (n, w = 600) => x.font = `${w} ${n}px ${SANS}`, half = HALF.map(p => new Path2D(p)), a = (v, o) => { x.globalAlpha = o; v(); x.globalAlpha = 1 };
  const text = (t, X0, Y, n, w = 600, col = G.fg, al = 'left') => { F(n, w); x.fillStyle = col; x.textAlign = al; x.fillText(t, X0, Y); x.textAlign = 'left' }, fit = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trim() + '…' }, size = (t, w, max, wt = 700) => { let n = max; do F(n, wt); while (x.measureText(t).width > w && (n -= 4) > 30); return n };
  x.textBaseline = 'alphabetic'; x.fillStyle = G.bg; x.fillRect(0, 0, W, H); pattern(x, W, H, G, half);
  /* the mark and the word on top, the year across from it */
  x.save(); x.translate(m, 70); x.scale(.62, .62); x.translate(-31, -32); document.querySelectorAll('.brand svg path').forEach(p => { x.fillStyle = /hot/.test(p.getAttribute('fill') || '') ? G.mark : G.fg; x.fill(new Path2D(p.getAttribute('d'))) }); x.restore(); text(String(d.y), W - m, 117, 50, 700, G.fg, 'right'); drawName(x, myName(), W / 2 + 60, 115, 440, 44, G.fg, 'center');
  const box1 = (im, X0, Y, w, h, r, k = 0) => { x.save(); x.translate(X0 + w / 2, Y + h / 2); x.rotate(k); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, r); x.shadowColor = 'rgba(0,0,0,.34)'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.fillStyle = '#1b1f20'; x.fill(); x.shadowColor = 'transparent'; x.clip(); if (im) cut(x, im, -w / 2, -h / 2, w, h); x.restore() };
  /* the logo as two windows: the most played game in one, the second in the other */
  const windows = (cx, cy, s) => half.forEach((p, i) => { x.save(); x.translate(cx - s / 2, cy - s / 2); x.scale(s / 100, s / 100); x.fillStyle = G.fg; x.fill(p); x.clip(p); const im = wide[i] || pics[i] || wide[0] || pics[0], b = i ? [30, 29, 52, 62] : [18, 9, 52, 61]; if (im) cut(x, im, ...b); x.restore() });
  const stat = (l, Y) => { const w = (W - 2 * m) / l.length; l.forEach(([v, n], i) => { const X0 = m + i * w; if (i) { x.save(); x.fillStyle = G.fg; x.globalAlpha = .22; x.translate(X0 - 26, Y - 52); x.transform(1, 0, -.25, 1, 0, 0); x.beginPath(); x.roundRect(0, 0, 7, 92, 4); x.fill(); x.restore() } text(v, X0, Y, size(v, w - 50, 72), 700); a(() => text(n, X0, Y + 42, 30, 500), .72) }) };
  const foot = Y => { const M = Math.max(...d.mon, .1), w = (W - 2 * m) / 12, h = tall ? 120 : 84; d.mon.forEach((v, i) => { x.save(); x.translate(m + i * w + 12, Y); x.transform(1, 0, -.18, 1, 0, 0); x.fillStyle = G.fg; x.globalAlpha = .16; x.beginPath(); x.roundRect(0, -h, w - 22, h, 10); x.fill(); x.globalAlpha = 1; x.fillStyle = i == d.big && card.ground == 'ink' ? G.pop : G.fg; const k = Math.max(v > 0 ? 12 : 0, h * v / M); if (k) { x.beginPath(); x.roundRect(0, -k, w - 22, k, Math.min(10, k / 2)); x.fill() } x.restore(); a(() => text(MON[i][0], m + i * w + w / 2 - 6, Y + 40, 24, 600, G.fg, 'center'), .7) }) };
  if (card.kind == 'all') {
    /* the whole year on one card: the hours, the games, what was finished and the months. A part with nothing in it is left out and the others take its room */
    const t = X.traits()[0], hrs = d.h >= 1 ? nH(d.h) : String(d.n), u = d.h >= 1 ? 'hours' : 'games', z = tall ? 1 : .7, top = tall ? 190 : 160, end = H - (tall ? 112 : 84), l = d.rows.slice(0, tall ? 5 : 4), M = l[0].h || 1, head = (s, Y) => text(s, m, Y, tall ? 36 : 30, 700), parts = [], lab = tall ? 58 : 50;
    const hh = tall ? 440 : 285; parts.push([hh, Y => {
      const s = tall ? 600 : 350; windows(W - m - s * .33, Y + hh * (tall ? .47 : .56), s); const n = size(hrs, tall ? 700 : 560, tall ? 310 : 200), B = Y + hh - 66 * z; x.save(); x.lineJoin = 'round'; F(n, 700); x.lineWidth = 30; x.strokeStyle = G.bg; x.strokeText(hrs, m - 10, B); x.restore(); text(hrs, m - 10, B, n, 700);
      text(d.h >= 1 ? `${u} in ${d.n} ${d.n == 1 ? 'game' : 'games'}` : u, m, B + 62 * z + 4, tall ? 46 : 36, 600);
      if (t?.w) { const s = `The ${t.n}`; F(tall ? 32 : 27, 700); const w = x.measureText(s).width + 44; x.fillStyle = G.fg; x.beginPath(); x.roundRect(m, Y, w, tall ? 58 : 48, 29); x.fill(); text(s, m + 22, Y + (tall ? 40 : 33), tall ? 32 : 27, 700, G.bg) } }]);
    const cw = tall ? 300 : 190, ch = cw * 1.5, gh = lab + ch; parts.push([gh, Y => {
      head(l[0].h >= .5 ? 'Most played' : 'Played', Y + 28); const y0 = Y + lab; box1(pics[0], m, y0, cw, ch, 26); const X0 = m + cw + 40, rh = ch / l.length;
      l.forEach((r, i) => { const Q = y0 + i * rh, w1 = W - m - X0, n = tall ? 36 : 29, hr = r.h >= .5 ? `${nH(r.h)} h` : ''; F(n, 700); const hw = x.measureText(hr).width; text(fit(r.g.t, w1 - hw - 26), X0, Q + n * .82, n, i ? 600 : 700); text(hr, W - m, Q + n * .82, n, 700, G.fg, 'right'); if (r.h < .5) return; x.save(); x.translate(X0 + 4, Q + n * 1.2); x.transform(1, 0, -.35, 1, 0, 0); x.fillStyle = G.fg; x.globalAlpha = .16; x.beginPath(); x.roundRect(0, 0, w1 - 4, 14, 5); x.fill(); x.globalAlpha = 1; if (card.ground == 'ink' && !i) x.fillStyle = G.pop; x.beginPath(); x.roundRect(0, 0, Math.max(12, (w1 - 4) * r.h / M), 14, 5); x.fill(); x.restore() }) }]);
    if (d.fin.length) { const k = 7, g = 18, w = (W - 2 * m - g * (k - 1)) / k, h = w * 1.5, c = d.fin.length, s = c > k ? k - 1 : c; parts.push([lab + h, Y => { head(`${c} finished`, Y + 28); const y0 = Y + lab; for (let i = 0; i < s; i++) box1(done[i], m + i * (w + g), y0, w, h, 16); if (c > s) text(`+${c - s}`, m + s * (w + g) + w / 2, y0 + h / 2 + 16, 46, 700, G.fg, 'center');
      /* few finished games leave room for two more facts */
      const f = s < 5 ? [d.unl ? [d.unl.toLocaleString('en-US'), d.unl == 1 ? 'achievement' : 'achievements'] : 0, d.genre[0] ? [d.genre[0][0], 'top genre'] : 0].filter(Boolean) : [], X0 = m + 4 * (w + g) + 34; f.forEach(([v, n], i) => { const Q = y0 + (i + (f.length < 2 ? .5 : 0)) * h / 2; text(v, X0, Q + h * .25, size(v, W - m - X0, tall ? 50 : 44), 700); a(() => text(n, X0, Q + h * .25 + 34, 26, 500), .72) }) }]) }
    if (d.mon.some(v => v > .1)) { const h = tall ? 120 : 84; parts.push([h, Y => foot(Y + h)]) }
    const free = end - top - parts.reduce((a, p) => a + p[0], 0), gap = Math.min(tall ? 150 : 110, free / (parts.length - 1)); let Y = top + (free - gap * (parts.length - 1)) / 2; for (const [h, go] of parts) { go(Y); Y += h + gap }
  } else if (card.kind == 'year') {
    const hrs = d.h >= 1 ? nH(d.h) : String(d.n), u = d.h >= 1 ? 'hours' : 'games', n = size(hrs, W - 2 * m - 40, tall ? 400 : 270);
    windows(W / 2, tall ? 640 : 480, tall ? 1080 : 760); const Y = tall ? 1350 : 960; x.save(); x.lineJoin = 'round'; F(n, 700); x.lineWidth = 34; x.strokeStyle = G.bg; x.strokeText(hrs, m - 12, Y); x.restore(); text(hrs, m - 12, Y, n, 700); F(n, 700); const w = x.measureText(hrs).width; if (m + w + 200 < W) text(u, m + w + 8, Y, 56, 600); else text(u, m, Y + 62, 56, 600);
    stat([d.h >= 1 ? [String(d.n), d.n == 1 ? 'game' : 'games'] : [String(d.fresh), 'new to me'], d.fin.length ? [String(d.fin.length), 'finished'] : d.unl ? [d.unl.toLocaleString('en-US'), 'achievements'] : [String(d.days), 'days'], [d.genre[0]?.[0] || String(d.days), d.genre[0] ? 'top genre' : 'days']], tall ? 1540 : 1100); if (d.mon.some(v => v > .1)) foot(tall ? 1800 : 1272);
  } else if (card.kind == 'five') {
    const l = d.rows.slice(0, 5), M = l[0].h || 1, y0 = tall ? 780 : 560, rh = tall ? 204 : 146; text('My most', m, tall ? 330 : 270, tall ? 132 : 112, 700); text('played', m, tall ? 456 : 378, tall ? 132 : 112, 700); box1(pics[0], W - m - (tall ? 340 : 230), tall ? 210 : 170, tall ? 340 : 230, tall ? 510 : 345, 34, .07);
    l.forEach((r, i) => { const Y = y0 + i * rh, h = tall ? 172 : 122, w = h * 2 / 3; if (i) box1(pics[i], m, Y, w, h, 18); else { text('1', m + 18, Y + h * .72, h * .8, 700) } const X1 = m + w + 36, w1 = W - m - X1; F(tall ? 46 : 38, 700); const hr = r.h >= .5 ? `${nH(r.h)} h` : '', hw = x.measureText(hr).width; text(fit(r.g.t, w1 - hw - 30), X1, Y + h / 2 - 4, tall ? 46 : 38, 700); text(hr, W - m, Y + h / 2 - 4, tall ? 46 : 38, 700, G.fg, 'right'); x.save(); x.translate(X1 + 6, Y + h / 2 + 26); x.transform(1, 0, -.35, 1, 0, 0); x.fillStyle = G.fg; x.globalAlpha = .16; x.beginPath(); x.roundRect(0, 0, w1 - 6, 24, 8); x.fill(); x.globalAlpha = 1; if (card.ground == 'ink' && !i) x.fillStyle = G.pop; x.beginPath(); x.roundRect(0, 0, Math.max(16, (w1 - 6) * r.h / M), 24, 8); x.fill(); x.restore() });
  } else if (card.kind == 'done') {
    const n = d.fin.length, s = Math.min(n, tall ? 9 : 6), k = s < 3 ? s : s == 4 ? 2 : 3, g = 26, w = Math.min(tall ? 420 : 290, (W - 2 * m - g * (k - 1)) / k), h = w * 1.5, R = Math.ceil(s / k), y0 = tall ? 700 : 520, sc = Math.min(1, (H - y0 - 130) / (R * h + (R - 1) * g)), w1 = w * sc, h1 = h * sc, x0 = (W - (k * w1 + (k - 1) * g)) / 2; F(tall ? 420 : 300, 700); const wn = x.measureText(String(n)).width; text(String(n), m - 14, tall ? 560 : 420, tall ? 420 : 300, 700); text(n == 1 ? 'game' : 'games', m + wn + 20, tall ? 480 : 350, tall ? 84 : 64, 700); text('finished', m + wn + 20, tall ? 560 : 420, tall ? 84 : 64, 700);
    d.fin.slice(0, s).forEach((r, i) => box1(pics[i], x0 + (i % k) * (w1 + g), y0 + (i / k | 0) * (h1 + g), w1, h1, 26, s < 5 ? (i % 2 ? .03 : -.03) : 0)); if (n > s) text(`and ${n - s} more`, W - m, H - 66, 34, 600, G.fg, 'right');
  } else {
    const l = X.traits(), t = l[0], y0 = tall ? 330 : 270, n = size(t.n, W - 2 * m, tall ? 220 : 170); a(() => text('I am the', m, y0, 58, 600), .8); text(t.n, m - 8, y0 + n * .92, n, 700); F(38, 500); const wd = t.d.split(' '); let ln = '', Y = y0 + n * .92 + 74; for (const z of wd) { if (x.measureText(ln + z).width > W - 2 * m) { text(ln, m, Y, 38, 500); Y += 50; ln = '' } ln += z + ' ' } text(ln, m, Y, 38, 500);
    const cy = tall ? 1010 : 780, s = tall ? 700 : 450; windows(W * .5, cy, s); const y1 = tall ? 1450 : 1050, rh = tall ? 76 : 50; l.slice(0, 5).forEach((r, i) => { const Q = y1 + i * rh; text(r.n, m, Q, tall ? 38 : 32, i ? 500 : 700); x.save(); x.translate(m + 300, Q - 24); x.transform(1, 0, -.35, 1, 0, 0); x.fillStyle = G.fg; x.globalAlpha = .16; x.beginPath(); x.roundRect(0, 0, W - 2 * m - 300, 26, 8); x.fill(); x.globalAlpha = 1; if (!i && card.ground == 'ink') x.fillStyle = G.pop; x.beginPath(); x.roundRect(0, 0, Math.max(16, (W - 2 * m - 300) * r.p / 100), 26, 8); x.fill(); x.restore() });
  }
  grain(x, W, H);
}
/* what lies under the card: the halves of the logo, its slots, or the logo again and again around itself */
function pattern(x, W, H, G, half) {
  x.save(); x.fillStyle = x.strokeStyle = G.fg; x.globalAlpha = card.ground == 'ink' ? .075 : .085;
  if (card.tex == 'hooks') { const s = 150; for (let r = -1, y = -60; y < H + s; y += s * .86, r++) for (let X0 = r % 2 ? -s : -s / 2; X0 < W + s; X0 += s) { x.save(); x.translate(X0, y); x.scale(s / 100, s / 100); x.fill(half[(r + Math.round(X0 / s) + 40) % 2]); x.restore() } }
  else if (card.tex == 'slots') { for (let r = 0, y = -20; y < H + 60; y += 118, r++) for (let X0 = -80 + r % 3 * 44; X0 < W + 60; X0 += 132) { x.save(); x.translate(X0, y); x.transform(1, 0, -.35, 1, 0, 0); x.beginPath(); x.roundRect(0, 0, 44, 96, 14); x.fill(); x.restore() } }
  /* slots thrown out from the middle: longer and wider the further they are, and each ring stands between the rays of the one before */
  else if (card.tex == 'burst') { const n = 22; x.translate(W / 2, H * .36); for (let r = 150, k = 0; r < 1700; k++) { const w = r * .088, h = r * .3; for (let i = 0; i < n; i++) { x.save(); x.rotate((i + k % 2 / 2) / n * 6.2832); x.beginPath(); x.roundRect(-w / 2, -r - h, w, h, w / 2); x.fill(); x.restore() } r += h * .82 } }
  x.restore();
}
/* a little paper in the colour, so a flat ground does not look like a screen */
let noise = null;
function grain(x, W, H) { if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 220; const n = noise.getContext('2d'), i = n.createImageData(220, 220); for (let k = 0; k < i.data.length; k += 4) { i.data[k] = i.data[k + 1] = i.data[k + 2] = Math.random() * 255; i.data[k + 3] = 15 } n.putImageData(i, 0, 0) } x.save(); x.fillStyle = x.createPattern(noise, 'repeat'); x.fillRect(0, 0, W, H); x.restore() }

return { isOpen: () => !!box, A: { wrap2(e) { open(e.id) } } };
};
