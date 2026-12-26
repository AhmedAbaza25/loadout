/* Try another PC: what a game would do with other parts, and what DLSS, frame generation and the rest would change.
   Load before app.js, which calls WHATIF once with the parts it shares. Nothing here changes the facts of this PC: what the owner
   tries is kept apart, in S.ui.tryPc. Every number is an estimate from Steam's requirements, and the page says so. */
const WHATIF = X => {
const { esc, ic, seg, sw, opts, fit, needOf, pc, cover, games, FIT } = X, S = () => X.S;
const GPUS = 'RTX 5090, RTX 5080, RTX 5070 Ti, RTX 5070, RTX 5060 Ti, RTX 5060, RTX 5050, RTX 4090, RTX 4080 Super, RTX 4070 Ti Super, RTX 4070 Super, RTX 4070, RTX 4060 Ti, RTX 4060, RTX 3090, RTX 3080, RTX 3070, RTX 3060 Ti, RTX 3060, RTX 3050, RTX 2080 Super, RTX 2070 Super, RTX 2060, GTX 1660 Super, GTX 1650, GTX 1080 Ti, GTX 1070, GTX 1060, GTX 1050 Ti, RX 9070 XT, RX 9070, RX 9060 XT, RX 7900 XTX, RX 7800 XT, RX 7700 XT, RX 7600, RX 6800 XT, RX 6700 XT, RX 6600, RX 5700 XT, RX 580, Arc B580, Arc A750, RTX 5070 Laptop, RTX 5060 Laptop, RTX 4070 Laptop, RTX 4060 Laptop, RTX 4050 Laptop, RTX 3060 Laptop, RTX 3050 Laptop, Radeon 890M, Radeon 780M, Radeon 680M, Iris Xe, Steam Deck'.split(', ');
const CPUS = 'Ryzen 7 9800X3D, Ryzen 5 9600X, Ryzen 7 7800X3D, Ryzen 5 7600, Ryzen 7 5800X3D, Ryzen 7 5700X, Ryzen 5 5600, Ryzen 5 3600, Ryzen 5 2600, Core Ultra 7 265K, Core Ultra 5 245K, Core i9-14900K, Core i7-14700K, Core i5-14600K, Core i5-13400F, Core i7-12700K, Core i5-12400F, Core i5-11400F, Core i5-10400F, Core i7-9700K, Core i5-8400, Core i7-7700K, Core i5-6500, Core i3-10100, Core i7-13620H, Core i5-12450H, Ryzen 7 7840HS, Ryzen 5 5600H'.split(', ');
const RAMS = [8, 16, 24, 32, 64], SCRS = ['1280x800x60', '1366x768x60', '1920x1080x60', '1920x1080x144', '1920x1080x240', '1920x1200x60', '2560x1080x75', '2560x1440x60', '2560x1440x144', '2560x1440x240', '3440x1440x165', '5120x1440x240', '3840x2160x60', '3840x2160x120', '3840x2160x240'];
const QUAL = { low: 'Low', mid: 'Medium', high: 'High', ultra: 'Ultra' }, PRE = { Low: 'low', Medium: 'mid', High: 'high', Ultra: 'ultra' }, COST = { low: .6, mid: .8, high: 1, ultra: 1.3 };
const UPS = { off: 'Off', q: 'Quality', b: 'Balanced', p: 'Performance' }, GAIN = { off: 1, q: 1.38, b: 1.55, p: 1.78 }, SIDE = { q: .667, b: .58, p: .5 };
const D0 = { q: 'high', h: 0, up: 'off', fg: 0, rt: 0 };
/* the size the game runs at: the whole screen, or a smaller one of the same shape */
const size = (m, o) => { const [w, h] = m.scr; return o.h && o.h < h ? [Math.round(w * o.h / h / 2) * 2, o.h] : [w, h] };
let set = { ...D0 };

/* ---------- what a card can do, from its name ---------- */
function can(name) {
  const n = String(name).toLowerCase(), rtx = +(n.match(/\brtx ?(?:pro ?)?(\d)0\d\d/) || [])[1] || 0, rx = +(n.match(/\brx ?(\d)\d{3}/) || [])[1] || 0, arc = /\barc\b/.test(n), rdna = /\b(6|7|8)\d0m\b|steam deck|van ?gogh|z1/.test(n);
  return {
    up: rtx ? 'DLSS' : arc ? 'XeSS' : 'FSR',
    fg: rtx >= 4 ? 'DLSS Frame Generation' : arc ? 'XeSS Frame Generation' : rtx >= 2 || rx >= 6 || rdna ? 'FSR Frame Generation' : '',
    rt: rtx >= 2 || rx >= 6 || arc ? (rx && rx < 9 ? .62 : .72) : 0,
  };
}
/* ---------- how fast, roughly ----------
   Steam's recommended parts are taken as 60 frames in High on a 1080p screen. More pixels cost a little less than their number. What the
   processor can prepare is the ceiling: upscaling and lower settings do not raise it, and frame generation comes after it */
function guess(q, m, o) {
  const [g0, g1, c0, c1, r0] = q, [w, h] = size(m, o), k = can(m.gpu[0]), up = o.up, fg = o.fg && k.fg, rt = o.rt && k.rt;
  const card = 60 * m.gpu[1] / Math.max(g1, 1) / (w * h / 2073600) ** .75 / COST[o.q] * GAIN[up] * (rt ? k.rt : 1), cpu = 78 * m.cpu[1] / Math.max(c1, 1), base = Math.min(card, cpu), mid = base * (fg ? 1.65 : 1), wide = .13 + (up != 'off' ? .04 : 0) + (fg ? .04 : 0) + (rt ? .05 : 0);
  return { mid, base, card, cpu, tight: cpu < card * .95, lo: mid * (1 - wide), hi: mid * (1 + wide), ram: m.ram < r0, under: m.gpu[1] < g0 * .75 || m.cpu[1] < c0 * .7 };
}
const r5 = n => n < 20 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5, say = e => e.lo > 240 ? 'Over 240' : `${r5(e.lo)} to ${e.hi > 300 ? '300' : r5(e.hi)}`;
const level = e => e.ram || e.under && e.mid < 30 || e.mid < 24 ? 'no' : e.mid < 45 ? 'low' : e.mid < 90 ? 'good' : 'great';
const WORD = { great: 'Very smooth', good: 'Smooth', low: 'Playable, with drops', no: 'Too slow' };
const more = (a, b) => { const p = Math.round((a / b - 1) * 20) * 5; return p > 0 ? `about ${p}% more` : p < 0 ? `about ${-p}% less` : 'about the same' };

/* ---------- the PC that is tried ---------- */
const T = () => S().ui.tryPc ||= {}, short = n => n.replace(/^(nvidia|amd|intel)\s+/i, '').replace(/geforce |radeon (?=rx)/i, '');
function tried(t = T()) {
  const m = pc(), s = t.s?.split('x').map(Number);
  return { gpu: t.g ? [t.g, SCORE.gpu(t.g)] : m.gpu, cpu: t.c ? [t.c, SCORE.cpu(t.c)] : m.cpu, ram: +t.r || m.ram, scr: s?.length == 3 ? s : m.scr, own: !t.g && !t.c && !t.r && !t.s };
}
/* ---------- PCs that are kept: another one at home, a friend's, or the one to buy next ----------
   One that is chosen changes with its parts, so there is nothing to save again */
const rigs = () => S().ui.rigs ||= [], rigOf = id => rigs().find(r => r.id == id), PARTS = ['g', 'c', 'r', 's'], bits = t => Object.fromEntries(PARTS.filter(k => t[k]).map(k => [k, t[k]])), scrName = ([w, h, z]) => `${w} × ${h}, ${z} Hz`;
const nameIt = t => [t.g && short(t.g), t.s && ({ 2160: '4K', 1440: '1440p', 1080: '1080p' }[t.s.split('x')[1]] || t.s.split('x')[1] + 'p'), !t.g && t.c, !t.g && !t.c && t.r && t.r + ' GB'].filter(Boolean).slice(0, 2).join(', ') || 'Another PC';
const shelf = () => { const t = T(), mine = !PARTS.some(k => t[k]) && !t.id; return `<div class="rigs" role="group" aria-label="Which PC"><button type="button" data-a="tryown" aria-pressed="${mine}">This PC</button>${rigs().map(r => `<button type="button" data-a="tryrig" data-id="${r.id}" aria-pressed="${t.id == r.id}" dir="auto">${esc(r.n)}</button>`).join('')}${!mine && !t.id && rigs().length < 6 ? `<button type="button" class="btn" data-a="trykeep">${ic('plus')}Keep this PC</button>` : ''}</div>${t.id ? `<div class="rign"><label for="rign">Name</label><input id="rign" data-rig="${t.id}" maxlength="24" dir="auto" autocomplete="off" value="${esc(rigOf(t.id)?.n || '')}"><button type="button" class="btn flat" data-a="trydrop">${ic('bin')}Remove</button></div>` : ''}` };
const parts = () => {
  const t = T(), m = pc(), scr = ([w, h, z]) => `${w} × ${h}, ${z} Hz`, row = (k, i, n, l, own) => `<label class="wfp"><span>${ic(i)}${n}</span><select id="wf-${k}" data-try="${k}" aria-label="${n}">${opts(l, t[k] || '', `Mine: ${own}`)}</select></label>`, other = (m.scrs || []).filter(x => x + '' != m.scr + ''), o = l => Object.fromEntries(l.map(x => [x, x]));
  return `<div class="wfps">${row('g', 'gpu', 'Graphics card', o(GPUS), esc(short(m.gpu[0])))}${row('c', 'cpu', 'Processor', o(CPUS), esc(short(m.cpu[0])))}${row('r', 'ram', 'Memory', Object.fromEntries(RAMS.map(x => [x, x + ' GB'])), m.ram + ' GB')}${row('s', 'scr', 'Screen', Object.fromEntries([...other.map(x => [x.join('x'), 'Mine: ' + scr(x)]), ...SCRS.filter(x => !other.some(o => o.join('x') == x)).map(x => [x, scr(x.split('x'))])]), scr(m.scr))}</div>`;
};

/* ---------- what would make a game run on this PC ----------
   From the change that is seen the least to the one that is seen the most. When no setting is enough, the part that would be */
const SAVES = [{ up: 'q' }, { q: 'mid' }, { up: 'q', q: 'mid' }, { h: 1080, q: 'mid' }, { up: 'b', q: 'mid' }, { up: 'p', q: 'mid' }, { up: 'q', q: 'low' }, { up: 'p', q: 'low' }, { h: 1080, up: 'q', q: 'low' }, { h: 1080, up: 'p', q: 'low' }, { h: 720, up: 'q', q: 'low' }];
const rescued = {};
function rescue(g) {
  const q = needOf(g), m = pc(), k = q && [q.slice(0, 6), m.gpu, m.cpu, m.ram, m.scr].join(); if (!q || !m.gpu[1] || !m.cpu[1]) return {}; if (rescued[k]) return rescued[k];
  const at = o => { const x = { ...D0, ...o }, e = guess(q, m, x); return { o: x, e, v: level(e) } }, l = SAVES.filter(o => !o.h || o.h < m.scr[1]).map(at), hit = l.find(x => x.v == 'good' || x.v == 'great') || l.filter(x => x.v == 'low').sort((a, b) => b.e.mid - a.e.mid)[0];
  if (hit) return rescued[k] = hit;
  const ram = m.ram < q[4], enough = (list, put, score) => list.filter(n => !/Laptop|\dM$|Iris|Deck|H$|HS$/.test(n)).sort((a, b) => score(a) - score(b)).find(n => ['good', 'great'].includes(level(guess(q, { ...m, ram: 999, ...put([n, score(n)]) }, D0)))), top = ['', 9999];
  const slowG = level(guess(q, { ...m, ram: 999, cpu: top }, D0)), slowC = level(guess(q, { ...m, ram: 999, gpu: top }, D0)), bad = v => v == 'no' || v == 'low';
  return rescued[k] = { ram: ram ? Math.ceil(q[4]) : 0, gpu: bad(slowG) ? enough(GPUS, gpu => ({ gpu, cpu: top }), SCORE.gpu) : '', cpu: bad(slowC) ? enough(CPUS, cpu => ({ cpu, gpu: top }), SCORE.cpu) : '' };
}
const told = o => { const up = can(pc().gpu[0]).up, l = [o.up != 'off' && `turn on ${up}, ${UPS[o.up]}`, o.h && `run it at ${o.h}p`, o.q != 'high' && `set quality to ${QUAL[o.q]}`].filter(Boolean); return cap(l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]) };
function help(g, f) {
  if (f.light || f.v != 'no' && f.v != 'low') return ''; const r = rescue(g), row = (i, h, p, b, c = '') => `<div class="resc${c}"><span class="med">${ic(i)}</span><div><strong>${h}</strong><small>${p}</small></div>${b}</div>`;
  if (r.o) return row('star4', r.v == 'low' ? 'It could be playable' : 'It can run with a change', `${told(r.o)}. Expect ${say(r.e)} fps.`, `<button class="btn" data-a="tryit" data-id="${g.id}" data-set="${esc(JSON.stringify(r.o))}">Try it</button>`);
  const want = [r.ram && `${r.ram} GB of memory`, r.gpu && `a card like the ${r.gpu}`, r.cpu && `a processor like the ${r.cpu}`].filter(Boolean); if (!want.length) return '';
  return row('sliders', 'No setting is enough', `It would take ${want.length > 1 ? want.slice(0, -1).join(', ') + ' and ' + want.at(-1) : want[0]}.`, r.gpu || r.cpu || r.ram ? `<button class="btn" data-a="tryit" data-id="${g.id}" data-parts="${esc(JSON.stringify({ ...(r.gpu ? { g: r.gpu } : {}), ...(r.cpu ? { c: r.cpu } : {}), ...(r.ram ? { r: String(RAMS.find(x => x >= r.ram) || 64) } : {}) }))}">Try it</button>` : '', ' no');
}
/* the same game on the other screens of this PC, and on the PCs that were kept */
function places(g) {
  const m = pc(), l = [...(m.scrs || []).filter(x => x + '' != m.scr + '').map(s => ['scr', 'Your other screen', `${s[0]} × ${s[1]}`, { s: s.join('x') }]), ...rigs().map(r => ['gpu', r.n, [short(r.g || m.gpu[0]), r.s && r.s.split('x').slice(0, 2).join(' × ')].filter(Boolean).join(', '), { ...bits(r), id: r.id }])].map(x => [...x, fit(g, tried(x[3]))]).filter(x => x[4]);
  return l.length ? `<div class="plcs"><h3>Somewhere else</h3>${l.map(([i, n, p, t, f]) => `<button class="plc f-${f.v}" data-a="tryit" data-id="${g.id}" data-parts="${esc(JSON.stringify(t))}"${f.v == 'no' || f.light ? '' : ` data-set="${esc(JSON.stringify({ q: PRE[f.set], h: +f.res.split(' × ')[1] }))}"`}><span class="med">${ic(i)}</span><span><strong dir="auto">${esc(n)}</strong><small>${esc(p)}${f.v == 'no' || f.light ? '' : `: ${f.set} at ${f.res.split(' × ')[1]}p, ${f.fps} fps`}</small></span><em>${ic(FIT[f.v][1])}${FIT[f.v][0]}</em></button>`).join('')}</div>` : '';
}

