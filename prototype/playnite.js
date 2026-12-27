/* Moving in from Playnite: hours, sessions, achievements, ratings, notes, categories, and the games that no launcher here gives.
   Load before app.js, which calls MOVEIN once with the parts it shares. Playnite's files are only read (`playnite.rs`), through `HOST.playnite`.
   What a launcher says about its own game stays as the launcher says it. */
const MOVEIN = X => {
const { esc, ic, sw, games, game, own, copies, linked, cover, open, save, toast, withUndo, make, onDrive, empty, dlg, loader, logPlay, hrsText } = X, S = () => X.S;
let plan = null, off = new Set, dir = '';
const plain = t => { const n = x => x.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ''); return n(t.replace(/[™®©]/g, '').replace(/\((19|20)\d\d\)$/, '').replace(/\b(game of the year|goty|definitive|ultimate|complete|enhanced|special|deluxe|digital|gold|standard|premium|anniversary|legendary|director'?s cut|windows|pc)\b/gi, ' ').replace(/\bedition\b/gi, ' ')) || n(t) };
/* Playnite makes these names itself, in English in every language. A name the owner made up is left alone */
const STATE = { playing: 'playing', beaten: 'done', completed: 'done', 'on hold': 'paused', abandoned: 'archived' }, AT = { steam: 'steam', epic: 'epic', xbox: 'xbox', ps: 'ps', nin: 'nin' };
const words = h => new DOMParser().parseFromString(h.replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, '\n'), 'text/html').body.textContent.replace(/\n{3,}/g, '\n\n').trim();
const path = p => p.replace(/[\\/]+/g, '\\').replace(/\\$/, '').toLowerCase();

/* one entry for each game, however many copies Playnite has of it */
function read(lib) {
  const s = S(), by = new Map, at = new Map, had = new Map, was = new Map, skip = { hidden: 0, idle: 0 };
  for (const g of s.games) { by.set(plain(g.t), g); for (const c of copies(g)) { if (c.src == 'steam' && c.ref) by.set('steam' + c.ref, g); if (c.path) at.set(path(c.path), g) } if (g.app) by.has('steam' + g.app) || by.set('steam' + g.app, g) }
  for (const b of s.before) { was.set(plain(b.t), b); if (b.app) was.set('steam' + b.app, b) }
  for (const x of lib.games) {
    if (x.hidden) { skip.hidden++; continue }
    const id = x.store == 'steam' && x.id ? 'steam' + x.id : '', local = x.installed && !x.store && !x.machine && x.dir, k = plain(x.name), o = !x.machine && x.store != 'ps' && x.store != 'nin' && ((id && by.get(id)) || (local && at.get(path(x.dir))) || by.get(k) || own({ id: '', app: id ? x.id : '', t: x.name })) || null, b = o ? null : (id && was.get(id)) || was.get(k) || null, key = o ? 'g' + o.id : b ? 'b' + b.id : 'n' + k + (x.machine || (/^(ps|nin)$/.test(x.store) ? x.store : ''));
    const e = had.get(key) || { o, b, l: [] }; e.l.push(x); had.set(key, e);
  }
  const out = [];
  for (const e of had.values()) {
    const l = e.l.sort((a, b) => (b.here - a.here) || (b.installed - a.installed) || b.minutes - a.minutes), x = l[0], most = (f, z = 0) => l.reduce((a, y) => Math.max(a, f(y)), z), st = l.map(y => STATE[y.status.toLowerCase()]).filter(Boolean);
    const r = { ...e, x, t: x.name.replace(/[™®©]/g, '').trim(), h: +(l.reduce((a, y) => a + y.minutes, 0) / 60).toFixed(2), last: most(y => y.last) * 1000, rate: Math.round(most(y => y.score) / 20) || (most(y => y.score) ? 1 : 0), stat: st.includes('done') ? 'done' : st[0] || '', notes: words(l.map(y => y.notes).filter(Boolean).join('\n')), groups: [...new Set(l.flatMap(y => y.groups))], sessions: l.flatMap(y => y.sessions), marks: l.flatMap(y => y.marks), steam: l.find(y => y.store == 'steam')?.id || '', year: x.year };
    const local = l.find(y => y.installed && !y.store && !y.machine && y.dir);
    if (!e.o && !e.b) { if (local) { r.x = local; r.kind = 'pc' } else if (r.h >= .5 || r.stat == 'done' || r.rate) r.kind = 'old'; else { skip.idle++; continue } }
    out.push(r);
  }
  return { l: out, skip, all: lib.games.length };
}
/* what one entry would change, so that the page counts what will really happen */
const steam = g => copies(g).some(c => c.src == 'steam'), had = r => r.o || r.b;
const does = {
  pc: r => r.kind == 'pc', old: r => r.kind == 'old',
  time: r => { const g = had(r); return !g ? r.kind == 'pc' && (r.h > 0 || r.sessions.length > 0) : (r.h > (g.hrs || 0) + .05 && !(r.o && steam(g))) || (r.o && r.sessions.some(([a, m]) => !S().log.some(y => y[0] == g.id && a < y[1] + y[2] * 60 && a + m * 60 > y[1]))) },
  ach: r => { const g = had(r); return r.marks.length > 0 && (g ? r.o && !(linked(g) || X.from1(g)) && r.marks.length > Math.max(g.got || 0, g.pm?.length || 0) : r.kind == 'pc') },
  said: r => { const g = had(r); return g ? (r.rate && !g.rate) || (r.notes && !(g.notes || '').includes(r.notes)) || (r.stat == 'done' && (r.o ? g.stat != 'done' : !g.done)) || (r.o && r.stat && g.stat == 'new') : r.kind == 'pc' && (r.rate || r.stat || r.notes) },
  cols: r => (r.o || r.kind == 'pc') && r.groups.some(n => { const c = S().cols.find(c => c.n.toLowerCase() == n.toLowerCase()); return !c || !r.o?.cols?.includes(c.id) }),
};
const count = k => plan.l.filter(does[k]).length, on = k => !off.has(k);
function rows() {
  const h = plan.l.filter(does.time), hrs = Math.round(h.reduce((a, r) => a + Math.max(0, r.h - (had(r)?.hrs || 0)), 0)), ses = h.reduce((a, r) => a + r.sessions.length, 0), names = [...new Set(plan.l.filter(does.cols).flatMap(r => r.groups))];
  return [['pc', 'file', 'Games on this PC', n => `${games(n)} Loadout did not have`], ['old', 'clock', 'Games you played before', n => `${games(n)} that you no longer have here`], ['time', 'hist', 'Time played', n => `${games(n)}${hrs ? `, ${hrs.toLocaleString('en-US')} hours more` : ''}${ses ? `, with the dates of ${ses.toLocaleString('en-US')} session${ses == 1 ? '' : 's'}` : ''}`], ['ach', 'cup', 'Achievements', n => `What you unlocked in ${games(n)}`], ['said', 'star4', 'Ratings, status and notes', n => games(n)], ['cols', 'grid', 'Collections', () => names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '')]].map(r => [...r, count(r[0])]).filter(r => r[4]);
}
/* what to do, before anything is read: people looked for a file to export or upload, and there is none */
const step = (n, h, p) => `<div class="hop"><span class="med">${n}</span><div><strong>${h}</strong><small class="wrap1">${p}</small></div></div>`;
const D = { pnhow: () => `<h2>Coming from Playnite?</h2><p class="dim">There is no file to export or upload. Loadout reads Playnite's own folder on this PC.</p>
 <div class="pnl">${step(1, 'Close Playnite', 'Also from its icon beside the clock. It holds its files while it is open.')}${step(2, 'Press Read Playnite', 'Loadout looks in the usual place, %AppData%\\Playnite. If yours is portable or somewhere else, choose its folder: the one with “library” inside.')}${step(3, 'Choose what comes in', 'You see it by kind first. Nothing is added before you press Bring them in, and you can undo it.')}</div>
 <p class="dim sm2">It brings games, hours, ratings, status, notes and collections. Session dates need the GameActivity add-on in Playnite, and achievements need SuccessStory.</p>
 <p class="dim sm2">Playnite is not changed. Only the names of games that no launcher gave are looked up on Steam, for their covers.</p>
 <div class="row" style="justify-content:flex-end"><button type="button" class="btn flat" data-a="close">Cancel</button><button type="button" class="btn" data-a="pnpick">Choose its folder</button><button type="button" class="btn hot" data-a="pnread">Read Playnite</button></div>`,
playnite: () => {
  const l = rows(), k = plan.skip, left = [k.hidden && `${games(k.hidden)} hidden in Playnite`, k.idle && `${games(k.idle)} hardly played and not on this PC`].filter(Boolean).join(', and '), n = l.filter(r => on(r[0])).length;
  if (!l.length) return empty('Nothing new in Playnite', `Loadout read ${games(plan.all)}, and it already has everything about them.`, '<button type="button" class="btn hot" data-a="close">Done</button>');
  return `<h2>Bring this from Playnite?</h2><p class="dim">Loadout read ${games(plan.all)}. Playnite itself is not changed.</p>
 <div class="pnl">${l.map(([id, i, h, p, c]) => `<div class="hop"><span class="med">${ic(i)}</span><div><strong>${h}</strong><small><bdi>${esc(p(c))}</bdi></small></div>${sw('pnsw', on(id), h, id).replace('<button ', '<button type="button" ')}</div>`).join('')}</div>
 <p class="dim sm2">Steam games keep the hours and achievements that Steam gives.${left ? ` Left out: ${left}.` : ''}</p>
 <div class="row" style="justify-content:flex-end"><button type="button" class="btn flat" data-a="close">Cancel</button><button type="button" class="btn hot" data-a="pnok"${n ? '' : ' disabled'}>Bring them in</button></div>`;
} };
/* the rating, status, notes, hours, sessions and collections of one entry, onto the game it belongs to */
function onto(g, r, fresh) {
  const time = on('time') && (fresh || does.time(r)), said = on('said'), mine = !g.src;
  if (time) {
    if (r.h > (g.hrs || 0) && !(g.src && steam(g))) { g.hrs = r.h; g.hs = 6; delete g.told }
    if (!mine) { r.sessions.forEach(([a, m]) => logPlay(g.id, a * 1e3, m * 6e4, 'p')); g.last = Math.max(g.last || 0, r.last) }
  }
  if (said) {
    if (r.stat && !mine && (r.stat == 'done' ? g.stat != 'done' : g.stat == 'new')) g.stat = r.stat; if (mine && r.stat == 'done') g.done = 1;
    if (r.notes && !(g.notes || '').includes(r.notes)) g.notes = [g.notes, r.notes].filter(Boolean).join('\n');
  }
  if (!mine && g.stat == 'new' && r.h > .2 && time) g.stat = Date.now() - r.last < 45 * 864e5 ? 'playing' : 'paused';
  if (said && r.rate && !g.rate && (mine || g.stat != 'new')) g.rate = r.rate;
  if (on('cols') && !mine) for (const n of r.groups) { let c = S().cols.find(c => c.n.toLowerCase() == n.toLowerCase()); if (!c) S().cols.push(c = { id: 'c' + Date.now().toString(36) + S().cols.length, n, at: Date.now() }); g.cols ??= []; if (!g.cols.includes(c.id)) g.cols.push(c.id) }
  if (on('ach') && !mine && r.marks.length && !X.from1(g)) g.pm = r.marks;
}
function bring() {
  const t = Date.now().toString(36); let n = 0;
  for (const [i, r] of plan.l.entries()) {
    const g = r.o ? game(r.o.id) : r.b ? S().before.find(b => b.id == r.b.id) : null;
    if (g) { onto(g, r); continue }
    if (r.kind == 'pc' && on('pc')) {
      const x = r.x, d = onDrive(x.dir), new1 = make(r.t, { path: x.dir, inst: 'installed', size: x.size / 2 ** 30, drive: d?.id || '', kept: 1, ...(x.exe ? { launch: x.exe, exe: x.exe } : {}), ...(x.here || d && !d.on ? {} : { lost: 1 }) }, 'l' + t + i);
      if (r.app) new1.app ||= r.app; new1.year ||= r.year; onto(new1, r, 1); n++;
    }
    if (r.kind == 'old' && on('old')) {
      const x = r.x, time = on('time'), said = on('said');
      S().before.push({ id: 'b' + t + i, t: r.t, ...(r.steam || r.app ? { app: r.steam || r.app } : {}), tags: [], year: r.year, at: x.machine || AT[x.store] || 'pc', rate: said ? r.rate : 0, done: r.stat == 'done' ? 1 : 0, when: r.last ? new Date(r.last).getFullYear() : 0, ...(time && r.h ? { hrs: r.h, hs: 6 } : {}), ...(said && r.notes ? { notes: r.notes } : {}), ...(r.marks.length ? { ga: r.marks.length } : {}) }); n++;
    }
  }
  return n;
}
const A = {
  playnite() { if (dlg.open) dlg.close(); open('pnhow') },
  async pnread() {
    dlg.close(); const at = await X.playnite.find(); if (at) return start(at);
    toast('Playnite is not in the usual place. Choose its folder'); A.pnpick();
  },
  async pnpick() { if (dlg.open) dlg.close(); const at = await X.playnite.pick(); if (at) start(at) },
  pnsw(d) { off.has(d.id) ? off.delete(d.id) : off.add(d.id); open('playnite') },
  pnok() {
    dlg.close(); const l = rows().filter(r => on(r[0])); let n = 0;
    withUndo(l.some(r => /pc|old/.test(r[0])) ? `${games(l.filter(r => /pc|old/.test(r[0])).reduce((a, r) => a + r[4], 0))} added from Playnite` : 'Brought from Playnite', () => { n = bring(); (S().told ??= {}).pn = Date.now() });
    X.playnite.done(n);
  },
};
async function start(at) {
  dir = at; const l = loader('', 'Reading your Playnite library', 1);
  try { const lib = await X.playnite.read(dir, l.now); if (l.gone) return; plan = read(lib); off = new Set; await X.playnite.name(plan.l.filter(r => r.kind && !r.steam)); if (l.gone) return; await l.end(`${games(lib.games.length)} read`); open('playnite') } catch (e) { l.none(String(e)) }
}
return { D, A };
};
