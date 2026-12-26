/* Your story: what a whole life of games adds up to, on Profile, and a page that fills in the games from before.
   Load before app.js, which calls STORY once with the parts it shares. In the app, HOST.best(year) reads the best known games of a year from Wikipedia. */

const STORY = X => {
const { key, cat, own, hrsText, cover, have, pageHead, empty, counts, perfect, games, save, render, esc, ic, WHERE, taste, unlocked, ach, withUndo, YEAR, GSTAR } = X;
const year = t => new Date(t).getFullYear(), sum = a => a.reduce((x, y) => x + y, 0), nf = n => Math.round(n).toLocaleString('en-US');

/* ---------- the numbers ---------- */
function life() {
  const s = X.S, play = s.games.filter(g => counts(g) && (g.hrs > 0 || g.got > 0 || g.stat != 'new' && g.stat != 'archived')), old = s.before.filter(b => !own(b)), by = [...play, ...old].filter(g => g.hrs > 0).sort((a, b) => b.hrs - a.hrs), h = sum(by.map(g => g.hrs));
  /* the first day comes from what was read or from the year the owner gave, never from when a game was made */
  const saw = play.map(g => [Math.min(...YEAR.dated(g)) * 1000, g]).filter(x => isFinite(x[0])).sort((a, b) => a[0] - b[0])[0], told = old.filter(b => b.when).sort((a, b) => a.when - b.when)[0], first = told && (!saw || told.when < year(saw[0])) ? { y: told.when, g: told } : saw ? { y: year(saw[0]), g: saw[1] } : null;
  const rare = play.flatMap(g => { const a = ach(g); return a ? [...unlocked(g)].map(i => ({ g, n: a[i][0], p: a[i][2] })).filter(x => x.p != null && x.p > 0) : [] }).sort((a, b) => a.p - b.p)[0];
  const fin = play.filter(g => g.stat == 'done'), last = fin.filter(g => g.fin).sort((a, b) => b.fin - a.fin)[0], full = play.filter(perfect), about = by.some(g => g.hs > 1 && g.hs < 5);
  return { play, old, by, h, first, rare, fin: fin.length + old.filter(b => b.done).length, last, full, about, all: play.length + old.length, got: sum(play.map(g => g.got || 0)) };
}
const long = h => { const d = Math.floor(h / 24), r = Math.round(h % 24); return h < 24 ? '' : `${nf(d)} day${d == 1 ? '' : 's'}${r && d < 100 ? ` and ${r} hour${r == 1 ? '' : 's'}` : ''}, day and night` };

/* every square is the same piece of time, in the largest unit that still gives a full picture. A game's squares stay together */
const TOP = 6;
function squares(L) {
  const [size, name] = L.h < 150 ? [1, 'an hour'] : L.h < 150 * 24 ? [L.h < 900 ? 6 : 24, L.h < 900 ? '6 hours' : 'a full day'] : [168, 'a full week'], out = []; let left = 0;
  L.by.forEach((g, i) => { left += g.hrs / size; const n = Math.floor(left + (i == L.by.length - 1 ? .5 : 0)); left -= n; for (let k = 0; k < n && out.length < 420; k++) out.push(Math.min(i, TOP)) });
  return { name, out };
}
const moment = (g, h, t, d) => `<button class="mom" data-go="${g.id[0] == 'b' && X.S.before.includes(g) ? 'past-' : 'game-'}${g.id}">${cover(g)}<span><small>${h}</small><strong dir="auto">${esc(t)}</strong><span>${d}</span></span></button>`;
function whole() {
  const L = life(); if (!L.all) return empty('Nothing to tell yet', 'Play a game, or tell Loadout what you played before it.', `<button class="btn hot" data-go="fill">${ic('plus')}Add games you played before</button>`); const q = squares(L), top = L.by.slice(0, TOP), rest = L.by.length - top.length, g0 = L.by[0], fav = taste().find(x => x.w > 0);
  const nums = [[nf(L.all), 'games played', L.old.length ? `${L.old.length} from before Loadout` : ''], [nf(L.fin), 'finished', L.full.length ? `${L.full.length} at 100%` : ''], [nf(L.got), 'achievements', ''], ...(L.first ? [[L.first.y, 'where it starts', year(Date.now()) - L.first.y > 1 ? `${year(Date.now()) - L.first.y} years ago` : '']] : [])];
  const moms = [L.first && moment(L.first.g, 'Where it starts', L.first.g.t, `In ${L.first.y}, the first one Loadout knows of`), g0 && moment(g0, 'You stayed longest in', g0.t, g0.hrs >= 48 ? `${hrsText(g0.hrs)}, that is ${nf(g0.hrs / 24)} full days` : hrsText(g0.hrs)), L.rare && moment(L.rare.g, 'Your hardest moment', L.rare.n, `${L.rare.p}% of players got there, in ${esc(L.rare.g.t)}`), L.last && moment(L.last, 'Last one you finished', L.last.t, new Date(L.last.fin).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))].filter(Boolean);
  return `<section class="story" aria-label="Your story"> <div class="life"><div class="lh">${L.h >= 1 ? `<p class="lhn"><b class="big" data-n>${nf(L.h)}</b><span>hours${L.about ? ', about' : ''}</span></p>${long(L.h) ? `<p class="lhd">That is ${long(L.h)}.</p>` : ''}` : `<p class="lhn"><b class="big">${nf(L.all)}</b><span>games</span></p>`}<dl class="lnum">${nums.map(([n, t, d]) => `<div><dt>${t}</dt><dd>${n}</dd>${d ? `<small>${d}</small>` : ''}</div>`).join('')}</dl></div>
 ${q.out.length > 5 ? `<div class="lm" id="lm"><div class="lsq" role="img" aria-label="${esc(top.map(g => `${g.t}, ${hrsText(g.hrs)}`).join('; '))}">${q.out.map(i => `<i class="q${i}"></i>`).join('')}</div><p class="dim">Each square is ${q.name}.</p><div class="lkey">${top.map((g, i) => `<button data-go="${g.at ? 'past' : 'game'}-${g.id}" data-q="${i}"><i class="q${i}"></i><span dir="auto">${esc(g.t)}</span><b>${hrsText(g.hrs)}</b></button>`).join('')}${rest ? `<button data-a="allhrs" data-q="${TOP}"><i class="q${TOP}"></i><span>${games(rest)} more</span><b>${hrsText(Math.round(sum(L.by.slice(TOP).map(g => g.hrs))))}</b></button>` : ''}</div></div>` : ''}</div>
 ${moms.length ? `<div class="moms">${moms.join('')}</div>` : ''}</section>`;
}
/* on Profile the same story is one card: the hours, what they went to, and four numbers. The rest is on its own page */
function short() {
  const L = life(); if (!L.all) return ''; const top = L.by.slice(0, 5), rest = sum(L.by.slice(5).map(g => g.hrs)), g0 = L.by[0];
  const nums = [[nf(L.all), 'played'], [nf(L.fin), 'finished'], [nf(L.got), 'achievements'], ...(L.first ? [[L.first.y, 'first year']] : [])];
  return `<section class="scd" aria-label="Your story"><h2>Your story</h2>${L.h >= 1 ? `<div><p class="scn"><b data-n>${nf(L.h)}</b> hours${L.about ? ', about' : ''}</p>${long(L.h) ? `<p class="dim">${long(L.h)}</p>` : ''}</div><div class="scb" role="img" aria-label="${esc(top.map(g => `${g.t}, ${hrsText(g.hrs)}`).join('; '))}">${top.map((g, i) => `<i class="q${i}" style="flex:${g.hrs.toFixed(1)}"></i>`).join('')}${rest ? `<i class="q6" style="flex:${rest.toFixed(1)}"></i>` : ''}</div>` : ''}
 ${g0 ? `<button class="sct" data-go="${X.S.before.includes(g0) ? 'past' : 'game'}-${g0.id}">${cover(g0)}<span><small>You stayed longest in</small><strong dir="auto">${esc(g0.t)}</strong><small>${hrsText(g0.hrs)}</small></span></button>` : ''}
 <dl class="scl">${nums.map(([n, t]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl><button class="btn" data-go="story">Read the whole story</button></section>`;
}