/* ---------- what helps most, with its number ---------- */
function tips(q, m, o, e) {
  const k = can(m.gpu[0]), out = [], hz = m.scr[2], put = (i, h, p, to) => out.push({ i, h, p, to }), next = x => guess(q, m, { ...o, ...x }).mid;
  if (e.ram) put('ram', `It needs ${Math.ceil(q[4])} GB of memory`, 'No setting makes up for that. Memory is usually the cheapest part to add.');
  if (e.tight && e.mid < Math.min(hz, 120)) put('cpu', 'The processor is the limit here', `Lower quality and ${k.up} change little. Turn down crowds, traffic, shadows and how far you see.`);
  else {
    if (o.up == 'off' && e.mid < hz) put('star4', `Turn on ${k.up}, Quality`, `${cap(more(next({ up: 'q' }), e.mid))}. The game draws fewer pixels and rebuilds the rest, and it is hard to see.`, { up: 'q' });
    if (o.q == 'ultra' && e.mid < hz) put('sliders', 'Go from Ultra to High', `${cap(more(next({ q: 'high' }), e.mid))}. Most people do not see the difference while playing.`, { q: 'high' });
    if (o.rt && k.rt && e.mid < 60) put('eye', 'Turn ray tracing off', `${cap(more(next({ rt: 0 }), e.mid))}. Light and reflections get simpler.`, { rt: 0 });
    if (o.q == 'high' && e.mid < 50 && out.length < 2) put('sliders', 'Go from High to Medium', `${cap(more(next({ q: 'mid' }), e.mid))}.`, { q: 'mid' });
  }
  if (o.fg && k.fg && e.base < 50) put('flag', 'Frame generation wants 50 fps first', `Without it this is about ${r5(e.base)}. The number goes up, but the controls still feel slow.`);
  else if (!o.fg && k.fg && e.base >= 50 && e.mid < hz * .85) put('play', 'Try frame generation', `${cap(more(next({ fg: 1 }), e.mid))} on the counter. The picture moves smoother, the controls feel the same.`, { fg: 1 });
  if (!e.tight && o.h && o.h < m.scr[1] && e.mid > 80) put('scr', 'Try the full size of the screen', `${cap(more(next({ h: 0 }), e.mid))}, and a sharper picture.`, { h: 0 });
  if (e.lo > hz) put('scr', `Your screen stops at ${hz} a second`, o.q != 'ultra' ? 'There is room for Ultra.' : k.rt && !o.rt ? 'There is room for ray tracing.' : 'You can cap the game there. The PC stays cooler and quieter.', o.q != 'ultra' ? { q: 'ultra' } : k.rt && !o.rt ? { rt: 1 } : null);
  if (!e.ram && q[5] && m.ram < q[5]) put('ram', `Steam recommends ${q[5]} GB of memory`, 'It runs with less, and may stop for a moment when a new place loads.');
  return out.slice(0, 3);
}
const cap = t => t[0].toUpperCase() + t.slice(1);

