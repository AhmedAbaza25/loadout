/* The year in games. A quiet show of the owner's own year, one thing at a time, that ends in a picture to share.
   Load before app.js, which calls WRAP once with the parts it shares.
   Hours come from what has a date: Loadout's own sessions, the year that Steam remembers, and the days that achievements, screenshots, saves and Windows point to.
   A total without dates is only used where the evidence says how much of it belongs to the year, and then it is called "about". */
const WRAP = X => {
const { key, any, counts, pic, esc, ic, cover, games, toast, save, perfect, title, face } = X;
const MON = 'January February March April May June July August September October November December'.split(' '), DAYN = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const still = matchMedia('(prefers-reduced-motion:reduce)'), sum = a => a.reduce((x, y) => x + y, 0), dayOf = t => Math.floor((t - new Date(t * 1000).getTimezoneOffset() * 60) / 86400);
const nH = h => h >= 10 ? Math.round(h).toLocaleString('en-US') : String(+h.toFixed(1));
const past = () => (HOST ? HOST.past() : PASTDEMO(X.S.games)) || {}, logs = () => HOST ? X.S.log : [...X.S.log, ...(past().log || [])];

/* everything with a date in it, for one game: seconds since 1970 */
function dated(g, P) {
  const k = key(g), a = [...(P.un?.[k] || []), ...(P.sh?.[k] || []), ...(P.sv?.[g.id] || [])], f = P.ft?.[k];
  if (P.win?.[g.id]?.last) a.push(P.win[g.id].last); if (g.last) a.push(g.last / 1000); if (f?.[0] > 1e9) a.push(f[0]); if (f?.[1] > 1e9) a.push(f[1]);
  return a.filter(t => t > 1e9);
}
const yearsMemo = { k: '', v: [] };
/* the years there is something to say about, newest first */
function years() {
  const s = X.S, stamp = `${s.log.length} ${s.games.length} ${HOST ? HOST.past()?.ry || 0 : 1} ${new Date().getDate()}`; if (yearsMemo.k == stamp) return yearsMemo.v;
  const P = past(), y = new Map, put = (t, w) => { const n = new Date(t * 1000).getFullYear(); if (n > 2003 && n <= new Date().getFullYear()) y.set(n, (y.get(n) || 0) + w) };
  logs().forEach(x => put(x[1], x[2] / 60)); s.games.filter(counts).forEach(g => dated(g, P).forEach(t => put(t, .4))); Object.values(P.yr || {}).forEach(r => y.set(+r.year, 99));
  yearsMemo.k = stamp; return yearsMemo.v = [...y].filter(x => x[1] >= 1.1).map(x => x[0]).sort((a, b) => b - a);
}
function yearOf(y) {
  const s = X.S, P = past(), from = new Date(y, 0, 1) / 1000, to = new Date(y + 1, 0, 1) / 1000, inY = t => t >= from && t < to, log = logs().filter(x => inY(x[1])), R = P.yr?.[y], rs = {}, act = new Set, mon = Array(12).fill(0), wday = Array(7).fill(0), hour = Array(24).fill(0), rows = [];
  /* Steam's own year: seconds for each game, or only its share of the year. Then a game that was new that year says how long the whole was */
  if (R) {
    let all = R.all || 0; if (!all) { const g = R.games.map(([a, , p]) => { const f = P.ft?.['s' + a]; return p > 100 && f?.[0] >= from && f[2] ? f[2] * 60 / (p / 1e4) : 0 }).filter(Boolean).sort((a, b) => a - b); all = g[g.length >> 1] || 0 }
    for (const [a, sec, pct] of R.games) rs['s' + a] = sec || pct / 1e4 * all;
    for (const [t, sec, pct] of R.months || []) mon[new Date(t * 1000 + 432e6).getMonth()] += (sec || pct / 1e4 * all) / 3600;
  }
  let exact = 0, about = 0, unl = 0; const unDay = {}, seenKey = new Set;
  for (const g of s.games) {
    if (!counts(g)) continue; const k = key(g), ds = dated(g, P), mine = ds.filter(inY), l = log.filter(x => x[0] == g.id), lh = sum(l.map(x => x[2])) / 60, rh = (rs[k] || 0) / 3600, un = (P.un?.[k] || []).filter(inY); seenKey.add(k);
    unl += un.length; un.forEach(t => { const d = dayOf(t); unDay[d] = (unDay[d] || 0) + 1 }); mine.forEach(t => act.add(dayOf(t)));
    if (!mine.length && !l.length && !rh) continue;
    let h = Math.max(lh, rh), sure = h; const first = P.ft?.[k]?.[0] > 1e9 ? P.ft[k][0] : ds.length ? Math.min(...ds) : 0, proof = ds.length - (g.last ? 1 : 0), whole = first >= from && (P.ft?.[k]?.[0] > 1e9 || proof > 0) || g.year == y;
    if (!R || g.src != 'steam' || !rh) {
      if (whole && mine.length && ds.every(t => t < to)) { if (P.ft?.[k]?.[0] > 1e9) sure = Math.max(sure, g.hrs); h = Math.max(h, g.hrs) }
      else if (proof > 0 && mine.length) { const d = new Set(ds.map(dayOf)).size, m = new Set(mine.map(dayOf)).size; h = Math.max(h, g.hrs * m / d) }
    }
    h = Math.min(h, Math.max(g.hrs || 0, lh, rh)); sure = Math.min(sure, h); exact += sure; about += h - sure;
    const left = h - lh - (rh && R.months?.length ? rh : 0); if (left > 0 && mine.length) mine.forEach(t => mon[new Date(t * 1000).getMonth()] += left / mine.length);
    rows.push({ g, h, sure, n: l.length, isNew: first >= from, fin: g.fin && inY(g.fin / 1000) || !g.fin && g.stat == 'done' && first >= from && mine.length > 0 && ds.every(t => t < to), full: perfect(g) && un.length > 0 && !(P.un[k] || []).some(t => t >= to) });
  }
  /* a game that Steam counted and the library does not hold any more */
  for (const k in rs) if (!seenKey.has(k) && rs[k] > 0) exact += rs[k] / 3600;
  const live = R?.months?.length ? [] : log; live.forEach(x => mon[new Date(x[1] * 1000).getMonth()] += x[2] / 60);
  log.forEach(x => { const d = new Date(x[1] * 1000); act.add(dayOf(x[1])); wday[d.getDay()] += x[2] / 60; for (let i = 0; i < x[2]; i += 30) hour[new Date(x[1] * 1000 + i * 6e4).getHours()] += Math.min(30, x[2] - i) / 60 });
  rows.sort((a, b) => b.h - a.h || (b.g.last || 0) - (a.g.last || 0));
  const list1 = [...act].sort((a, b) => a - b); let run = 0, best = 0; list1.forEach((d, i) => { run = d - list1[i - 1] == 1 ? run + 1 : 1; best = Math.max(best, run) });
  const tags = {}; rows.forEach(r => (r.g.tags || []).forEach(t => tags[t] = (tags[t] || 0) + Math.max(r.h, .2))); for (const k of ['Indie', 'Hard', 'Casual', 'Classic']) if (Object.keys(tags).length > 3) delete tags[k]; const genre = Object.entries(tags).sort((a, b) => b[1] - a[1]), long = [...log].sort((a, b) => b[2] - a[2])[0], topDay = Object.entries(unDay).sort((a, b) => b[1] - a[1])[0];
  const h = exact + about, big = mon.indexOf(Math.max(...mon));
  return { y, h, exact, about: about > Math.max(1, h * .02), rows, top: rows.slice(0, 5), n: rows.length, fresh: rows.filter(r => r.isNew).length, fin: rows.filter(r => r.fin), full: rows.filter(r => r.full).length, mon, big: mon[big] > 0 ? big : -1, wday, hour, days: act.size, streak: Math.max(best, R?.streak || 0), genre, long: long?.[2] >= 60 ? long : null, unl, topDay: topDay?.[1] > 2 ? topDay : null, logged: sum(log.map(x => x[2])) / 60, over: y < new Date().getFullYear() };
}

/* ---------- the show ---------- */
let box = null, D0 = null, at = 0, tm = 0, held = 0, left = 0, since = 0, shape = 'story', back = null;
const LEN = 7000, art = g => g ? pic(g, 1600) : '';
const big = (n, u = '') => `<b class="wn1" data-to="${n}">${nH(n)}</b>${u ? `<span class="wu">${u}</span>` : ''}`;
const same = h => { const d = h / 24; return h >= 48 ? `That is ${nH(d)} full days.` : h >= 8 ? `That is ${nH(h / 2)} films, one after the other.` : 'A light year. The best games wait.' };
/* a clock face of the day: one ray an hour, as long as the play in it */
const clockSvg = h => { const m = Math.max(...h, .01); return `<svg class="wclk" viewBox="-110 -110 220 220" aria-hidden="true">${h.map((v, i) => { const a = i / 24 * 6.283 - 1.571, r = 46 + 56 * Math.sqrt(v / m); return `<path style="--i:${i}" class="${v == m ? 'hi' : ''}" d="M${(Math.cos(a) * 42).toFixed(1)} ${(Math.sin(a) * 42).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}"/>` }).join('')}<text y="-24" class="ct">0</text><text x="28" y="4" class="ct">6</text><text y="33" class="ct">12</text><text x="-28" y="4" class="ct">18</text></svg>` };
const part = h => { const at = [['the middle of the night', 0, 5], ['the morning', 5, 12], ['the afternoon', 12, 17], ['the evening', 17, 22], ['the late night', 22, 24]].map(([n, a, b]) => [n, sum(h.slice(a, b)) / (b - a)]).sort((a, b) => b[1] - a[1])[0][0]; return at };
function slides(d) {
  const t = d.top[0], out = [], put = (id, g, html, cls = '') => out.push({ id, g, html, cls }), o = d.rows.slice(0, 18);
  put('open', t?.g, `<div class="wcol" aria-hidden="true">${[0, 1, 2, 3].map(c => `<div style="--c:${c}">${[...o, ...o].filter((_, i) => i % 4 == c).slice(0, 5).map(r => cover(r.g)).join('')}</div>`).join('')}</div><div class="wmid"><span class="wface">${face()}</span><p class="wk">Your year in games</p><h1 class="wy">${d.y}</h1><p>${d.over ? 'It is over. Look what you did with it.' : 'So far. It keeps counting until the last night.'}</p></div>`, 'open');
  if (d.h >= 1) put('hours', d.top[1]?.g || t.g, `<p class="wk">You played${d.about ? ' about' : ''}</p>${big(d.h, 'hours')}<p>${same(d.h)}${d.days > 4 ? ` You showed up on ${d.days} different days${d.streak > 3 ? `, ${d.streak} of them in a row` : ''}.` : ''}</p>`, 'num');
  put('games', d.top[2]?.g || t.g, `<p class="wk">Across</p>${big(d.n, d.n == 1 ? 'game' : 'games')}<div class="wfan" style="--n:${Math.min(9, d.n)}" aria-hidden="true">${d.rows.slice(0, 9).map((r, i) => `<span style="--i:${i}">${cover(r.g)}</span>`).join('')}</div><p>${d.fresh > 0 ? d.fresh == d.n ? 'Every one of them was new to you.' : `${d.fresh} of them ${d.fresh == 1 ? 'was' : 'were'} new to you.` : 'Old friends, all of them.'}</p>`, 'num fanned');
  if (d.genre.length > 2) { const g = d.genre.slice(0, 5), m = g[0][1]; put('genre', d.top[3]?.g || t.g, `<p class="wk">You kept coming back to</p><h2 class="wh">${esc(g[0][0])}</h2><ol class="wbars">${g.map(([n, h], i) => `<li style="--w:${(h / m * 100).toFixed(1)}%;--i:${i}"><span>${esc(n)}</span><i></i></li>`).join('')}</ol>`) }
  if (d.big >= 0 && d.mon.filter(x => x > 0).length > 2) { const m = Math.max(...d.mon); put('month', d.top[4]?.g || t.g, `<p class="wk">Your biggest month was</p><h2 class="wh">${MON[d.big]}</h2><div class="wmon" role="img" aria-label="${d.mon.map((v, i) => v ? `${MON[i]} ${nH(v)} hours` : '').filter(Boolean).join(', ')}">${d.mon.map((v, i) => `<span class="${i == d.big ? 'hi' : ''}" style="--h:${(v / m * 100).toFixed(1)}%;--i:${i}"><i></i><small>${MON[i][0]}</small></span>`).join('')}</div><p>${d.about ? 'About ' : ''}${nH(m)} hours in those ${new Date(d.y, d.big + 1, 0).getDate()} days.</p>`) }
  if (d.logged >= 6) { const w = d.wday.indexOf(Math.max(...d.wday)); put('clock', t.g, `<p class="wk">You play in</p><h2 class="wh">${part(d.hour)}</h2>${clockSvg(d.hour)}<p>${DAYN[w]} is your day.${d.long ? ` The longest sitting was ${nH(d.long[2] / 60)} hours of ${esc(any(d.long[0])?.t || 'one game')}.` : ''}</p>`, 'clk') }
  if (d.unl || d.fin.length) put('won', (d.fin[0] || t).g, `<p class="wk">${d.fin.length ? 'You finished' : 'You unlocked'}</p>${d.fin.length ? big(d.fin.length, d.fin.length == 1 ? 'game' : 'games') : big(d.unl, 'achievements')}${d.fin.length ? `<div class="wfin">${d.fin.slice(0, 6).map((r, i) => `<span style="--i:${i}">${cover(r.g)}</span>`).join('')}</div>` : ''}<p>${d.fin.length && d.unl ? `And unlocked ${d.unl.toLocaleString('en-US')} achievements.` : ''}${d.topDay ? ` Your best day was ${new Date(d.topDay[0] * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, with ${d.topDay[1]} of them.` : ''}${d.full ? ` ${d.full == 1 ? 'One game' : d.full + ' games'} reached 100%.` : ''}</p>`, 'num');
  if (t) {
    put('one', t.g, `<p class="wk">Your game of ${d.y}</p><div class="wlogo">${title(t.g, 'h2')}</div>${t.h >= 1 ? `<p class="wone">${t.sure < t.h * .98 ? 'About ' : ''}${nH(t.h)} hours${d.h ? `, ${Math.round(t.h / d.h * 100)}% of your year` : ''}</p>` : ''}`, 'one');
    if (d.top.length > 2) put('five', d.top[1].g, `<p class="wk">Your top ${d.top.length}</p><ol class="wtop">${d.top.map((r, i) => `<li style="--i:${d.top.length - i}"><b>${i + 1}</b>${cover(r.g)}<span><strong dir="auto">${esc(r.g.t)}</strong><small>${r.h >= .5 ? `${r.sure < r.h * .98 ? 'About ' : ''}${nH(r.h)} hours` : 'Played'}</small></span></li>`).join('')}</ol>`, 'five');
  }
  put('share', t?.g, `<div class="wshare"><div class="wcard"><canvas aria-label="A picture of your year to share"></canvas></div><div class="wdo"><p class="wk">${d.y}</p><h2>Show it to someone</h2>${nameBox()}<div class="seg" role="group" aria-label="Shape">${[['story', 'Story'], ['post', 'Post']].map(([k, n]) => `<button data-w1="shape" data-id="${k}" aria-pressed="${shape == k}">${n}</button>`).join('')}</div><div class="row"><button class="btn hot" data-w1="keep">${ic('down')}Save picture</button><button class="btn" data-w1="copy">Copy picture</button></div><div class="row"><button class="btn wfinb" data-w1="close">${ic('check')}Finish</button><button class="btn flat" data-w1="again">${ic('scan')}Watch again</button></div><details><summary>How this was counted</summary><p>${how(d)}</p></details></div></div>`, 'end');
  return out;
}
/* the owner's name on the picture. It is empty until they type one, and it goes nowhere but the picture */
const NAME = 24, myName = () => String(X.S.me.name || '').trim(), nameBox = () => `<label class="wname"><span>Your name</span><input type="text" data-name maxlength="${NAME}" dir="auto" autocomplete="off" spellcheck="false" placeholder="Leave it empty for no name" value="${esc(myName())}"></label>`;
/* one name, in the size that fits. An Arabic name is drawn from right to left with its own letters */
async function nameFont(n) { if (/[\u0600-\u06ff]/.test(n)) await Promise.all(['600', '700'].map(w => document.fonts?.load?.(`${w} 40px "IBM Plex Sans Arabic"`, n))).catch(() => {}) }
function drawName(x, n, at, y, max, size, col, al = 'right') { if (!n) return; x.save(); x.fillStyle = col; x.direction = /[\u0590-\u08ff]/.test(n) ? 'rtl' : 'ltr'; x.textAlign = al; do x.font = `700 ${size}px "Instrument Sans","IBM Plex Sans Arabic",system-ui,sans-serif`; while (x.measureText(n).width > max && (size -= 2) > 22); x.fillText(n, at, y, max); x.restore() }
let naming = 0; const typed = (e, then) => { if (!e.target.matches?.('[data-name]')) return; X.S.me.name = [...e.target.value].slice(0, NAME).join(''); save(); clearTimeout(naming); naming = setTimeout(then, 180) };
const how = d => `${nH(d.exact)} hours are exact: they come from ${HOST && past().yr?.[d.y] ? "Steam's own record of your year and " : ''}the sessions that Loadout saw.${d.h - d.exact >= .5 ? ` About ${nH(d.h - d.exact)} more come from games that only keep a total. Loadout gives this year the part that your achievements, screenshots, saves and Windows point to.` : ''} ${HOST && !X.S.told.steamIn && X.S.conn.steam ? 'Sign in to Steam in Settings, Connections, and its own yearly record fills in the rest.' : 'From now on every session is saved with its date, so next year will be exact.'}`;

function open(y) {
  D0 = yearOf(+y); if (!D0.rows.length) return toast(`Nothing from ${y} yet`);
  close(1); back = document.activeElement; box = document.createElement('div'); box.id = 'wrap'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `Your ${y} in games`); box.tabIndex = -1;
  D0.s = slides(D0); at = -1; held = 0;
  box.innerHTML = `<div class="wbg" aria-hidden="true"></div><div class="wtopbar" data-tauri-drag-region><div class="wps">${D0.s.map((_, i) => `<button data-w1="to" data-id="${i}" aria-label="Part ${i + 1} of ${D0.s.length}"><i></i></button>`).join('')}</div><button class="btn sq" data-w1="hold" aria-label="Pause" title="Pause">${ic('pause')}</button><button class="btn wfinb" data-w1="close">${ic('x')}Close</button></div><div class="wst" aria-live="polite"></div><button class="wnav l" data-w1="prev" aria-label="Back">${ic('back')}</button><button class="wnav r" data-w1="next" aria-label="Next">${ic('next')}</button>`;
  document.body.append(box); document.body.classList.add('wrapping'); shut(1); box.addEventListener('click', press); box.addEventListener('input', e => typed(e, () => box && draw())); box.focus({ preventScroll: true }); show(0);
  X.S.wseen = { ...(X.S.wseen || {}), [y]: 1 }; save();
}
function close(quiet) { clearTimeout(tm); if (!box) return; const b = box; box = null; document.body.classList.remove('wrapping'); shut(0); if (quiet || still.matches) b.remove(); else b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished.finally(() => b.remove()); if (!quiet) { X.render(1); back?.isConnected && back.focus?.({ preventScroll: true }) } }
/* the page under the show rests. The window's own buttons stay */
const shut = on => document.querySelectorAll('.app>main,.top>:not(#win),#now,#due').forEach(e => e.toggleAttribute('inert', !!on));
const q1 = s => box.querySelector(s);
function show(i) {
  const s = D0.s[i]; if (!s || i == at) return; const dir = i > at ? 1 : -1, olds = [...box.querySelectorAll('.ws')]; at = i;
  [...box.querySelectorAll('.wps button')].forEach((b, n) => { b.dataset.on = n < i ? 'past' : n == i ? 'now' : ''; b.style.setProperty('--len', LEN + 'ms') });
  const e = document.createElement('section'); e.className = `ws ${s.cls}`; e.dataset.id = s.id; e.innerHTML = s.html; q1('.wst').append(e);
  olds.forEach(o => { if (still.matches || o.inert) return o.remove(); o.inert = true; o.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-26 * dir}px 0`, filter: 'blur(6px)' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.finally(() => o.remove()) });
  const g = s.g, bg = q1('.wbg'), n = document.createElement('div'); n.className = s.id == 'one' ? 'clear' : ''; n.innerHTML = art(g); bg.append(n); while (bg.children.length > 2) bg.firstChild.remove();
  if (!still.matches) e.querySelectorAll('[data-to]').forEach(roll1);
  if (s.id == 'share') draw(); left = LEN; q1('.wnav.l').disabled = !i; q1('.wnav.r').disabled = i == D0.s.length - 1; go1();
}
/* the bar on top is the timer. The last page stays */
function go1() { clearTimeout(tm); if (!box) return; box.classList.toggle('held', !!held); const b = q1('[data-w1=hold]'); b.innerHTML = ic(held ? 'play' : 'pause'); b.title = held ? 'Go on' : 'Pause'; b.setAttribute('aria-label', b.title); b.hidden = still.matches || at == D0.s.length - 1; if (held || still.matches || at == D0.s.length - 1) return; since = performance.now(); tm = setTimeout(() => show(at + 1), left) }
function hold(on) { if (on == held) return; if (on) left -= performance.now() - since; held = on; go1() }
function roll1(e) { const to = +e.dataset.to, t0 = performance.now(), len = 1500; const f = now => { if (!e.isConnected) return; const t = Math.min(1, (now - t0) / len), v = to * (1 - (1 - t) ** 4); e.textContent = to >= 10 ? Math.round(v).toLocaleString('en-US') : t < 1 ? v.toFixed(to % 1 ? 1 : 0) : nH(to); if (t < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }
function press(e) {
  const b = e.target.closest('[data-w1]'); if (!b) return; const k = b.dataset.w1;
  if (k == 'close') close(); else if (k == 'next') show(at + 1); else if (k == 'prev') show(at - 1); else if (k == 'to') show(+b.dataset.id); else if (k == 'hold') hold(held ? 0 : 1); else if (k == 'again') { held = 0; show(0) }
  else if (k == 'shape') { shape = b.dataset.id; box.querySelectorAll('[data-w1=shape]').forEach(x => x.setAttribute('aria-pressed', x == b)); draw() } else if (k == 'keep') keep(); else if (k == 'copy') copy();
}
document.addEventListener('keydown', e => { if (!box) return; if (e.target.matches?.('[data-name]') && !/^(Escape|Tab)$/.test(e.key)) return e.stopPropagation(); const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (e.key == 'Escape') close(); else if (k) show(at + k); else if (e.key == ' ' && e.target == box) hold(held ? 0 : 1); else if (e.key == 'Tab') { const f = [...box.querySelectorAll('button:not([disabled]):not([hidden]),input,summary')].filter(x => x.offsetWidth), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); e.stopPropagation(); return } else return; e.preventDefault(); e.stopPropagation() }, true);
document.addEventListener('visibilitychange', () => { if (box && !held) { if (document.hidden) { left -= performance.now() - since; clearTimeout(tm) } else go1() } });

/* ---------- the picture to share, drawn here so it never leaves the PC until the owner sends it ---------- */
const urls = h => [...h.matchAll(/(?:src|data-alt)="([^"]*)"/g)].flatMap(m => m[1].replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).split('|')).filter(Boolean);
/* a picture that the canvas may keep: one from a store that does not allow it is left out */
const load = async us => { for (const u of us) { const im = new Image; if (/^https?:/.test(u) && new URL(u, location.href).origin != location.origin) im.crossOrigin = 'anonymous'; im.src = u; try { await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return im } catch { } } return null };
const cut = (x, im, X0, Y, w, h) => { const k = Math.max(w / im.width, h / im.height), a = w / k, b = h / k; x.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, X0, Y, w, h) };
const round = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r) };
let drawing = 0;
async function draw() {
  const c = q1('.wcard canvas'), my = ++drawing, W = 1080, H = shape == 'story' ? 1920 : 1350, d = D0, S1 = H == 1920; if (!c) return; c.width = W; c.height = H; c.style.aspectRatio = `${W}/${H}`;
  const hot = getComputedStyle(document.documentElement).getPropertyValue('--hot').trim() || '#c6ff00', x = c.getContext('2d'); x.fillStyle = '#070909'; x.fillRect(0, 0, W, H);
  await Promise.all(['500', '600', '700'].map(w => document.fonts?.load?.(w + ' 40px "Instrument Sans"'))).catch(() => {}); await nameFont(myName());
  const five = await Promise.all(d.top.map(r => load(urls(pic(r.g))))), hero = d.top[0] && await load(urls(pic(d.top[0].g, 1600))); if (!box || my != drawing) return;
  const F = (n, w = 600, f = '"Instrument Sans","IBM Plex Sans Arabic",system-ui,sans-serif') => `${w} ${n}px ${f}`, fit = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trim() + '…' };
  if (hero || five[0]) { x.save(); x.filter = 'blur(3px)'; x.globalAlpha = .9; cut(x, hero || five[0], -20, -20, W + 40, S1 ? 1010 : 720); x.restore() }
  let g = x.createLinearGradient(0, 0, 0, S1 ? 1000 : 710); g.addColorStop(0, 'rgba(7,9,9,.45)'); g.addColorStop(.35, 'rgba(7,9,9,.22)'); g.addColorStop(1, '#070909'); x.fillStyle = g; x.fillRect(0, 0, W, S1 ? 1002 : 712);
  g = x.createRadialGradient(W / 2, -80, 0, W / 2, -80, 900); g.addColorStop(0, hot + '3a'); g.addColorStop(1, hot + '00'); x.fillStyle = g; x.fillRect(0, 0, W, 900);
  const m = 72; x.textBaseline = 'alphabetic';
  /* the mark and the name of the app */
  x.save(); x.translate(m, 64); x.scale(.66, .66); x.translate(-31, -32); document.querySelectorAll('.brand svg path').forEach(p => { x.fillStyle = /hot/.test(p.getAttribute('fill') || '') ? hot : '#fff'; x.fill(new Path2D(p.getAttribute('d'))) }); x.restore();
  /* ink starts exactly on the margin, whatever the letter */
  const ink = (t, at, y) => x.fillText(t, at + x.measureText(t).actualBoundingBoxLeft, y);
  let y = S1 ? 316 : 212; x.font = F(S1 ? 44 : 38); x.fillStyle = 'rgba(255,255,255,.78)'; ink('My year in games', m, y); drawName(x, myName(), m, y - (S1 ? 62 : 50), W - 2 * m, S1 ? 64 : 46, '#fff', 'left');
  y += S1 ? 240 : 178; x.font = F(S1 ? 270 : 196, 700); x.fillStyle = '#fff'; ink(String(d.y), m, y);
  /* every number has the same size, and the space between them is shared. A kind of game is a word, so it stands smaller, and a long one smaller still */
  y += S1 ? 176 : 130; const n = S1 ? 84 : 72, small = S1 ? 32 : 28, cells = [[d.h >= 1 ? nH(d.h) : '', 'hours'], [String(d.n), d.n == 1 ? 'game' : 'games'], d.fin.length ? [String(d.fin.length), 'finished'] : [d.unl ? d.unl.toLocaleString('en-US') : '', 'achievements'], [d.genre[0]?.[0] || '', 'top genre']].filter(z => z[0]).slice(0, 4).map(([a, b]) => ({ a, b, n: /^\d/.test(a) ? n : Math.round(n * .76) }));
  const wide = c => { x.font = F(c.n, 700); const w = x.measureText(c.a).width; x.font = F(small, 500); return Math.max(w, x.measureText(c.b).width) }, room = () => W - 2 * m - cells.reduce((t, c) => t + wide(c), 0), last = cells.at(-1); while (room() < (cells.length - 1) * 44 && last.n > 34) last.n--;
  const gap = Math.min(room() / Math.max(1, cells.length - 1), 150); let at = m;
  cells.forEach((c, i) => { const w = wide(c); x.font = F(c.n, 700); x.fillStyle = i ? '#fff' : hot; ink(c.a, at, y); x.font = F(small, 500); x.fillStyle = 'rgba(255,255,255,.66)'; ink(c.b, at, y + (S1 ? 50 : 44)); at += w + gap });
  /* the games fill what is left, down to the same margin as the sides */
  y += S1 ? 140 : 108; const ph = S1 ? 168 : 112, pw = ph * 2 / 3, rh = Math.min((H - m - (S1 ? 40 : 0) - ph - y) / Math.max(1, d.top.length - 1), ph * 1.36), mx = Math.max(...d.top.map(r => r.h), .1);
  d.top.forEach((r, i) => {
    const Y = y + i * rh, im = five[i]; x.font = F(S1 ? 54 : 42, 700); x.fillStyle = i ? 'rgba(255,255,255,.5)' : hot; x.fillText(String(i + 1), m, Y + ph / 2 + 18); const px = m + 62; x.save(); round(x, px, Y, pw, ph, 14); x.clip(); if (im) cut(x, im, px, Y, pw, ph); else { x.fillStyle = '#23282a'; x.fillRect(px, Y, pw, ph); x.fillStyle = '#fff'; x.font = F(44, 700); x.fillText(r.g.t[0] || '?', px + pw / 2 - 14, Y + ph / 2 + 16) } x.restore();
    const tx = px + pw + 30, tw = W - m - tx; x.fillStyle = '#fff'; x.font = F(S1 ? 42 : 34, 600); x.direction = 'ltr'; x.fillText(fit(r.g.t, tw - 190), tx, Y + ph / 2 - (S1 ? 2 : -2)); if (r.h >= .5) { x.textAlign = 'right'; x.font = F(S1 ? 36 : 30, 600); x.fillText(`${nH(r.h)} h`, W - m, Y + ph / 2 - (S1 ? 2 : -2)); x.textAlign = 'left' }
    x.fillStyle = 'rgba(255,255,255,.12)'; round(x, tx, Y + ph / 2 + 24, tw, 8, 4); x.fill(); x.fillStyle = i ? 'rgba(255,255,255,.72)' : hot; round(x, tx, Y + ph / 2 + 24, Math.max(8, tw * r.h / mx), 8, 4); x.fill();
  });
}
const blob = () => new Promise((ok, no) => { try { q1('.wcard canvas').toBlob(b => b ? ok(b) : no(), 'image/png') } catch (e) { no(e) } });
async function keep() { const n = `Loadout ${D0.y}${shape == 'post' ? ' post' : ''}.png`; try { const b = await blob(); if (HOST) return void await HOST.keepPicture(n, b); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); note('Picture saved') } catch { note('The picture could not be saved') } }
async function copy() { try { const b = await blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); note('Copied. Paste it anywhere') } catch { note('It could not be copied. Save it instead') } }
/* the app's own messages sit under the show, so it has its own line */
function note(t) { if (!box) return toast(t); q1('.wnote')?.remove(); const e = document.createElement('p'); e.className = 'wnote'; e.setAttribute('role', 'status'); e.textContent = t; box.append(e); setTimeout(() => e.remove(), 3200) }

/* the way in: a card on Profile all year, and on Home around new year */
const season = () => { const n = new Date, m = n.getMonth(); return m == 11 && n.getDate() > 9 ? n.getFullYear() : m == 0 ? n.getFullYear() - 1 : 0 };
let memo = { k: '', v: null };
const glance = y => { const s = X.S, k = `${y} ${s.log.length} ${s.games.length} ${Math.floor(Date.now() / 6e4)} ${HOST ? HOST.past()?.ry : 0}`; if (memo.k != k) memo = { k, v: yearOf(y) }; return memo.v };
const entry = (y, more = 0) => { const d = glance(y); if (d.rows.length < 1) return ''; return `<section class="wcta" aria-label="Your ${y} in games"><span class="wfanb" aria-hidden="true">${d.rows.slice(0, 5).map((r, i) => `<span style="--i:${i}">${cover(r.g)}</span>`).join('')}</span><div><h2>Your ${y} in games</h2><p class="dim">${d.h >= 1 ? `${d.about ? 'About ' : ''}${nH(d.h)} hours, ` : ''}${games(d.n)}${d.fin.length ? `, ${d.fin.length} finished` : ''}${d.over ? '' : ', and counting'}</p></div><div class="row"><button class="btn hot" data-a="wrap2" data-id="${y}">${ic('star4')}Play it</button><button class="btn" data-a="wrap" data-id="${y}">${ic('play')}Watch it</button>${more ? years().filter(x => x != y).slice(0, 4).map(x => `<button class="btn flat" data-a="wrap2" data-id="${x}">${x}</button>`).join('') : ''}</div></section>` };
/* a canvas goes to a file, or to the clipboard when it has no name. `say` tells the owner how it went */
async function keepBlob(c, name, say) { let b; try { b = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/png')) } catch { return say('The picture could not be made') }
  if (!name) try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); return say('Copied. Paste it anywhere') } catch { return say('It could not be copied. Save it instead') }
  try { if (HOST) return void await HOST.keepPicture(name, b); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); say('Picture saved') } catch { say('The picture could not be saved') } }
return {
  tools: { load, urls, cut, nH, how, shut, keepBlob, nameBox, nameFont, drawName, myName, typed }, yearOf, years, note, dated: g => dated(g, past()), openYear: open, isOpen: () => !!box,
  onProfile: () => { const y = years()[0]; return y ? entry(y, 1) : '' },
  onHome: () => { const y = season(); return y && years().includes(y) && !(X.S.wseen?.[y] && new Date().getMonth() == 0 && new Date().getDate() > 12) ? entry(y) : '' },
  A: { wrap(d) { open(d.id) } },
};
};
