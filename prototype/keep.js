/* Five helps that stand on what Requeue already remembers: how long a game is, whether there is time left before it leaves Game Pass,
   a word before the owner buys what they have, a shelf for the games they finished, and a card for each drive.
   Load before app.js, which calls KEEPS once with the parts it shares. */
const KEEPS = X => {
const { esc, ic, mark, SRC, cover, pic, game, own, pass, copies, hrsText, left, gb, drv, dayAgo, days, inDays, games, title, GSTAR, stills, shotsOf, shotImg, im, any, open, dlg, save, render, withUndo, toast, go, A, monBtn } = X, S = () => X.S;
const DAY = 864e5, whole = h => h < 1 ? 'under 1' : String(Math.round(h));

/* ---------- how long a game is ---------- */
/* [the hours a quarter of its players stay under, the middle one, the hours a quarter go over, how many players]. Read from the players who reviewed it on Steam: nobody typed it */
const span = g => HOST ? HOST.span(g) : SPAN[X.key(g)] || null;
function lenBlock(g) {
  const s = span(g); if (!s) return ''; const [a, m, b, n] = s, mx = b * 1.18, at = x => Math.min(100, x / mx * 100), me = game(g.id), h = me && X.counts(me) ? me.hrs : 0, l = me ? left(me) : 0;
  return `<section class="block"><h2>How long it is</h2><div class="hlg"><p><b>${whole(a)} to ${whole(b)}</b> hours</p><div class="hlgt" role="img" aria-label="Half of its players spend ${whole(a)} to ${whole(b)} hours, and the middle one ${whole(m)}${h ? `. You played ${hrsText(h)}` : ''}"><i style="left:${at(a)}%;width:${at(b) - at(a)}%"></i><u style="left:${at(m)}%"></u>${h ? `<em class="${h > mx ? 'over' : ''}" style="left:${at(h)}%"><span>You</span></em>` : ''}</div>
 <p class="dim">${me?.stat == 'done' ? `You finished it in ${hrsText(h)}. ` : l && h ? `About ${l} h left for you. ` : `${whole(m)} hours is the middle. `}Half of ${n >= 100 ? '100' : n} players who reviewed it lately on Steam are in this range. An estimate.</p></div></section>`;
}

/* ---------- a started game that is about to leave Game Pass ---------- */
/* Only a game whose one copy is the one from Game Pass: a copy that was bought does not leave */
function leave(g) {
  if (!g || !g.hrs || /done|archived/.test(g.stat) || !X.counts(g) || copies(g).some(c => c.src != 'xbox')) return null; const x = pass(g.id); if (x?.[1] != 'leaving') return null;
  const d = x[2], h = left(g); if (d == null) return { g, d, h, v: '' }; const per = h / Math.max(1, d);
  return { g, d, h, per, v: !h ? '' : per <= 2 ? 'ok' : per <= 4.5 ? 'hard' : 'no' };
}
const pace = h => h <= .55 ? 'half an hour' : h <= 1.1 ? 'an hour' : `${+(Math.ceil(h * 2) / 2)} hours`;
const leaveWord = p => p.d === 0 ? p.h ? `About ${p.h} h left, and today is the last day` : 'Today is the last day' : p.v == 'ok' ? `${pace(p.per).replace(/^./, c => c.toUpperCase())} a day gets you to the end` : p.v == 'hard' ? `It takes ${pace(p.per)} a day to finish it in time` : p.v == 'no' ? 'There is not enough time to finish it, unless you buy it' : 'You started it, and it is about to go';
const leaving = () => S().games.map(leave).filter(Boolean).sort((a, b) => (a.d ?? 99) - (b.d ?? 99));
function leaveStrip(g) {
  const p = leave(g); if (!p) return '';
  return `<section class="lvp ${p.v}" data-key="lv-${g.id}">${mark('xbox')}<div class="lvn"><span><b>${p.d == null ? 'Soon' : p.d || 'Today'}</b><small>${p.d ? `day${p.d == 1 ? '' : 's'} on Game Pass` : 'it leaves Game Pass'}</small></span>${p.h ? `<span><b>${p.h}</b><small>hour${p.h == 1 ? '' : 's'} left to play</small></span>` : ''}</div><p>${leaveWord(p)}.${p.h ? '<small>The hours are an estimate.</small>' : ''}</p>${p.v == 'no' ? '' : monBtn(g)}</section>`;
}

/* ---------- before the owner buys what they have ---------- */
/* editions of one game carry one name here. A remake or a remaster is another game */
const bare = t => String(t || '').toLowerCase().replace(/[®™:'’.,!-]/g, ' ').replace(/\b(the )?(definitive|complete|game of the year|goty|deluxe|ultimate|gold|premium|legendary|special|standard|digital|anniversary|director s cut|collector s)( edition)?\b|\bedition\b/g, ' ').replace(/\s+/g, ' ').trim();
function gotIt(g) {
  if (!g || g.soon) return null; let o = own(g), other = 0; if (!o) { const n = bare(g.t); o = n.length > 2 && S().games.find(x => bare(x.t) == n); other = o ? 1 : 0 } if (o && (o.tool || o.left)) o = null; const x = pass(o?.id || g.id) || pass(g.id);
  if (!o) return x ? { on: 'pass', id: g.id, h: 'It is in your Game Pass', d: x[1] == 'leaving' ? `You can play it now, but it leaves ${inDays(x[2])}.` : 'You can play it now without buying it.', x } : null;
  const c = copies(o), c1 = c.find(c => c.inst == 'installed') || c.find(c => c.inst == 'setup') || c[0], d = c1.drive && drv(c1.drive), at = d ? `${d.l} ${d.n}` : '', away = d && !d.on ? ', which is unplugged now' : '', only = c.every(c => c.src == 'xbox') && x;
  return { on: only ? 'pass' : 'own', o, x, other, h: only ? 'You have it through Game Pass' : 'You have it', d: `${other ? `It is in your library as ${o.t}. ` : ''}${c1.inst == 'setup' ? `Its setup is on ${at || 'one of your drives'}${away}.` : c1.inst == 'installed' ? `It is installed${at ? ` on ${at}${away}` : ''}${c1.src == 'local' ? '' : `, from ${SRC[c1.src]}`}.` : c1.src == 'local' ? 'It is in your library.' : `It is yours on ${SRC[c1.src]}, ready to install.`}${only && x[1] == 'leaving' ? ` It leaves Game Pass ${inDays(x[2])}.` : ''}` };
}
const gotLine = g => { const w = gotIt(g); return w && (w.o || w.on != 'pass') ? `<div class="wyh ${w.on}"><span class="med">${w.on == 'pass' ? mark('xbox') : ic('check')}</span><div><strong>Wait. ${w.h}</strong><p dir="auto">${esc(w.d)}</p></div>${w.o ? `<button class="btn" data-go="game-${w.o.id}">Open it</button>` : ''}</div>` : '' };
function haveD(a) {
  const g = X.cat(a.id) || game(a.id), w = gotIt(g); if (!w) return ''; const ends = w.on == 'pass' && w.x?.[1] == 'leaving';
  return `<div class="wyd">${cover(w.o || g)}<p class="kick">Before you buy</p><h2 dir="auto">Wait. ${w.h}</h2><p class="dim" dir="auto">${esc(w.d)}</p><div class="row"><a class="btn flat" data-sure href="${esc(a.href)}" target="_blank" rel="noopener">${ends ? 'Buy it to keep it' : 'Buy it anyway'}</a>${w.o ? `<button type="button" class="btn hot" data-a="wyopen" data-id="${w.o.id}" autofocus>${ic('lib')}Open it in Requeue</button>` : `<button type="button" class="btn hot" data-a="gpinstall" data-id="${g.id}" autofocus>${ic('play')}Play it on Game Pass</button>`}</div></div>`;
}
/* a link that leads to a shop says so with data-buy. It is stopped once, before the page opens */
document.addEventListener('click', e => {
  const l = e.target.closest?.('a[href^="https:"]'); if (!l) return; if (l.matches('[data-sure]')) { setTimeout(() => dlg.close()); return }
  const id = l.closest('[data-buy]')?.dataset.buy; if (!id || !gotIt(X.cat(id) || game(id))) return; e.preventDefault(); e.stopImmediatePropagation(); open('have', { id, href: l.href });
}, true);

/* ---------- the shelf of finished games ---------- */
const fins = () => [...S().games.filter(g => g.stat == 'done' && X.counts(g)), ...S().before.filter(b => b.done && !S().games.some(g => g.t == b.t))].sort((a, b) => (b.fin || 0) - (a.fin || 0) || (b.last || 0) - (a.last || 0) || (b.rate || 0) - (a.rate || 0));
const lineOf = g => g.ml ?? (g.stops?.[0]?.t || (g.notes || '').trim().split('\n').find(Boolean) || ''), choices = g => [...shotsOf(g).map(x => x.k ? 'k:' + x.k : x.src), ...stills(g)].filter((x, i, l) => l.indexOf(x) == i).slice(0, 11);
const memPic = g => g.mp ? g.mp.startsWith('k:') ? shotImg({ k: g.mp.slice(2) }) : im(g.mp) : pic(g, 900), when = g => g.fin ? new Date(g.fin).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
let at = '';
function memory() {
  const l = fins(); if (!l.length) return `<section class="stack">${X.empty('Your shelf is waiting', 'The first game you finish stands here, with a picture and a line from you.')}</section>`;
  const g = l.find(x => x.id == at) || l[0], i = l.indexOf(g), t = lineOf(g), meta = [when(g) && `Finished ${when(g)}`, g.hrs ? hrsText(g.hrs) : '', g.src ? g.tot && g.pct >= 100 ? '100% of achievements' : '' : 'Played before'].filter(Boolean);
  const years = []; for (const x of l) { const y = x.fin ? String(new Date(x.fin).getFullYear()) : 'Earlier', h = years.at(-1); h?.[0] == y ? h[1].push(x) : years.push([y, [x]]) }
  return `<section class="mmy"><figure class="mmyf" data-key="mm-${g.id}"><div class="mmyp">${memPic(g)}</div><figcaption>${title(g, 'h2')}${g.rate ? `<span class="mmys" role="img" aria-label="${g.rate} of 5 stars">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= g.rate ? 'on' : ''}">${GSTAR}</i>`).join('')}</span>` : ''}${t ? `<blockquote dir="auto">${esc(t)}</blockquote>` : '<p class="mmye">You wrote nothing about it yet.</p>'}<p class="mmym">${esc(meta.join(', '))}</p><div class="row"><button class="btn" data-a="mline" data-id="${g.id}">${ic('pen')}${t ? 'Change the line' : 'Write a line'}</button>${choices(g).length ? `<button class="btn flat" data-a="mpic" data-id="${g.id}">${ic('img')}Change the picture</button>` : ''}<button class="btn flat" data-go="${g.src ? 'game' : 'past'}-${g.id}">Open its page</button></div></figcaption>
 ${l.length > 1 ? `<span class="mmyn"><button class="btn sq" data-a="mgo" data-id="${l[(i + l.length - 1) % l.length].id}" aria-label="The game before">${ic('back')}</button><b>${i + 1} of ${l.length}</b><button class="btn sq" data-a="mgo" data-id="${l[(i + 1) % l.length].id}" aria-label="The next game">${ic('next')}</button></span>` : ''}</figure>
 <div class="mmyl" role="group" aria-label="Finished games">${years.map(([y, a]) => `<div class="mmyy"><div>${a.map(x => `<button data-a="mgo" data-id="${x.id}" data-key="ms-${x.id}" aria-pressed="${x == g}" aria-label="${esc(x.t)}" title="${esc(x.t)}">${cover(x)}</button>`).join('')}</div><small>${y}</small></div>`).join('')}</div></section>`;
}
const mlineD = a => { const g = any(a.id); return `<h2>What stays with you?</h2><p class="dim" dir="auto">One line about ${esc(g.t)}, for the day you stand in front of this shelf again.</p><textarea name="ml" maxlength="240" rows="3" dir="auto" aria-label="Your line" placeholder="The last boss, the music, who you played it with" autofocus>${esc(lineOf(g))}</textarea><div class="row"><button type="button" class="btn flat" data-a="close">Cancel</button><button type="button" class="btn hot" data-a="mlineok" data-id="${g.id}">Save</button></div>` };
const mpicD = a => { const g = any(a.id), l = choices(g); return `<h2>Which picture is this game to you?</h2><div class="mmyo"><button type="button" data-a="mpicok" data-g="${g.id}" data-id="" aria-pressed="${!g.mp}" aria-label="The game’s own picture">${pic(g, 900)}</button>${l.map((p, i) => `<button type="button" data-a="mpicok" data-g="${g.id}" data-id="${esc(p)}" aria-pressed="${g.mp == p}" aria-label="Picture ${i + 1}">${p.startsWith('k:') ? shotImg({ k: p.slice(2) }) : im(p)}</button>`).join('')}</div><p class="dim">Your own screenshots come from the game’s page.</p><div class="row"><button type="button" class="btn" data-a="close">Close</button></div>` };

/* ---------- a card for each drive ---------- */
/* a drive that can be unplugged has a cable, and the cable hangs loose while it is away */
const art = d => d.ext ? `<svg class="dcda" viewBox="0 0 168 104" aria-hidden="true"><path class="c" d="M100 52h14c10 0 10 0 18 0"/><g class="p"><rect x="132" y="41" width="20" height="22" rx="4"/><path d="M152 46h9v12h-9"/></g><rect class="b" x="8" y="12" width="92" height="80" rx="16"/><path class="s" d="M54 27L38 37a13 13 0 0 0-6 11v4M54 77l16-10a13 13 0 0 0 6-11v-4"/><circle class="l" cx="86" cy="79" r="3"/></svg>`
  : `<svg class="dcda" viewBox="0 0 168 104" aria-hidden="true"><rect class="b" x="8" y="26" width="146" height="52" rx="10"/><path class="b2" d="M154 44h8v24h-8"/><rect class="s2" x="22" y="37" width="34" height="30" rx="5"/><rect class="s2" x="64" y="37" width="34" height="30" rx="5"/><path class="s" d="M124 39l-10 6a8 8 0 0 0-4 7M124 65l10-6a8 8 0 0 0 4-7"/><circle class="l" cx="146" cy="70" r="2.600"/></svg>`;
const what = a => { const s = a.filter(g => g.inst == 'setup').length, n = a.length - s; return [n && games(n), s && `${s} setup${s == 1 ? '' : 's'}`].filter(Boolean).join(' and ') };
const back = (a, n = a.length) => `${what(a)} come${n == 1 ? 's' : ''} back when you plug it in`;
const driveHead = (d, free) => `<div class="dcdh">${art(d)}<div><p class="kick${d.on ? '' : ' dcdo'}">${esc(d.l)} ${d.on ? d.ext ? 'Plugged in' : 'Built in' : 'Unplugged'}</p><h2 dir="auto">${esc(d.n)}</h2><p class="dcdf">${free < 0 ? `<b>Full</b>, ${gb(-free)} over ${gb(d.cap)}` : `<b>${gb(free)}</b> free of ${gb(d.cap)}`}</p></div><button class="btn sq flat" data-a="drive" data-id="${d.id}" aria-label="Rename ${esc(d.n)}" title="Rename">${ic('pen')}</button></div>`;
const driveGone = (d, a) => a.length ? `<div class="dcdb"><strong>${back(a)}</strong><div>${a.slice(0, a.length > 8 ? 7 : 8).map(g => `<button data-go="game-${g.id}" aria-label="${esc(g.t)}" title="${esc(g.t)}">${cover(g)}</button>`).join('')}${a.length > 8 ? `<span>+${a.length - 7}</span>` : ''}</div><small>Last here ${dayAgo(d.scan || Date.now())}</small></div>` : `<p class="dim">No games are remembered on it. Last here ${dayAgo(d.scan || Date.now())}.</p>`;
const cameBack = d => { const a = X.places().filter(g => g.drive == d.id && !g.lost); if (a.length) toast(`${d.n} is back, with ${what(a)}`); return a.length };

const Ax = {
  mgo(d) { at = d.id; render(1); requestAnimationFrame(() => { const l = document.querySelector('.mmyl'), b = l?.querySelector('[aria-pressed=true]'); if (b) l.scrollTo({ left: b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }) }) },
  mline(d) { open('mline', { id: d.id }) }, mpic(d) { open('mpic', { id: d.id }) }, wyopen(d) { dlg.close(); go('game-' + d.id) },
  mlineok(d) { const t = dlg.querySelector('[name=ml]').value.trim().slice(0, 240); dlg.close(); withUndo('Saved on the shelf', () => { any(d.id).ml = t }) },
  mpicok(d) { dlg.close(); withUndo('Picture changed', () => { const g = any(d.g); if (d.id) g.mp = d.id; else delete g.mp }) },
};
return { span, lenBlock, leave, leaveWord, leaving, leaveStrip, gotIt, gotLine, fins, memory, driveHead, driveGone, cameBack, A: Ax, D: { have: haveD, mline: mlineD, mpic: mpicD } };
};