/* one game */
function one(g) {
  const q = needOf(g), m = tried(), k = can(m.gpu[0]), o = { ...set, fg: set.fg && k.fg ? 1 : 0, rt: set.rt && k.rt ? 1 : 0 }, e = guess(q, m, o), me = pc(), was = guess(q, me, m.own ? { ...D0, q: o.q, h: o.h } : { ...o, fg: o.fg && can(me.gpu[0]).fg ? 1 : 0, rt: o.rt && can(me.gpu[0]).rt ? 1 : 0 }), knows = me.gpu[1] && me.cpu[1], v = level(e), top = Math.max(e.hi, knows ? was.hi : 0, 72), hz = m.scr[2], tl = tips(q, m, o, e);
  const same = m.own && o.up == 'off' && !o.fg && !o.rt, bar = (n, x, on) => `<div class="wfb${on ? ' on' : ''}"><span dir="auto">${esc(n)}</span><i><i style="left:${x.lo / top * 100}%;width:${Math.max(2, (x.hi - x.lo) / top * 100)}%"></i>${[60].map(z => z < top ? `<u style="left:${z / top * 100}%"></u>` : '').join('')}</i><b>${say(x)}</b></div>`;
  const line = (n, p, c) => `<div class="wfo"><div><strong>${n}</strong><small>${p}</small></div>${c}</div>`, hs = [m.scr[1], 1440, 1080, 720].filter((x, i, a) => x <= a[0] && a.indexOf(x) == i).slice(0, 3), res = o.up == 'off' ? '' : size(m, o).map(x => Math.round(x * SIDE[o.up] / 2) * 2).join(' × ');
  return `<div class="wfh">${cover(g)}<div><h2 dir="auto">${esc(g.t)}</h2><p class="dim">Change a part or a setting and see what it does.</p></div></div>${shelf()}
 <div class="wf"><div class="wfl">${parts()}
 <div class="wfos">${line('Quality', 'The preset in the game', seg('tryq', QUAL, o.q, 'Quality', ' type="button"'))}${hs.length > 1 ? line('Resolution', size(m, o).join(' × '), seg('tryh', Object.fromEntries(hs.map((x, i) => [i ? x + 'p' : 'full', i ? x + 'p' : 'Full screen size'])), o.h && o.h < m.scr[1] ? o.h + 'p' : 'full', 'Resolution', ' type="button"')) : ''}${line(k.up, o.up == 'off' ? 'Draws fewer pixels and rebuilds the picture' : `Draws ${res}, then fills the screen`, seg('tryup', UPS, o.up, k.up, ' type="button"'))}${line('Frame generation', k.fg ? `Adds a made frame between two real ones` : 'This card cannot do it', tsw('fg', o.fg, 'Frame generation', !k.fg))}${line('Ray tracing', k.rt ? 'Real light and reflections, at a price' : 'This card cannot do it', tsw('rt', o.rt, 'Ray tracing', !k.rt))}</div></div>
 <div class="wfr f-${v}" aria-live="polite"><p class="kick">${m.own ? 'On your PC' : T().id ? `On <span dir="auto">${esc(rigOf(T().id)?.n || 'this other PC')}</span>` : 'On this other PC'}</p><p class="wfn"><b>${say(e)}</b><span>fps</span></p><p class="wfv"><span class="fi">${ic(FIT[v][1])}</span><strong>${e.ram ? 'Not enough memory' : WORD[v]}</strong></p>
 <div class="wfbs">${knows && !same ? bar(m.own ? `${QUAL[o.q]}, nothing else on` : 'Your PC, same settings', was) : ''}${bar(same ? 'Now' : m.own ? 'With your changes' : short(m.gpu[0]), e, 1)}<p class="dim sm2">The line is 60 fps${knows && !same ? `. ${cap(more(e.mid, was.mid)).replace(/(more|less)$/, `$1 than ${m.own ? 'without them' : 'your PC'}`)}` : ''}.</p></div>
 ${tl.length ? `<ul class="wft">${tl.map(x => `<li data-key="${esc(x.h)}"><span class="med">${ic(x.i)}</span><div><strong>${x.h}</strong><small>${x.p}</small></div>${x.to ? `<button type="button" class="btn" data-a="tryset" data-id="${esc(JSON.stringify(x.to))}">Try it</button>` : ''}</li>`).join('')}</ul>` : ''}</div></div>
 <p class="dim sm2">An estimate from Steam's requirements, not a test, and games differ a lot. ${k.up}, frame generation and ray tracing work only in games that have them.</p>`;
}
const tsw = (id, on, l, off) => sw('trysw', on, l, id).replace('<button ', `<button type="button"${off ? ' disabled' : ''} `);

