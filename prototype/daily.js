/* Four small helps for every day: how each store is doing, whether to buy now or wait, an hour in a game that was never opened,
   and a word when the owner comes back to a game after weeks.
   Load before app.js, which calls DAILY once with the parts it shares. */
const DAILY = X => {
const { esc, ic, mark, SRC, cover, pic, usd, prices, game, own, counts, played, legacy, offline, linked, hrsText, save, render, withUndo, toast, open, go, dlg, mainBtn, setPage, ach, unlocked, fit, FE, gb, dayAgo, agoText, clock, low, meter, A, games } = X, S = () => X.S;
const DAY = 864e5, HOUR = 36e5;

/* ---------- how each store is doing ---------- */
/* One card for each store, with every part that is read from it: when, whether it worked, and what the owner can do.
   A part is { n: what, at: when it last worked, st: ok | ask (the owner has to do something) | bad (it does not answer) | off, say, fix: [action, id, label, more] } */
const demo = () => {
  const t = Date.now(), c = S().conn, on = [];
  if (c.steam) on.push({ k: 'steam', parts: [{ n: 'Games and hours', at: t - 12 * 6e4, st: 'ok' }, { n: 'Achievements', at: t - 12 * 6e4, st: 'ok' }, { n: 'Prices and wishlist', at: t - 2 * HOUR, st: 'ok' }] });
  if (c.epic) on.push({ k: 'epic', parts: [{ n: 'Installed games', at: t - 20 * 6e4, st: 'ok' }, { n: 'Achievements', at: t - 5 * HOUR, st: 'ok' }, { n: 'Free games', at: t - 3 * HOUR, st: 'ok' }] });
  if (c.gog) on.push({ k: 'gog', parts: [{ n: 'Installed games', at: t - 20 * 6e4, st: 'ok' }, S().link.gog?.old ? { n: 'Achievements and hours', at: t - 9 * DAY, st: 'ask', say: 'Your sign-in ended. What was read stays.', fix: ['relink', 'gog', 'Sign in again'] } : { n: 'Achievements and hours', at: t - 6e4, st: 'ok' }, { n: 'Prices', at: t - 4 * HOUR, st: 'ok' }] });
  if (c.xbox) on.push({ k: 'xbox', parts: [{ n: 'Installed games', at: t - 20 * 6e4, st: 'ok' }, { n: 'Game Pass list', at: t - 31 * HOUR, st: hTry ? 'ok' : 'bad', ...(hTry ? { at: t } : {}), say: hTry ? '' : 'It has not answered since yesterday. The last list stays on screen, and Requeue keeps trying.' }] });
  on.push({ k: '', i: 'tag', n: 'Prices of other stores', d: 'CheapShark', parts: [{ n: 'Prices and lowest prices', at: t - 2 * HOUR, st: 'ok' }] }, { k: '', i: 'gift', n: 'Free games of small stores', d: 'GamerPower', parts: [{ n: 'What is free now', at: t - 3 * HOUR, st: 'ok' }] });
  return on;
};
let hTry = 0;
const RANKH = { ask: 0, bad: 1, ok: 2, off: 3 }, health = () => HOST ? HOST.health() : demo(), worst = c => c.parts.reduce((a, p) => RANKH[p.st] < RANKH[a] ? p.st : a, 'off');
const count = st => health().filter(c => worst(c) == st).length, need = () => count('ask');
function healthPage() {
  const l = health().map(c => [c, worst(c)]).sort((a, b) => RANKH[a[1]] - RANKH[b[1]]), ask = l.filter(x => x[1] == 'ask').length, bad = l.filter(x => x[1] == 'bad').length, all = !ask && !bad;
  const part = p => `<li data-st="${p.st}"><i></i><span><strong>${esc(p.n)}</strong>${p.say ? `<small>${esc(p.say)}</small>` : ''}</span><em>${p.st == 'off' && !p.w ? 'Off' : p.at ? esc(agoText(p.at).replace(/^./, x => x.toUpperCase())) : 'Not read yet'}</em>${p.fix ? `<button class="btn${p.st == 'ask' ? ' hot' : ''}" data-a="${p.fix[0]}" data-id="${p.fix[1]}"${p.fix[3] || ''}>${p.fix[2]}</button>` : ''}</li>`;
  return setPage('health', `<section class="shl0 ${ask ? 'ask' : bad ? 'bad' : 'ok'}"><span class="shli">${ic(all ? 'check' : ask ? 'flag' : 'clock')}</span><div><h3>${all ? 'Everything is being read' : ask ? `${ask == 1 ? 'One store needs' : `${ask} stores need`} you` : `${bad == 1 ? 'One store does' : `${bad} stores do`} not answer`}</h3><p class="dim">${all ? 'Requeue reads them again through the day.' : ask ? `It takes a minute, and nothing you have here is lost.${bad ? ` ${bad == 1 ? 'Another one does' : `${bad} others do`} not answer.` : ''}` : 'There is nothing you have to do. What was read before stays, and Requeue keeps trying.'}</p></div><button class="btn" data-a="htry">${ic('scan')}Read all now</button></section>
 ${l.length ? `<div class="shlg">${l.map(([c, w]) => `<section class="shlc${w == 'ask' ? ' ask' : ''}" data-key="h-${c.k || c.d}"><header><span class="mt">${c.k ? mark(c.k) : ic(c.i)}</span><div><h3>${c.k ? SRC[c.k] : esc(c.n)}</h3>${c.d ? `<small class="dim">${esc(c.d)}</small>` : ''}</div></header><ul>${c.parts.map(part).join('')}</ul></section>`).join('')}</div>` : '<p class="sub">Connect a launcher and it shows up here.</p>'}
 ${bad ? '<p class="dim sm2">When a store changes its site, only an update of Requeue can bring it back. If one stays like this for days, tell us.</p>' : ''}`);
}

/* ---------- buy now, or wait ---------- */
/* Only from a lowest price that a source knows. Without one the line is not there */
function wait(g) {
  if (!g || g.soon || own(g)) return null; const p = prices(g)[0], l = low(g); if (!p || !p.now || !l) return null;
  if (p.now <= l + .01) return p.off ? { k: 'buy', t: 'Buy now', d: 'it has never been cheaper' } : { k: 'any', t: 'No sale yet', d: 'it has never been cheaper than this' };
  const more = p.now - l; return more <= 1 || more / p.now <= .1 ? { k: 'buy', t: 'Buy now', d: `only ${usd(more)} above its lowest price` } : { k: 'wait', t: 'Wait', d: `it has been ${usd(l)} before` };
}
const waitLine = g => { const w = wait(g); return w ? `<span class="bwl ${w.k}">${ic(w.k == 'buy' ? 'check' : 'clock')}<span><b>${w.t}:</b> ${w.d}</span></span>` : '' };

/* ---------- an hour in a game that was never opened ---------- */
const never = g => counts(g) && g.stat == 'new' && !g.hrs && !g.last && !g.ns && !g.left && !g.lost && !g.bare && !legacy(g) && !offline(g) && (g.inst != 'none' || linked(g)) && fit(g)?.v != 'no' && !(S().hrno?.[g.id] > Date.now());
const pool = () => { const l = S().games.filter(never), order = FE.tonight().filter(g => l.includes(g)); return [...order, ...l.filter(g => !order.includes(g))].sort((a, b) => (b.inst == 'installed') - (a.inst == 'installed')) };
/* the minutes of the hour that were played: the sessions since it began, and the one that runs now */
const spent = h => S().log.reduce((a, x) => a + (x[0] == h.id && x[1] * 1000 >= h.at - 6e4 ? x[2] : 0), 0) + (X.playing?.id == h.id ? X.since() / 6e4 : 0);
const hour = () => { const h = S().hour, g = h && game(h.id); return g && !/done|archived/.test(g.stat) ? { ...h, g, m: spent(h) } : null };
let hAt = 0, hTold = '';
function strip() {
  if (!S().ui.hour) return ''; const h = hour();
  if (h) { const over = h.m >= 60, m = Math.floor(h.m); return `<div class="fhr on" data-key="fh-${h.id}">${cover(h.g)}<div><strong dir="auto">${over ? 'Your hour is up' : 'Your hour'} with ${esc(h.g.t)}</strong>${meter(Math.min(100, h.m / .6))}</div><b>${over ? 'What now?' : `${m} of 60 min`}</b><div class="row nw">${over || X.playing ? '' : mainBtn(h.g).replace('btn hot', 'btn')}<button class="btn${over ? ' hot' : ' flat'}" data-a="hourend">${over ? 'Decide' : 'I know already'}</button></div></div>` }
  const n = pool().length; return n < 3 ? '' : `<div class="fhr" data-key="fh"><span class="med">${ic('clock')}</span><p><strong>${n} games here were never opened</strong><small>Give one of them an hour, then decide.</small></p><button class="btn" data-a="hour">Pick one</button><button class="btn sq flat" data-a="hoursw" aria-label="Do not offer this" title="Do not offer this">${ic('x')}</button></div>`;
}
function hourD() {
  const l = pool(), g = l[hAt % Math.max(1, l.length)]; if (!g) return `<div class="fhd"><h2>You opened every game you have</h2><p class="dim">When a new one comes in, it shows up here.</p><div class="row"><button type="button" class="btn hot" data-a="close">Done</button></div></div>`;
  const why = FE.reason(g, '', ''), size = g.inst == 'installed' ? '' : g.inst == 'setup' ? 'Its setup is ready to run.' : 'It needs installing first.';
  return `<div class="fhd"><div class="fhp" data-key="hp-${g.id}">${cover(g)}<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="56" pathLength="60"/></svg></div><p class="kick">First hour</p><h2 dir="auto">${esc(g.t)}</h2><p class="dim">${esc(why || (g.meta >= 80 ? `Critics gave it ${g.meta} of 100.` : g.tags.length ? `${g.tags.slice(0, 2).join(', ')}.` : 'You have it, and it was never opened.'))} ${size}</p>
 <ol class="fhs"><li><b>1</b>Play it for one hour, in one go or in parts</li><li><b>2</b>Then keep it, leave it for later, or let it go</li></ol><div class="row"><button type="button" class="btn flat" data-a="close">Not today</button>${l.length > 1 ? `<button type="button" class="btn" data-a="hournext">${ic('die')}Another one</button>` : ''}<button type="button" class="btn hot" data-a="hourgo" data-id="${g.id}" autofocus>${ic(g.inst == 'installed' ? 'play' : 'down')}Start the hour</button></div></div>`;
}
function hourEndD() {
  const h = hour(); if (!h) return ''; const g = h.g, m = Math.round(h.m), way = (k, i, n, d) => `<button type="button" class="hop" data-a="hourset" data-id="${k}"><span class="med">${ic(i)}</span><span><strong>${n}</strong><small>${d}</small></span></button>`;
  return `<div class="fhd end">${cover(g)}<h2 dir="auto">So, ${esc(g.t)}?</h2><p class="dim">${m < 1 ? 'You have not played it yet.' : `You gave it ${m >= 55 ? 'its hour' : `${m} minute${m == 1 ? '' : 's'}`}.`}</p><div class="fhw">${way('keep', 'play', 'Keep playing', 'It joins the games you are playing')}${way('later', 'clock', 'Not now', 'It is on hold, and is not offered again for three months')}${way('go', 'bin', 'Let it go', `It is archived${g.inst == 'installed' && g.size ? `. Removing it would free ${gb(g.size)}` : ''}`)}</div><div class="row"><button type="button" class="btn flat" data-a="close">Decide later</button></div></div>`;
}

/* ---------- back after weeks ---------- */
const AWAY = 21, away = g => g.last ? (Date.now() - g.last) / DAY : 0;
const isBack = g => !!S().ui.wb && counts(g) && played(g) && g.inst == 'installed' && !offline(g) && away(g) >= AWAY;
const since1 = g => { const d = Math.round(away(g)); return d < 60 ? `${Math.round(d / 7)} weeks` : d < 700 ? `${Math.round(d / 30)} months` : `${Math.round(d / 365)} years` };
function backD(a) {
  const g = game(a.id), s = g.stops?.[0], note = !s && g.notes?.trim().split('\n').find(Boolean), l = ach(g), un = l ? [...unlocked(g)] : [], at = HOST && l ? HOST.unlockedAt(g) : null;
  /* the last ones where the days are known, and otherwise the ones that fewest players have */
  const last = at ? un.filter(i => at[l[i][5]]).sort((x, y) => at[l[y][5]] - at[l[x][5]]).slice(0, 3) : [], show = last.length ? last : un.filter(i => l[i][2] != null).sort((x, y) => l[x][2] - l[y][2]).slice(0, 3);
  const guide = X.TIP.first(g);
  return `<div class="wbk"><div class="wbka" aria-hidden="true">${pic(g, 900)}</div><div class="wbkt"><p class="kick">Welcome back</p><h2 dir="auto">${esc(g.t)}</h2><p>It has been ${since1(g)}. You are ${hrsText(g.hrs)} in${g.tot ? `, with ${g.got} of ${g.tot} achievements` : ''}.</p></div>
 <div class="wbkb">${s || note ? `<figure class="wbkq"><figcaption>${s ? `Where you stopped, ${esc(dayAgo(s.at))}` : 'From your notes'}</figcaption><blockquote dir="auto">${esc(s ? s.t : note)}</blockquote></figure>` : '<p class="dim">You left no line about where you stopped. When you close it this time, Requeue asks.</p>'}
 ${show.length ? `<div class="wbkl"><h3>${last.length ? 'The last things you unlocked' : 'Your rarest here'}</h3>${show.map(i => `<div>${X.ico(g, i, 1)}<span><strong>${esc(l[i][0])}</strong><small>${esc(l[i][1] || '')}</small></span></div>`).join('')}</div>` : ''}
 ${guide ? `<a class="wbkg"${guide.u ? ` href="${esc(guide.u)}" target="_blank" rel="noopener" data-in="${esc(guide.t)}"` : ''}><span class="med">${ic('book')}</span><span><small>A guide to get back into it</small><strong dir="auto">${esc(guide.t)}</strong></span></a>` : ''}
 <div class="row"><button type="button" class="btn flat" data-a="wbpage" data-id="${g.id}">Open its page</button><button type="button" class="btn hot" data-a="play" data-now="1" data-id="${g.id}" autofocus>${ic('play')}Play</button></div></div></div>`;
}

const Ax = {
  htry() { if (HOST) return HOST.readAgain(); hTry = 1; render(1); toast('In the app, this reads every store again') },
  hour() { hAt = 0; open('hour') }, hournext() { hAt++; open('hour') },
  hourgo(d) { S().hour = { id: d.id, at: Date.now() }; hTold = ''; save(); dlg.close(); render(1); const g = game(d.id); A[g.inst == 'installed' ? 'play' : 'install']({ id: d.id, now: 1 }) },
  hourend() { if (hour()) open('hourend') },
  hourset(d) {
    const h = hour(); if (!h) return; const g = h.g; dlg.close();
    withUndo({ keep: `${g.t} is in the games you are playing`, later: `${g.t} is on hold`, go: `${g.t} is archived` }[d.id], () => { const g = game(h.id); delete S().hour; if (d.id == 'keep') g.stat = 'playing'; if (d.id == 'later') { g.stat = g.hrs ? 'paused' : 'new'; (S().hrno ??= {})[g.id] = Date.now() + 90 * DAY; (S().skip ??= {})[g.id] = Date.now() } if (d.id == 'go') { g.stat = 'archived'; g.ns = 1 } });
    if (d.id == 'go' && g.inst == 'installed') setTimeout(() => { if (!dlg.open) A.unin({ id: g.id }) }, 500);
  },
  hoursw() { withUndo(S().ui.hour ? 'Not offered any more. Settings, While you play brings it back' : 'First hour is on', () => S().ui.hour = S().ui.hour ? 0 : 1) },
  wbsw() { S().ui.wb = S().ui.wb ? 0 : 1; save(); render(1) }, wbpage(d) { dlg.close(); go('game-' + d.id) },
};
return {
  healthPage, need, count, wait, waitLine, strip, hour, never, pool, isBack, A: Ax, D: { hour: hourD, hourend: hourEndD, back: backD },
  /* the game of the hour was closed. True when the question about the hour takes the place of "Where did you stop?" */
  closed(g) { const h = hour(); if (!h || h.id != g.id || h.m < 55) return false; open('hourend'); return true },
  /* one word when the hour is over, while the game goes on */
  tick() { const h = hour(); if (!h || X.playing?.id != h.id || h.m < 60 || hTold == h.id + h.at) return; hTold = h.id + h.at; const t = 'Your hour is up', b = 'Play on if you like it. Requeue asks when you close it.'; HOST ? HOST.notify(`${t} with ${h.g.t}`, b) : toast(`${t}. ${b}`) },
  /* Play goes through here once everything else is in place: a game that was left for weeks says hello first */
  hook() { const play = A.play; A.play = d => { const g = game(d.id); if (g && !d.now && !X.playing && !g.lost && isBack(g)) return open('back', { id: g.id }); if (dlg.open && X.dk?.[0] == 'back') dlg.close(); return play(d) } },
};
};
