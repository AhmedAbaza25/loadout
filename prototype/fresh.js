/* What is around the app itself: the bar that says an update is here, what is new after it, a word to the maker, and moving to a new PC.
   Load before app.js, which calls FRESH once with the parts it shares. */
const FRESH = X => {
const { esc, ic, seg, mark, SRC, cover, games, stone, open, save, render, go, still, up, dlg, toast, byLast, agoText } = X, S = () => X.S, $ = s => document.querySelector(s);
const LOGO1 = 'M55.32 71.96A4.51 4.51 0 0 0 52.76 71.17L28.64 71.17A17.65 17.65 0 0 1 10.99 53.52L10.99 30.01A17.65 17.65 0 0 1 28.64 12.36L35.97 12.36A2.71 2.71 0 0 1 38.5 14.1L43.02 25.93A4.51 4.51 0 0 0 44.68 28.04L45.02 28.15L44.47 29.74L44.13 29.63A2.72 2.72 0 0 0 42.59 29.15L32.41 29.15A4.96 4.96 0 0 0 27.46 34.1L27.46 50.77A4.96 4.96 0 0 0 32.41 55.73L46.65 55.73A4.51 4.51 0 0 1 50.87 58.63L54.87 69.1A2.72 2.72 0 0 0 55.87 70.37Z', LOGO2 = 'M44.68 28.04A4.51 4.51 0 0 0 47.24 28.83L71.36 28.83A17.65 17.65 0 0 1 89.01 46.48L89.01 69.99A17.65 17.65 0 0 1 71.36 87.64L64.03 87.64A2.71 2.71 0 0 1 61.5 85.9L56.98 74.07A4.51 4.51 0 0 0 55.32 71.96L54.98 71.85L55.53 70.26L55.87 70.37A2.72 2.72 0 0 0 57.41 70.85L67.59 70.85A4.96 4.96 0 0 0 72.54 65.9L72.54 49.23A4.96 4.96 0 0 0 67.59 44.27L53.35 44.27A4.51 4.51 0 0 1 49.13 41.37L45.13 30.9A2.72 2.72 0 0 0 44.13 29.63Z';
const lg = c => `<svg class="${c}" viewBox="0 0 100 100" aria-hidden="true"><path class="p1" d="${LOGO1}"/><path class="p2" d="${LOGO2}"/></svg>`;

/* ---------- the bar under the header ---------- */
/* It is there when an update waits for the owner: to be downloaded, on its way, or ready. "Later" puts it away until tomorrow, and a small button stays in the header */
let away = '';
const DAYK = () => new Date().toDateString(), later = () => (S().told?.upb || away) == up.v + DAYK();
const barOn = v => /^(new|get|ready)$/.test(up.st) && v != 'updates' && !later() && !(up.st == 'get' && S().ui.upd == 'auto') && !(up.st == 'new' && S().ui.upd == 'auto');
function bar(v) {
  const e = $('#upb'), on = barOn(v), b = $('#up'); document.documentElement.toggleAttribute('data-upb', on); e.hidden = !on;
  b.hidden = up.st != 'ready' || v == 'updates' || on; b.title = `Version ${up.v} is ready`;
  if (!on) return void (e.innerHTML = '');
  const play = !!X.playing, st = up.st + play, t = { new: `Requeue ${esc(up.v)} is out`, get: `Getting Requeue ${esc(up.v)}`, ready: `Requeue ${esc(up.v)} is ready` }[up.st];
  if (e.dataset.st != st || !e.children.length) {
    e.dataset.st = st;
    e.innerHTML = `<i class="upf"></i>${lg('upl')}<strong>${t}</strong><span class="ups">${{ new: 'A quick download', get: '<b></b>', ready: play ? 'It waits until you finish playing' : 'It takes a few seconds' }[up.st]}</span><span class="upx"><button class="upn" data-go="updates">See what is new</button>${up.st == 'new' ? `<button class="upg" data-a="upget">Download</button>` : up.st == 'ready' ? `<button class="upg" data-a="upnow"${play ? ' disabled' : ''}>Update now</button>` : ''}<button class="upc" data-a="uplater" aria-label="Later" title="Later">${ic('x')}</button></span>`;
  }
  const p = up.st == 'get' ? up.part || 0 : 0; e.style.setProperty('--v', p); const n = e.querySelector('.ups b'); if (n) n.textContent = Math.round(p * 100) + '%';
}

/* ---------- what is new, after an update ---------- */
/* One entry for each version that is worth showing: [icon, title, text, page, button, picture]. The pictures are drawn, or use the owner's own covers */
const some = n => { const l = [...S().games].filter(g => !g.tool).sort(byLast); return Array.from({ length: n }, (_, i) => l.length ? l[i % l.length] : { id: 'x' + i, t: '', art: 'peak', pal: 'dusk', tags: [], inst: 'installed', src: 'local' }) };
const NEWIN = {
  '0.3.18': [
    ['play', 'Loadout is now Requeue', 'A new name and a new logo for the same app. Your library, sign-ins and settings are as you left them, and updates come the same way.', 'home', 'Go to Home', () => `<div class="nrq">${document.querySelector('.brand svg').outerHTML}</div>`],
    ['star4', 'What kind of player were you?', 'Your year now ends in a card: five kinds of players, and a rare sixth. Turn yours over once, and it stays on your profile to stand beside next year.', 'profile', 'See my cards', () => `<div class="ntc">${['Explorer', 'Challenger', 'Wildcard', 'Storyteller', 'Strategist'].map((n, i) => `<i style="--i:${i}">${X.CRD.art(n)}</i>`).join('')}</div>`],
    ['gift', 'Free games from every store', 'Steam, GOG, Epic, Ubisoft, itch.io and more, each with the day it ends. When one is worth having, Requeue tells you.', 'free', 'See what is free', () => `<div class="nfg"><span class="nfx">${P0('gift')}</span>${['steam', 'epic', 'gog', 'ubisoft', 'itch', 'xbox'].map((k, i) => `<i style="--i:${i}">${mark(k)}</i>`).join('')}</div>`],
    ['scr', 'Take it to a new PC', 'Save your whole library in one file: ratings, notes, hours, collections and your settings. Open it on the other PC and everything is back.', 'data', 'Save my library', () => `<div class="nmv"><span class="npc">${some(4).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</span><span class="nfl">${lg('')}</span><span class="npc to">${some(4).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</span></div>`],
    ['tv', 'TV mode', 'Your games as boxes on a shelf, over the whole screen. Put the disc in, and go in through an old TV. An Xbox or a PlayStation controller works there, and in the normal window too.', 'tv', 'Open its page', () => `<div class="ntv">${X.tvpv()}</div>`],
    ['clock', 'Back into your games', 'Give a game you never opened one hour, then decide. And when you return to one after weeks, Requeue shows where you stopped.', 'home', 'Go to Home', () => `<div class="fhp nhr">${(g => g ? cover(g) : '')(some(1)[0])}<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="56" pathLength="60"/></svg></div>`],
    ['folder', 'Two PCs, one library', 'Ratings, notes, progress and hours stay the same on your desktop and your laptop, through a folder you own.', 'twin', 'Set it up', () => `<div class="nmv"><span class="npc">${some(4).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</span><span class="nfx ntw">${ic('folder')}</span><span class="npc">${some(4).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</span></div>`],
    ['star4', 'A shelf for what you finished', 'Every game you completed, with a picture, your stars and one line from you. It is on your profile, under Finished.', 'profile', 'Open my profile', () => `<div class="nsh">${some(5).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</div>`],
    ['chat', 'Tell us what you think', 'Something broke, or you have an idea? The new button at the top takes a minute, and nothing is sent that you do not see first.', 'feedback', 'Send feedback', () => `<div class="nch"><span style="--i:0">Can it do this too?</span><span class="me" style="--i:3">Good idea</span><span style="--i:6">${ic('heartf')}</span></div>`],
    ['scan', 'Updates you can see', 'When a new version is here, a slim bar in your colour says so. One press, and Requeue comes back with what changed.', 'updates', 'Update settings', () => `<div class="nub"><span class="nbar">${lg('')}<b>Requeue is ready</b><em>Update now</em></span>${some(5).map((g, i) => `<i style="--i:${i}">${cover(g)}</i>`).join('')}</div>`],
  ],
};
const P0 = k => k == 'gift' ? '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 28h44M14 28v22a5 5 0 0 0 5 5h26a5 5 0 0 0 5-5V28M9 19h46a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM32 19v36M32 19C26 5 13 9 18 16c2.500 3 9 3 14 3zM32 19C38 5 51 9 46 16c-2.500 3-9 3-14 3z"/></svg>' : ic(k);
const num = v => String(v || 0).split('.').reduce((a, x) => a * 1000 + (+x || 0), 0);
/* everything since the version that was here before, the newest first. An update that skips versions shows them all */
const since = (now, was) => Object.keys(NEWIN).filter(v => num(v) <= num(now) && num(v) > num(was)).sort((a, b) => num(b) - num(a));
let at = 0, slides = [], ver = '';
function news(was, now = up.now) { const l = since(now, was); if (!l.length) return false; ver = now; slides = l.flatMap(v => NEWIN[v]).filter(x => x[3] != 'feedback' || canSay()).slice(0, 10); at = 0; open('fresh'); return true }
const hasNews = () => since(up.now, 0).length > 0;
const cover0 = () => `<div class="nw0">${lg('nwl')}<h1 id="nwh">What is new</h1><p>Requeue ${esc(ver)} is in. Here is what it brings.</p><div class="nwc">${slides.map(([i, n], k) => `<button type="button" data-a="nwgo" data-id="${k + 1}" style="--i:${k}"><span class="med">${ic(i)}</span>${n}</button>`).join('')}</div><button type="button" class="btn hot nwb" data-a="nwgo" data-id="1" autofocus>Show me</button></div>`;
const slide = () => {
  const [, h, p, to, act, art] = slides[at - 1], end = at == slides.length;
  return `<div class="nw1" data-key="n${at}"><div class="nwa" aria-hidden="true">${art()}</div><div class="nwt"><h1 id="nwh">${h}</h1><p>${p}</p><div class="row"><button type="button" class="btn flat" data-a="nwto" data-id="${to}">${act}</button><div class="nwd" role="img" aria-label="${at} of ${slides.length}">${slides.map((_, i) => `<i class="${i + 1 == at ? 'on' : i + 1 < at ? 'was' : ''}"></i>`).join('')}</div>${end ? '<button type="button" class="btn hot" data-a="close">Open Requeue</button>' : `<button type="button" class="btn hot" data-a="nwgo" data-id="${at + 1}">Next</button>`}</div></div></div>`;
};
const fresh = () => `<div class="newp" aria-labelledby="nwh">${at ? slide() : cover0()}<button type="button" class="btn sq flat tox" data-a="close" aria-label="Close">${ic('x')}</button></div>`;

/* ---------- a word to the maker ---------- */
/* It goes to a form that only the owner of Requeue reads, without an account. The person sees every word of it before it is sent */
const KIND = { bug: ['Something is wrong', 'What happened, and what did you expect?'], idea: ['An idea', 'What would you like Requeue to do?'], word: ['Just a word', 'What do you like, or not like?'] };
let fb = { k: 'idea', t: '', c: '', pc: 1, busy: 0, err: '' };
const canSay = () => !HOST || HOST.canSay();
const facts = () => `Requeue ${up.now}, ${HOST ? { windows: 'Windows', linux: 'Linux' }[HOST.os()] || 'PC' : 'the preview on the web'}, window ${innerWidth} by ${innerHeight}`;
const words = () => [`${KIND[fb.k][0]}`, fb.t.trim(), fb.pc ? facts() : '', fb.c.trim()].filter(Boolean).join('\n\n');
const feedback = () => `<div><h2>What should we know?</h2><p class="dim">It goes straight to the person who makes Requeue, and nobody else reads it.</p></div>${seg('fbk', Object.fromEntries(Object.entries(KIND).map(([k, [n]]) => [k, n])), fb.k, 'What it is about', ' type="button"')}
 <textarea id="fbt" dir="auto" rows="6" maxlength="4000" aria-label="Your message" placeholder="${KIND[fb.k][1]}">${esc(fb.t)}</textarea>
 <label class="fld">Email or Discord, if you want an answer<input id="fbe" dir="auto" maxlength="120" placeholder="You can leave this empty" value="${esc(fb.c)}"></label>
 <label class="fbc"><input type="checkbox" id="fbp"${fb.pc ? ' checked' : ''}><span>Add this line, it helps to find a problem<small>${esc(facts())}</small></span></label>
 ${fb.err ? `<p class="fbx" role="alert">${esc(fb.err)}</p>` : ''}<div class="row fbr"><p class="dim sm2">Only what you see here is sent.</p><button type="button" class="btn flat" data-a="${fb.err ? 'fbcopy' : 'close'}">${fb.err ? 'Copy the text' : 'Cancel'}</button><button type="button" class="btn hot" data-a="fbgo"${fb.busy ? ' disabled' : ''}>${fb.busy ? 'Sending' : fb.err ? 'Try again' : 'Send'}</button></div>`;
const ready = () => { if (fb.t.trim().length > 3) return 1; const e = $('#fbt'); e.setAttribute('aria-invalid', 'true'); e.focus(); toast('Write a few words first') };
dlg.addEventListener('input', e => { if (e.target.id == 'fbt') { fb.t = e.target.value; e.target.removeAttribute('aria-invalid') } if (e.target.id == 'fbe') fb.c = e.target.value; if (e.target.id == 'fbp') fb.pc = e.target.checked ? 1 : 0 });

/* ---------- moving to a new PC ---------- */
/* One file with everything the owner made or that was counted here. Passwords, sign-ins and keys are not in the library, so they are not in it either */
const pack = extra => { const s = JSON.parse(JSON.stringify(S())); for (const k of ['steamIn', 'steamLate', 'in']) delete s.told?.[k]; delete s.twin; return { loadout: 'library', format: 1, version: up.now, at: Date.now(), state: s, ...extra } };
/* what a chosen file holds. Anything that is not a library of Requeue's says so, and nothing changes */
function unpack(text) {
  let f; try { f = JSON.parse(text) } catch { throw 'This is not a library file from Requeue' }
  if (f?.loadout != 'library' && f?.v == 1 && Array.isArray(f.games)) f = { loadout: 'library', format: 1, version: '', at: 0, state: f };
  const s = f?.state; if (f?.loadout != 'library' || s?.v !== 1 || !Array.isArray(s.games) || typeof s.ui != 'object' || !s.ui) throw 'This is not a library file from Requeue';
  if (f.format > 1) throw 'This file is from a newer Requeue. Update this one first';
  for (const k of ['cols', 'drives', 'wish', 'claimed', 'folders', 'past', 'before', 'stones']) if (s[k] != null && !Array.isArray(s[k])) throw 'This library file is damaged';
  if (s.games.some(g => !g || typeof g.id != 'string' || !/^[\w.-]+$/.test(g.id) || typeof g.t != 'string' || !Array.isArray(g.tags) || !Array.isArray(g.cols))) throw 'This library file is damaged';
  const n = (o, ...k) => { for (const x of k) if (o[x] != null) o[x] = +o[x] || 0 }; for (const g of s.games) { n(g, 'hrs', 'got', 'tot', 'pct', 'rate', 'last', 'size', 'year', 'added'); g.also = Array.isArray(g.also) ? g.also : []; if (!g.also.length) delete g.also }
  return f;
}
/* on another PC a drive that was inside the old one never comes back. An external drive keeps its place, and works as soon as it is connected */
function settle(s, here) {
  const gone = new Set((s.drives || []).filter(d => !d.ext && !here.some(x => x.id == d.id)).map(d => d.id));
  for (const g of s.games) for (const c of [g, ...(g.also || [])]) if (gone.has(c.drive) || c.inst == 'installed' && !c.drive && c.src != 'local') { if (c.src == 'local') { c.lost = 1; c.drive = '' } else Object.assign(c, { inst: 'none', path: '', size: 0, drive: '' }) }
  s.drives = (s.drives || []).filter(d => !gone.has(d.id)); s.folders = (s.folders || []).filter(f => !gone.has(f.drive));
  s.told = { ...s.told }; for (const k of ['steamIn', 'steamLate', 'in', 'pn']) delete s.told[k]; s.hi = 1; delete s.twin; return s;
}
let got = null;
const NOTES = f => { const s = f.state, h = Math.round(s.games.reduce((a, g) => a + (g.hrs || 0), 0)), n = s.games.filter(g => g.notes || g.rate).length, b = (s.before || []).length, c = s.cols?.length || 0; return [[s.games.length.toLocaleString(), s.games.length == 1 ? 'game' : 'games'], [h.toLocaleString(), 'hours'], n && [n, 'with a rating or notes'], b && [b, 'played before'], c && [c, c == 1 ? 'collection' : 'collections']].filter(Boolean).slice(0, 4) };
const moved = () => { const s = got.state, had = S().games.length, l = [...s.games].sort(byLast).slice(0, 5); return `<div class="mvo"><div class="tfan" aria-hidden="true">${l.slice(0, 3).map((g, i) => `<span style="--i:${i}">${cover(g)}</span>`).join('')}</div><h2>Bring this library here?</h2><p class="dim">${got.at ? `Saved ${agoText(got.at)}` : 'Copied from Requeue'}${got.version ? `, from version ${esc(got.version)}` : ''}</p><dl class="mvn">${NOTES(got).map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')}</dl>${had ? `<p class="mvw">It takes the place of the ${games(had)} in Requeue now. A copy of those is kept first.</p>` : ''}<p class="dim sm2">Your launchers are read again on this PC. Sign in to the stores again, because passwords and sign-ins are never in the file.</p><div class="row"><button type="button" class="btn flat" data-a="${X.fromStart ? 'mvstart' : 'close'}">Cancel</button><button type="button" class="btn hot" data-a="mvyes">Bring it here</button></div></div>` };
const moveRow = () => `<div class="conn st mvr"><span class="mt">${ic('scr')}</span><div><h3>Move to a new PC</h3><p class="dim">Everything in one file: games, ratings, notes, hours, collections and settings. Your saves and the games themselves are not in it.</p></div><div class="row"><button class="btn" data-a="mvin">Open a file</button><button class="btn hot" data-a="mvout">${ic('down')}Save the file</button></div></div>`;
const name = () => `Requeue library ${new Date().toISOString().slice(0, 10)}.json`;
function took(text) { try { got = unpack(text); open('moved') } catch (e) { toast(String(e)) } }

const A = {
  uplater() { away = up.v + DAYK(); if (S().told) S().told.upb = away; save(); render(1) },
  whatsnew() { if (!news(0)) go('updates') }, nwgo(d) { at = Math.max(0, Math.min(slides.length, +d.id)); open('fresh') }, nwto(d) { dlg.close(); d.id == 'feedback' ? A.feedback() : go(d.id) },
  feedback() { open('feedback') }, fbk(d) { fb.k = d.id; open('feedback') },
  fbcopy() { if (ready()) navigator.clipboard.writeText(words()).then(() => toast('Copied'), () => toast('Copying was blocked')) },
  async fbgo() {
    if (!ready() || fb.busy) return; fb.busy = 1; fb.err = ''; open('feedback');
    try { await (HOST ? HOST.say({ kind: KIND[fb.k][0], text: fb.t.trim(), info: fb.pc ? facts() : '', who: fb.c.trim() }) : new Promise(r => setTimeout(r, 700))); fb = { ...fb, t: '', busy: 0 }; if (X.dk?.[0] == 'feedback') dlg.close(); toast(HOST ? 'Sent. Thank you' : 'In the app, this sends it. Thank you') }
    catch (e) { fb.busy = 0; fb.err = navigator.onLine ? 'It could not be sent. Your words are still here.' : 'You are offline. Your words are still here.'; if (X.dk?.[0] == 'feedback') open('feedback') }
  },
  async mvout() {
    if (HOST) { try { const to = await HOST.moveOut(name(), pack({ past: HOST.past() })); if (to) toast(`Saved. Take this file to the other PC: ${to.split(/[\\/]/).pop()}`) } catch (e) { toast(String(e)) } return }
    const u = URL.createObjectURL(new Blob([JSON.stringify(pack())], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name(); a.click(); setTimeout(() => URL.revokeObjectURL(u), 2e4); toast('In the app, you choose where to keep this file');
  },
  async mvin() {
    X.fromStart = X.dk?.[0] == 'start';
    if (HOST) { try { const t = await HOST.moveIn(); if (t) took(t) } catch (e) { toast(String(e)) } return }
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { const f = i.files[0]; if (f) f.size > 2e8 ? toast('This file is too large') : took(await f.text()) }; i.click();
  },
  mvstart() { got = null; open('start', { n: 0 }) },
  async mvyes() {
    if (!got) return; const f = got; got = null; const s = settle(f.state, HOST ? HOST.drivesNow() : S().drives); s.told.ver = s.told.now = up.now; dlg.close();
    if (HOST) return HOST.moveHere(s, f.past).catch(e => toast(String(e)));
    X.S = s; X.samples(); save(); X.tintAll(); go('home'); render(); toast(`${games(s.games.length)} moved here`);
  },
};
return { canSay, took, D: { fresh, feedback, moved }, A, bar, news, hasNews, moveRow, pack, settle, unpack, since, keys(e) { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k && X.dk?.[0] == 'fresh') { e.preventDefault(); A.nwgo({ id: at + k }) } } };
};