/* the whole library */
const ORDER = ['no', 'low', 'good', 'great'];
function library() {
  const m = tried(), l = S().games.filter(g => g.stat != 'archived' && !g.tool).map(g => [g, fit(g), fit(g, m)]).filter(x => x[1] && x[2]), n = (i, v) => l.filter(x => x[i].v == v).length, moved = l.filter(x => x[1].v != x[2].v).sort((a, b) => ORDER.indexOf(b[2].v) - ORDER.indexOf(b[1].v) - ORDER.indexOf(a[2].v) + ORDER.indexOf(a[1].v)), up = moved.filter(x => ORDER.indexOf(x[2].v) > ORDER.indexOf(x[1].v)).length, down = moved.length - up;
  return `<div class="wfh"><div><h2>Try another PC</h2><p class="dim">Thinking of a new card or a new screen? See what your library would do with it.</p></div></div>${shelf()}${parts()}
 <div class="fsum" aria-live="polite">${Object.entries(FIT).map(([v, [t, i]]) => { const a = n(1, v), b = n(2, v); return `<div class="f-${v}"><span class="fi">${ic(i)}</span><b>${b}</b><span>${t}</span><small class="dim">${m.own ? '&nbsp;' : a == b ? 'Same as now' : `${a} now`}</small></div>` }).join('')}</div>
 ${m.own ? `<p class="sub">This is your PC now. Choose a part above.</p>` : `<p class="sub">${moved.length ? [up && `${games(up)} would run better`, down && `${games(down)} would run worse`].filter(Boolean).join(', ') + '.' : 'Nothing in your library would change.'}</p>${moved.length ? `<div class="wfm">${moved.slice(0, 40).map(([g, a, b]) => `<button type="button" class="it" data-a="tryit" data-id="${g.id}">${cover(g)}<span><strong dir="auto">${esc(g.t)}</strong><small class="dim">${FIT[a.v][0]} now</small></span><em class="f-${b.v}">${ic(FIT[b.v][1])}${FIT[b.v][0]}</em></button>`).join('')}</div>` : ''}`}
 <p class="dim sm2">An estimate from Steam's requirements, not a test.</p>`;
}