/* ---------- the years ----------
   One place for each year. A year with games shows them, and an empty one asks what was played then. */
const byYear = () => {
  const m = new Map, put = (y, g) => { if (y >= 1980 && y <= NOW) (m.get(y) || m.set(y, []).get(y)).push(g) }, s = X.S;
  for (const b of s.before) put(b.when || b.year, b);
  for (const g of s.games) if (counts(g)) { const d = YEAR.dated(g); if (d.length) for (const y of new Set(d.map(t => year(t * 1000)))) put(y, g) }
  for (const l of m.values()) l.sort((a, b) => (b.rate || 0) - (a.rate || 0) || (b.hrs || 0) - (a.hrs || 0)); return faces(m);
};
/* a year without games shows, faded, a well-known game of that year: a cover brings back more than a number does. Steam's own ids */
const GHOST = { 1998: [70, 'Half-Life'], 1999: [238210, 'System Shock 2'], 2000: [6910, 'Deus Ex'], 2001: [12140, 'Max Payne'], 2002: [12110, 'GTA Vice City'], 2003: [32370, 'Knights of the Old Republic'], 2004: [220, 'Half-Life 2'], 2005: [3900, 'Civilization IV'], 2006: [22330, 'Oblivion'], 2007: [7670, 'BioShock'], 2008: [12210, 'GTA IV'], 2009: [10180, 'Modern Warfare 2'], 2010: [24980, 'Mass Effect 2'], 2011: [72850, 'Skyrim'], 2012: [204100, 'Max Payne 3'], 2013: [8870, 'BioShock Infinite'], 2014: [241930, 'Shadow of Mordor'], 2015: [292030, 'The Witcher 3'], 2016: [379720, 'DOOM'], 2017: [367520, 'Hollow Knight'], 2018: [1174180, 'Red Dead Redemption 2'], 2019: [814380, 'Sekiro'], 2020: [1145360, 'Hades'], 2021: [1551360, 'Forza Horizon 5'], 2022: [1245620, 'Elden Ring'], 2023: [1086940, "Baldur's Gate 3"], 2024: [2358720, 'Black Myth: Wukong'], 2025: [1903340, 'Clair Obscur: Expedition 33'] };
const ghost = y => { const h = GHOST[y]; return HOST ? h && { id: 's' + h[0], app: String(h[0]), t: h[1], year: y } : sample(y).find(g => X.INFO[key(g)]) };
/* a game played over several years is the face of one of them only, as long as the others have something else to show */
const faces = m => { const used = new Set, f = new Map; for (const [y, l] of [...m].sort((a, b) => a[1].length - b[1].length)) { const g = l.find(g => !used.has(g.id)) || l[0]; used.add(g.id); f.set(y, [g, ...l.filter(x => x != g)]) } return f };
const tile = (y, l, at) => `<button class="yr1${l ? '' : ' nil'}" data-a="fillgo" data-id="${y}" data-key="y${y}"${at ? ` aria-pressed="${at == y}"` : ''} aria-label="${y}, ${l ? games(l.length) : 'nothing yet. Fill it in'}"><span class="yrc">${l ? `${l[1] ? `<i class="yrb">${cover(l[1])}</i>` : ''}<i>${cover(l[0])}</i>${l.length > 1 ? `<b>${l.length}</b>` : ''}` : (g => g ? `<i class="yrg0" aria-hidden="true">${cover(g)}</i>${ic('plus')}` : ic('plus'))(ghost(y))}</span><span class="yrn">${y}</span></button>`;
function yearsCard() {
  const m = byYear(), N = 18, l = Array.from({ length: N }, (_, i) => NOW - i), gap = l.filter(y => !m.has(y)), first = Math.min(NOW, ...m.keys()), ask = m.size ? gap.filter(y => y > first).at(-1) || gap[0] : 0, older = [...m.keys()].filter(y => y <= NOW - N).length;
  return `<section class="yrs" aria-label="Your years in games"><div class="head"><div><h2>Your years in games</h2><p>${gap.length ? `A year in colour has your games. A faded one is waiting${ask ? `, like ${ask}` : ''}: press it and pick what you played.` : 'Every year has its games. Press one to add more.'}</p></div>${gap.length ? `<button class="btn hot" data-a="fillgo" data-id="${ask || gap[0]}">${ic('plus')}Add what you played</button>` : ''}</div>
 <div class="yrg">${l.map(y => tile(y, m.get(y))).join('')}</div><div class="row"><button class="btn flat" data-a="fillgo" data-id="${NOW - N}">${older ? `${older} earlier year${older == 1 ? '' : 's'}` : `Before ${NOW - N + 1}`}</button><button class="btn flat" data-a="oldadd">Add a game by name</button></div></section>`;
}
const onProfile = () => `<div class="pov"><div>${yearsCard()}${YEAR.onProfile()}</div>${short()}</div>`;
/* a name in the key lights its own squares */
for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  document.addEventListener(on, e => { const b = e.target.closest?.('.lkey [data-q]'); if (b) b.closest('.lm').dataset.at = b.dataset.q });
  document.addEventListener(off, e => { const m = e.target.closest?.('.lm'); if (m) delete m.dataset.at });
}

