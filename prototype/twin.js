/* One library on two PCs, through a folder the owner already has on both: OneDrive, Dropbox, a shared folder or a USB drive.
   There is no server. Each PC writes one file of its own there and only reads the files of the others, so two PCs never write the same file.
   What is shared is what the owner made (ratings, progress, notes, lists) and the hours of games that no store counts. Where a game is installed,
   the look of the app, sign-ins and keys stay on each PC.
   Every shared value carries the time it was changed, and the later one wins. A value that is empty and was never set has no time, so it never wins.
   Load before app.js, which calls TWIN once with the parts it shares. */
const TWIN = X => {
const { esc, ic, cover, games, save, sync, render, toast, open, dlg, setPage, agoText, linked, counts, words, copies, sw, game, hrsText, logPlay } = X, S = () => X.S;
const ID = /^[a-z0-9]{8,16}$/, OLD = 1, same = (a, b) => JSON.stringify(a) == JSON.stringify(b);
const nm = t => { const w = words(String(t || '')).join(' '); return w || String(t || '').trim().toLowerCase() };
/* one name for a game on every PC: its Steam number, then its store's own, then its title */
const keyOf = g => g.app && /^\d+$/.test(g.app) ? 's' + g.app : g.src != 'local' && g.ref ? `${g.src}:${g.ref}` : 't:' + nm(g.t);

/* ---------- what is shared ---------- */
const colNames = (s, g) => (g.cols || []).map(i => s.cols.find(c => c.id == i)?.n).filter(Boolean).sort();
const FIELD = {
  rate: g => g.rate || 0, notes: g => g.notes || '', stat: g => g.stat == 'new' ? '' : g.stat, fin: g => g.fin || 0, ns: g => g.ns ? 1 : 0, lg: g => g.lg ?? '', nc: g => g.nc ?? '', ml: g => g.ml || '',
  stops: g => (g.stops || []).slice(0, 20).map(x => ({ t: x.t, at: x.at })), cols: (g, s) => colNames(s, g),
};
const empty = v => v === '' || v === 0 || Array.isArray(v) && !v.length;
const keyIn = (s, id) => { const g = s.games.find(g => g.id == id); return g ? keyOf(g) : null };
/* lists that are a set of names: each name is in it or not, since when */
const SETS = { claimed: s => s.claimed, nobuy: s => s.nobuy || [], stones: s => s.stones || [], cols: s => s.cols.map(c => c.n), wish: s => s.wish.map(w => w.id) };
/* writes down what changed on this PC since `was`, with the time. `was` is this PC's own last page */
function note(s, was, me, now = Date.now()) {
  const d = { loadout: 'twin', format: 1, pc: me.pc, name: me.name, ver: me.ver, at: was?.at || now, g: {}, gone: { ...(was?.gone || {}) }, set: {}, before: {}, past: {}, mon: null, cards: s.cards || {} };
  const log = new Map; for (const [id, at, m, src] of s.log) (log.get(id) || log.set(id, []).get(id)).push([at, m, src]);
  const old = was?.g || {}, byName = new Map(Object.entries(old).map(([k, o]) => ['t:' + nm(o.t), k]));
  for (const g of s.games) {
    const k = keyOf(g); if (d.g[k]) continue; const o = old[k] || old[byName.get('t:' + nm(g.t))], f = {};
    for (const n in FIELD) { const v = FIELD[n](g, s), h = o?.f?.[n]; if (h && same(h[0], v)) f[n] = h; else if (h || !empty(v)) f[n] = [v, h || was ? now : OLD] }
    d.g[k] = { id: g.id, t: g.t, src: g.src, ref: g.ref || '', app: g.app || '', y: g.year || 0, tags: g.tags || [], dev: g.dev || '', inst: copies(g).some(c => c.inst == 'installed') ? 1 : 0, h: +(g.hrs || 0).toFixed(2), hs: g.hs || 0, last: g.last || 0, f, ...(log.has(g.id) ? { s: log.get(g.id) } : {}), ...(g.cover0 ? { c: g.cover0 } : {}), ...(g.tool ? { tool: 1 } : {}) }; delete d.gone[k];
  }
  /* a game that was here and is not: it was taken out on this PC */
  const names = new Set(Object.values(d.g).map(x => nm(x.t))); for (const k in old) if (!d.g[k] && !names.has(nm(old[k].t))) d.gone[k] = now;
  for (const n in SETS) { const l = new Set(SETS[n](s)), o = was?.set?.[n] || {}, r = d.set[n] = {}; for (const x of new Set([...l, ...Object.keys(o)])) { const v = l.has(x) ? 1 : 0; r[x] = o[x]?.[0] === v ? o[x] : [v, was ? now : OLD] } }
  d.wishes = Object.fromEntries(s.wish.map(w => [w.id, { al: w.al ? 1 : 0, target: w.target || 0, e: s.shop?.[w.id] || null }]));
  const ob = was?.before || {}; for (const b of s.before || []) { const k = 't:' + nm(b.t), v = { ...b }, o = ob[k]; delete v.save; d.before[k] = o && same(o[0], v) ? o : [v, was ? now : OLD] } for (const k in ob) if (!d.before[k]) d.before[k] = ob[k][0] ? [0, now] : ob[k];
  const mon = { k: s.mon.k, ids: s.mon.ids.map(i => i && keyIn(s, i)) }, om = was?.mon; /* a month that has just begun is empty on every PC, and that is not a choice */
  d.mon = om && same(om[0], mon) ? om : [mon, !mon.ids.some(Boolean) && om?.[0].k != mon.k ? 0 : was ? now : OLD];
  for (const m of s.past || []) d.past[m.k] = { ids: m.ids.map(i => keyIn(s, i)).filter(Boolean), done: m.done.map(i => keyIn(s, i)).filter(Boolean) };
  return d;
}
/* the later one wins. When both were set before the PCs met, the same one wins on both sides */
const RANKS = ['', 'archived', 'paused', 'playing', 'done'], first = (n, a, b) => n == 'stat' ? RANKS.indexOf(a) > RANKS.indexOf(b) : n == 'cols' ? a.length > b.length || a.length == b.length && JSON.stringify(a) > JSON.stringify(b) : JSON.stringify(a).length != JSON.stringify(b).length ? JSON.stringify(a).length > JSON.stringify(b).length : JSON.stringify(a) > JSON.stringify(b);
const wins = (n, p, m) => p && (!m || p[1] > m[1] || p[1] == m[1] && !same(p[0], m[0]) && first(n, p[0], m[0]));
/* a file in a shared folder can be half written or changed by something else, so nothing in it is taken as it comes */
const txt = (v, n) => String(v ?? '').slice(0, n), num = v => Number.isFinite(+v) ? +v : 0, ok1 = i => typeof i == 'string' && /^[\w.-]{1,80}$/.test(i), pair = p => Array.isArray(p) && p.length == 2 && Number.isFinite(p[1]) ? [p[0], Math.min(p[1], Date.now() + 6e4)] : null;
const SAFE = {
  rate: v => Math.max(0, Math.min(5, num(v))), notes: v => txt(v, 2e4), ml: v => txt(v, 240), stat: v => RANKS.includes(v) ? v : '', fin: num, ns: v => v ? 1 : 0, lg: v => v === '' ? '' : v ? 1 : 0, nc: v => v === '' ? '' : v ? 1 : 0,
  stops: v => Array.isArray(v) ? v.slice(0, 20).map(x => ({ t: txt(x?.t, 200), at: num(x?.at) })) : [], cols: v => Array.isArray(v) ? v.slice(0, 200).map(x => txt(x, 80)).filter(Boolean).sort() : [],
};
function parse(text, mine) {
  let d; try { d = JSON.parse(text) } catch { return null } if (d?.loadout != 'twin' || !ID.test(d.pc) || d.pc == mine || typeof d.g != 'object' || !d.g) return null; if (d.format > 1) return { newer: 1, pc: d.pc, name: txt(d.name, 40) };
  const g = {}; for (const [k, o] of Object.entries(d.g).slice(0, 2e4)) {
    if (!o || typeof o.t != 'string' || !o.t.trim()) continue; const f = {}; for (const n in SAFE) { const p = pair(o.f?.[n]); if (p) f[n] = [SAFE[n](p[0]), p[1]] }
    g[k] = { id: ok1(o.id) ? o.id : '', t: txt(o.t, 200), src: X.SRC[o.src] ? o.src : 'local', ref: txt(o.ref, 120), app: /^\d{1,9}$/.test(o.app) ? String(o.app) : '', y: num(o.y), tags: Array.isArray(o.tags) ? o.tags.slice(0, 8).map(x => txt(x, 40)) : [], dev: txt(o.dev, 80), inst: o.inst ? 1 : 0, h: Math.max(0, num(o.h)), hs: num(o.hs), last: Math.min(Date.now(), num(o.last)), f, tool: o.tool ? 1 : 0, c: /^https:\/\/[\w./?=&%-]+$/.test(o.c) ? o.c : '',
      s: Array.isArray(o.s) ? o.s.filter(x => Array.isArray(x) && num(x[0]) > 1e9 && num(x[1]) > 0 && num(x[1]) < 3000).map(x => [num(x[0]), num(x[1]), txt(x[2], 2) || 'l']) : [] };
  }
  const pairs = (o, fn = v => v) => Object.fromEntries(Object.entries(o && typeof o == 'object' ? o : {}).map(([k, v]) => [k, pair(v)]).filter(x => x[1]).map(([k, v]) => [k, [fn(v[0]), v[1]]]));
  return { pc: d.pc, name: txt(d.name, 40) || 'Another PC', at: num(d.at), g, gone: Object.fromEntries(Object.entries(d.gone || {}).map(([k, v]) => [k, num(v)])), set: Object.fromEntries(Object.keys(SETS).map(n => [n, pairs(d.set?.[n], v => v ? 1 : 0)])), wishes: d.wishes && typeof d.wishes == 'object' ? d.wishes : {}, mon: pair(d.mon), past: d.past && typeof d.past == 'object' ? d.past : {}, cards: d.cards && typeof d.cards == 'object' ? d.cards : {},
    before: pairs(d.before, v => v && typeof v.t == 'string' && ok1(v.id) ? { ...v, t: txt(v.t, 200), tags: Array.isArray(v.tags) ? v.tags.map(x => txt(x, 40)) : [], rate: SAFE.rate(v.rate), year: num(v.year), when: num(v.when), ...(v.hrs != null ? { hrs: num(v.hrs) } : {}) } : 0) };
}
/* brings what another PC knows into this library. `d` is this PC's own page, and it learns what was taken, with the time it was changed there */
function take(s, d, p) {
  const got = { n: 0, added: 0, h: 0 }, at = new Map(s.games.map(g => [keyOf(g), g])), byName = new Map(s.games.map(g => [nm(g.t), g])), find = (k, t) => at.get(k) || byName.get(nm(t)), mine = g => d.g[keyOf(g)];
  const colId = n => { let c = s.cols.find(c => c.n == n); if (!c) s.cols.push(c = { id: 'c' + Date.now().toString(36) + s.cols.length, n }); d.set.cols[n] ??= p.set.cols[n] || [1, OLD]; return c.id };
  for (const [n, set] of Object.entries({ cols: p.set.cols })) for (const [x, v] of Object.entries(set)) if (wins(n, v, d.set[n][x])) { const has = s.cols.find(c => c.n == x); if (v[0] && !has) { s.cols.push({ id: 'c' + Date.now().toString(36) + s.cols.length, n: txt(x, 80) }); got.n++ } else if (!v[0] && has) { s.cols = s.cols.filter(c => c != has); s.games.forEach(g => g.cols = g.cols.filter(i => i != has.id)); got.n++ } d.set[n][x] = v }
  for (const [k, o] of Object.entries(p.g)) {
    let g = find(k, o.t);
    if (!g) {
      /* taken out here after it was last touched there: it stays out */
      const t = Math.max(OLD, ...Object.values(o.f).map(f => f[1])); if (d.gone[k] && d.gone[k] >= t) continue;
      const id = o.id && !s.games.some(x => x.id == o.id) ? o.id : 'w' + Date.now().toString(36) + s.games.length, st = o.src != 'local' && o.ref;
      g = { id, t: o.t, src: st ? o.src : 'local', ...(st ? { ref: o.ref } : {}), ...(o.app ? { app: o.app } : {}), inst: 'none', path: '', size: 0, drive: '', ...(st && o.src == 'steam' && /^\d+$/.test(o.ref) ? { launch: `steam://rungameid/${o.ref}` } : {}), hrs: 0, stat: 'new', pct: 0, got: 0, tot: 0, rate: 0, tags: o.tags, year: o.y, dev: o.dev, last: 0, added: Date.now(), notes: '', cols: [], ...(o.tool ? { tool: 1 } : {}), ...(o.c ? { cover0: o.c } : {}), tw: 1 };
      s.games.push(g); at.set(keyOf(g), g); byName.set(nm(g.t), g); got.added++; delete d.gone[k]; d.g[keyOf(g)] = { ...o, id, inst: 0, h: 0, f: {}, s: undefined };
    } else if (p.gone[keyOf(g)] > Math.max(OLD, ...Object.values(mine(g)?.f || {}).map(f => f[1]))) { /* it was there again, so it was not taken out */ }
    const m = mine(g); if (!m) continue;
    for (const n in FIELD) {
      const v = o.f[n]; if (!wins(n, v, m.f[n])) continue; m.f[n] = v; if (same(FIELD[n](g, s), v[0])) continue; got.n++;
      if (n == 'stat') g.stat = v[0] || 'new'; else if (n == 'cols') g.cols = v[0].map(colId); else if (n == 'stops') g.stops = v[0]; else if (n == 'notes' || n == 'rate') g[n] = v[0]; else if (empty(v[0])) delete g[n]; else g[n] = v[0];
    }
    /* hours: a store counts its own. For the rest, each session that this PC has not seen is added once */
    const own = !linked(g), whole = own && !g.hrs && o.h > 0; if (whole) { g.hrs = o.h; if (o.hs) g.hs = o.hs; got.h += o.h }
    for (const [a, min, src] of o.s) if (logPlay(g.id, a * 1e3, min * 6e4, src) && own && !whole && !(g.hs == 1 || g.hs == 2)) { g.hrs = +(g.hrs + min / 60).toFixed(2); got.h += min / 60 }
    /* what each counted before they met is not added up, because it can be the same hours: the larger number stays on both */
    if (own && !g.hs && o.h > g.hrs + .02) { got.h += o.h - g.hrs; g.hrs = o.h }
    if (own && o.last > (g.last || 0)) g.last = o.last;
  }
  /* taken out on the other PC. A game that is installed here, or that was touched here later, stays */
  for (const [k, t] of Object.entries(p.gone)) { const g = at.get(k), m = g && mine(g); if (!g || t <= (d.gone[k] || 0) || copies(g).some(c => c.inst == 'installed') || linked(g) || Object.values(m?.f || {}).some(f => f[1] >= t)) continue; s.games = s.games.filter(x => x != g); delete d.g[k]; d.gone[k] = t; got.n++ }
  for (const n of ['claimed', 'nobuy', 'stones', 'wish']) for (const [x, v] of Object.entries(p.set[n])) {
    if (!wins(n, v, d.set[n][x]) || !ok1(x)) continue; d.set[n][x] = v; const l = s[n] ||= [], has = n == 'wish' ? l.some(w => w.id == x) : l.includes(x); if (!!v[0] == has) continue; got.n++;
    if (n == 'wish') { const w = p.wishes[x] || {}; if (v[0]) { const e = w.e; if (e && typeof e.t == 'string' && Array.isArray(e.tags) && Array.isArray(e.stores) && !X.cat(x)) (s.shop ||= {})[x] = { id: x, app: txt(e.app, 12), t: txt(e.t, 200), tags: e.tags.map(t => txt(t, 40)), stores: e.stores.filter(k => X.SRC[k]), dev: txt(e.dev, 80), year: num(e.year), rel: txt(e.rel, 40), time: num(e.time), soon: e.soon ? 1 : 0, meta: num(e.meta) }; if (X.cat(x) || s.shop?.[x]) l.push({ id: x, al: w.al ? 1 : 0, target: num(w.target) }) } else s.wish = l.filter(w => w.id != x) }
    else if (v[0]) l.push(x); else s[n] = l.filter(y => y != x);
  }
  for (const [k, v] of Object.entries(p.before)) { if (!wins('b', v, d.before[k])) continue; d.before[k] = v; const o = s.before.find(b => 't:' + nm(b.t) == k); if (!v[0]) s.before = s.before.filter(b => b != o); else if (o) Object.assign(o, { ...v[0], id: o.id }); else if (!s.before.some(b => b.id == v[0].id)) s.before.push({ ...v[0] }); got.n++ }
  const here = k => k && at.get(k)?.id || null;
  if (p.mon?.[0]?.k == s.mon.k && Array.isArray(p.mon[0].ids) && p.mon[1] > 0 && wins('m', p.mon, d.mon)) { const ids = [0, 1, 2].map(i => here(p.mon[0].ids[i])); d.mon = p.mon; if (!same(ids, s.mon.ids)) { s.mon.ids = ids; got.n++ } }
  for (const [k, m] of Object.entries(p.past)) if (/^\d{4}-\d{2}$/.test(k) && k != s.mon.k && !s.past.some(x => x.k == k) && Array.isArray(m?.ids)) { const ids = m.ids.map(here).filter(Boolean); if (ids.length) { s.past.push({ k, ids, done: (m.done || []).map(here).filter(i => ids.includes(i)) }); s.past.sort((a, b) => a.k < b.k ? 1 : -1); got.n++ } }
  for (const [y, c] of Object.entries(p.cards)) if (/^\d{4}$/.test(y) && !(s.cards ||= {})[y] && X.CRD.SAY[c?.n]) { s.cards[y] = { n: c.n, s: Object.fromEntries(Object.entries(c.s || {}).filter(([k]) => X.CRD.SAY[k]).map(([k, v]) => [k, num(v)])), h: num(c.h), g: num(c.g), fin: num(c.fin), top: Array.isArray(c.top) ? [txt(c.top[0], 80), txt(c.top[1], 200)] : 0, at: num(c.at), over: c.over ? 1 : 0 }; got.n++ }
  return got;
}

/* ---------- keeping in step ---------- */
const T = () => S().twin, fresh1 = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('');
let own = null, sent = '', busy = 0, seen = 0, wT = 0;
/* what is in the folder: in the app the real files, in the preview a made-up second PC */
const box = () => HOST ? HOST.twin : BOX;
async function step(loud) {
  const t = T(); if (!t || busy) return; busy = 1; if (loud) render(1);
  try {
    const l = await box().read(t.dir), s = S(), me = { pc: t.pc, name: t.name, ver: X.up.now }; own ??= await box().kept(t.pc, l);
    let d = note(s, own, me), n = 0, add = 0, h = 0; const pcs = {};
    /* somebody is writing, or a game runs: this PC's own page still goes out, and the others wait */
    const hold = X.playing || dlg.open && !loud || /TEXTAREA|INPUT/.test(document.activeElement?.tagName || '');
    for (const x of l) { const p = parse(x, t.pc); if (!p) continue; if (p.newer) { pcs[p.pc] = { name: p.name, newer: 1 }; continue }
      if (!hold) { const g = take(s, d, p); n += g.n; add += g.added; h += g.h } pcs[p.pc] = { name: p.name, at: p.at, n: Object.keys(p.g).length, inst: Object.entries(p.g).filter(x => x[1].inst).map(x => x[0]) } }
    if (n || add || h) d = note(s, d, me); own = d; box().keep(d);
    const j = JSON.stringify({ ...d, at: 0 }); if (j != sent || Date.now() - d.at > 6 * 36e5) { d.at = Date.now(); await box().write(t.dir, t.pc, JSON.stringify(d)); sent = j }
    const was = Object.keys(t.pcs || {}).length, more = Object.keys(pcs).filter(k => !t.pcs?.[k]).map(k => pcs[k].name); t.pcs = { ...(t.pcs || {}), ...pcs }; delete t.err; if (!hold) t.at = Date.now(); seen = Date.now();
    if (n || add || h) sync(); if (add) HOST?.twin.took(); save(); if (n || add || h || loud) render(1);
    if (more.length && (was || add || n)) toast(`${more[0]} joined${add ? `. ${games(add)} from it ${add == 1 ? 'is' : 'are'} in your library` : ''}`);
  } catch (e) { t.err = String(e?.message || e).slice(0, 200); if (loud) render(1) } finally { busy = 0; if (loud) render(1) }
}
/* after a change, once things are quiet */
const soon = () => { if (!HOST || busy || !T()) return; clearTimeout(wT); wT = setTimeout(() => step(), 15e3) };
async function start(dir) {
  const h = HOST ? HOST.pcName() : 'This PC'; S().twin = { dir, pc: fresh1(), name: h, pcs: {} }; own = null; sent = ''; save(); dlg.open && dlg.close(); render(1); await step(1);
  if (!T()?.err) toast(Object.keys(T().pcs).length ? 'Both PCs are in step' : 'Ready. Now choose the same folder on the other PC');
}
/* the other PCs that have a game installed */
const where = g => { const p = T()?.pcs; if (!p) return []; const k = keyOf(g); return Object.values(p).filter(x => x.inst?.includes(k)).map(x => x.name) };
const line = g => { const l = where(g); return l.length ? `<div><dt>Also on</dt><dd dir="auto">${esc(l.join(', '))}</dd></div>` : '' };

function page() {
  const t = T(), l = t ? Object.entries(t.pcs || {}) : [], some = S().games.filter(g => g.src).sort((a, b) => b.last - a.last).slice(0, 4);
  const pc = (n, d, c, me) => `<div class="twnp ${c}"><span class="twns"><i>${some.map(g => cover(g)).join('')}</i></span>${me && t ? `<label class="sr" for="twname">The name of this PC</label><input id="twname" maxlength="40" dir="auto" value="${esc(n)}">` : `<strong dir="auto">${esc(n)}</strong>`}<small>${d}</small></div>`;
  const two = `<div class="twnv${t ? ' on' : ''}${t?.err ? ' off' : ''}">${pc(t?.name || 'This PC', `${games(S().games.length)}`, 'a', 1)}<span class="twnf"><i></i><span class="med">${ic('folder')}</span><i></i></span>${l.length ? pc(l[0][1].name, l[0][1].newer ? 'It has a newer Requeue' : `${games(l[0][1].n || 0)}, seen ${esc(agoText(l[0][1].at))}`, 'b') : pc('Your other PC', t ? 'Waiting for it' : 'A laptop, or the one at home', 'b wait')}</div>`;
  if (!t) return setPage('twin', `${two}<div class="twnt"><h3>Keep both PCs the same</h3><p class="dim">Rate a game here and it is rated there. Progress, notes, collections, wishlist and hours go both ways, through a folder you own. Nothing goes to us.</p><div class="row"><button class="btn hot" data-a="twpick">${ic('folder')}Choose the folder</button></div></div>
 <ol class="twnl"><li><b>1</b><span><strong>Choose a folder both PCs can open</strong><small>One in OneDrive, Google Drive or Dropbox is best. A USB drive works too, whenever it is plugged in.</small></span></li><li><b>2</b><span><strong>Choose the same folder on the other PC</strong><small>Open Requeue there, and come to this page.</small></span></li></ol>`);
  return setPage('twin', `${two}<div class="conn st"><span class="mt">${ic(t.err ? 'flag' : 'check')}</span><div><h3>${t.err ? 'Waiting for the folder' : busy ? 'Getting in step' : l.length ? 'In step' : 'This PC is ready'}</h3><p class="${t.err ? 'warn' : 'dim'}">${t.err ? `${esc(t.err.replace(/\.$/, ''))}. Both PCs go on by themselves, and meet again when it is back.` : l.length ? `Last time ${esc(agoText(t.at))}. It happens a few seconds after a change.` : 'Open Requeue on the other PC, come to this page and choose the same folder.'}</p></div><button class="btn" data-a="twnow"${busy ? ' disabled' : ''}>${ic('scan')}Now</button></div>
 <div class="conn st"><span class="mt">${ic('folder')}</span><div><h3>The folder</h3><p class="dim" dir="auto">${esc(t.dir)}</p></div><button class="btn" data-a="twpick">Change</button></div>
 ${l.slice(1).map(([, p]) => `<div class="conn st"><span class="mt">${ic('scr')}</span><div><h3 dir="auto">${esc(p.name)}</h3><p class="dim">${p.newer ? 'It has a newer Requeue. Update this one' : `${games(p.n || 0)}, seen ${esc(agoText(p.at))}`}</p></div></div>`).join('')}
 <div class="twnw"><div><h3>${ic('check')}The same on both</h3><p>Ratings, progress, notes, where you stopped, collections, wishlist, monthly loadout, games you played before, and the hours of games that no store counts.</p></div><div><h3>${ic('scr')}Each PC keeps its own</h3><p>What is installed and where, how the app looks, pictures you added, and your sign-ins. No password is ever in the folder.</p></div></div>
 <div class="row"><button class="btn flat" data-a="twoff">${ic('x')}Stop on this PC</button></div>`);
}
document.addEventListener('change', e => { if (e.target.id == 'twname' && T()) { T().name = e.target.value.trim().slice(0, 40) || 'This PC'; save(); step(1) } });
/* the preview has no folder. Its second PC rated a few games, played one and wrote a line */
const BOX = {
  async pick() { return 'C:\\Users\\You\\OneDrive\\Games' }, async kept() { return null }, keep() {}, async write() { await new Promise(r => setTimeout(r, 500)) },
  async read() {
    await new Promise(r => setTimeout(r, 900)); const s = S(), t = Date.now(), a = s.games.filter(g => g.src == 'local').slice(0, 2), b = s.games.filter(g => g.stat != 'new' && !g.rate)[0], g = {};
    a.forEach((x, i) => g[keyOf(x)] = { id: x.id, t: x.t, src: 'local', ref: '', app: x.app || '', inst: 1, h: x.hrs, last: t - 36e5 * 5, f: i ? { rate: [5, t - 7e6] } : { stops: [[{ t: 'On the train: reached the lighthouse', at: t - 36e5 * 5 }, ...(x.stops || [])], t - 7e6] }, s: i ? [] : [[Math.round(t / 1e3) - 6 * 3600, 48, 'l']] });
    if (b) g[keyOf(b)] = { id: b.id, t: b.t, src: b.src, ref: b.ref || '', h: b.hrs, f: { rate: [4, t - 8e6] } };
    g['t:a short hike'] = { id: 'short-hike', t: 'A Short Hike', src: 'local', inst: 1, h: 2.5, y: 2019, tags: ['Adventure', 'Relaxing'], last: t - 864e5 * 2, f: { stat: ['done', t - 9e6], rate: [5, t - 9e6] } };
    return [JSON.stringify({ loadout: 'twin', format: 1, pc: 'laptop0001', name: 'Laptop', at: t - 4 * 6e4, g, set: {}, before: {}, past: {}, gone: {} })];
  },
};
return {
  page, where, line, soon, step, note, parse, take, keyOf, on: () => !!T(),
  /* on start, when the window is back, and once in a while. A window that is closed goes out first */
  begin() { if (!HOST) return; step(); setInterval(() => document.hidden || step(), 12e4); addEventListener('focus', () => Date.now() - seen > 2e4 && step()) },
  A: {
    async twpick() { try { const d = await box().pick(); if (!d) return; if (T()) { T().dir = d; sent = ''; delete T().err; save(); return step(1) } await start(d) } catch (e) { toast(String(e)) } },
    twnow() { step(1) }, twoff() { const t = T(); X.withUndo('This PC goes on by itself. Everything stays here', () => delete S().twin); own = null; sent = ''; if (t) clearTimeout(wT) },
  },
};
};
