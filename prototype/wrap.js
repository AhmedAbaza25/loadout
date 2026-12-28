/* The year in games: what happened in a year, and the way in on Profile and Home. The show itself is in wrap2.js.
   Load before app.js, which calls WRAP once with the parts it shares.
   Hours come from what has a date: Requeue's own sessions, the year that Steam remembers, and the days that achievements, screenshots and saves point to.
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

/* ---------- shared by the show (wrap2.js) ---------- */
const same = h => { const d = h / 24; return h >= 48 ? `That is ${nH(d)} full days.` : h >= 8 ? `That is ${nH(h / 2)} films, one after the other.` : 'A light year. The best games wait.' };
/* a clock face of the day: one ray an hour, as long as the play in it */
const clockSvg = h => { const m = Math.max(...h, .01); return `<svg class="wclk" viewBox="-110 -110 220 220" aria-hidden="true">${h.map((v, i) => { const a = i / 24 * 6.283 - 1.571, r = 46 + 56 * Math.sqrt(v / m); return `<path style="--i:${i}" class="${v == m ? 'hi' : ''}" d="M${(Math.cos(a) * 42).toFixed(1)} ${(Math.sin(a) * 42).toFixed(1)}L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}"/>` }).join('')}<text y="-24" class="ct">0</text><text x="28" y="4" class="ct">6</text><text y="33" class="ct">12</text><text x="-28" y="4" class="ct">18</text></svg>` };
const part = h => { const at = [['the middle of the night', 0, 5], ['the morning', 5, 12], ['the afternoon', 12, 17], ['the evening', 17, 22], ['the late night', 22, 24]].map(([n, a, b]) => [n, sum(h.slice(a, b)) / (b - a)]).sort((a, b) => b[1] - a[1])[0][0]; return at };
/* the owner's name on the picture. It is empty until they type one, and it goes nowhere but the picture */
const NAME = 24, myName = () => String(X.S.me.name || '').trim(), nameBox = () => `<label class="wname"><span>Nickname</span><input type="text" data-name maxlength="${NAME}" dir="auto" autocomplete="off" spellcheck="false" placeholder="Optional" value="${esc(myName())}"></label>`;
/* one name, in the size that fits. An Arabic name is drawn from right to left with its own letters */
async function nameFont(n) { if (/[\u0600-\u06ff]/.test(n)) await Promise.all(['600', '700'].map(w => document.fonts?.load?.(`${w} 40px "IBM Plex Sans Arabic"`, n))).catch(() => {}) }
function drawName(x, n, at, y, max, size, col, al = 'right') { if (!n) return; x.save(); x.fillStyle = col; x.direction = /[\u0590-\u08ff]/.test(n) ? 'rtl' : 'ltr'; x.textAlign = al; do x.font = `700 ${size}px "Instrument Sans","IBM Plex Sans Arabic",system-ui,sans-serif`; while (x.measureText(n).width > max && (size -= 2) > 22); x.fillText(n, at, y, max); x.restore() }
let naming = 0; const typed = (e, then) => { if (!e.target.matches?.('[data-name]')) return; X.S.me.name = [...e.target.value].slice(0, NAME).join(''); save(); clearTimeout(naming); naming = setTimeout(then, 180) };
const how = d => `${nH(d.exact)} hours are exact: they come from ${HOST && past().yr?.[d.y] ? "Steam's own record of your year and " : ''}the sessions that Requeue saw.${d.h - d.exact >= .5 ? ` About ${nH(d.h - d.exact)} more come from games that only keep a total. Requeue gives this year the part that your achievements, screenshots and saves point to.` : ''} ${HOST && !X.S.told.steamIn && X.S.conn.steam ? 'Sign in to Steam in Settings, Connections, and its own yearly record fills in the rest.' : 'From now on every session is saved with its date, so next year will be exact.'}`;

/* the page under the show rests. The window's own buttons stay */
const shut = on => document.querySelectorAll('.app>main,.top>:not(#win),#now,#due').forEach(e => e.toggleAttribute('inert', !!on));
/* the picture to share is drawn on this PC, and never leaves it until the owner sends it */
const urls = h => [...h.matchAll(/(?:src|data-alt)="([^"]*)"/g)].flatMap(m => m[1].replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).split('|')).filter(Boolean);
/* a picture that the canvas may keep: one from a store that does not allow it is left out */
const load = async us => { for (const u of us) { const im = new Image; if (/^https?:/.test(u) && new URL(u, location.href).origin != location.origin) im.crossOrigin = 'anonymous'; im.src = u; try { await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return im } catch { } } return null };
const cut = (x, im, X0, Y, w, h) => { const k = Math.max(w / im.width, h / im.height), a = w / k, b = h / k; x.drawImage(im, (im.width - a) / 2, (im.height - b) / 2, a, b, X0, Y, w, h) };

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
  tools: { load, urls, cut, nH, how, same, part, clockSvg, DAYN, shut, keepBlob, nameBox, nameFont, drawName, myName, typed }, yearOf, years, dated: g => dated(g, past()),
  onProfile: () => { const y = years()[0]; return y ? entry(y, 1) : '' },
  onHome: () => { const y = season(); return y && years().includes(y) && !(X.S.wseen?.[y] && new Date().getMonth() == 0 && new Date().getDate() > 12) ? entry(y) : '' },
};
};