/* ---------- fill in your past ---------- */
const NOW = year(Date.now()), FROM = 1985, seen = { y: 0, at: '' }, idOf = x => x.id, mine = x => X.S.before.find(b => (b.app && b.app == appOf(x)) || b.t.toLowerCase() == x.t.toLowerCase()), appOf = x => x.app || (/^s\d+$/.test(x.id) ? x.id.slice(1) : key(x) != x.id ? key(x) : '');
const sample = y => [...X.CAT, ...X.S.games].filter((g, i, a) => a.findIndex(x => x.t == g.t) == i && +(String(X.INFO[key(g)]?.[4] || g.rel || g.year).match(/\d{4}/)?.[0]) == y).map(g => ({ ...g, year: y }));
const list = y => HOST ? HOST.best(y) : sample(y), stars = b => `<div class="fst" role="group" aria-label="Your rating of ${esc(b.t)}">${[1, 2, 3, 4, 5].map(i => `<button data-a="fillr" data-id="${b.id}" data-n="${i}" class="${i <= b.rate ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}" aria-pressed="${i == b.rate}">${GSTAR}</button>`).join('')}</div>`;
const V = { story() {
  return `<div class="page">${pageHead('Your story', 'Everything you played, together.', `<button class="btn" data-go="fill">${ic('plus')}Add games you played before</button>`, 'profile')}${whole()}</div>`;
}, fill() {
  const s = X.S; seen.y ||= s.before.map(b => b.year).filter(Boolean).sort((a, b) => a - b)[0] || NOW - 15; seen.at ||= s.before.at(-1)?.at || 'pc'; if (!HOST && !seen.ok) { seen.ok = 1; if (!sample(seen.y).length) seen.y = 2020 } const y = seen.y, l = list(y), n = s.before.length, m = byYear();
  const card = x => { const o = own(x), b = mine(x); return `<div class="fcd${b ? ' on' : ''}" data-key="${esc(idOf(x))}"><button class="fcb" data-a="${o ? '' : 'fillp'}" ${o ? `data-go="game-${o.id}"` : `data-id="${esc(idOf(x))}" aria-pressed="${!!b}"`} aria-label="${esc(x.t)}${o ? ', in your library' : ''}">${cover(x.pic ? { ...x, img: x.pic } : x, o ? have(o) : '')}${b ? `<span class="fck">${ic('check')}</span>` : ''}</button><span class="n" dir="auto">${esc(x.t)}</span>${b && !o ? `${stars(b)}<button class="fdn" data-a="filld" data-id="${b.id}" aria-pressed="${!!b.done}">${ic('check')}Finished</button>` : ''}</div>` };
  const rated = s.before.filter(b => b.rate).length, first = Math.min(...m.keys(), NOW), late = [...s.before].reverse(), goal = (i, h, p, on) => `<li${on ? ' class="on"' : ''}><span>${ic(i)}</span><div><h3>${h}</h3><p>${p}</p></div></li>`;
  return `<div class="page">${pageHead('Games you played before', 'Finished on a console, a disc or an old account? Loadout cannot see those, so add them here.', `<button class="btn" data-a="oldadd">${ic('plus')}Add by name</button>`, 'library')}
 <ul class="goals" aria-label="What adding them gives you">${goal('star4', 'Suggestions that fit you', rated ? `<b data-n>${rated}</b> of your ratings steer${rated == 1 ? 's' : ''} them now` : 'Your stars here steer what Loadout suggests', rated)}${goal('book', 'Your whole story', m.size ? `It goes back to <b>${first}</b>` : 'Every year you played, not only the new ones', m.size)}${goal('lib', 'One library', n ? `<b data-n>${n}</b> game${n == 1 ? '' : 's'} from before, on ${n == 1 ? 'its' : 'their'} own shelf` : 'They get a shelf of their own', n)}</ul>
 <h2 class="gap">Which year do you remember?</h2>
 <div class="yrg yrs1" role="group" aria-label="Year">${Array.from({ length: NOW - FROM + 1 }, (_, i) => NOW - i).map(k => tile(k, m.get(k), y)).join('')}</div>
 <div class="fbar"><div class="fyr"><button class="btn sq" data-a="filly" data-id="${y - 1}" aria-label="${y - 1}"${y > FROM ? '' : ' disabled'}>${ic('back')}</button><h2>${y}</h2><button class="btn sq" data-a="filly" data-id="${y + 1}" aria-label="${y + 1}"${y < NOW ? '' : ' disabled'}>${ic('next')}</button><p class="dim">${m.has(y) ? `${games(m.get(y).length)} so far. Press a cover to add another` : 'Press every game you played. Stars are optional'}</p></div><label class="fld fwh">Played on<select data-fill="at">${Object.entries(WHERE).map(([k, v]) => `<option value="${k}"${k == seen.at ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
 ${l == null ? `<div class="fgr" aria-busy="true" aria-label="Reading the games of ${y}">${'<div class="fcd sk"><span class="art"></span></div>'.repeat(12)}</div>` : l.length ? `<div class="fgr">${l.map(card).join('')}</div>` : empty(HOST && l === 0 ? 'Wikipedia did not answer' : `No games found for ${y}`, HOST && l === 0 ? 'Check your connection, or add a game by its name.' : 'Try another year, or add a game by its name.', HOST && l === 0 ? `<button class="btn hot" data-a="fillre">Try again</button>` : '')}
 <div class="row fnx">${y < NOW ? `<button class="btn" data-a="filly" data-id="${y + 1}">${y + 1}</button>` : ''}${y > FROM ? `<button class="btn" data-a="filly" data-id="${y - 1}">${y - 1}</button>` : ''}</div>${n ? `<section class="hadp"><div class="head"><h2>Added so far</h2>${n > 14 ? `<button class="btn flat" data-a="oldall">Show all ${n}</button>` : ''}</div><div class="hadg">${late.slice(0, 14).map(b => `<button data-go="past-${b.id}" data-key="h${b.id}" aria-label="${esc(b.t)}" title="${esc(b.t)}">${cover(b)}${b.rate ? `<span>${b.rate}${GSTAR}</span>` : ''}</button>`).join('')}</div></section>` : ''}${HOST ? '<p class="dim from1">The best known games of each year, by how many languages Wikipedia has them in.</p>' : '<p class="dim from1">In the app this list comes from Wikipedia. Here it only holds the sample games.</p>'}</div>`;
} };
const again = () => { save(); render(1) }, find = id => (list(seen.y) || []).find(x => idOf(x) == id);
const A = {
  fillgo(d) { seen.y = Math.max(FROM, +d.id); if (X.cur == 'fill') return A.filly(d); location.hash = 'fill'; setTimeout(() => document.querySelector('.yrs1 [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }), 60) },
  filly(d) { seen.y = +d.id; render(1); document.querySelector('.yrs1 [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); if (scrollY > 400) scrollTo({ top: 0 }) },
  fillp(d) { const x = find(d.id); if (!x) return; const b = mine(x), s = X.S; if (b) { if (b.rate || b.done) return withUndo(`${b.t} taken out`, () => s.before = s.before.filter(y => y != b)); s.before = s.before.filter(y => y != b); return again() }
    const id = 'b' + Date.now().toString(36) + s.before.length; s.before.push({ ...(x.art ? { art: x.art, pal: x.pal } : {}), id, t: x.t, app: appOf(x), year: x.year || seen.y, tags: x.tags || [], img: x.pic || '', at: seen.at, rate: 0, done: 0, when: 0 }); again() },
  fillr(d) { const b = X.S.before.find(x => x.id == d.id); if (b) { b.rate = b.rate == +d.n ? 0 : +d.n; again() } },
  filld(d) { const b = X.S.before.find(x => x.id == d.id); if (b) { b.done = b.done ? 0 : 1; again() } },
  oldall() { X.showPast() },
  fillre() { HOST?.best(seen.y, 1); render(1) },
};
document.addEventListener('change', e => { if (e.target.dataset?.fill == 'at') seen.at = e.target.value });
return { V, A, onProfile };
};