const again = () => { const a = X.dk?.[0] == 'tryit' && X.dk[1]; if (a) X.open('tryit', a) };
return {
  D: { tryit: a => { const g = a.g && (X.any(a.g) || X.cat(a.g)); return g && needOf(g) ? one(g) : library() } },
  can: g => !!needOf(g), guess, can1: can, level, GPUS, CPUS,
  onChange(t) { const k = t.dataset.try; if (t.value) T()[k] = t.value; else delete T()[k]; const r = rigOf(T().id); if (r) { PARTS.forEach(k => delete r[k]); Object.assign(r, bits(T())) } X.save(); again() },
  rename(t) { const r = rigOf(t.dataset.rig), n = t.value.trim(); if (r && n) r.n = n; X.save(); again() },
  rescue, help, places,
  A: {
    tryit(d) { if (X.dk?.[0] != 'tryit' || !X.dlg.open) { const g = d.id && (X.any(d.id) || X.cat(d.id)), f = g && fit(g); set = { ...D0, q: f && !f.light && PRE[f.set] || 'high', h: f && !f.light ? +f.res.split(' × ')[1] : 0 } } if (d.set) { S().ui.tryPc = {}; Object.assign(set, JSON.parse(d.set)) } if (d.parts) { S().ui.tryPc = JSON.parse(d.parts); if (!d.set) set.h = 0; X.save() } X.open('tryit', { g: d.id || '' }) },
    tryq(d) { set.q = d.id; again() }, tryh(d) { set.h = parseInt(d.id) || 0; again() }, tryup(d) { set.up = d.id; again() }, trysw(d) { set[d.id] = set[d.id] ? 0 : 1; again() },
    tryset(d) { Object.assign(set, JSON.parse(d.id)); again() }, tryown() { S().ui.tryPc = {}; X.save(); again() },
    tryrig(d) { const r = rigOf(d.id); if (r) S().ui.tryPc = { ...bits(r), id: r.id }; X.save(); again() },
    trykeep() { const t = T(), r = { id: 'p' + Date.now().toString(36), n: nameIt(t), ...bits(t) }; rigs().push(r); t.id = r.id; X.save(); again(); document.getElementById('rign')?.select() },
    trydrop() { S().ui.rigs = rigs().filter(r => r.id != T().id); S().ui.tryPc = {}; X.save(); again() },
  },
};
};
if (typeof module != 'undefined') module.exports = WHATIF;
