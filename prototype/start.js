/* The first run, and the tour of what Requeue does. The tour can be opened again from Settings, Updates.
   Load before app.js, which calls START once with the parts it shares. It gives back two dialogs (`start`, `tour`) and their actions. */
const START = X => {
const { esc, ic, seg, mark, SRC, GIVES, GAIN, LAUNCH, cover, games, hrsText, face, FACE, FSTYLE, accPick, backPick, sw, opts, CC, named, near, open, save, render, go, still, stone, STATE, MOODS } = X, dlg = X.dlg;
const S = () => X.S, LOGO1 = 'M55.32 71.96A4.51 4.51 0 0 0 52.76 71.17L28.64 71.17A17.65 17.65 0 0 1 10.99 53.52L10.99 30.01A17.65 17.65 0 0 1 28.64 12.36L35.97 12.36A2.71 2.71 0 0 1 38.5 14.1L43.02 25.93A4.51 4.51 0 0 0 44.68 28.04L45.02 28.15L44.47 29.74L44.13 29.63A2.72 2.72 0 0 0 42.59 29.15L32.41 29.15A4.96 4.96 0 0 0 27.46 34.1L27.46 50.77A4.96 4.96 0 0 0 32.41 55.73L46.65 55.73A4.51 4.51 0 0 1 50.87 58.63L54.87 69.1A2.72 2.72 0 0 0 55.87 70.37Z', LOGO2 = 'M44.68 28.04A4.51 4.51 0 0 0 47.24 28.83L71.36 28.83A17.65 17.65 0 0 1 89.01 46.48L89.01 69.99A17.65 17.65 0 0 1 71.36 87.64L64.03 87.64A2.71 2.71 0 0 1 61.5 85.9L56.98 74.07A4.51 4.51 0 0 0 55.32 71.96L54.98 71.85L55.53 70.26L55.87 70.37A2.72 2.72 0 0 0 57.41 70.85L67.59 70.85A4.96 4.96 0 0 0 72.54 65.9L72.54 49.23A4.96 4.96 0 0 0 67.59 44.27L53.35 44.27A4.51 4.51 0 0 1 49.13 41.37L45.13 30.9A2.72 2.72 0 0 0 44.13 29.63Z';
const SEEN = HOST ? HOST.here : ['steam', 'epic', 'xbox', 'ubisoft', 'ea'], LIST = HOST ? HOST.here : LAUNCH, STEPS = 6;
let hi = null;
const fresh = () => ({ pick: new Set(LIST.filter(k => SEEN.includes(k))), dirs: new Set, one: new Set, ok: new Set });
const foot = (l, r) => `<div class="hif"><div>${l}</div><div class="row">${r}</div></div>`, back = '<button type="button" class="btn flat" data-a="hiback">Back</button>';
const dots = n => `<div class="hid" role="img" aria-label="Step ${n + 1} of ${STEPS}">${Array.from({ length: STEPS }, (_, i) => `<i class="${i == n ? 'on' : i < n ? 'was' : ''}"></i>`).join('')}</div>`;

/* ---------- the steps ---------- */
const welcome = () => `<svg class="hlogo" viewBox="0 0 100 100" aria-hidden="true"><path class="p1" d="${LOGO1}"/><path class="p2" d="${LOGO2}"/></svg><h1>Welcome to Requeue</h1><p>All your games, in one place that remembers them.</p>
 <div class="hsc">${[
  [`<span class="sc1">${['steam', 'epic', 'xbox', 'gog', 'ubisoft', 'ea'].map((k, i) => `<i style="--i:${i}">${mark(k)}</i>`).join('')}<b><svg viewBox="0 0 100 100"><path d="${LOGO1}"/><path d="${LOGO2}"/></svg></b></span>`, 'One library', 'Launchers, folders and games you finished years ago'],
  ['<span class="sc2"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" pathLength="100" class="on"/></svg><b>1:24<small>hours</small></b></span>', 'Time that counts', 'Hours and achievements fill in as you play'],
  [`<span class="sc3">${stone('collector', 1)}</span>`, 'Stones to earn', 'What you finish turns into a gem you break open']
 ].map(([a, h, p]) => `<div><div class="hs0" aria-hidden="true">${a}</div><strong>${h}</strong><p>${p}</p></div>`).join('')}</div><p class="hpr">${ic('lock')}Everything stays on this PC. Setting up takes about a minute.</p>${foot('<button type="button" class="btn flat" data-a="mvin">Bring my library from another PC</button><button type="button" class="btn flat" data-a="hiall0">Skip the setup</button>', '<button type="button" class="btn hot" data-a="hinext" autofocus>Get started</button>')}`;
/* what a store gives once the owner signs in. The app opens the store's own page in a window over Requeue (`HOST.sign`); the preview acts it out */
const sim = { can: k => GAIN[k], on: k => hi.in?.has(k), busy: k => hi.sig == k, reading: () => 0, fail: () => '', any: () => hi.sig, line: k => hi.sig == k ? `Sign in on the ${SRC[k]} page that opened. It closes when you are in.` : '',
  go(k) { const h = hi; h.sig = k; open('start', { n: 1 }); setTimeout(() => { if (hi != h) return; h.sig = ''; (h.in ??= new Set).add(k); if (X.dk?.[0] == 'start') open('start', { n: X.dk[1].n }) }, still.matches ? 60 : 1700) } };
const SG = HOST?.sign || sim, asks = () => Object.keys(GAIN).filter(k => hi.ok.has(k) && SG.can(k));
const signs = () => {
  const l = asks(), done = l.filter(k => SG.on(k)).length;
  return `<h1>Want the rest of your games?</h1><p>What these launchers saved on this PC is in. Sign in to get what they keep online. The page is the store's own, and Requeue never sees your password.</p>
 <div class="sgn">${l.map(k => { const on = SG.on(k), b = SG.busy(k), f = SG.fail(k); return `<div data-key="s${k}" class="${on ? 'ok' : b ? 'run' : ''}"><span class="mt">${mark(k)}</span><div><strong>${SRC[k]}</strong><small${f && !b ? ' class="warn"' : ''}>${b ? SG.line(k) : SG.reading(k) ? 'Signed in. Reading your games' : on ? 'Signed in' : f ? esc(f) : GAIN[k]}</small></div>${b || SG.reading(k) ? '<i class="spin"></i>' : on ? `<i class="tk on">${ic('check')}</i>` : `<button type="button" class="btn" data-a="hisign" data-id="${k}"${SG.any() ? ' disabled' : ''}>${f ? 'Try again' : 'Sign in'}</button>`}</div>` }).join('')}</div>
 ${foot(back, `<button type="button" class="btn${done ? ' hot' : ''}" data-a="hinext"${SG.any() ? ' disabled' : ''}>${done ? 'Continue' : 'Not now'}</button>`)}`;
};
const launchers = () => {
  if (hi.more) return signs();
  const n = hi.pick.size, all = n == LIST.length, off = hi.run ? ' disabled' : '';
  return `<h1>Where are your games?</h1><p>${HOST ? LIST.length ? 'These launchers are on this PC. Requeue reads what they saved here, so there is no password to type.' : 'No launcher was found on this PC. You can still add your own games, and connect one later in Settings.' : 'The ones on this PC are already chosen. You can change this any time in Settings.'}</p>
 <div class="lns">${LIST.map(k => `<button type="button" class="lnc${hi.now == k ? ' run' : hi.ok.has(k) ? ' ok' : ''}" data-a="hi" data-id="${k}" aria-pressed="${hi.pick.has(k)}"${off}><span class="mt">${mark(k)}</span><strong>${SRC[k]}</strong><small>${GIVES[k]}</small><i class="tk">${hi.now == k ? '<i class="spin"></i>' : ic('check')}</i>${SEEN.includes(k) && !HOST ? '<em>On this PC</em>' : ''}</button>`).join('')}</div>
 ${foot(`${back}${LIST.length ? `<button type="button" class="btn flat" data-a="hiall"${off}>${all ? 'Clear all' : 'Select all'}</button>` : ''}`, LIST.length ? `<button type="button" class="btn" data-a="hiskip"${off}>Skip, I play local games</button><button type="button" class="btn hot" data-a="hinext"${n && !hi.run ? '' : ' disabled'}>${hi.run ? 'Connecting' : n > 1 ? `Connect ${n} launchers` : 'Connect'}</button>` : '<button type="button" class="btn hot" data-a="hiskip">Add my own games</button>')}`;
};
/* what a chosen folder holds, in the owner's words. A name that is not a sure match waits in Storage */
const inside = p => {
  const l = X.scanRows(p, '').filter(x => !x.odd), sure = l.filter(x => x.sure || x.here), set = sure.filter(x => x.inst == 'setup').length, g = sure.length - set, ask = l.length - sure.length;
  return { art: sure.map(x => x.here || x.k?.own || x.k?.g || x.k && { id: x.k.id, t: x.k.t }).filter(Boolean).slice(0, 4), t: [g ? games(g) : '', set ? `${set} setup file${set == 1 ? '' : 's'}` : '', ask ? `${ask} name${ask == 1 ? '' : 's'} to check later` : ''].filter(Boolean).join(', ') || 'Nothing that looks like a game' };
};
const folders = () => {
  const now = S().folders.map(f => f.path), l = [...new Set([...now, ...hi.dirs])], n = [...hi.dirs].filter(p => !now.includes(p)).length, one = [...hi.one].map(id => S().games.find(g => g.id == id)).filter(Boolean), any = l.length + one.length;
  const way = (a, i, h, p) => `<button type="button" class="hway" data-a="${a}"><span class="med">${ic(i)}</span><span><strong>${h}</strong><small>${p}</small></span></button>`;
  return `<h1>Any games outside your launchers?</h1><p>Games you installed yourself, or setup files you keep. Add one, add a whole folder, or do both.</p>
 ${any ? `<ul class="hdr" aria-label="What you added">${one.map(g => `<li data-key="g${g.id}"><span class="hdc">${cover(g)}</span><span><strong dir="auto">${esc(g.t)}</strong><small>${g.inst == 'setup' ? 'One setup file' : 'One game'}, in your library</small></span><i class="tk on">${ic('check')}</i></li>`).join('')}${l.map(p => { const r = inside(p), was = now.includes(p); return `<li data-key="${esc(p)}"><span class="hdc">${r.art.map(g => cover(g)).join('') || ic('folder')}</span><span><strong dir="auto">${esc(p)}</strong><small>${was ? 'Already in Requeue. ' : ''}${r.t}</small></span>${was ? `<i class="tk on">${ic('check')}</i>` : `<button type="button" class="btn sq flat" data-a="hidrop" data-id="${esc(p)}" aria-label="Do not add ${esc(p)}" title="Do not add">${ic('x')}</button>`}</li>` }).join('')}</ul>` : ''}
 <div class="hways${any ? ' more' : ''}">${way('hipick', 'folder', any ? 'Add a folder' : 'A folder of games', 'Requeue finds every game inside it')}${way('hione', 'file', any ? 'Add one game' : 'One game', HOST && HOST.os() != 'windows' ? 'Pick the file that starts it, or its setup file' : 'Pick its .exe, its shortcut or its setup file')}</div>
 ${foot(back, `<button type="button" class="btn${any ? ' hot' : ''}" data-a="hinext">${n ? `Add ${n == 1 ? 'this folder' : `${n} folders`}` : any ? 'Continue' : 'Skip, I have no local games'}</button>`)}`;
};
const look = () => { const m = S().me; return `<h1>Make it yours</h1><p>Your picture and the colour of the app.</p>${X.LK.board(backPick(), `<h3>App colour</h3>${accPick()}`)}${foot(back, '<button type="button" class="btn hot" data-a="hinext">Continue</button>')}` };
/* what a person would otherwise find out only by opening Settings */
const habits = () => {
  const s = S(), u = s.ui, row = (i, h, p, c) => `<div class="hop"><span class="med">${i[0] == '=' ? mark(i.slice(1)) : ic(i)}</span><div><strong>${h}</strong><small>${p}</small></div>${c}</div>`, t = (a, on, l, id) => sw(a, on, l, id).replace('<button ', '<button type="button" ');
  return `<h1>How should it work?</h1><p>These are the choices people look for later.</p><div class="hops">
 ${row('clock', 'Count play time', 'Also for games you open outside Requeue', t('watch', u.watch, 'Count play time'))}
 ${HOST ? row('scr', 'Start with the computer', 'Quietly, so no hour is missed', t('login', HOST.atLogin(), 'Start with the computer')) : row('scr', 'Start with the computer', 'In the app only. This is a preview', t('hinone', 0, 'Start with the computer'))}
 ${row('grid', 'A widget on the desktop', 'Your last games, one press away', t('won', u.w.on, 'Show the widget'))}
 ${row('cup', 'Achievement pop-ups', 'The moment you unlock one', t('pop', u.pop, 'Achievement pop-ups'))}
 ${row('=xbox', 'I have Game Pass', 'Adds its catalogue and your renewal date', t('hipass', s.conn.pass, 'Game Pass subscription'))}
 ${row('tag', 'Prices for', near(9.99) ? `$9.99 reads ${near(9.99)} too` : 'Prices show in dollars', `<select id="cc" aria-label="Country">${opts(Object.fromEntries(Object.keys(CC).map(c => [c, named('region', c.toUpperCase())]).sort((a, b) => a[1].localeCompare(b[1]))), u.cc)}</select>`)}
 </div>${foot(back, '<button type="button" class="btn hot" data-a="hinext">Continue</button>')}`;
};
const byLast = (a, b) => (b.last || 0) - (a.last || 0);
const ready = () => {
  const all = S().games, L = all.filter(g => g.src != 'local').length, w = [...all].sort(byLast).slice(0, 18);
  return `${w.length ? `<div class="wall" aria-hidden="true">${w.map((g, i) => `<span style="--i:${i}">${cover(g)}</span>`).join('')}</div>` : ''}<h1>${all.length ? `<b>${all.length}</b> game${all.length == 1 ? '' : 's'}, one place` : 'Requeue is ready'}</h1><p>${!all.length ? 'Your games appear here when you add one or connect a launcher.' : `${L == all.length ? 'All from your launchers' : L ? `${L} from your launchers and ${all.length - L} local` : 'All from your folders'}. New ones appear when you install them.`}</p>${HOST ? HOST.startNote() : '<p class="dim sm2">This preview always shows its sample library, whatever you chose.</p>'}${foot(back, `<button type="button" class="btn" data-a="tour">${ic('play')}Show me around</button><button type="button" class="btn hot" data-a="hinext">Open Requeue</button>`)}`;
};
const STEP = [welcome, launchers, folders, look, habits, ready];
const start = a => { hi ??= fresh(); return `<div class="hix st-${a.n}" data-step="${a.n}">${dots(a.n)}${STEP[a.n]()}</div>` };

/* ---------- the tour ---------- */
let at = 0, T = 0;
const some = n => { const l = [...S().games].sort(byLast); return Array.from({ length: n }, (_, i) => l.length ? l[i % l.length] : { id: 'x' + i, t: '', art: 'peak', pal: 'dusk', tags: [], inst: 'installed', src: 'local' }) };
const chip = (i, t, c = '') => `<span class="tcp ${c}">${ic(i)}${t}</span>`;
const TOUR = [
  ['lib', 'One library', 'Steam, Epic, your folders and old consoles stand together. A small mark on a cover says what it needs before you can play.', 'library', 'Open Library', () => `<div class="tcv">${some(6).map((g, i) => `<span style="--i:${i}">${cover(g)}${i % 2 ? `<span class="stm">${ic(STATE[i >> 1][0])}</span>` : ''}</span>`).join('')}</div><div class="tch">${STATE.map(([i, t, c]) => chip(i, t, c)).join('')}</div>`],
  ['clock', 'Time that counts itself', `Open a game from anywhere and Requeue starts counting. It also reads hours from saves${HOST && HOST.os() != 'windows' ? ' and from Steam' : ' and from what Windows kept'}, back to before you had it.`, 'playtime', 'Play time settings', () => `<div class="tnow">${cover(some(1)[0])}<div><small>Playing now</small><strong dir="auto">${esc(some(1)[0].t || 'Your game')}</strong><b class="ttk">1:24:08</b></div></div><div class="tbars">${[34, 60, 22, 80, 48, 100, 72].map((v, i) => `<i style="--v:${v}%;--i:${i}"><em>${'MTWTFSS'[i]}</em></i>`).join('')}</div>`],
  ['star4', 'What to play today', 'Say how you feel and how long you have. Requeue picks a game from your library, or one worth buying.', 'home', 'Open Home', () => `<div class="tmo">${MOODS.map(([n, i], k) => `<span class="${k == 1 ? 'on' : ''}">${ic(i)}${n}</span>`).join('')}</div><div class="tfan">${some(3).map((g, i) => `<span style="--i:${i}">${cover(g)}</span>`).join('')}</div>`],
  ['cup', 'Stones for what you finish', 'Achievements are read by name, for local games too. What you reach becomes a rock. Break it yourself to see the gem inside.', 'profile', 'Open Profile', () => `<div class="tst2">${[['collector', 0], ['century', 1], ['fullloadout', 1]].map(([k, on], i) => `<span style="--i:${i}">${stone(k, on || 'wait')}</span>`).join('')}</div>`],
  ['help', 'Never stay stuck', 'Every game has a Tips part. Ask what you are stuck on and read what other players answered, right there. Spoilers stay covered until you press them.', 'library', 'Open Library', () => `<div class="tcm"><div>${ic('find')}<span class="tty">second boss</span></div>${[['sword', 'How do I beat the second boss?'], ['where', 'Where is the key for the old gate?'], ['fork', 'Can I still go back after this?']].map(([i, t], k) => `<div style="--i:${k}" class="${k ? '' : 'on'}"><i class="skk">${ic(i)}</i><span>${t}</span></div>`).join('')}</div>`],
  ['tag', 'The right price', 'Every store side by side, the lowest price ever, and a word when a game is free or drops to what you want to pay.', 'discover', 'Open Discover', () => `<div class="tpr">${[['steam', 29.99, 0], ['epic', 14.99, 1], ['gog', 19.99, 0]].map(([k, p, b], i) => `<div class="${b ? 'on' : ''}" style="--i:${i}">${mark(k)}<span>${SRC[k]}</span>${b ? '<em>Lowest</em>' : ''}<strong>$${p}</strong></div>`).join('')}</div>`],
  ['book', 'Your story', 'Everything you ever played, year by year, with what it says about you. In December it becomes a year in games to share.', 'fill', 'Add what you played before', () => `<div class="tyr">${[2, 3, 5, 4, 6].map((n, i) => `<div style="--i:${i}"><span>${some(6).slice(0, n).map(g => cover(g)).join('')}</span><b>${new Date().getFullYear() - 4 + i}</b></div>`).join('')}</div>`],
  ['find', 'Find anything', 'Press Ctrl K anywhere. Games, pages and settings open from there, and so does any game that is not yours yet.', '', 'Try it', () => `<div class="tcm"><div>${ic('find')}<span class="tty">${esc((some(1)[0].t || 'Portal 2').slice(0, 5).toLowerCase())}</span><kbd>Ctrl</kbd><kbd>K</kbd></div>${some(3).map((g, i) => `<div style="--i:${i}" class="${i ? '' : 'on'}">${cover(g)}<span dir="auto">${esc(g.t || 'Your game')}</span>${i ? '' : ic('play')}</div>`).join('')}</div>`]
];
const tour = () => {
  const [, h, p, to, act, art] = TOUR[at];
  return `<div class="tour"><div class="tol"><h1>What Requeue does</h1><div class="tos" role="tablist" aria-label="Features">${TOUR.map(([i, n], k) => `<button type="button" role="tab" id="to-${k}" data-a="tgo" data-id="${k}" data-key="${k}" aria-selected="${k == at}">${ic(i)}<span>${n}</span></button>`).join('')}</div></div>
 <section class="toa" role="tabpanel" aria-labelledby="to-${at}" data-key="p${at}"><div class="tov" aria-hidden="true">${art()}${/^(clock|tag)$/.test(TOUR[at][0]) ? '<small class="tex">An example</small>' : ''}</div><div class="tot"><h2>${h}</h2><p>${p}</p><div class="row"><button type="button" class="btn flat" data-a="tto" data-id="${to}">${act}</button>${at < TOUR.length - 1 ? `<button type="button" class="btn hot" data-a="tgo" data-id="${at + 1}">Next</button>` : '<button type="button" class="btn hot" data-a="close">Open Requeue</button>'}</div></div></section>
 <button type="button" class="btn sq flat tox" data-a="close" aria-label="Close the tour">${ic('x')}</button></div>`;
};

/* ---------- actions ---------- */
async function connect() {
  const a = LAUNCH.filter(k => hi.pick.has(k)), s = S(); hi.run = 1; hi.ok = new Set;
  for (const k of a) { hi.now = k; open('start', { n: 1 }); await (HOST ? HOST.connect(k, 1) : new Promise(r => setTimeout(r, still.matches ? 60 : 430))); if (!dlg.open || X.dk?.[0] != 'start') return hi = null; hi.ok.add(k) }
  hi.now = ''; hi.run = 0; LAUNCH.forEach(k => { s.conn[k] = a.includes(k) ? 1 : 0; if (s.conn[k]) s.link[k] = { at: Date.now() } }); save(); open('start', { n: 1 });
  setTimeout(() => { if (X.dk?.[0] == 'start' && X.dk[1].n == 1 && hi) { if (asks().some(k => !SG.on(k))) { hi.more = 1; open('start', { n: 1 }) } else open('start', { n: 2 }) } }, still.matches ? 60 : 420);
}
const A = {
  hello() { hi = null; open('start', { n: 0 }) },
  hi(d) { hi.pick.has(d.id) ? hi.pick.delete(d.id) : hi.pick.add(d.id); open('start', { n: 1 }) },
  hiall() { hi.pick.size == LIST.length ? hi.pick.clear() : LIST.forEach(k => hi.pick.add(k)); open('start', { n: 1 }) },
  hiall0() { dlg.close(); go('home'); render() },
  hidrop(d) { hi.dirs.delete(d.id); if (HOST && !S().folders.some(f => f.path == d.id)) delete X.SCAN[d.id]; open('start', { n: 2 }) },
  /* the app opens the Windows folder window here (live.js). The preview has no folders to open, so it takes its samples one by one */
  hipick() { const p = Object.keys(X.SCAN).find(p => X.onDrive(p)?.on && !hi.dirs.has(p) && !S().folders.some(f => f.path == p)); if (!p) return X.toast('In the app, this opens the folder window'); hi.dirs.add(p); open('start', { n: 2 }) },
  /* the same file window and the same "Add this game" as in Library. Both lead back here (`back1`) */
  hione() { X.A.add1({}) },
  hiadd() { back1() },
  hiskip() { hi.pick.clear(); open('start', { n: 2 }) },
  hiback() { if (X.dk[1].n == 1 && hi.more) { hi.more = 0; hi.ok = new Set; return open('start', { n: 1 }) } open('start', { n: Math.max(0, X.dk[1].n - 1) }) },
  hisign(d) { SG.go(d.id) },
  hipass() { const c = S().conn; c.pass = c.pass ? 0 : 1; save(); render(1) }, hinone() { X.toast('In the app, this starts Requeue quietly with the computer') },
  hinext() {
    const n = X.dk[1].n, s = S();
    if (n == 1 && !hi.more) return connect();
    if (n == 2) hi.dirs.forEach(p => { if (!s.folders.some(f => f.path == p)) s.folders.push({ path: p, kind: '' }); HOST?.addSure(p) });
    if (n == STEPS - 1) { dlg.close(); go('home'); return render() }
    save(); open('start', { n: n + 1 });
  },
  tour() { at = 0; open('tour') }, tgo(d) { at = +d.id; open('tour') }, tto(d) { dlg.close(); d.id ? go(d.id) : X.A.find?.() }
};
/* a game was added by itself, or not: the first run goes on where it was */
function back1(id) { if (id) hi.one.add(id); open('start', { n: 2 }) }
return { D: { start, tour }, A, back1, get hi() { return hi }, end() { if (hi) { hi = null; S().hi = 1; save() } }, keys(e) { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (k && X.dk?.[0] == 'tour') { e.preventDefault(); at = Math.min(TOUR.length - 1, Math.max(0, at + k)); open('tour'); document.getElementById('to-' + at)?.focus() } } };
};
