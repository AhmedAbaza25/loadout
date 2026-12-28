/* Series: the games of the library that belong together, with the ones still missing, and what is worth buying next.
   Load before app.js, which calls SERIES once with the parts it shares. In the app, HOST.sets() reads the members from Steam; in the browser they are samples (SETS). */

const SERIES = X => {
const { key, cat, game, own, hrsText, STAT, prices, usd, near, cover, heart, pageHead, bk, meter, empty, ringPill, pic, tab, games, go, save, render, withUndo, toast, A, sellers, picks, fit, pass, esc, ic } = X;
/* The place of a game in its series. Its title says it best ("Mafia III"), then Wikidata's number. The game that carries the bare name is the first one,
   also when what is sold today is a remake: that is why the day a store lists is not enough. A game without a number comes after the last one that was out before it */
const ROM = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16 };
const flat = t => String(t).toLowerCase().replace(/['’™®©]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), EDIT = /\b(the|definitive|complete|ultimate|deluxe|gold|goty|game of the year|anniversary|enhanced|special|legendary|premium|standard|royal|final|directors cut|remastered|remake|redux|hd|classic|original|edition|collection|version)\b/g;
function partOf(x, name) {
  const base = flat(name), t = flat(x.g.t), rest = (t.startsWith(base) ? t.slice(base.length) : ' ' + t).replace(EDIT, ' ').replace(/\s+/g, ' ').trim(), k = rest.split(' ')[0];
  if (!rest) return t.startsWith(base) ? 1 : 0;
  if (/^\d{1,2}$/.test(k)) return +k; if (ROM[k]) return ROM[k];
  return 0;
}
const outAt = x => x.g.first || x.g.time || (x.g.year || x.o?.year || 0) && new Date(x.g.year || x.o.year, 6).getTime() || 8e15, yearOut = x => { const t = outAt(x); return t < 8e15 ? new Date(t).getFullYear() : '' };
function inTurn(m, name) {
  const part = m.map(x => partOf(x, name)), told = m.filter((x, i) => part[i] || x.g.nth).length; m.forEach((x, i) => x.part = part[i] || 0);
  const byDate = (a, b) => outAt(a) - outAt(b); if (part.filter(n => n > 1).length < 1 && told < m.length * .6) { m.forEach(x => x.part = 0); return m.sort(byDate) }
  /* Wikidata counts side games too, so its numbers are only used when the titles give none */
  if (part.filter(n => n > 1).length < 1) { m.forEach(x => x.part = x.g.nth || 0) }
  const has = m.filter(x => x.part).sort((a, b) => a.part - b.part || byDate(a, b)), out = [...has];
  for (const x of m.filter(x => !x.part).sort(byDate)) { let i = 0; out.forEach((y, j) => { if (outAt(y) <= outAt(x)) i = j + 1 }); out.splice(i, 0, x) }
  return out;
}
/* [{id, n, m}] with every member in the order of the series: {g: the store's entry, o: the library's copy, b: an entry in Played before} */
let serMemo = { at: -1e9, l: [] };
function sets() {
  if (performance.now() - serMemo.at < 3000) return serMemo.l;
  const off = X.S.sers.off, old = new Map(X.S.before.map(b => [key(b), b])), out = [];
  for (const s of HOST ? HOST.sets() : SETS.map(([id, n, l]) => ({ id, n, m: l.map(x => cat(x) || game(x)).filter(Boolean) }))) {
    if (X.S.sers.hide.includes(s.id)) continue;
    const seen = new Set, m = s.m.filter(g => !off.includes(g.id)).map(g => ({ g, o: own(g), b: old.get(key(g)) })).filter(x => { const k = x.o?.id || x.g.id; return !seen.has(k) && seen.add(k) });
    if (m.length < 2 || !m.some(x => x.o || x.b)) continue;
    m.splice(0, m.length, ...(X.S.ui.serby == 'date' ? m.sort((a, b) => outAt(a) - outAt(b)) : inTurn(m, s.n)));
    /* a game that no store sells today does not stand in the way of finishing the series */
    const out1 = m.filter(x => x.o || x.b || !x.g.soon && !x.g.old), fin = x => x.o?.stat == 'done' || x.b?.done;
    out.push({ id: s.id, n: s.n, m, out: out1.length, have: m.filter(x => x.o).length, fin: out1.filter(fin).length, full: out1.length > 1 && out1.every(fin), gone: m.length - out1.length - m.filter(x => x.g.soon && !x.o && !x.b).length, miss: m.filter(x => !x.o && !x.g.old), hrs: m.reduce((a, x) => a + (x.o?.hrs || x.b?.hrs || 0), 0) });
  }
  out.sort((a, b) => b.full - a.full || b.hrs - a.hrs || b.have - a.have || a.n.localeCompare(b.n));
  serMemo = { at: performance.now(), l: out }; return out;
}
const fullSets = () => sets().filter(s => s.full).length;
const setOf = g => sets().find(s => s.m.some(x => x.o?.id == g.id || x.g.id == g.id || x.b?.id == g.id));
const setLine = s => s.full ? `All ${s.out} finished` : [`${s.fin} of ${s.out} finished`, s.miss.filter(x => !x.b).length ? `${s.miss.filter(x => !x.b).length} missing` : 'you have them all'].join(', ');
/* one member as a cover: finished, in the library, or an empty place for it */
const setGo = x => x.o ? 'game-' + x.o.id : x.b ? 'past-' + x.b.id : 'title-' + x.g.id;
const setTile = (x, edit) => {
  const g = x.o || x.g, fin = x.o?.stat == 'done' || x.b?.done, p = !x.o && !x.g.soon && prices(x.g)[0], yr = x.g.soon && !x.o ? '' : yearOut(x), by = X.S.ui.serby == 'date';
  const tag = fin ? `<span class="tag low">${ic('check')}Finished</span>` : x.o ? '' : x.b ? '<span class="tag low">Played before</span>' : p && p.off ? `<span class="tag hott low">-${p.off}%</span>` : '';
  const line = fin && x.o ? x.o.hrs ? hrsText(x.o.hrs) : 'Finished' : x.o ? x.o.hrs ? `${STAT[x.o.stat]}, ${hrsText(x.o.hrs)}` : STAT[x.o.stat] : x.b ? 'Played before' : x.g.soon ? 'Not out yet' : p ? p.now ? `<b>${usd(p.now)}</b> ${near(p.now)}` : '<b>Free</b> for now' : x.g.old ? 'Not sold today' : HOST && INFO[x.g.id]?.[13] ? 'Free to play' : 'Not in your library';
  const head = by ? yr || esc(x.g.rel || 'Soon') : x.part ? `Part ${x.part}` : yr || esc(x.g.rel || 'Soon'), sub = by || !x.part ? '' : yr || esc(x.g.rel || 'Soon');
  return `<li class="cw${x.o || x.b ? '' : ' hole'}${fin ? ' fin' : ''}" data-key="${esc(x.g.id)}"><span class="yr"><b>${head}</b>${sub ? ` ${sub}` : ''}</span><button class="card" data-go="${setGo(x)}">${cover(g, tag)}<span class="n" dir="auto">${esc(g.t)}</span><span class="m">${line}</span></button>${edit ? `<button class="btn sq outb" data-a="setoff" data-id="${esc(x.g.id)}" aria-label="Not part of it: ${esc(g.t)}" title="Not part of this series">${ic('x')}</button>` : x.o || x.b ? '' : x.g.old ? `<button class="btn sq hb" data-a="oldhave" data-id="${esc(x.g.id)}" aria-label="I played ${esc(x.g.t)} before" title="I played this before">${ic('check')}</button>` : heart(x.g)}</li>`;
};
let serEdit = 0;
const SERV = {
  series() {
    const l = sets(), busy = HOST?.setsBusy?.(), on = l.filter(s => !s.full && s.fin), full = l.filter(s => s.full), rest = l.filter(s => !s.full && !s.fin);
    const card = s => `<button class="ser${s.full ? ' full' : ''}" data-key="${esc(s.id)}" data-go="set-${esc(s.id)}"><span class="sf" aria-hidden="true">${s.m.slice(0, 6).map(x => `<span class="${x.o || x.b ? '' : 'hole'}">${cover(x.o || x.g)}</span>`).join('')}${s.m.length > 6 ? `<i>+${s.m.length - 6}</i>` : ''}</span><span class="sx"><strong dir="auto">${esc(s.n)}</strong><small>${setLine(s)}</small></span><span class="sbt">${meter(s.fin / s.out * 100, s.full ? 'done' : '')}<b class="sxp">${s.full ? '' : '+'}${s.out * 100} XP</b></span></button>`;
    const part = (h, a) => a.length ? `<section class="serg"><div class="head"><h2>${h}</h2><span class="dim">${a.length}</span></div><div class="sers">${a.map(card).join('')}</div></section>` : '';
    /* the first time, there is nothing to show yet: the logo fills while the series are collected, and empty shelves stand where they will be */
    const first = busy && !l.length, v = busy?.of ? Math.max(.16, busy.n / busy.of) : .16, lg = `<path d="${X.LOCKUP[0]}"/><path d="${X.LOCKUP[1]}"/>`;
    const wait = () => `<div class="serw" role="status"><div class="bzl" style="--v:${v}"><svg viewBox="0 0 100 100" aria-hidden="true">${lg}</svg><svg class="on" viewBox="0 0 100 100" aria-hidden="true">${lg}</svg></div><h2>Collecting your series</h2><p>Requeue is checking which of your games belong together, and what is missing from each one. You can leave this page, it goes on.</p><small class="dim" dir="auto">${busy.of ? `${busy.n} of ${busy.of} names${busy.t ? `. Now ${esc(busy.t)}` : ''}` : busy.wait ? 'It starts as soon as your games are read' : 'Starting'}</small></div><div class="sers sersk" aria-hidden="true">${'<div class="ser"><span class="sf"><span></span><span></span><span></span><span></span></span><i></i><i></i></div>'.repeat(6)}</div>`;
    return `<div class="page">${pageHead('Series', 'Your games that belong together, and what is missing from each one.', X.S.sers.hide.length ? `<button class="btn flat" data-a="setback">Show ${X.S.sers.hide.length} hidden</button>` : '', 'library')}
    ${busy && !first ? `<div class="serb" role="status"><i class="spin"></i><div><strong>${busy.of ? `Looking for series, ${busy.n} of ${busy.of}` : 'Looking for series'}</strong><small class="dim" dir="auto">${busy.t ? `Now ${esc(busy.t)}. ` : ''}New ones show up here as they are found.</small><span class="mini"><i style="width:${busy.of ? Math.max(2, busy.n / busy.of * 100) : 4}%"></i></span></div></div>` : ''}
    ${part('Started', on) + part('Not started', rest) + part('Finished', full) || (first ? wait() : empty('No series yet', 'When two games of one series meet in your library, they show here with the ones you are missing.'))}</div>`;
  },
  set(id) {
    const s = sets().find(x => x.id == id), top = [...s.m].filter(x => x.o).sort((a, b) => b.o.hrs - a.o.hrs)[0]?.o || s.m[0].g, miss = s.miss.filter(x => !x.b), wished = miss.filter(x => X.S.wish.some(w => w.id == x.g.id)).length, sum = miss.filter(x => !x.g.soon).map(x => prices(x.g)[0]?.now || 0).reduce((a, b) => a + b, 0), next = s.m.find(x => x.o && x.o.stat != 'done');
    return `<section class="hero dhero shero"><div class="art">${pic(top, 900)}</div><div>${bk()}<h1 class="lt" dir="auto">${esc(s.n)}</h1><p>${setLine(s)}</p><div class="row">${next ? `<button class="btn hot" data-go="game-${next.o.id}">${ic('play')}${next.o.stat == 'new' ? 'Start' : 'Go on with'} ${esc(next.o.t)}</button>` : ''}${tab('wishlist') && miss.length && wished < miss.length ? `<button class="btn" data-a="setwish" data-id="${esc(id)}">${ic('heart')}Add the missing ${miss.length - wished == 1 ? 'one' : miss.length - wished} to your wishlist</button>` : ''}</div></div></section>
    <div class="srow1"><div class="rps">${ringPill(s.fin / s.out, `${s.fin}/${s.out}`, 'Finished')}${ringPill(s.have / s.m.length, `${s.have}/${s.m.length}`, 'In your library')}</div><p class="dim">${s.full ? `You finished every game that is out, and it gave you ${s.out * 100} XP.` : `Finish all ${s.out} that are out to get ${s.out * 100} XP and the Whole saga stone.${s.gone ? ` ${s.gone == 1 ? 'One is' : s.gone + ' are'} not sold today, and ${s.gone == 1 ? 'does' : 'do'} not count until you say you played ${s.gone == 1 ? 'it' : 'them'}.` : ''}`}${sum ? ` The missing ones cost ${usd(sum)} today${near(sum) ? `, ${near(sum)}` : ''}.` : ''}</p><div class="row">${X.seg('serby', { part: 'Series order', date: 'Release date' }, X.S.ui.serby || 'part', 'Order')}<button class="btn flat" data-a="setedit" aria-pressed="${!!serEdit}">${serEdit ? 'Done' : 'Fix this list'}</button>${serEdit ? `<button class="btn flat" data-a="sethide" data-id="${esc(id)}">Not a series</button>` : ''}</div></div>
    <ol class="line1">${s.m.map(x => setTile(x, serEdit)).join('')}</ol>`;
  },
};
/* the strip on a game's own page */
const setBlock = g => {
  const s = setOf(g); if (!s) return '';
  return `<section class="block"><div class="head"><h2>Part of ${esc(s.n)}</h2><button class="btn flat" data-go="set-${esc(s.id)}">${setLine(s)}</button></div><div class="mset">${s.m.slice(0, 12).map(x => { const here = x.o?.id == g.id || x.g.id == g.id || x.b?.id == g.id; return `<button data-go="${setGo(x)}" class="${x.o || x.b ? '' : 'hole'}"${here ? ' aria-current="true"' : ''} title="${esc((x.o || x.g).t)}" aria-label="${esc((x.o || x.g).t)}${x.o ? '' : ', not in your library'}">${cover(x.o || x.g)}${x.o?.stat == 'done' || x.b?.done ? `<i>${ic('check')}</i>` : ''}</button>` }).join('')}</div></section>`;
};
const SERA = {
  serby(d) { X.S.ui.serby = d.id; serMemo.at = -1e9; save(); render(1) },
  setedit() { serEdit = !serEdit; render(1) },
  setoff(d) { const g = cat(d.id) || game(d.id); withUndo(`${g?.t || 'It'} is out of this series`, () => { X.S.sers.off.push(d.id); serMemo.at = -1e9 }); if (!sets().some(s => 'set-' + s.id == X.cur)) go('series') },
  sethide(d) { serEdit = 0; go('series'); withUndo('Series hidden', () => { X.S.sers.hide.push(d.id); serMemo.at = -1e9 }) },
  setback() { X.S.sers.hide = []; serMemo.at = -1e9; save(); render() },
  setwish(d) { const l = sets().find(s => s.id == d.id).miss.filter(x => !x.b && !X.S.wish.some(w => w.id == x.g.id)); l.forEach(x => A.wish({ id: x.g.id })); toast(`${games(l.length)} added to your wishlist`) },
  nobuy(d) { const g = cat(d.id); withUndo(`${g.t} will not be suggested again`, () => X.S.nobuy.push(d.id)) },
};

/* ---------- worth buying ---------- */
/* A game the owner does not have, with the reason in one line: the next one of a series they finished or love, or the nearest to what they rate highly.
   Nothing that is on their Game Pass, below this PC, without a price, already wished for, or turned down before */
function worth(n = 8) {
  const out = [], on = new Set([...X.S.nobuy, ...X.S.wish.map(w => w.id), ...X.S.before.map(b => key(b))]), ok = g => { const p = prices(g)[0]; return !on.has(g.id) && !own(g) && !g.soon && p?.now > 0 && !(X.S.conn.pass && pass(g.id)) && fit(g)?.v != 'no' && p }, put1 = (g, why, s) => { const p = ok(g); if (p) { on.add(g.id); out.push({ g, why, p, s: s + p.off / 40 }) } };
  for (const s of sets()) {
    const love = s.m.map(x => x.o || x.b).filter(o => o && (o.stat == 'done' || o.done || o.rate >= 4 || o.hrs >= 15)).sort((a, b) => (b.rate || 0) - (a.rate || 0) || (b.hrs || 0) - (a.hrs || 0))[0]; if (!love) continue;
    const i = s.m.findIndex(x => (x.o || x.b)?.id == love.id), x = s.m.slice(i + 1).find(x => !x.o && !x.b && ok(x.g)) || s.m.find(x => !x.o && !x.b && ok(x.g));
    if (x) put1(x.g, love.stat == 'done' || love.done ? `You finished ${love.t}` : love.rate >= 4 ? `You gave ${love.t} ${love.rate} stars` : `You played ${love.t} for ${hrsText(Math.round(love.hrs))}`, 3 + (love.rate || 0) / 5);
  }
  const l = picks().filter(x => x.s > 0 && x.why), top = l[0]?.s || 1;
  for (const x of l) { if (out.length > n * 2) break; put1(x.g, x.why.replace(/^Because you/, 'You'), 1 + 1.6 * x.s / top) }
  return out.sort((a, b) => b.s - a.s).slice(0, n);
}

return { sets, fullSets, setBlock, worth, V: SERV, A: SERA, stale() { serMemo.at = -1e9 } };
};
