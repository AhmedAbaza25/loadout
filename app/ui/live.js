/* The bridge between the screens (prototype/app.js) and the computer.
   In the real app this file takes the place of data.js and sample.js: the same names, all empty, filled from real sources only.
   What a source did not say stays unknown, and the page says so. */

/* ---------- the names app.js expects ---------- */
const DAY = 864e5, NOW = Date.now();
const INFO = {}, ACH = {}, REQ = {}, CAT = [], FEATURED = [], FREE = [], PASS = [], FOUND = [], SCAN = {};
const VID = new Set, SHOTS = new Set, READER = {}, LOCALID = {}, LEN = {}, LOGO = {}, PCS = {}, T = {};
const FX = { rates: {}, date: '' };
const seed = () => ({
  v: 1, v2: 3, v4: 1, v5: 1, v6: 1, v7: 1, v8: 1, stones: [], games: [], cols: [], drives: [], wish: [], claimed: [], folders: [], past: [],
  mon: { k: new Date().toISOString().slice(0, 7), ids: [null, null, null] }, saves: { auto: 1, on: 1, drive: '', by: {} },
  conn: { local: 1, pass: 0 }, link: {}, sub: null, shop: {}, told: {},
  ui: { view: 'grid', size: 168, sort: 'last', sview: 'grid', video: 1 },
});

const HOST = (() => {
  const { core, event } = window.__TAURI__, run = core.invoke;
  const sleep = ms => new Promise(r => setTimeout(r, ms)), GB = 1e9;
  let app = null, boot = null, here = [], tagName = {}, version = '';
  const S = () => app.S, live = () => !!app;

  /* ---------- small helpers ---------- */
  const clean = s => String(s || '').replace(/[®™©]|\((TM|R)\)/g, '').replace(/\s+/g, ' ').trim();
  const link = u => /^https:\/\/[\w.-]+\/[^\s"'<>()|\\]*$/.test(u || '') ? u : '';
  const plain = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  const year = t => t ? new Date(t).getFullYear() : 0;
  const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const genres = ids => [...new Set((ids || []).map(n => tagName[n]).filter(Boolean))].slice(0, 4);

  /* one redraw for a burst of news */
  let drawT;
  const draw = (ms = 350) => { if (!live()) return; clearTimeout(drawT); drawT = setTimeout(() => { if (document.hidden) return dirty = 1; app.render(1); if (app.dk?.[0] == 'find') app.drawFind() }, ms) };
  /* news about games nobody is looking at can wait: a long line of them redraws the page once in a while, not at every one */
  let lazyT = 0;
  const lazy = () => { lazyT ||= setTimeout(() => { lazyT = 0; draw(0) }, 5000) };
  let dirty = 0;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dirty) { dirty = 0; draw(0) } });

  /* ---------- saving ---------- */
  let saveT, ver = 0;
  let shut = 0;
  const flush = () => { clearTimeout(saveT); saveT = 0; if (live() && !shut) run('save', { state: JSON.stringify(S()) }).catch(e => app.toast('Requeue could not save: ' + e)) };
  const keep = s => { ver++; app?.TWN?.soon(); wgT ||= setTimeout(widget, 180); if (!saveT) saveT = setTimeout(flush, 300) };
  addEventListener('beforeunload', () => saveT && flush());
  /* the widget on the desktop follows every change, and is told only when it would look different */
  let wgT = 0, wgWas = null;
  const widget = () => { wgT = 0; if (!live()) return; const d = S().ui.w.on ? app.widgetData() : null, j = JSON.stringify(d); if (j == wgWas) return; wgWas = j; run('widget_set', { show: d }).catch(() => wgWas = null) };
  event.listen('widget-play', ({ payload: id }) => { const g = live() && app.game(id); if (g) app.A.play({ id, now: 1 }) });
  /* the widget's right click, and its empty places */
  event.listen('widget-do', ({ payload: [what, id] }) => {
    const a = app; if (!live()) return; const g = a.game(id), w = S().ui.w;
    if (what == 'play') { if (g) a.A.play({ id, now: 1 }) }
    else if (what == 'page') { if (g) a.go('game-' + id) }
    else if (what == 'folder') { const i = g ? a.copies(g).findIndex(c => c.path && c.inst != 'none') : -1; if (i >= 0) a.A.opendir({ g: id, id: i }) }
    else if (what == 'out') { if (w.ids.includes(id)) a.A.wput({ id }) }
    else if (what == 'hide') { if (w.on) a.A.won() }
    else { a.go('widget'); if (what == 'pick') { w.what = 'pick'; a.A.wpick() } }
  });
  event.listen('widget-open', ({ payload: id }) => { if (live() && id && app.game(id)) app.go('game-' + id) });

  /* ---------- facts about games, kept on this PC so the app opens full and works offline ---------- */
  const facts = {
    db: null,
    open: () => new Promise(done => { try { const r = indexedDB.open('loadout-facts', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => { facts.db = r.result; done() }; r.onerror = () => done() } catch { done() } }),
    all: () => new Promise(done => { if (!facts.db) return done([]); const out = [], c = facts.db.transaction('f').objectStore('f').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return done(out); out.push([x.key, x.value]); x.continue() }; c.onerror = () => done(out) }),
    put(k) { if (facts.db) try { facts.db.transaction('f', 'readwrite').objectStore('f').put({ info: INFO[k], ach: ACH[k], req: REQ[k], art: ART[k], at: seen[k] || 0, lat: listed[k] || 0 }, k) } catch {} },
    /* other things worth keeping, under a name that starts with _ */
    keep(k, v) { kept[k] = v; if (facts.db) try { facts.db.transaction('f', 'readwrite').objectStore('f').put(v, k) } catch {} },
  }, kept = {};
  const seen = {}, listed = {}, ART = {};
  /* How each site has been answering: when it last did, and since when it does not. A page that is not there is still an answer, and without internet nobody is at fault */
  const hear = () => kept._hear ??= {}; let hearT = 0;
  function heard(url, at, why = '') {
    const h = hear()[new URL(url).host] ??= { ok: 0, n: 0, from: 0 }; hearT ||= setTimeout(() => { hearT = 0; facts.keep('_hear', kept._hear) }, 5e3);
    if (at > h.ok) h.ok = at; if (why === null) { h.n = h.from = 0; delete h.u } else if (why && navigator.onLine && !/status code (400|404|410)\b/.test(why)) { h.n++; h.from ||= Date.now(); h.u = url }
  }
  const read = async (url, age) => {
    let p; try { p = await run('page', { url, maxAge: age }) } catch (e) { heard(url, 0, String(e) || 'no answer'); throw e }
    const fresh = Date.now() / 1000 - p.at < 5; heard(url, p.at * 1e3, p.stale ? 'no answer' : fresh ? null : ''); return { ...p, fresh };
  };
  const HOUR = 3600;

  /* ---------- Steam's store: details of one game ---------- */
  const CDN = 'https://shared.akamai.steamstatic.com/store_item_assets/', APPS = CDN + 'steam/apps/';
  const field = (t, key) => (t.match(new RegExp(key + '\\s*\\**:\\s*(.*?)(?= (?:OS|Processor|Memory|Graphics|Video Card|DirectX|Network|Storage|Hard Disk Space|Sound Card|VR Support|Additional Notes)\\S*(?: \\*)?:|$)')) || ['', ''])[1];
  const part = s => s.replace(/[®™]|\((TM|R)\)/g, '').replace(/\b(nvidia|geforce|amd|radeon|ati|intel)\b\s*/gi, '').split(/ \/ | or |, | \| | - /i)
    .map(x => x.replace(/[[(].*/, '').replace(/\s+/g, ' ').replace(/^[ .,/]+|[ .,/]+$/g, '')).filter(x => x && !/^\d+ ?GB/.test(x)).slice(0, 2).join(' or ').slice(0, 60);
  function needs(r) {
    const row = ['minimum', 'recommended'].map(k => {
      const t = plain(String(r?.[k] || '').replace(/<(br|li)[^>]*>/g, ' ')), m = field(t, 'Memory').match(/([\d.]+)\s*(GB|MB)/i), g = field(t, '(?:Graphics|Video Card)'), c = field(t, 'Processor');
      return { t, ram: m ? m[1] / (/MB/i.test(m[2]) ? 1024 : 1) : 0, g: SCORE.any(SCORE.gpu, g), c: SCORE.any(SCORE.cpu, c), gt: part(g), ct: part(c) };
    });
    const [a, b] = row;
    if (!a.t && !b.t) return undefined;
    // small old games name no card at all ("512 MB, OpenGL 3"), and their memory tells how light they are
    const light = x => x.g || (x.ram && x.ram <= 4 ? 4 * x.ram : 0), g0 = light(a) || light(b);
    if (!g0) return 0;
    const g1 = Math.max(g0, light(b) || g0 * 1.6), c0 = a.c || b.c || 25, c1 = Math.max(c0, b.c || c0 * 1.25);
    return [g0, Math.round(g1), c0, Math.round(c1), a.ram || b.ram || 1, b.ram, a.g ? a.gt : '', b.g ? b.gt : '', a.ct, b.ct];
  }
  const room = r => { const m = field(plain(String(r?.recommended || r?.minimum || '').replace(/<(br|li)[^>]*>/g, ' ')), '(?:Storage|Hard Disk Space|Hard Drive)').match(/([\d.]+)\s*(TB|GB|MB)/i); return m ? +m[1] * { TB: 1000, GB: 1, MB: .001 }[m[2].toUpperCase()] : 0 };

  /* ---------- the owner's country decides what Steam charges, and in which money. Prices are kept in dollars */
  /* which launchers are on this PC, and where their program is */
  const home = {}, isHere = l => { here.splice(0, 99, ...l.map(x => x[0])); for (const k in home) delete home[k]; l.forEach(([k, at]) => home[k] = at) };
  const where = () => (live() && S().ui.cc) || 'eg', money = () => (live() && S().told.sc) || 'USD';
  const inUsd = (v, cur) => cur == 'USD' ? v : FX.rates[cur] ? v / FX.rates[cur] : 0;
  /* one game that Steam sells everywhere tells which money this country pays in */
  async function charge() {
    const s = S(); if (s.told.sc && s.told.scAt == where()) return;
    const at = where(), d = JSON.parse((await read(`https://store.steampowered.com/api/appdetails?appids=620&cc=${at}&filters=price_overview`, 7 * 24 * HOUR)).body)?.[620]?.data?.price_overview;
    if (d?.currency && at == where()) { s.told.sc = d.currency; s.told.scAt = at; app.save() }
  }
  /* another country: every price is asked again, and the old ones do not stay on the page */
  function moved() {
    for (const k in INFO) if (/^s\d+$/.test(k)) { INFO[k][2] = INFO[k][3] = 0; INFO[k][14] = 0; seen[k] = 0; facts.put(k) }
    delete S().told.sc; delete S().told.price; delete S().told.drops; app.save(); shopState = 'reading'; draw(0); refresh();
  }

  /* reads one game's store page. Returns true when the internet was asked, so the caller can go slowly */
  async function details(k, age) {
    const id = k.slice(1), p = await read(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=${where()}&l=english`, age), box = JSON.parse(p.body || 'null')?.[id];
    if (!box) throw 'busy'; tried[k] = Date.now(); if (p.stale) hold = Date.now() + 6e4;
    seen[k] = p.at * 1000;
    const d = box.data; if (d) names1[k] = clean(d.name);
    if (!box.success || !d) { facts.put(k); return p.fresh }
    const o = d.price_overview, usd = v => inUsd(v / 100, o.currency), t = Date.parse(d.release_date?.date || '') || 0;
    INFO[k] = [+id, d.metacritic?.score || 0, o ? usd(o.initial) : 0, o ? o.discount_percent : 0, d.release_date?.date || '', t, d.release_date?.coming_soon ? 1 : 0, d.achievements?.total || 0,
      plain(d.short_description), clean((d.developers || []).join(', ')), room(d.pc_requirements), link(d.header_image), link(d.background_raw), d.is_free ? 1 : 0, o ? usd(o.final) : 0, link((d.movies || []).find(m => m.highlight && m.hls_h264)?.hls_h264 || d.movies?.find(m => m.hls_h264)?.hls_h264)];
    const q = needs(d.pc_requirements);
    if (q === undefined) delete REQ[k]; else REQ[k] = q;
    // Steam's genres from Animation to Game Development belong to software. It calls such a program a game all the same
    const tool = (d.genres || []).some(x => [51, 52, 53, 55, 57, 58, 59, 60].includes(+x.id));
    if (live()) for (const g of S().games) if (keyOf(g) == k && !!g.tool != tool) asTool(g, tool);
    const words = (d.genres || []).map(x => x.description).filter(x => Object.values(tagName).includes(x));
    for (const g of [...CAT, ...Object.values(more), ...(live() ? [...S().games, ...Object.values(S().shop)] : [])]) if (keyOf(g) == k) fill(g, INFO[k], words);
    if (live()) { if (S().wish.some(w => w.id == k)) shopEntry(k); keep() }
    facts.put(k);
    return p.fresh;
  }
  function asTool(g, on) {
    if (on) { g.tool = 1; if (g.stat == 'playing' || g.stat == 'paused') g.stat = 'new' } else delete g.tool;
    if (app.playing?.id == g.id && !app.counts(g)) { app.playing = null; app.drawNow() } targets();
  }
  /* what the list did not know yet is filled in. What the launcher or the list said stays */
  function fill(g, i, words = []) {
    g.dev ||= i[9]; g.meta = i[1] || g.meta || 0; if (!g.tags?.length && words.length) g.tags = words.slice(0, 4);
    if (g.stores) { g.rel = i[4] || g.rel; g.time = i[5] || g.time; g.soon = i[6] } g.year ||= year(i[5]);
  }
  const keyOf = g => g.app ? 's' + g.app : g.id;

  /* ---------- pictures: where Steam keeps them, asked for many games at once ---------- */
  const kinds = {};
  async function assets(keys, again, age = 30 * 24 * HOUR) {
    keys = [...new Set(keys)].filter(k => /^s\d+$/.test(k) && (again ? !names1[k] : !(ART[k]?.length > 4) || ART[k][6] && !ART[k][6].t));
    for (let i = 0; i < keys.length; i += 40) {
      const some = keys.slice(i, i + 40), q = { ids: some.map(k => ({ appid: +k.slice(1) })), context: { language: 'english', country_code: 'EG' }, data_request: { include_assets: true, include_basic_info: true, include_release: true, include_trailers: true, include_screenshots: true, include_tag_count: 20, include_categories: true, include_reviews: true } };
      try {
        const p = await read('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=' + encodeURIComponent(JSON.stringify(q)), age);
        for (const x of JSON.parse(p.body).response?.store_items || []) {
          const a = x.assets, at0 = 's' + (x.appid || x.id); if (x.name) { names1[at0] ??= clean(x.name); kinds[at0] = x.type }
          const at = f => f && a?.asset_url_format ? link(CDN + a.asset_url_format.replace('${FILENAME}', f)) : '', b = x.basic_info || {}, who = l => (l || []).map(p => clean(p.name)).filter(Boolean);
          const film = [...(x.trailers?.highlights || []), ...(x.trailers?.other_trailers || [])].map(t => t.adaptive_trailers?.find(v => v.encoding == 'hls_h264')?.cdn_path).find(Boolean);
          ART[at0] = [at(a?.library_capsule), at(a?.library_hero), at(a?.logo), at(a?.header), film ? link('https://video.akamai.steamstatic.com/store_trailers/' + film) : '', [...(x.screenshots?.all_ages_screenshots || []), ...(x.screenshots?.mature_content_screenshots || [])].slice(0, 6).map(p => link(CDN + p.filename)).filter(Boolean),
            { f: who(b.franchises), by: [...new Set([...who(b.developers), ...who(b.publishers)])].slice(0, 6), at: (x.release?.steam_release_date || 0) * 1000, soon: x.release?.is_coming_soon ? 1 : 0, about: plain(b.short_description).slice(0, 400), type: x.type,
              /* how its players describe it, how it is played with others, the share of good reviews, and the year it first came out (mood.js) */
              t: (x.tags || []).map(t => [t.tagid, +(t.weight / (x.tags[0].weight || 1)).toFixed(2)]), p: x.categories?.supported_player_categoryids || [], r: x.reviews?.summary_filtered?.percent_positive || 0,
              y: Math.min(...[x.release?.original_release_date, x.release?.original_steam_release_date, x.release?.steam_release_date].filter(Boolean).map(t => new Date(t * 1000).getFullYear())) }];
          if (!isFinite(ART[at0][6].y)) ART[at0][6].y = 0;
        }
      } catch { return }
      some.forEach(k => { if (!(ART[k]?.length > 4)) ART[k] = [...(ART[k]?.length ? ART[k] : ['', '', '', '']), '', [], null]; facts.put(k) });
      draw();
    }
  }
  /* a game that Steam does not have: its picture comes from Microsoft's store, by product number when the game's files carry it, or by its exact name */
  const sized = (u, w) => link((u?.startsWith('//') ? 'https:' + u : u || '') + `?w=${w}`);
  async function msArt() {
    const all = S().games.filter(g => !/^s\d+$/.test(keyOf(g)) && !g.cover0 && !g.tall && !(g.noart > Date.now() - 14 * DAY)); let n = 0;
    for (const g of all) {
      try {
        let id = app.copies(g).find(c => c.pid)?.pid;
        if (!id) { const r = JSON.parse((await read(`https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/autosuggest?market=US&languages=en-US&productFamilyNames=Games&platformdependencyname=windows.desktop&topProducts=10&query=${encodeURIComponent(clean(g.t))}`, 30 * 24 * HOUR)).body); id = (r.Results || []).flatMap(x => x.Products || []).find(p => norm(p.Title) == norm(g.t))?.ProductId }
        const l = id && JSON.parse((await read(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${encodeURIComponent(id)}&market=US&languages=en-us&MS-CV=DGU1mcuYo0WMMp`, 30 * 24 * HOUR)).body).Products?.[0]?.LocalizedProperties?.[0], img = (w, ...t) => { const i = t.map(t => l?.Images?.find(x => x.ImagePurpose == t)).find(Boolean); return i ? sized(i.Uri, w) : '' };
        const e = S().games.find(x => x.id == g.id); if (!e) continue; e.tall = img(400, 'Poster', 'BoxArt'); e.wide ||= img(1600, 'SuperHeroArt', 'TitledHeroArt'); if (!e.tall) e.noart = Date.now(); else n++;
      } catch { if (!navigator.onLine) break }
    }
    if (n) { app.save(); draw() }
  }
  /* what is still missing after that: GOG has old PC games with a wide picture, and the list that comes with the app has the boxes of consoles and DOS.
     Only addresses are kept, and a picture is loaded when its game is on the screen */
  const gogArt = async t => {
    const l = JSON.parse((await read(`https://catalog.gog.com/v1/catalog?limit=6&productType=in:game,pack&page=1&countryCode=US&locale=en-US&currencyCode=USD&query=like:${encodeURIComponent(clean(t))}`, 30 * 24 * HOUR)).body).products || [], x = l.find(x => close(x.title || '', t) == 1); if (!x) return null;
    return { tall: link(x.coverVertical), wide: link(x.galaxyBackgroundImage || x.coverHorizontal), shots: (x.screenshots || []).slice(0, 6).map(u => link(u.replace('{formatter}', 'ggvgl_2x'))).filter(Boolean) };
  };
  async function moreArt(l) {
    l = l.filter(g => g && !g.tool && (!pic(g).length || !pic(g, 1).length || !g.app && !g.dev && g.said != 2) && !(g.said == 2 && g.art9 > Date.now() - 30 * DAY)); if (!l.length) return;
    const old = await run('old_art', { games: l.map(g => ({ t: whole(g.t), at: g.at || '' })) }).catch(() => []); let n = 0;
    for (const [i, g] of l.entries()) {
      let a = null, ok = 1; try { a = await gogArt(g.t) } catch { ok = 0 } const o = old[i]; if (ok) g.art9 = Date.now();
      if (a) { if (!pic(g).length && a.tall) g.tall = a.tall; if (!pic(g, 1).length && a.wide) g.wide = a.wide; if (a.shots.length) g.shots9 = a.shots; n++ }
      if (o) { g.tall9 = o.tall; if (o.shot) g.snap = o.shot; n++ }
      /* the last place to look is Wikidata and Wikipedia, for the picture and for who made it */
      if (!pic(g).length || !g.app && !g.dev) { const had = g.dev; await told(g); if (g.said != 2) delete g.art9; if (g.dev != had) n++ }
      if (n && i % 6 == 5) draw(); if (ok && l.length > 1) await sleep(250);
    }
    if (n) { app.save(); draw() }
  }
  const bad = new Set, asset = p => /^https:/.test(p) ? link(p) : p ? core.convertFileSrc(p) : '';
  function pic(g, W) {
    const k = keyOf(g), i = INFO[k], a = ART[k] || [], st = /^s\d+$/.test(k), n = k.slice(1);
    const l = W ? [asset(g.hero0), a[1], st && `${APPS}${n}/library_hero.jpg`, g.wide, i?.[12], i?.[11]] : [asset(g.cover0), a[0], st && `${APPS}${n}/library_600x900.jpg`, g.tall, a[3], i?.[11], g.tall9, g.wide];
    if (g.app0) l.push(...(ART[g.app0] || []).slice(W ? 1 : 0, W ? 2 : 1));
    return [...new Set(l.filter(Boolean))].filter(u => !bad.has(u));
  }
  /* every address failed, so the drawn cover takes over */
  function noPic(id, W) { const g = app.game(id) || app.cat(id); if (!g) return; const l = pic(g, W); if (!l.length) return; l.forEach(u => bad.add(u)); if (!W) { delete g.art9; moreArt([g]).catch(() => {}) } draw(200) }
  document.addEventListener('error', e => { const u = e.target?.src; if (e.target?.dataset?.g && u && navigator.onLine) bad.add(u) }, true);
  /* ---------- trailers: Steam streams them in pieces, so only what is on screen is downloaded ---------- */
  const streams = new Map;
  const trailer = g => { for (const k of [keyOf(g), g.app0]) { const u = INFO[k]?.[15] || ART[k]?.[4]; if (u) return u } return '' };
  /* pictures from inside the game, as its page on Steam shows them */
  const stills = g => { const l = ART[keyOf(g)]?.[5] || ART[g.app0]?.[5]; return l?.length ? l : g.shots9 || (g.snap ? [g.snap] : []) };
  async function stream(v) {
    for (const [e, h] of streams) if (!e.isConnected) { h.destroy(); streams.delete(e) }
    if (streams.has(v) || !window.Hls?.isSupported()) { if (!streams.has(v)) throw 0; return }
    const h = new Hls({ enableWorker: false, capLevelToPlayerSize: true, maxBufferLength: 12, maxMaxBufferLength: 20, startPosition: 3 }); streams.set(v, h);
    await new Promise((ok, no) => { h.on(Hls.Events.MANIFEST_PARSED, ok); h.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) { h.destroy(); streams.delete(v); v.classList.remove('on'); no(e) } }); h.loadSource(v.dataset.hls); h.attachMedia(v) });
  }

  const logos = {};
  function logo(g) {
    const k = keyOf(g); if (logos[k] !== undefined) return logos[k];
    logos[k] = null;
    const list = [asset(g.logo0), ART[k]?.[2], ART[g.app0]?.[2], /^s\d+$/.test(k) && `${APPS}${k.slice(1)}/logo.png`].filter(Boolean);
    const go = () => { const u = list.shift(); if (!u) return; const i = new Image; i.onload = () => { const r = i.naturalWidth / i.naturalHeight; if (!(r > .2)) return go(); logos[k] = { src: u, w: Math.round(Math.min(440, Math.sqrt(33000 * r))) }; draw(80) }; i.onerror = go; i.src = u };
    go();
    return null;
  }

  /* ---------- Steam's store: lists and search ---------- */
  const more = {};
  /* 1.234,50 and 1,234.50 are one price: two digits after the last mark are the small money */
  const amount = t => { const n = t.replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, ''), m = n.match(/[.,](\d\d)$/); return +((m ? n.slice(0, -3) : n).replace(/[.,]/g, '') + (m ? '.' + m[1] : '')) || 0 };
  function rows(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    return [...d.querySelectorAll('a[data-ds-appid]')].filter(a => /^\d+$/.test(a.dataset.dsAppid)).map(a => {
      const app = a.dataset.dsAppid, id = 's' + app, off = +a.querySelector('[data-discount]')?.dataset.discount || 0, final = (+a.querySelector('[data-price-final]')?.dataset.priceFinal || 0) / 100;
      const was = a.querySelector('.discount_original_price')?.textContent || '', paid = a.querySelector('.discount_final_price')?.textContent.trim() || '', list = amount(was) || final;
      const rel = a.querySelector('.search_released')?.textContent.trim() || '', t = Date.parse(rel) || 0, tip = a.querySelector('[data-tooltip-html]')?.dataset.tooltipHtml || '', rv = tip.match(/(\d+)% of the ([\d,]+)/);
      let ids = []; try { ids = JSON.parse(a.dataset.dsTagids || '[]') } catch {}
      const in$ = v => inUsd(v, money()), soon = !final && (!t || t > Date.now()) ? 1 : 0, i = INFO[id], free = /free/i.test(paid) ? 1 : 0;
      INFO[id] = i ? Object.assign(i, { 2: in$(list), 3: off, 14: in$(final) }) : [+app, 0, in$(list), off, rel, t, soon, 0, '', '', 0, '', '', free, in$(final)];
      return { id, app, t: clean(a.querySelector('.title')?.textContent), tags: genres(ids), stores: ['steam'], dev: INFO[id][9], year: year(t), rel: rel || 'Release date to be announced', time: t, soon, meta: INFO[id][1], rev: rv ? [+rv[1], +rv[2].replace(/,/g, '')] : null, wide: link((a.querySelector('.search_capsule img')?.src || '').replace('shared.fastly.', 'shared.akamai.')) };
    }).filter(g => g.t && !/\b(soundtrack|artbook|season pass|demo)\b/i.test(g.t));
  }
  const listing = async (q, age) => rows(JSON.parse((await read(`https://store.steampowered.com/search/results/?query&start=0&infinite=1&category1=998&cc=${where()}&l=english&${q}`, age)).body).results_html);
  const add = (list, q) => list.forEach(g => { const o = CAT.find(x => x.id == g.id); if (o) Object.assign(o, g, { stores: [...new Set([...o.stores, ...g.stores])], hits: o.hits, dev: o.dev || g.dev, meta: o.meta || g.meta, rel: o.dev ? o.rel : g.rel }); const e = o || g; if (!o) CAT.push(g); if (q) (e.hits ??= new Set).add(q) }) || Object.keys(ITEMS).length && joinShops();

  let shopState = 'reading', lists = [];
  /* one from every list in turn, and nothing the owner already has or that is only a free download */
  function feature() { const l = lists.map(a => a.filter(g => !own(g) && !INFO[g.id][13])), mix = []; for (let i = 0; i < 3; i++) for (const a of l) if (a[i]) mix.push(a[i].id); FEATURED.splice(0, 99, ...[...new Set(mix)].slice(0, 5)) }
  /* how far a store's lists are read, for the pages that wait for them: how far, and about how long is left */
  const READ = {};
  const begun = (k, of) => READ[k] = { n: 0, of, at: Date.now() }, step = k => { if (READ[k]) { READ[k].n++; draw(50) } };
  const howFar = r => { const pct = Math.min(99, Math.round(r.n / r.of * 100)), left = r.n ? Math.ceil((Date.now() - r.at) / r.n * Math.max(0, r.of - r.n) / 1000) : 0; return { pct, say: `${pct}%${left > 1 ? `, about ${left} s left` : ''}` } };
  const waiting = (k, h, p) => { const r = READ[k], v = Math.max(.16, r ? r.n / r.of : 0), lg = app.LOCKUP.map(d => `<path d="${d}"/>`).join(''); return `<div class="serw" role="status"><div class="bzl" style="--v:${v}"><svg viewBox="0 0 100 100" aria-hidden="true">${lg}</svg><svg class="on" viewBox="0 0 100 100" aria-hidden="true">${lg}</svg></div><h2>${h}</h2><p>${p}</p><small class="dim">${r ? howFar(r).say : ''}</small></div>` };
  const reading1 = k => { const r = READ[k]; if (!r || !r.n) return ''; const f = howFar(r); return `<div class="rdn" role="status"><span>Still reading the stores</span><span class="meter mini"><i style="width:${f.pct}%"></i></span><b>${f.say}</b></div>` };
  /* Steam's four lists, how old each may be in hours, and how old a copy may be and still show while the new one is read */
  const SHOP = [['filter=topsellers&count=50', 6, 720], ['filter=topsellers&specials=1&count=50', 3, 168], ['filter=popularcomingsoon&count=50', 12, 720], ['filter=popularnew&count=50', 12, 720]];
  /* what was read before is shown first, however old within a month: nothing is emptied to be read again */
  const KEPT = 30 * 24 * HOUR;
  async function shop() {
    const got = [[], [], [], []], show = () => { const [top, sale, soon, fresh] = got; lists = [top, soon, sale, fresh]; feature(); linkPass(); if (CAT.length) shopState = 'ok'; draw(50) };
    /* each list shows as it arrives, from the last reading when there is one, and then as it is now */
    const t0 = Date.now();
    await Promise.allSettled(SHOP.map(([q, , kept], i) => listing(q, kept * HOUR).then(l => { got[i] = l; add(l); show() }).finally(() => step('shop'))));
    /* they came from the last reading, so the new one goes on without saying so on the page */
    if (CAT.length && Date.now() - t0 < 2000) delete READ.shop;
    const was = got[1];
    await Promise.allSettled(SHOP.map(([q, age], i) => listing(q, age * HOUR).then(l => { if (l.length) { got[i] = l; add(l) } })));
    /* a sale that only the old copy names may be over, so it is not shown as one */
    const still = new Set(got.flat().map(g => g.id)); was.forEach(g => { const f = INFO[g.id]; if (f && !still.has(g.id)) { f[3] = 0; f[14] = f[2] } });
    shopState = CAT.length ? 'ok' : 'offline'; show();
    assets(CAT.map(g => g.id));
    FEATURED.forEach(k => want(k, 1)); got.flat().forEach(g => want(g.id, 3));
  }
  let askT;
  /* what the owner types is looked up on Steam too, a moment after the last letter */
  function search(q) {
    q = q.trim().toLowerCase(); clearTimeout(askT); if (q.length < 2) return;
    askT = setTimeout(async () => { try { const l = await listing('count=25&term=' + encodeURIComponent(q), 24 * HOUR); add(l, q); if (app.cur == 'browse') app.drawDisc(); app.drawFind(); assets(l.map(g => g.id)); const o = (await lookup(q)).filter(g => !CAT.some(c => c.id == g.id)).slice(0, 12); o.forEach(oldPage); gone = { q, l: o.map(g => more[g.id]) }; app.drawFind(); if (app.cur == 'browse') app.drawDisc() } catch {} }, 380);
  }

  /* ---------- itch.io in Discover ---------- */
  /* Two of its public feeds. Only games for Windows or Linux, so browser toys and phone apps stay out. Its covers are shown from its own picture server */
  const ITCH = { new: [], sale: [] };
  const itchFeed = body => [...new DOMParser().parseFromString(body, 'text/xml').querySelectorAll('item')].flatMap(e => {
    const at = n => e.getElementsByTagName(n)[0]?.textContent.trim() || '', t = clean(at('plainTitle')), url = link(at('link')), img = link(at('imageurl'));
    const pc = /\[(Windows|Linux)\]/.test(at('title')) || e.querySelector('platforms > windows, platforms > linux');
    if (!t || !pc || at('currency') != 'USD' || !/^https:\/\/[\w-]+\.itch\.io\//.test(url)) return [];
    const now = +at('price').replace(/[^\d.]/g, ''), full = +at('fullPrice').replace(/[^\d.]/g, '') || now;
    return [{ id: 'it-' + hash(url).toString(36), t, url, img: /^https:\/\/img\.itch\.zone\//.test(img) ? img : '', list: full, now, off: full > now ? Math.round((1 - now / full) * 100) : 0 }];
  });
  async function itchShop(kept) {
    const got = await Promise.allSettled(['new-and-popular', 'on-sale'].map(f => read(`https://itch.io/games/${f}.xml`, kept || 8 * HOUR)));
    const [nw, sale] = got.map(r => r.value ? itchFeed(r.value.body) : []);
    if (nw.length) ITCH.new = nw.slice(0, 24); if (sale.length) ITCH.sale = sale.filter(x => x.off).slice(0, 24);
    if (nw.length || sale.length) draw();
  }

  /* ---------- Epic, GOG and Xbox in Discover ---------- */
  /* Each store's own list is laid over the catalogue: a game that Steam sells too gains the other store and its price, and the rest come in by themselves.
     GOG and Microsoft answer without a key. Epic, and the lowest price ever, come with the owner's free IsThereAnyDeal key */
  const ITEMS = {}, OFFER = {}, LOWS = {};
  const cost = (k, s, o) => { if (o && o.list > 0) (OFFER[k] ??= {})[s] = { ...o, off: Math.max(0, Math.min(99, Math.round((1 - o.now / o.list) * 100))) } };
  function joinShops() {
    const by = new Map; for (let i = CAT.length - 1; i >= 0; i--) if (CAT[i].solo) CAT.splice(i, 1); CAT.forEach(g => by.set(norm(g.t), g));
    for (const [s, l] of Object.entries(ITEMS)) for (const x of l) {
      const k = norm(x.t); let g = by.get(k);
      if (!g) {
        g = more[x.id] ??= { id: x.id, t: x.t, tags: [], stores: [], dev: '', year: 0, rel: '', time: 0, soon: 0, meta: 0, solo: 1, shop: s, tall: '', wide: '' };
        for (const f of ['tags', 'dev', 'year', 'rel', 'time', 'soon', 'tall', 'wide', 'about', 'url', 'pid']) if (x[f] && !(g[f]?.length || g[f] > 0)) g[f] = x[f]; g.solo = 1; g.shop ??= s;
        INFO[g.id] ??= [0, 0, 0, 0, g.rel, g.time, g.soon, 0, g.about || '', g.dev, 0, '', '', 0, 0]; CAT.push(g); by.set(k, g);
      }
      if (!g.stores.includes(s)) g.stores = [...g.stores, s];
      const o = { list: x.list, now: x.now, url: x.url }; cost(g.id, s, OFFER[g.id]?.[s]?.deal && !x.deal ? OFFER[g.id][s] : { ...o, deal: x.deal }); if (x.low) LOWS[g.id] = Math.min(x.low, LOWS[g.id] || 1e9);
    }
  }
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const GTAG = { 'Role-playing': 'RPG', 'Racing': 'Racing', 'Shooter': 'Shooter', 'Action': 'Action', 'Adventure': 'Adventure', 'Strategy': 'Strategy', 'Simulation': 'Simulation', 'Puzzle': 'Puzzle', 'Platformer': 'Platformer', 'Indie': 'Indie', 'Horror': 'Horror', 'Survival': 'Survival', 'Open World': 'Open world', 'Story Rich': 'Story', 'Co-op': 'Co-op', 'Roguelike': 'Roguelike', 'Metroidvania': 'Metroidvania', 'Turn-based': 'Strategy', 'Exploration': 'Exploration', 'Sci-fi': 'Sci-fi' };
  async function gogShop(kept) {
    const at = q => read(`https://catalog.gog.com/v1/catalog?limit=48&productType=in:game,pack&page=1&countryCode=${where().toUpperCase()}&locale=en-US&currencyCode=USD&${q}`, kept || 8 * HOUR);
    const got = await Promise.allSettled([at('order=desc:trending'), at('order=desc:bestselling&discounted=eq:true'), at('order=desc:releaseDate&releaseStatuses=in:new-arrival')]), seen1 = new Set, l = [];
    for (const g of got) for (const x of g.value ? JSON.parse(g.value.body).products || [] : []) {
      if (!x?.id || !x.title || seen1.has(x.id)) continue; seen1.add(x.id); const now = +x.price?.finalMoney?.amount, list = +x.price?.baseMoney?.amount, cur = x.price?.baseMoney?.currency || 'USD', t = Date.parse(String(x.releaseDate || x.storeReleaseDate || '').replace(/\./g, '-')) || 0;
      l.push({ id: 'g' + String(x.id).replace(/\W/g, ''), t: clean(x.title), tags: [...new Set([...(x.genres || []), ...(x.tags || [])].map(g => GTAG[g.name]).filter(Boolean))].slice(0, 4), dev: clean(x.developers?.[0]), time: t, year: year(t), rel: t ? day(t) : '', soon: x.productState == 'coming-soon' ? 1 : 0, tall: link(x.coverVertical), wide: link(x.galaxyBackgroundImage || x.coverHorizontal), url: link(x.storeLink) || (/^[\w-]+$/.test(x.slug) ? 'https://www.gog.com/en/game/' + x.slug.replace(/-/g, '_') : ''), list: inUsd(list || 0, cur), now: inUsd(now >= 0 ? now : list || 0, cur) });
    }
    if (l.length) { ITEMS.gog = l; joinShops(); draw() }
  }
  /* a product of Microsoft's store, as the app keeps it, with what it costs on the PC today */
  const products = async (ids, tick, age = 3 * 24 * HOUR) => {
    const out = {}, some = []; for (let i = 0; i < ids.length; i += 20) some.push(ids.slice(i, i + 20)); let at = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (at < some.length) { const a = some[at++]; try { for (const p of JSON.parse((await read(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${a.join(',')}&market=US&languages=en-us&MS-CV=DGU1mcuYo0WMMp`, age)).body).Products || []) out[p.ProductId.toUpperCase()] = p } catch {} tick?.() } }));
    return out;
  };
  function msCost(p) {
    let best = null; for (const s of p.DisplaySkuAvailabilities || []) if (s.Sku?.SkuType == 'full') for (const a of s.Availabilities || []) { const c = a.OrderManagementData?.Price; if (!c || !a.Actions?.includes('Purchase') || !(c.MSRP > 0)) continue; const to = Date.parse(a.Conditions?.EndDate || '') || 9e15; if (to < Date.now() || a.AffirmationId) continue; if (!best || c.ListPrice < best.now) best = { now: c.ListPrice, list: Math.max(c.MSRP, c.ListPrice), cur: c.CurrencyCode } }
    return best && { list: inUsd(best.list, best.cur), now: inUsd(best.now, best.cur) };
  }
  function msItem(i, p) {
    const l = p?.LocalizedProperties?.[0]; if (!l) return null;
    const img = (t, w) => { const u = l.Images?.find(x => x.ImagePurpose == t)?.Uri; return u ? sized(u, w) : '' }, t = Date.parse(p.MarketProperties?.[0]?.OriginalReleaseDate || '') || 0;
    return { id: 'x' + i.toLowerCase(), pid: i, t: clean(l.ProductTitle).replace(/ (for |- |\()?(PC|Windows)( edition)?\)?$/i, ''), tags: XTAG[p.Properties?.Category] || [], dev: clean(l.DeveloperName || l.PublisherName), year: year(t), rel: t && t < 4e12 ? day(t) : '', time: t, about: plain(l.ShortDescription || l.ProductDescription).slice(0, 400), tall: img('Poster', 400) || img('BoxArt', 400), wide: img('SuperHeroArt', 1600) || img('TitledHeroArt', 1600), url: `https://www.xbox.com/en-US/games/store/game/${i}`, ...(msCost(p) || {}) };
  }
  async function xboxShop(kept) {
    const reco = n => read(`https://reco-public.rec.mp.microsoft.com/channels/Reco/V8.0/Lists/Computed/${n}?Market=US&Language=EN&ItemTypes=Game&deviceFamily=Windows.Desktop&count=60&skipitems=0`, kept || 12 * HOUR).then(p => (JSON.parse(p.body).Items || []).map(x => String(x.Id).toUpperCase()));
    const got = await Promise.allSettled([reco('TopPaid'), reco('Deal'), reco('New')]); let ids = got.flatMap(x => x.value || []);
    /* the store's charts did not answer: the PC catalogue of Game Pass is also on sale there */
    if (!ids.length) ids = JSON.parse((await read(`https://catalog.gamepass.com/sigls/v2?id=${LISTS.all}&language=en-us&market=US`, kept || 6 * HOUR)).body).filter(x => x.id).map(x => x.id.toUpperCase());
    ids = [...new Set(ids)].filter(i => /^\w{12}$/.test(i)).slice(0, 160); const prod = await products(ids, null, kept), l = ids.map(i => msItem(i, prod[i])).filter(x => x?.list > 0);
    if (l.length) { ITEMS.xbox = l; joinShops(); draw() }
  }
  /* CheapShark follows the prices of about 15 PC stores in dollars, and answers without a key or an account. It is asked for Epic's shelf twice a day,
     and for the other stores when a game's page is opened. Its own link takes the owner to the store, as it asks.
     It goes on listing Epic's giveaways after they end, so a price of nothing on Epic is left to Epic's own list of free games */
  const SHARK = 'https://www.cheapshark.com/api/1.0/', OTHER = {}, MAIN = { Steam: 'steam', GOG: 'gog', 'Epic Games Store': 'epic' }; let sharkRest = 0, sharkAt = null;
  const shark = async (q, age) => { if (Date.now() < sharkRest) throw 'resting'; try { return JSON.parse((await read(SHARK + q, age)).body) } catch (e) { sharkRest = Date.now() + HOUR * 1000; throw e } };
  const sharkStores = () => sharkAt ??= shark('stores', 14 * DAY / 1000).then(l => new Map(l.filter(x => +x.isActive).map(x => [String(x.storeID), clean(x.storeName)]))).catch(e => { sharkAt = null; throw e });
  const sharkOffer = d => ({ list: +d.normalPrice || 0, now: +d.salePrice || 0, url: link('https://www.cheapshark.com/redirect?dealID=' + d.dealID) });
  async function epicShop(kept) {
    const got = await Promise.allSettled(['onSale=1&minimumReviewCount=500&sortBy=DealRating', 'minimumReviewCount=3000&sortBy=Reviews', 'onSale=1&AAA=1&sortBy=Release'].map(q => shark('deals?storeID=25&pageSize=60&' + q, kept || 12 * HOUR))), l = [], seen1 = new Set;
    for (const d of got.flatMap(g => g.value || [])) {
      const k = norm(d.title), o = sharkOffer(d), t = (+d.releaseDate || 0) * 1000; if (!k || seen1.has(k) || !(o.list > 0) || !(o.now > 0) || NOTGAME.test(d.title)) continue; seen1.add(k);
      l.push({ id: 'd' + hash(k).toString(36), t: clean(d.title), tags: [], time: t, year: year(t), rel: t ? day(t) : '', soon: t > Date.now() ? 1 : 0, tall: /epicgames\.com\//.test(d.thumb) ? link(d.thumb) : '', ...o, ...(+d.steamAppID ? { steam: +d.steamAppID } : {}) });
    }
    if (l.length) { ITEMS.epic = l; joinShops(); draw(); const s = l.filter(x => x.steam && !x.tall).map(x => 's' + x.steam); if (s.length) { await assets(s); for (const x of l) { const g = more[x.id]; if (g && x.steam) g.app0 = 's' + x.steam } draw() } }
  }
  async function shopsFor(g) {
    const k = keyOf(g), id = /^s\d+$/.test(k) ? k : g.app0 || ''; if (g.soon || g.old || OTHER[g.id]?.at > Date.now() - 6 * HOUR * 1000) return; (OTHER[g.id] ??= { l: [] }).at = Date.now();
    try {
      const names = await sharkStores(), l = (await shark(`deals?pageSize=60&${/^s\d+$/.test(id) ? 'steamAppID=' + id.slice(1) : 'exact=1&title=' + encodeURIComponent(g.t)}`, 6 * HOUR)).filter(d => names.has(String(d.storeID)) && +d.normalPrice > 0 && (+d.salePrice > 0 || names.get(String(d.storeID)) != 'Epic Games Store')), by = new Map;
      for (const d of l) { const s = names.get(String(d.storeID)), o = by.get(s); if (!o || +d.salePrice < +o.salePrice) by.set(s, d) }
      for (const [s, d] of by) if (MAIN[s] && s != 'Steam') { cost(g.id, MAIN[s], OFFER[g.id]?.[MAIN[s]]?.deal ? OFFER[g.id][MAIN[s]] : sharkOffer(d)); if (g.stores && !g.stores.includes(MAIN[s])) g.stores = [...g.stores, MAIN[s]] }
      OTHER[g.id].l = [...by].filter(([s]) => !MAIN[s]).map(([s, d]) => { const o = sharkOffer(d); return { s: 'other', n: s, ...o, off: Math.max(0, Math.round((1 - o.now / o.list) * 100)) } });
      const id1 = l[0]?.gameID; if (id1 && !LOWS[g.id]) { const r = (await shark('games?ids=' + id1, 3 * DAY / 1000))[id1], low = +r?.cheapestPriceEver?.price; if (low > 0) LOWS[g.id] = low }
      draw(0);
    } catch { delete OTHER[g.id].at }
  }
  /* IsThereAnyDeal: today's deals of the three stores, and every store's price for the games on screen */
  const DEALAGE = 10 * HOUR * 1000; let dealt = {};
  const offerOf = o => ({ list: inUsd(o.list, o.money), now: inUsd(o.now, o.money), url: link(o.url), deal: 1 });
  function takeDeal(k, d) { for (const o of d.offers) if (o.shop != 'steam') { cost(k, o.shop, offerOf(o)); const g = app.cat(k); if (g?.stores && !g.stores.includes(o.shop)) g.stores = [...g.stores, o.shop] } if (d.low) LOWS[k] = inUsd(...d.low) }
  async function dealsFor(keys) {
    if (!app.itad.on) return; keys = [...new Set(keys)].filter(k => /^s\d+$/.test(k) && !(Date.now() - dealt[k] < DEALAGE)).slice(0, 800);
    for (let i = 0; i < keys.length; i += 200) { const some = keys.slice(i, i + 200), l = await run('deals_read', { apps: some.map(k => +k.slice(1)), shop: null, country: where() }); some.forEach(k => dealt[k] = Date.now()); l.forEach(d => takeDeal('s' + d.app, d)); draw() }
  }
  async function dealShops() {
    app.itad.on = await run('deals_key', { key: null }) ? 1 : 0; if (!app.itad.on) return;
    for (const s of ['epic', 'gog', 'xbox']) try { const l = await run('deals_read', { apps: [], shop: s, country: where() }); if (l.length) { const had = ITEMS[s] || [], names = new Set(l.map(d => norm(d.title))); ITEMS[s] = [...l.map(d => ({ id: 'd' + hash(norm(d.title)).toString(36), t: clean(d.title), tags: [], tall: link(d.art), low: d.low ? inUsd(...d.low) : 0, ...offerOf(d.offers[0]) })), ...had.filter(x => !names.has(norm(x.t)))] } } catch (e) { app.itad.err = String(e); break }
    joinShops(); draw();
    await dealsFor([...S().wish.map(w => steamId(w.id)), ...CAT.map(g => g.id), ...[...groups.values()].flatMap(s => s.m.map(g => g.id))]).catch(() => {});
  }
  const twice = async (on, f) => { if (on) { await f(KEPT).catch(() => {}); await f() } };
  const others3 = () => Promise.allSettled([['epic', epicShop], ['gog', gogShop], ['xbox', xboxShop], ['itch', itchShop]].map(([k, f]) => twice(app.shopOn(k), f).finally(() => step('shop')))).then(dealShops);
  const priceNote = (p, land) => { const t = p.map(x => x.s); return [t.includes('steam') && `Steam's price is its own for ${land}.`, t.some(s => s != 'steam') && (app.itad.on ? 'The other stores come from IsThereAnyDeal and CheapShark.' : 'The other stores show their United States price, from CheapShark and the stores themselves. Yours can differ.')].filter(Boolean).join(' ') };

  /* ---------- what is being built in the background ----------
     Everything that takes a while says so in the header: what it is, and how far */
  const jobs = new Map;
  const job = (k, t, d = '', n = 0, of = 0) => { const o = jobs.get(k); jobs.set(k, { t, d, n, of, at: o?.at || Date.now() }); app.drawJobs() }, jobEnd = k => { if (jobs.delete(k)) app.drawJobs() };
  const during = async (k, t, d, fn) => { job(k, t, d); try { return await fn() } finally { jobEnd(k) } };

  /* ---------- series ---------- */
  /* Games that belong together. Steam names the franchise of many games, and the rest share the start of their name and their studio.
     Everything is read through the page cache, a few names a minute, so a big library fills in over its first evenings */
  const EDITIONS = /\b(?:(?:the )?(?:definitive|complete|ultimate|deluxe|gold|goty|game of the year|anniversary|\d+th anniversary|enhanced|special|legendary|premium|standard|digital|royal|final|director'?s|collector'?s|remastered|extended)(?: (?:edition|cut|collection|version))|goty|remastered|redux|scholar of the first sin)\b/gi;
  const whole = t => clean(t).replace(/\([^)]*\)/g, ' ').replace(EDITIONS, ' ').replace(/[\s:–-]+$/, '').replace(/\s+/g, ' ').trim();
  const flatName = t => whole(t).toLowerCase().replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  /* "Dark Souls III" and "Dark Souls: Remastered" both start from "Dark Souls" */
  function stem(t) {
    let r = whole(t).split(/\s*:\s+|\s+[–-]\s+/)[0].trim(), k;
    if (k = r.match(/^(.{3,}?)\s+(?:[IVX]{1,5}|\d{1,2}|(?:19|20)\d\d)$/)) r = k[1]; else if (k = r.match(/^(.{4,}?)\s+(?:II|III|IV|VI{0,3}|IX|XI{0,3}|XI?V|XVI?)\b/)) r = k[1];
    return r.replace(/\s+(?:part|episode|chapter|vol\.?|volume|season)$/i, '');
  }
  const NOTGAME = /\b(demo|soundtrack|ost|artbook|art book|season pass|playtest|dedicated server|benchmark|beta|test server|creation kit|editor|sdk|dlc|expansion pass|upgrade|bundle|trilogy|collection pack|prologue|trailer|companion)\b/i;
  const begins1 = (t, r) => { const a = flatName(t), b = flatName(r); return a == b || a.startsWith(b + ' ') };
  let groups = new Map, serBusy = 0, serAt = null;
  /* a series rarely changes, so a name is asked about again only after two weeks. New games in the library ask at once */
  const AGAIN = 14 * DAY;
  /* Steam only lists what it sells, and dates a game by the day it came to Steam. Wikidata has the first release, the place in the series,
     and every other game of it, on consoles and what no store sells any more. Those are kept apart (`x`), so a new reading of Steam does not lose them */
  const MINOR = ['Q16070115', 'Q65963104', 'Q209163', 'Q1066707', 'Q848991', 'Q61475894'], SMALL = ['Q94', 'Q48493', 'Q1194799', 'Q192944', 'Q631229', 'Q631220', 'Q186437'];
  const both = o => { const seen = new Set(o.m.map(g => flatName(g.t))), ids = new Set(o.m.map(g => g.id)); return [...o.m, ...(o.x || []).filter(g => !ids.has(g.id) && !seen.has(flatName(g.t))).map(oldPage)] };
  /* the year a game first came out, where its series knows it. Steam often only knows the day it came to Steam */
  const born = new Map;
  const putSet = (k, o) => { const m = both(o); for (const g of o.m) if (g.first && isFinite(g.first)) born.set(g.id, year(g.first)); if (m.length > 1) groups.set(k, { id: k.replace(/ /g, '-'), n: o.n, m }); else groups.delete(k); app.serStale(); lazy() };
  async function inOrder(next, keys) {
    const ask = async u => { const r = await read(u, 60 * DAY / 1000), j = JSON.parse(r.body); if (j.error) throw 'refused'; await sleep(Date.now() / 1000 - r.at < 5 ? 1200 : 5); return j };
    const val = (x, p) => (x.claims?.[p] || []).map(c => c.mainsnak?.datavalue?.value).filter(Boolean), l = keys.filter(k => next[k]?.m?.length && !(Date.now() - next[k].w2 < 60 * DAY)), say = (t, n) => { if (l.length > 2) job('series', 'Series', t, n, l.length) };
    /* the Steam numbers of all of them, forty at a time */
    const part = new Map, ids = [...new Set(l.flatMap(k => next[k].m.map(g => g.id)).filter(i => /^s\d+$/.test(i)).map(i => i.slice(1)))];
    for (let i = 0; i < ids.length && i < 1600; i += 40) {
      say('Putting them in order', Math.floor(i / ids.length * l.length * .4));
      const at = (await ask(WD + 'query&list=search&srlimit=50&srprop=&srsearch=' + encodeURIComponent('haswbstatement:' + ids.slice(i, i + 40).map(i => 'P1733=' + i).join('|')))).query.search.map(x => x.title).filter(x => /^Q\d+$/.test(x));
      for (const x of Object.values(at.length ? (await ask(WD + 'wbgetentities&props=claims&ids=' + at.join('%7C'))).entities : {})) {
        const days = val(x, 'P577').map(v => Date.parse(String(v.time).slice(1, 11).replace(/-00/g, '-01'))).filter(t => t > 0), nth = (x.claims?.P179 || []).flatMap(c => c.qualifiers?.P1545 || []).map(q => parseFloat(q.datavalue?.value)).find(v => v > 0);
        for (const a of val(x, 'P1733')) part.set('s' + a, { first: days.length ? Math.min(...days) : 0, nth, of: val(x, 'P179').map(v => v.id).filter(i => /^Q\d+$/.test(i)) });
      }
    }
    /* which series each group is: the one most of its games name, and its name must be like theirs when only one does */
    const pick = new Map; for (const k of l) { const n = {}; for (const g of next[k].m) for (const q of part.get(g.id)?.of || []) n[q] = (n[q] || 0) + 1; pick.set(k, Object.entries(n).sort((a, b) => b[1] - a[1])) }
    const qs = [...new Set([...pick.values()].flatMap(a => a.map(x => x[0])))], names = {};
    for (let i = 0; i < qs.length; i += 50) for (const [q, x] of Object.entries((await ask(WD + 'wbgetentities&props=labels&languages=en&languagefallback=1&ids=' + qs.slice(i, i + 50).join('%7C'))).entities)) names[q] = x.labels?.en?.value || '';
    let n = 0, bad = 0;
    for (const k of l) {
      const o = next[k]; say(`Looking for every ${o.n}`, Math.floor(l.length * .4 + n++ * .6));
      /* what is done is kept as it goes, so closing the app does not start it over */
      if (n % 5 == 0) facts.keep('_series', next);
      try {
      for (const g of o.m) { const x = part.get(g.id); if (x) { if (x.first) g.first = Math.min(x.first, g.first || Infinity); if (x.nth) g.nth = x.nth } }
      const q = pick.get(k).find(([q, c]) => begins1(names[q] || '', o.n) || begins1(o.n, names[q] || '-') || c > 2)?.[0];
      if (q) {
        const at = (await ask(WD + 'query&list=search&srlimit=50&srprop=&srsearch=' + encodeURIComponent(`haswbstatement:P179=${q} haswbstatement:P31=Q7889|P31=Q4393107`))).query.search.map(x => x.title).filter(x => /^Q\d+$/.test(x));
        const all = at.length ? await wdGames('ids=' + at.join('%7C'), at) : [], now = Date.now();
        o.x = all.filter(g => !g.is.some(i => MINOR.includes(i)) && !NOTGAME.test(g.t) && !(g.on.length && g.on.every(p => SMALL.includes(p))) && isFinite(g.first) && g.first < now).sort((a, b) => a.first - b.first).slice(0, 30).map(({ is, on, ...g }) => g);
        /* the same game under both: the first release and the place come from Wikidata */
        for (const g of o.m) for (const x of o.x) if (x.id == g.id || flatName(x.t) == flatName(g.t)) { g.first = Math.min(x.first, g.first || Infinity); g.nth ||= x.nth || undefined }
      }
      o.w2 = Date.now(); const s = groups.get(k); if (s) for (const g of s.m) { const x = o.m.find(y => y.id == g.id); if (x) { g.first = x.first; g.nth = x.nth } } putSet(k, { ...o, m: s ? s.m.filter(g => o.m.some(y => y.id == g.id)) : o.m.map(({ cost, ...g }) => { if (cost && !INFO[g.id]) INFO[g.id] = cost; return more[g.id] ??= g }) });
      bad = 0;
      } catch { if (++bad > 3) break; o.w2 = Date.now() - 59 * DAY }
    }
  }
  /* which name a game is looked up by: its franchise when the title really carries it, or the start of its title */
  function nameOf(t, k) { const f = (ART[k]?.[6]?.f || []).map(x => x.replace(/\s+(series|franchise|universe)$/i, '')).filter(x => flatName(x).length > 2 && flatName(t).includes(flatName(x))).sort((a, b) => a.length - b.length)[0]; return f || stem(t) }
  async function oneSet(name, mine) {
    const q = [listing('count=50&term=' + encodeURIComponent(name.toLowerCase()), 5 * 24 * HOUR)], byF = mine.some(g => ART[keyOf(g)]?.[6]?.f?.some(f => flatName(f).startsWith(flatName(name))));
    const fr = byF && mine.flatMap(g => ART[keyOf(g)]?.[6]?.f || []).find(f => flatName(f).startsWith(flatName(name))); if (fr) q.push(listing('count=50&franchise=' + encodeURIComponent(fr), 5 * 24 * HOUR));
    const l = (await Promise.all(q)).flat().filter((g, i, a) => a.findIndex(x => x.id == g.id) == i && !NOTGAME.test(g.t) && (fr || begins1(g.t, name)));
    if (l.length > 1) await assets(l.map(g => g.id));
    const by = new Set(mine.flatMap(g => ART[keyOf(g)]?.[6]?.by || []).map(flatName)), info = g => ART[g.id]?.[6];
    const fit = l.filter(g => { const i = info(g); if (!i || i.type) return false; if (mine.some(m => keyOf(m) == g.id)) return true; if (fr && i.f.includes(fr)) return true; return begins1(g.t, name) && i.by.some(x => by.has(flatName(x))) });
    /* two editions of one game are one member: the owned one, or the one most people reviewed */
    const best = new Map; for (const g of fit) { const k = flatName(g.t), o = best.get(k), w = x => (own(x) ? 1e9 : 0) + (x.rev?.[1] || 0); if (!o || w(g) > w(o)) best.set(k, g) }
    let m = [...best.values()]; if (m.length > 20) m = m.sort((a, b) => !!own(b) - !!own(a) || begins1(b.t, name) - begins1(a.t, name) || (b.rev?.[1] || 0) - (a.rev?.[1] || 0)).slice(0, 20);
    return m.map(g => { const o = more[g.id] = Object.assign(more[g.id] || {}, g, { time: info(g).at || g.time, dev: g.dev || info(g).by[0] || '' }); if (!info(g).soon && o.time && o.time < Date.now()) { o.soon = 0; o.year = year(o.time) } return o });
  }
  /* the names in the library when the series were last looked for. New games ask again, a moment after they stopped arriving:
     the first run opens with an empty library, and its games come later */
  let serFor = -1, serT = 0;
  const serHow = () => S().games.length + (S().before || []).length;
  const serSoon = () => { if (serFor < 0 || serBusy || serFor == serHow()) return; clearTimeout(serT); serT = setTimeout(() => { if (!live() || serBusy || serFor == serHow()) return; naming ? serSoon() : series().catch(() => {}) }, 2500) };
  /* the names of the library, each with its games */
  const byName = () => { const S1 = S(), by = new Map; for (const g of [...S1.games.filter(g => app.counts(g)), ...(S1.before || [])]) { const n = nameOf(g.t, keyOf(g)), k = flatName(n); if (k.length < 3) continue; (by.get(k) || by.set(k, { n, l: [] }).get(k)).l.push(g) } return by };
  /* what was read before shows at once, from the moment the app opens. Nothing is asked for it */
  function seriesKept(by = byName()) {
    const was = kept._series || {}, fresh = new Map;
    for (const k of by.keys()) if (was[k]?.m?.length) {
      for (const g of was[k].m) if (g.first && isFinite(g.first)) born.set(g.id, year(g.first));
      const m = both({ ...was[k], m: was[k].m.map(({ cost, ...g }) => { if (cost && !INFO[g.id]) INFO[g.id] = cost; return more[g.id] ??= g }) });
      if (m.length > 1) fresh.set(k, { id: k.replace(/ /g, '-'), n: was[k].n, m });
    }
    groups = fresh; app.serStale();
  }
  async function series() {
    if (serBusy) return; serBusy = 1; const had = serHow();
    try {
      const by = byName(), was = kept._series || {}, missed = []; let asked = 0, bad = 0;
      seriesKept(by);
      /* the names with the most play go first */
      const order = [...by].sort((a, b) => (was[a[0]]?.at || 0) - (was[b[0]]?.at || 0) || b[1].l.length - a[1].l.length || b[1].l.reduce((n, g) => n + (g.hrs || 0), 0) - a[1].l.reduce((n, g) => n + (g.hrs || 0), 0)), next = {};
      for (const [k] of by) if (was[k]) next[k] = was[k];
      const due = order.filter(([k]) => !(next[k] && Date.now() - next[k].at < AGAIN)).slice(0, 121); let nth = 0;
      for (const [k, v] of due) {
        if (asked++ > 120 || !live()) break;
        serAt = { n: nth, of: due.length, t: v.n }; if (due.length > 2) job('series', 'Series', next[k] ? `Checking ${v.n} for new games` : `Looking for ${v.n}`, nth, due.length); nth++; app.cur == 'series' && !document.hidden ? app.render(1) : nth % 4 == 1 && lazy();
        const at = Date.now(); let m; try { m = await oneSet(v.n, v.l); bad = 0 } catch { if (++bad > 3) break; missed.push([k, v.n]); continue }
        const old = new Map((next[k]?.m || []).map(g => [g.id, g])); next[k] = { n: v.n, at, w2: m.every(g => old.has(g.id)) ? next[k]?.w2 : 0, x: next[k]?.x, m: m.map(g => ({ ...g, first: old.get(g.id)?.first, nth: old.get(g.id)?.nth, hits: undefined, cost: INFO[g.id]?.slice(0, 15) })) };
        putSet(k, { ...next[k], m });
        if (asked % 10 == 0) facts.keep('_series', next);
        await sleep(Date.now() - at < 150 ? 20 : 900);
      }
      /* a name that failed while others answered is left until tomorrow, so it is not the first thing asked at every start */
      if (bad < 3) for (const [k, n] of missed) next[k] = { ...next[k], n: next[k]?.n || n, at: Date.now() - AGAIN + DAY };
      facts.keep('_series', next); await inOrder(next, order.map(x => x[0])).catch(() => {}); facts.keep('_series', next);
    } finally { serBusy = 0; serAt = null; serFor = had; serSoon(); jobEnd('series'); app.serStale(); lazy() }
  }

  /* ---------- which Steam game a name belongs to ---------- */
  const known = [];
  const norm = t => { const w = app.words(clean(t)).join(' '); return w || clean(t).toLowerCase() };
  const close = (a, b) => { const x = app.words(clean(a)), y = app.words(clean(b)), n = x.filter(w => y.includes(w)).length; return !x.length || !y.length ? 0 : x.join('') == y.join('') ? 1 : 2 * n / (x.length + y.length) };
  async function find1(name) {
    const q = app.words(clean(name)).join(' '); if (!q) return [];
    try { const l = await listing('count=15&term=' + encodeURIComponent(q), 30 * 24 * HOUR); return l.map(g => ({ g, s: close(name, g.t) })).sort((a, b) => b.s - a.s) } catch { return Object.assign([], { bad: 1 }) }
  }

  /* the list under Steam's own search box, which also knows a name from its first letters */
  async function begins(q) {
    try {
      const h = (await read('https://store.steampowered.com/search/suggest?f=games&cc=US&l=english&realm=1&use_store_query=1&term=' + encodeURIComponent(q.trim().toLowerCase()), 7 * 24 * HOUR)).body;
      return [...new DOMParser().parseFromString(h, 'text/html').querySelectorAll('a[data-ds-appid]')].map(a => ({ id: 's' + a.dataset.dsAppid, app: a.dataset.dsAppid, t: clean(a.querySelector('.match_name')?.textContent.trim() || ''), tags: [], stores: ['steam'] })).filter(g => g.t && /^s\d+$/.test(g.id));
    } catch { return [] }
  }

  /* games for what the owner is typing. The end of a name may still be missing, so what Steam returns is kept in its order */
  async function onSteam(q) {
    const mine = known.filter(k => close(q, k.t) == 1).map(k => k.g), [half, full] = await Promise.all([begins(q), find1(q)]), all = new Map(full.map(x => [x.g.id, x.g]));
    const l = [...half.map(g => all.get(g.id) || g), ...all.values()].filter((g, i, a) => a.findIndex(x => x.id == g.id) == i && !mine.some(m => m.id == g.id)).slice(0, 12); assets(l.map(g => g.id)).then(() => {});
    return [...mine, ...l];
  }
  /* any game ever made: Steam knows what is sold today, Wikidata also knows consoles and what no store sells any more. Its cover comes from the game's Wikipedia page */
  const GAME = ['Q7889', 'Q16070115', 'Q4393107', 'Q65963104'], WD = 'https://www.wikidata.org/w/api.php?format=json&action=';
  const ask = async (u, age = 30 * 24 * HOUR) => JSON.parse((await read(u, age)).body);
  async function wiki(q) {
    const is = GAME.map(x => 'P31=' + x).join('|'), w = app.words(q); if (!w.length) return [];
    const ids = (await ask(WD + 'query&list=search&srlimit=12&srsearch=' + encodeURIComponent(`haswbstatement:${is} ${w.join(' ')}*`))).query.search.map(x => x.title).filter(x => /^Q\d+$/.test(x)); return ids.length ? wdGames('ids=' + ids.join('%7C'), ids) : [];
  }
  /* what Wikidata knows of up to 50 games, with their pictures */
  async function wdGames(which, ids) {
    const e = (await ask(WD + 'wbgetentities&props=labels|claims|sitelinks&languages=en&languagefallback=1&sitefilter=enwiki&' + which)).entities, val = (x, p) => (x.claims?.[p] || []).map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
    /* who made it and what kind of game it is are entries of their own */
    const link1 = x => [...val(x, 'P178').slice(0, 1), ...val(x, 'P136').slice(0, 4)].map(v => v.id).filter(i => /^Q\d+$/.test(i)), more1 = [...new Set(Object.values(e).flatMap(link1))].slice(0, 50), names1 = more1.length ? (await ask(WD + 'wbgetentities&props=labels&languages=en&languagefallback=1&ids=' + more1.join('%7C')).catch(() => ({}))).entities || {} : {}, name1 = v => names1[v?.id]?.labels?.en?.value || '';
    const kind = x => [...new Set(val(x, 'P136').slice(0, 4).map(name1).filter(Boolean).map(t => t.replace(/\s*(video )?game$/i, '').replace(/^action-adventure$/i, 'Adventure').replace(/^role-playing$/i, 'RPG').replace(/^hack and slash$/i, 'Action').replace(/shooter$/i, 'Shooter').replace(/^./, c => c.toUpperCase())).map(t => /Shooter$/.test(t) ? 'Shooter' : t))].slice(0, 3);
    const critics = x => { const c = (x.claims?.P444 || []).find(c => c.qualifiers?.P447?.some(q => q.datavalue?.value?.id == 'Q150248') && /^\d{1,3}(\/100)?$/.test(c.mainsnak?.datavalue?.value || '')); return c ? Math.min(100, parseInt(c.mainsnak.datavalue.value)) : 0 };
    const l = (ids || Object.keys(e)).map(i => e[i]).filter(x => x?.labels?.en).map(x => { const app = String(val(x, 'P1733')[0] || ''), y = val(x, 'P577').map(v => +v.time?.slice(1, 5)).filter(Boolean); return { id: /^\d+$/.test(app) ? 's' + app : 'w' + x.id, ...(/^\d+$/.test(app) ? { app } : {}), t: x.labels.en.value, year: y.length ? Math.min(...y) : 0, dev: name1(val(x, 'P178')[0]), tags: kind(x), meta: critics(x), page: x.sitelinks?.enwiki?.title, is: val(x, 'P31').map(v => v.id), on: val(x, 'P400').map(v => v.id), first: Math.min(...val(x, 'P577').map(v => Date.parse(String(v.time).slice(1, 11).replace(/-00/g, '-01'))).filter(t => t > 0)), nth: (x.claims?.P179 || []).flatMap(c => c.qualifiers?.P1545 || []).map(q => parseFloat(q.datavalue?.value)).find(v => v > 0) || 0 } });
    const at = l.filter(g => g.page); if (at.length) try {
      const r = (await ask('https://en.wikipedia.org/w/api.php?format=json&action=query&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=500&pilicense=any&titles=' + encodeURIComponent(at.map(g => g.page).join('|')))).query, to = Object.fromEntries((r.redirects || []).map(x => [x.from, x.to])), im = Object.fromEntries(Object.values(r.pages).map(p => [p.title, p.thumbnail?.source]));
      at.forEach(g => { const u = im[to[g.page] || g.page] || ''; if (u.startsWith('https://upload.wikimedia.org/') && link(u)) g.pic = u });
    } catch {}
    return l;
  }
  /* the best known games of every year come with the app (ui/years.js, made by year-games.py, and only loaded on that page). Asking Wikipedia when a year
     was opened took up to nine requests in a row, and Wikimedia refused them, so the cards often never came */
  const bestBy = new Map;
  let years = null;
  function best(y, retry) {
    if (retry) { years = null; bestBy.clear() }
    if (bestBy.has(y)) return bestBy.get(y);
    bestBy.set(y, null);
    years ??= new Promise((ok, no) => { if (window.YEARS) return ok(window.YEARS); const s = document.createElement('script'); s.src = 'years.js'; s.onload = () => ok(window.YEARS); s.onerror = no; document.body.append(s) });
    years.then(all => {
      const l = (all[y] || []).map(([t, app, pic, dev, tags, page, meta, q]) => ({ id: app ? 's' + app : 'w' + q, ...(app ? { app } : {}), t, year: y, dev, tags, meta, page: page || t, ...(pic ? { pic: 'https://upload.wikimedia.org/' + pic } : {}) }));
      bestBy.set(y, l); if (app.cur == 'fill') app.render(1);
      /* Steam's own cover stands in for a game that has no picture of its own */
      const bare = l.filter(g => !g.pic && g.app); if (bare.length) assets(bare.map(g => g.id)).then(() => app.cur == 'fill' && app.render(1), () => {});
    }, () => { years = null; bestBy.set(y, 0); if (app.cur == 'fill') app.render(1) });
    return bestBy.get(y);
  }
  async function lookup(q) {
    /* the wider list may be slow, and its answer is kept for the next time when it comes too late */
    const [a, b, c, d] = await Promise.all([onSteam(q).catch(() => []), Promise.race([wiki(q).catch(() => null), sleep(4000).then(() => null)]), run('book_search', { q }).catch(() => []), run('old_search', { q }).catch(() => [])]), low = q.trim().toLowerCase(), all = [...a];
    for (const g of [...(b || []), ...c.map(x => ({ id: x.steam ? 's' + x.steam : 'n' + hash(norm(x.name)).toString(36), ...(x.steam ? { app: String(x.steam) } : {}), t: x.name.replace(/ \((19|20)\d\d\)$/, ''), year: +(x.name.match(/ \(((?:19|20)\d\d)\)$/)?.[1] || 0), tags: [] })), ...d.map(x => ({ id: 'n' + hash(norm(x.name)).toString(36), t: x.name, year: 0, tags: [], pic: x.tall, on: x.on }))]) {
      const o = all.find(x => x.id == g.id || close(x.t, g.t) == 1 && (!x.year || !g.year || Math.abs(x.year - g.year) < 2)); if (o) { o.year ||= g.year; o.pic ||= g.pic; o.page ||= g.page; o.dev ||= g.dev; o.meta ||= g.meta; if (!o.tags?.length) o.tags = g.tags } else all.push(g);
    }
    await assets(all.map(g => g.id)).catch(() => {}); const w = low.split(/[^\p{L}\p{N}]+/u).filter(Boolean), n = g => { const t = g.t.toLowerCase(), v = t.split(/[^\p{L}\p{N}]+/u); return (t == low ? 3 : t.startsWith(low) ? 2 : t.includes(low) ? 1 : 0) + w.filter(x => v.some(y => y.startsWith(x))).length / Math.max(1, w.length) }, near = all.filter(g => n(g) >= Math.min(.99, .5 + .17 * (w.length > 2)));
    all.forEach(g => { const a = ART[g.id]?.[6]; if (a) { g.year ||= year(a.at); g.dev ||= a.by[0] } });
    const l = near.map(g => pic(g).length || !g.pic ? { ...g, pic: '' } : g).sort((x, y) => n(y) - n(x)); l.late = !b && !c.length && !d.length; return l;
  }
  /* games that no list of the store has: taken off sale, made for a console, or never sold there. They still have a page */
  let gone = { q: '', l: [] };
  const others = q => gone.q == q.trim().toLowerCase() ? gone.l.filter(g => !own(g) && !app.cat(g.id)?.stores?.length) : [];
  function oldPage(g) { return more[g.id] ??= { stores: [], soon: 0, meta: 0, time: 0, dev: '', rel: g.year ? String(g.year) : '', ...g, tags: g.tags || [], old: 1, ...(g.pic ? { tall: g.pic } : {}) } }
  /* what Wikipedia says about a game that has no store page */
  async function told(g) {
    if (INFO[keyOf(g)]?.[8] && (g.dev || g.app) && pic(g).length || g.said == 2) return; g.said = 2;
    const a = ART[keyOf(g)]?.[6]; if (a?.about) { g.about = a.about; g.dev ||= a.by[0] || ''; g.year ||= year(a.at); return draw(50) }
    try {
      let at = g.page; if (!at) { const w = (await wiki(g.t)).find(x => close(x.t, g.t) == 1 && (!x.year || !g.year || Math.abs(x.year - g.year) < 2)); if (!w) return; at = w.page; g.year ||= w.year; g.dev ||= w.dev; g.meta ||= w.meta; if (!g.tags?.length) g.tags = w.tags; if (w.pic && !pic(g).length) { if (g.at && !g.img) g.img = w.pic; else g.tall ||= w.pic } }
      if (!at) return;
      const p = Object.values(JSON.parse((await read('https://en.wikipedia.org/w/api.php?format=json&action=query&redirects=1&prop=extracts&exintro=1&explaintext=1&titles=' + encodeURIComponent(at), 30 * 24 * HOUR)).body).query.pages)[0];
      if (p?.extract) { g.about = p.extract.replace(/\s+/g, ' ').split(/(?<=\.) (?=[A-Z])/).reduce((a, x) => a.length + x.length < 520 ? a + ' ' + x : a, '').trim(); g.from = 'Wikipedia'; draw(50) }
    } catch { g.said = 0 }
  }

  /* everything about one game is asked again, also what an earlier answer said was missing. `p` is another game that the owner chose for it */
  async function again(id, p) {
    let g = app.game(id); if (!g) return; const s = S(), was = keyOf(g);
    if (p && (p.app ? 's' + p.app : p.id) != was && !app.copies(g).some(c => c.src == 'steam')) {
      remember(p); const o = s.games.find(x => x != g && keyOf(x) == p.id && !x.alone && !g.alone);
      if (o) { app.withUndo(`Joined with ${o.t}, which was already in your library`, () => app.join(app.game(o.id), app.game(id))); return app.go('game-' + o.id) }
      app.withUndo(`Matched with ${p.t}`, () => { const g = app.game(id); Object.assign(g, { app: p.app, asked: 2, tags: p.tags?.slice() || [], year: p.year || 0, dev: p.dev || '', meta: 0, got: 0, tot: 0, pct: 0 }); if (g.src == 'local') g.t = p.t; for (const k of ['tall', 'wide', 'app0', 'mine', 'noart', 'odd', 'cover0', 'hero0', 'logo0']) delete g[k]; delete g.said; if (!p.app) { delete g.app; Object.assign(g, { tall: p.pic || '', page: p.page, meta: p.meta || 0, noart: p.pic ? 0 : 1 }) } });
      g = app.game(id); if (!p.app) { told(g); return draw(50) }
    } else { delete g.noart; delete g.app0; if (!g.app) delete g.asked; app.toast(`Reading ${g.t} again`) }
    ver++; const k = keyOf(g); pic(g).concat(pic(g, 1)).forEach(u => bad.delete(u)); for (const u of [...bad]) if (/^s\d+$/.test(k) && u.includes(`/${k.slice(1)}/`)) bad.delete(u);
    delete logos[k]; delete listed[k]; seen[k] = 0;
    if (/^s\d+$/.test(k)) { const a = ART[k]; delete ART[k]; await assets([k], 0, 0); ART[k] ??= a; want(k, 1, 0); await list1(k, 0); await mine(g).catch(() => {}) } else names();
    app.sync(); app.save(); draw(0);
  }

  /* Steam lets a PC ask about 200 times in 5 minutes and then refuses its whole store, the sign-in window too. The wait after a refusal is in net.rs */
  /* ---------- a slow, polite line of details to read. 1 is what the owner looks at now, 3 can wait ---------- */
  // a page that Steam would not send again keeps its old date, so when it was last asked is kept apart. Without it the same page is asked for without end
  const queue = new Map, tried = {}; let busyQ = 0, hold = 0, nowK = '';
  function want(k, rank = 2, age = 7 * DAY) { if (!/^s\d+$/.test(k) || (seen[k] && Date.now() - seen[k] < age) || (age && Date.now() - (tried[k] || 0) < 6e5)) return; const o = queue.get(k); if (!o || o.rank > rank) queue.set(k, { rank, age }); work() }
  async function work() {
    if (busyQ) return; busyQ = 1; let done = 0;
    while (queue.size) {
      if (done + queue.size > 5) job('details', 'Game details', 'Covers, facts and achievements', done, done + queue.size); done++;
      const [k, { rank, age }] = [...queue].reduce((a, b) => b[1].rank < a[1].rank ? b : a);
      if (hold > Date.now()) await sleep(Math.min(5000, hold - Date.now()));
      if (hold > Date.now()) continue;
      queue.delete(k); nowK = k;
      try { const asked = await details(k, Math.round(age / 1000)); if (rank < 2 || !queue.size) draw(asked ? 500 : 900); else lazy(); if (asked) await sleep(2200) } catch (e) { hold = Date.now() + 6e4; if (!navigator.onLine) break; if (e != 'gone') queue.set(k, { rank: 3, age }) }
    }
    busyQ = 0; nowK = ''; jobEnd('details');
  }

  /* ---------- how long a game is ---------- */
  /* Nobody gives this away as a number, so it is read from the players: the hours of the last hundred who reviewed the game on Steam, through Steam's own
     open address. A game with nobody to play alone has no end, and a new one with few reviews says nothing yet */
  const longQ = new Set; let longOn = 0;
  const keptLong = () => kept._long ??= {}, longOf = k => { const x = keptLong()[k]; return x?.l || null };
  const endless = k => { const p = ART[k]?.[6]?.p; return p?.length ? !p.includes(2) : false };
  function long(k) {
    if (!/^s\d+$/.test(k) || endless(k)) return null; const x = keptLong()[k];
    if (!x || Date.now() - x.at > (x.l ? 90 : 20) * DAY) { longQ.add(k); longs() } return longOf(k);
  }
  async function longs() {
    if (longOn) return; longOn = 1; await sleep(1500);
    while (longQ.size && navigator.onLine) {
      const [k] = longQ; longQ.delete(k);
      try {
        const q = { appid: +k.slice(1), filter: 1, num_per_page: 100, languages: ['all'], purchase_type: 1 }, p = await read('https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?input_json=' + encodeURIComponent(JSON.stringify(q)), 30 * 24 * HOUR);
        const l = spanOf(JSON.parse(p.body).response?.reviews); keptLong()[k] = { at: Date.now(), l }; if (l) LEN[k] = Math.round(l[1]); facts.keep('_long', kept._long); draw(); await sleep(p.fresh ? 2500 : 5);
      } catch { break }
    }
    longOn = 0;
  }
  function spanOf(reviews) {
    const h = (reviews || []).filter(r => !r.refunded).map(r => (+r.author?.playtime_forever || 0) / 60).filter(x => x > 0).sort((a, b) => a - b); if (h.length < 30) return null;
    const at = p => +h[Math.floor(h.length * p)].toFixed(1); return [at(.25), at(.5), at(.75), h.length];
  }
  /* the games whose length helps today: the month's, the ones that were started, and the ones about to leave Game Pass */
  const longNow = () => { const s = S(); for (const g of s.games) if (app.counts(g) && !/done|archived/.test(g.stat) && (s.mon.ids.includes(g.id) || g.hrs >= 1 && Date.now() - g.last < 200 * DAY)) long(keyOf(g)) };
  addEventListener('online', () => { hold = 0; bad.clear(); work(); refresh() });

  /* ---------- achievements ---------- */
  /* a list keeps its order for good, because hand ticks are stored by place */
  function merge(k, list) {
    const old = ACH[k]; if (!old) return ACH[k] = list;
    const by = new Map(list.map(x => [x[5], x]));
    old.forEach((x, i) => { const n = by.get(x[5]); if (!n) return; old[i] = [n[0] || x[0], n[1] || x[1], n[2] ?? x[2], n[3], n[4] || x[4], x[5]]; by.delete(x[5]) });
    old.push(...by.values());
  }
  const icon = (id, f) => link(/^https:/.test(f) ? f : f ? `https://shared.akamai.steamstatic.com/community_assets/images/apps/${id}/${f}` : '');
  /* names, pictures and how many players have each one, from the game's public page on Steam */
  async function list1(k, age = 14 * 24 * HOUR) {
    if (!/^s\d+$/.test(k) || listed[k] && Date.now() - listed[k] < 14 * DAY) return;
    listed[k] = Date.now();
    const id = k.slice(1);
    try {
      const { body } = await read(`https://steamcommunity.com/stats/${id}/achievements/?l=english`, age), m = body.match(/"queryData":("(?:[^"\\]|\\.)*")/);
      if (!m) return;
      const q = JSON.parse(JSON.parse(m[1])).queries.map(x => x.state?.data).filter(Boolean), pc = q.find(x => x.percentages)?.percentages || {}, all = (q.find(x => x.groups && x.language)?.groups || []).flatMap(g => g.archived ? [] : g.achievements).filter(a => !a.archived);
      if (!all.length) return;
      merge(k, all.map(a => [plain(a.name), plain(a.description), pc[a.internal_key] == null ? null : Math.round(pc[a.internal_key] * 10) / 10, a.hidden ? 1 : 0, icon(id, a.icon_achieved), a.api_name]).sort((a, b) => (b[2] || 0) - (a[2] || 0)));
      facts.put(k); if (live()) { app.save(); draw() }
    } catch { listed[k] = 0 }
  }
  /* the best rated guides that players wrote on Steam, in English. null: still being asked */
  const guided = {};
  function guides(app, tag) {
    const k = app + tag, had = guided[k]; if (had) return had.l;
    const l = guided[k] = { l: null }, u = `https://steamcommunity.com/app/${app}/guides/?browsefilter=toprated${tag ? '&requiredtags%5B%5D=' + encodeURIComponent(tag) : ''}&requiredtags%5B%5D=english`;
    read(u, 7 * 24 * HOUR).then(({ body }) => {
      const d = new DOMParser().parseFromString(body, 'text/html');
      l.l = [...d.querySelectorAll('a.workshopItemCollection')].slice(0, 8).map(a => { const q = s => a.querySelector(s), t = s => plain(q(s)?.textContent || ''), id = +a.dataset.publishedfileid; return { t: t('.workshopItemTitle'), by: t('.workshopItemAuthorName'), n: +(q('.fileRating')?.getAttribute('src') || '').match(/(\d)-star/)?.[1] || 0, u: id ? `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}` : '', img: link(q('.workshopItemPreviewImage')?.getAttribute('src')) } }).filter(x => x.t && x.u);
    }).catch(() => { l.l = Object.assign([], { err: 1 }); setTimeout(() => { delete guided[k] }, 6e4) }).finally(() => draw(0));
    return null;
  }
  /* questions about this game that players answered on Arqade. The site has a tag for each game, so the name is tried in the ways its tags are
     written. Two requests for a game, kept for three weeks; the site allows 300 a day and says so when it wants to be left alone */
  const ARQ = 'https://api.stackexchange.com/2.3/', ARF = 'site=gaming&filter=' + encodeURIComponent('!*thgPh6ZH3Bh8kh4PXLp31l5GxXmsKAhFvin25Txx)yRm'), arq = {}; let arqWait = 0;
  const NUM = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16 }, ROM = Object.fromEntries(Object.entries(NUM).map(([a, b]) => [b, a]));
  function tagsOf(t) {
    const low = plain(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[™®©'’.]/g, '').replace(/&/g, ' and '), slug = x => x.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), bare = low.replace(/\b(game of the year|goty|definitive|ultimate|complete|enhanced|special|deluxe|gold|standard|remastered|anniversary|legendary|directors cut|hd)\b( edition)?|\bedition\b/g, ' ');
    const head = bare.split(/[:–—]| - /)[0], base = [low, bare, ...(/\b(\d{1,2}|[ivx]{2,4}|v)\s*$/.test(head) ? [head] : [])].map(slug).filter(x => x.length > 1), o = [];
    for (const b of base) for (const y of [b, b.replace(/(^|-)([ivx]+)(?=-|$)/g, (m, a, r) => NUM[r] ? a + NUM[r] : m), b.replace(/(^|-)(\d{1,2})(?=-|$)/g, (m, a, n) => ROM[n] ? a + ROM[n] : m)]) for (const z of [y, y.replace(/^the-/, ''), 'the-' + y]) if (z.length < 36 && !o.includes(z)) o.push(z);
    return o.slice(0, 18);
  }
  async function askArq(path, days) {
    if (Date.now() < arqWait) throw 0; const r = JSON.parse((await read(ARQ + path + '&' + ARF, days * 24 * HOUR)).body);
    if (r.backoff) arqWait = Date.now() + r.backoff * 1e3; if (r.error_message) { arqWait = Date.now() + 36e5; throw 0 } return r.items || [];
  }
  function stuck(g) {
    const k = g.id, had = arq[k]; if (had) return had.l; const e = arq[k] = { l: null, m: {} }, c = tagsOf(g.t);
    (async () => {
      if (!c.length) return e.l = []; const l = await askArq(`tags/${c.map(encodeURIComponent).join(';')}/info?pagesize=20`, 21), best = c.map(n => l.find(x => x.name == n)).find(x => x?.count);
      e.tag = best?.name || ''; e.l = best ? await askArq(`questions?order=desc&sort=votes&pagesize=100&tagged=${encodeURIComponent(e.tag)}`, 21) : [];
    })().catch(() => { e.l = []; setTimeout(() => { if (arq[k] == e) delete arq[k] }, 6e5) }).finally(() => draw(0)); return null;
  }
  const askKey = q => q.trim().toLowerCase().replace(/\s+/g, ' ');
  async function askStuck(g, q) {
    const e = arq[g.id], w = askKey(q); if (!e?.tag || w.length < 3 || w in e.m) return; e.m[w] = null; draw(0);
    try { e.m[w] = await askArq(`search/advanced?order=desc&sort=relevance&pagesize=20&answers=1&tagged=${encodeURIComponent(e.tag)}&q=${encodeURIComponent(w)}`, 14) } catch { delete e.m[w]; app.toast('Arqade did not answer. Try again in a while') } draw(0);
  }
  const stuckMore = (g, q) => arq[g.id]?.m[askKey(q)] || [], stuckAsking = (g, q) => arq[g.id]?.m[askKey(q)] === null, stuckAsked = (g, q) => !arq[g.id]?.tag || Array.isArray(arq[g.id].m[askKey(q)]);
  /* the last few with their dates, for the day the owner comes back to the game */
  const lately = (g, l) => { const x = l.filter(([k, t]) => k && t > 1e9).sort((a, b) => b[1] - a[1]).slice(0, 5); if (x.length) g.ul = Object.fromEntries(x) };
  /* the owner's own unlocked state, from the files Steam keeps on this PC. Returns what is new */
  async function mine(g, quiet) {
    const c = app.copies(g).find(c => c.src == 'steam'); if (!c?.ref) return localMine(g);
    const l = await run('achievements', { id: c.ref }).catch(() => null); if (!l) return [];
    const k = keyOf(g);
    merge(k, l.map(a => [clean(a.name), a.desc, null, a.hidden ? 1 : 0, link(a.icon), a.key]));
    const had = new Set(g.un || []), un = l.filter(a => a.at != null).map(a => a.key), fresh = g.un ? un.filter(x => !had.has(x)) : [];
    g.un = un; lately(g, l.map(a => [a.key, a.at])); if (!quiet) facts.put(k);
    return fresh.map(x => ACH[k].findIndex(a => a[5] == x)).filter(i => i >= 0);
  }
  /* what Playnite's achievements add-on knew, by Steam's own names and then by the names people read. A file of the game that says more wins */
  async function fromPlaynite(g) {
    const k = keyOf(g); await list1(k); if (!ACH[k]) return;
    const by = new Map(ACH[k].flatMap(a => [[norm(a[0]), a[5]], [String(a[5]).toLowerCase(), a[5]]])), got = g.pm.map(([id, name, at]) => [by.get(id.toLowerCase()) || by.get(norm(name)), at]).filter(x => x[0]), un = [...new Set(got.map(x => x[0]))];
    if (un.length <= (g.un?.length || 0)) return; g.un = un; lately(g, got); g.sv = 'Playnite';
    const at = got.map(x => x[1]).filter(t => t > 1e9).sort((a, b) => a - b), P = kept._past ??= {}; if (at.length) (P.un ??= {})[k] = at;
  }
  /* some local copies write their own list of what was unlocked, beside their saves */
  async function localMine(g) {
    if (!g.app || app.from1(g)) return [];
    if (g.pm) await fromPlaynite(g);
    const k = keyOf(g); let l = await run('local_unlocks', { steam: +g.app, dir: g.path || '' }).catch(() => null) || {}, own = 0;
    /* no such file: many games name their achievements in the save itself */
    if (!Object.keys(l).length) { if (!g.save?.dir) return []; await list1(k); if (!ACH[k]) return []; own = 1; l = Object.fromEntries((await run('save_unlocks', { dir: g.save.dir, ids: ACH[k].map(a => a[5]).filter(Boolean) }).catch(() => [])).map(x => [x, 0])) }
    await list1(k); if (!ACH[k]) return [];
    const un = Object.keys(l).filter(x => ACH[k].some(a => a[5] == x)); if (!un.length || g.sv == 'Playnite' && un.length <= (g.un?.length || 0)) return []; const had = new Set(g.un || []), fresh = g.un || eye.none == g.id ? un.filter(x => !had.has(x)) : [];
    g.un = un; lately(g, Object.entries(l)); g.sv = own ? 'its save' : 'the achievements file beside its saves'; const t = Object.values(l).filter(t => t > 1e9); if (t.length) { const P = kept._past ??= {}; (P.un ??= {})[k] = t.sort((a, b) => a - b) }
    return fresh.map(x => ACH[k].findIndex(a => a[5] == x));
  }

  /* ---------- achievements of GOG, Epic, EA, Ubisoft and Xbox ----------
     The owner signs in once on the store's own page. Each game then has the store's own list, under 'u:' and its id. A copy on Steam comes first. */
  const WITH = ['gog', 'epic', 'ea', 'ubisoft', 'xbox'], reads = {};
  const signed = k => S().told.in?.[k], onSteamToo = g => app.copies(g).some(c => c.src == 'steam');
  const asks = (k, only) => (only || S().games).filter(g => !g.tool && !onSteamToo(g)).flatMap(g => { const c = app.copies(g).find(c => c.src == k && c.ref); return c ? [{ id: g.id, name: g.t, ref: String(c.ref), dir: c.path || '', launch: c.launch || '' }] : [] });
  function storeList(k, id, l) {
    const g = app.game(id), key = 'u:' + id; if (!g) return [];
    /* a store that gives no picture or no rarity borrows them from Steam's list for the same achievement */
    const twin = new Map((ACH[keyOf(g)] || []).map(x => [norm(x[0]), x])), was = g.sl ? new Set(g.un || []) : null;
    ACH[key] = l.map(a => { const n = clean(a.name || a.key), t = twin.get(norm(n)); return [n, plain(a.desc) || t?.[1] || '', a.pct == null ? t?.[2] ?? null : Math.round(a.pct * 10) / 10, a.hidden ? 1 : 0, link(a.icon) || t?.[4] || '', a.key] }).sort((a, b) => (b[2] || 0) - (a[2] || 0));
    g.sl = k; g.un = l.filter(a => a.at != null).map(a => a.key); delete g.sv; lately(g, l.map(a => [a.key, a.at])); facts.put(key);
    const at = l.map(a => a.at).filter(t => t > 1e9).sort((a, b) => a - b), P = kept._past ??= {}; if (at.length) (P.un ??= {})[keyOf(g)] = at;
    return was ? g.un.filter(x => !was.has(x)).map(x => ACH[key].findIndex(a => a[5] == x)) : [];
  }
  /* the store's own count of the hours. It can be a little behind what was seen here, so the larger one stays */
  function storeTime(k, g, m, last) {
    const c = g && app.copies(g).find(c => c.src == k); if (!c) return; g.last = Math.max(g.last || 0, last * 1000); if (!m) return;
    const rest = c == g ? (g.also || []).reduce((a, x) => a + (x.h || 0), 0) : g.hrs - (c.h || 0), h = Math.max(c == g ? g.hrs - rest : c.h || 0, +(m / 60).toFixed(2)); if (c != g) c.h = h; g.hrs = +(rest + h).toFixed(2);
    if (g.stat == 'new') g.stat = Date.now() - g.last < 45 * DAY ? 'playing' : 'paused';
  }
  /* how far a reading is, from the store itself */
  const stores = new Map, steps = {};
  const readLine = k => { const r = reads[k]; return r ? `Reading your achievements${r.of > 1 ? `, ${r.n} of ${r.of} games` : ''}<span class="meter mini"><i style="width:${r.of ? Math.max(3, r.n / r.of * 100) : 3}%"></i></span>` : steps[k]?.startsWith('code:') ? `Say yes in your browser. The code there is <b>${steps[k].slice(5).replace(/[^\w-]/g, '')}</b>${other(k)}` : steps[k] == 'wait' ? pasting[k] ? 'Signing in' : waits(k) : 'Signed in. Asking for your games' };
  /* the store's own page is open in a window over Requeue. Nothing has to be copied: the window closes when the store let the owner in */
  const waits = k => `Sign in on the ${app.SRC[k]} page that opened. It closes when you are in.<span class="lnks">${BROWSER.includes(k) ? `<button type="button" class="lnk" data-a="storein" data-id="${k}" data-how="browser">Use my browser instead</button>` : ''}<button type="button" class="lnk" data-a="storestop" data-id="${k}">Cancel</button></span>`;
  event.listen('store', ({ payload: [k, step, n] }) => { if (!live()) return; if (step == 'read') return stores.get(k)?.(n); steps[k] = step; const e = document.querySelector(`[data-read="${k}"]`); if (e) e.innerHTML = readLine(k) });
  /* reads them in small groups, the last played first. Games the store has no list for are asked about again after a month */
  async function readStore(k, only) {
    if (reads[k] || !signed(k) || !S().conn[k]) return []; const none = (kept._none ??= {})[k] ??= {}, st = signed(k), fresh = [], all = !(Date.now() - st.full < 14 * DAY);
    /* every two weeks all of them, and in between the ones that were played or are new */
    const l = asks(k, only && [only]).filter(x => { const g = app.game(x.id); return only || !(Date.now() - none[x.id] < 30 * DAY) && (all || !g.sl || g.last > (st.at || 0) - DAY) }).sort((a, b) => (app.game(b.id).last || 0) - (app.game(a.id).last || 0)); if (!l.length && k != 'ea' && k != 'xbox') return [];
    reads[k] = { n: 0, of: l.length, at: 0 }; const name = app.SRC[k], tell = () => { job('in-' + k, name, l.length > 1 ? 'Reading your achievements' : l[0]?.name || '', reads[k].n, l.length); const e = document.querySelector(`[data-read="${k}"]`); if (e) e.innerHTML = readLine(k) }; stores.set(k, n => { if (reads[k]) { reads[k].n = Math.min(l.length, reads[k].at + n); tell() } }); tell(); draw(0);
    try {
      for (let i = 0; i < Math.max(l.length, 1); i += 25) {
        const part = l.slice(i, i + 25), r = await run('store_read', { store: k, games: part });
        if (!r) { st.late = 1; break } if (all && !only && i + 25 >= l.length) st.full = Date.now();
        delete st.late; st.at = Date.now(); st.why = r.failed ? r.why : '';
        for (const [id, a] of Object.entries(r.lists)) for (const x of storeList(k, id, a)) fresh.push([app.game(id), x]);
        for (const [id, [m, last]] of Object.entries(r.times || {})) storeTime(k, app.game(id), m, last);
        if (r.played?.length) GONE = null, facts.keep('_xb', { at: Date.now(), l: r.played.map(t => [t.id, t.name, t.family, t.img, t.pc ? 1 : 0, t.last, t.minutes, t.got]) });
        if (!r.failed) part.forEach(x => { if (!r.lists[x.id]) none[x.id] = Date.now(); else delete none[x.id] });
        /* games of the account that are not on this PC. What is already here is not doubled */
        if (r.games.length && !only && i + 25 >= l.length) { const know = new Set(S().games.map(g => norm(g.t))), add = r.games.filter(f => !know.has(norm(f.name))); if (add.length && bring(add, [])) later() }
        reads[k].n = reads[k].at = Math.min(i + 25, l.length); tell(); app.sync(); app.save(); draw(0);
      }
      S().games.forEach(g => { if (g.sl == k && !g.met2) { g.met2 = 1; if (app.perfect(g)) g.stat = 'done' } });
    } catch (e) { st.why = String(e) } finally { delete reads[k]; stores.delete(k); jobEnd('in-' + k); facts.keep('_none', kept._none); if (kept._past) facts.keep('_past', kept._past); app.sync(); app.save(); draw(0) }
    return fresh;
  }
  /* Every store is signed in to in a window of the app: people who tried it did not understand taking a code from the browser and bringing it back.
     The owner's own browser stays as a second way for Epic, GOG and Xbox, for a sign-in that refuses the window. Xbox answers by itself there,
     Epic and GOG end on a page with a code to paste */
  const BROWSER = ['epic', 'gog', 'xbox'], pasting = {}, fails = {};
  async function storeIn(k, how = 'window') {
    delete fails[k]; if (how == 'browser' && app.busy['in' + k]) { await storeStop(k); while (app.busy['in' + k]) await sleep(100) }
    if (how != 'browser' && pasting[k]) delete pasting[k]; else if (how == 'browser' && k != 'xbox') { for (const o in pasting) delete pasting[o]; pasting[k] = 1; app.render(1); return run('store_page', { store: k }).then(() => document.querySelector(`[data-paste="${k}"]`)?.focus(), e => { delete pasting[k]; app.render(1); app.toast(String(e)) }) }
    if (app.busy['in' + k]) { if (!steps[k]?.startsWith('code:') || how != 'window') return; await storeStop(k); while (app.busy['in' + k]) await sleep(100) }
    await storeGo(k, { how });
  }
  const storeStop = k => { const had = app.busy['in' + k]; delete pasting[k]; quit[k] = 1; app.render(1); return had ? run('store_stop', { store: k }).catch(() => {}) : null }, quit = {};
  async function storeGo(k, ask) {
    app.busy['in' + k] = 1; steps[k] = 'wait'; delete quit[k]; app.render(1);
    try {
      const r = await run('store_read', { store: k, games: [], ...ask });
      if (!r) { if (!quit[k]) fails[k] = 'The page was closed before you were in'; return } delete pasting[k];
      (S().told.in ??= {})[k] = { at: 0 }; S().conn[k] = 1; app.save(); app.toast(`Signed in to ${app.SRC[k]}. Reading your achievements`); readStore(k).then(async () => { if (signed(k)?.late || signed(k)?.why) return; if (k == 'xbox' && await xbGone().then(l => l.length && (goneSay(l.length), 1), () => 0)) return; const l = S().games.filter(g => g.sl == k), n = l.reduce((a, g) => a + (g.un?.length || 0), 0); app.toast(l.length ? `${app.SRC[k]}: ${n.toLocaleString('en-US')} achievement${n == 1 ? '' : 's'} in ${app.games(l.length)}` : `${app.SRC[k]} has no achievements for your games`) });
    } catch (e) { fails[k] = String(e).replace(/\.$/, '') } finally { delete app.busy['in' + k]; app.render(1) }
  }
  function storePaste(k, text) { if (pasting[k] && !app.busy['in' + k] && text.trim()) storeGo(k, { pasted: text }) }
  addEventListener('paste', e => {
    const at = e.target.closest?.('input,textarea,[contenteditable]'), k = at ? at.dataset.paste : app.cur == 'connections' && Object.keys(pasting)[0]; if (!k) return;
    e.preventDefault(); storePaste(k, e.clipboardData.getData('text/plain'));
  });
  addEventListener('keydown', e => { if (e.key == 'Enter' && e.target.dataset?.paste) storePaste(e.target.dataset.paste, e.target.value) });
  const other = k => `<span class="lnks"><button type="button" class="lnk" data-a="storein" data-id="${k}" data-how="window">Sign in here instead</button><button type="button" class="lnk" data-a="storestop" data-id="${k}">Cancel</button></span>`;
  const pasteBox = k => `<span class="pst"><span class="pstl"><span>Sign in in your browser</span><span><span>${k == 'epic' ? 'On the page with the code, press <kbd>Ctrl A</kbd> then <kbd>Ctrl C</kbd>' : 'On the empty page at the end, press <kbd>Ctrl L</kbd> then <kbd>Ctrl C</kbd>'}</span></span><span>Come back and paste it here</span></span><input data-paste="${k}" type="text" autocomplete="off" spellcheck="false" placeholder="Paste here" aria-label="Paste what ${app.SRC[k]} showed in your browser">${k == 'epic' ? '<span>Epic says not to share that code. It stays on this PC.</span>' : ''}<span class="lnks"><button type="button" class="lnk" data-a="storein" data-id="${k}">Sign in here instead, nothing to copy</button><button type="button" class="lnk" data-a="storestop" data-id="${k}">Cancel</button></span></span>`;
  /* the same sign-in, for Settings and for the first run */
  const sign = {
    can: k => k == 'steam' || WITH.includes(k), on: k => k == 'steam' ? S().told.steamIn && !S().told.steamLate : !!signed(k) && !signed(k).late,
    busy: k => k == 'steam' ? !!app.busy.steamIn : !!(app.busy['in' + k] || pasting[k]), reading: k => !!reads[k], fail: k => fails[k] || '',
    line: k => k == 'steam' ? app.busy.steamIn ? waits(k) : '' : pasting[k] && !app.busy['in' + k] ? pasteBox(k) : app.busy['in' + k] || reads[k] ? `<span data-read="${k}" data-own>${readLine(k)}</span>` : '',
    go: k => k == 'steam' ? app.A.steamin() : storeIn(k), any: () => app.busy.steamIn || WITH.some(k => app.busy['in' + k]),
  };
  /* ---------- how each store is doing, for its page in Settings ---------- */
  const quiet1 = h => h?.n >= 3 && navigator.onLine && Object.values(hear()).some(x => x != h && x.ok > h.from);
  const site = (n, host) => { const h = hear()[host]; return h && (h.ok || h.n) ? [{ n, at: h.ok, st: quiet1(h) ? 'bad' : h.ok ? 'ok' : 'off', w: 1, say: quiet1(h) ? `It does not answer right now.${h.ok ? ' What was read before stays, and' : ''} Requeue keeps trying.` : '' }] : [] };
  function health() {
    const s = S(), out = connected().map(k => {
      const l = s.link[k] || {}, i = signed(k), on = here.includes(k), into = (st, n, at, say, t) => ({ n, at, st, say, ...(t ? { fix: [k == 'steam' ? 'steamin' : 'storein', k, t] } : {}) });
      const acc = !sign.can(k) ? [] : sign.busy(k) ? [into('ok', 'Your account', 0, 'Signing in')] : k == 'steam' ? [s.told.steamLate ? into('ask', 'Everything you own', s.told.steamIn, 'Your sign-in ended. What was read stays.', 'Sign in again') : s.told.steamIn ? into('ok', 'Everything you own', s.told.steamIn) : into('off', 'Everything you own', 0, 'Sign in to add games that are not installed, and your wishlist.', 'Sign in')]
        : [i?.late ? into('ask', 'Achievements and hours', i.at, 'Your sign-in ended. What was read stays.', 'Sign in again') : i?.why ? into('bad', 'Achievements and hours', i.at, `Some could not be read: ${i.why.replace(/\.$/, '')}. Requeue tries again tomorrow.`) : i ? into('ok', 'Achievements and hours', i.at) : into('off', 'Achievements and hours', 0, 'Sign in to add them.', 'Sign in')];
      return { k, parts: [{ n: k == 'steam' ? 'Installed games, hours, achievements' : 'Installed games', at: l.at, st: on ? 'ok' : 'off', say: on ? '' : 'Its program is not on this PC. Its games stay in your library.' }, ...acc,
        ...(k == 'steam' ? site('Prices and game pages', 'store.steampowered.com') : k == 'epic' ? site('Free games', 'store-site-backend-static.ak.epicgames.com') : k == 'gog' ? site('Prices and games', 'catalog.gog.com') : k == 'xbox' && s.conn.pass ? site('Game Pass list', 'catalog.gamepass.com') : [])] };
    });
    for (const [i, n, d, what, host, k] of [['tag', 'Prices of other stores', 'CheapShark', 'Prices and lowest prices', 'www.cheapshark.com'], ['gift', 'Free games of small stores', 'GamerPower', 'What is free now', 'www.gamerpower.com'], ['book', 'Questions and answers', 'Arqade', 'Get unstuck', 'api.stackexchange.com'], ['lib', 'Series and first releases', 'Wikidata', 'Facts about games', 'www.wikidata.org'], ['', '', '', 'New and popular', 'itch.io', 'itch']]) if (!k || !out.some(x => x.k == k)) { const p = site(what, host); if (p.length) out.push({ k: k || '', i, n, d, parts: p }) }
    return out;
  }
  /* the owner asked: the launchers, the accounts, the stores, and once more every site that did not answer */
  async function readAgain() {
    if (!navigator.onLine) return app.toast('There is no internet right now'); await app.A.linkall();
    for (const k of WITH) if (signed(k) && !signed(k).late) await readStore(k); for (const h of Object.values(hear())) if (h.n && h.u) await read(h.u, 0).catch(() => {});
    await refresh(); app.toast(app.DLY.need() ? 'Read again. One still needs you' : app.DLY.count('bad') ? 'Read again. One still does not answer' : 'Everything was read again'); app.render(1);
  }

  /* once a day, one store after the other */
  async function storesDaily() { for (const k of WITH) if (signed(k) && !signed(k).late && Date.now() - (signed(k).at || 0) > DAY) await readStore(k) }
  /* Galaxy keeps what was unlocked on this PC. It is used without a sign-in when every key is one that Steam's list also has */
  async function galaxyMine() {
    for (const g of S().games) {
      if (!g.gu?.length || g.sl || !g.app || onSteamToo(g)) continue; const k = keyOf(g); await list1(k); if (!ACH[k]) continue;
      const by = new Map(ACH[k].map(a => [String(a[5]).toLowerCase(), a[5]])), un = g.gu.map(x => by.get(String(x[0]).toLowerCase())); if (un.some(x => !x)) continue;
      g.un = un; g.sv = 'GOG Galaxy'; const at = g.gu.map(x => x[1]).filter(t => t > 1e9).sort((a, b) => a - b), P = kept._past ??= {}; if (at.length) (P.un ??= {})[k] = at;
    }
    app.sync(); app.save(); draw(0);
  }

  /* ---------- play from before Requeue ----------
     Saves, Steam's logs, screenshots, achievements${boot.pc.os == 'windows' ? " and Windows' own count" : ''}, with dates. All of it is only read and stays on this PC. */
  let memAt = 0, memN = 0, memT = 0;
  /* games that were just added are looked at a little later, all together */
  const memSoon = () => { clearTimeout(memT); memT = setTimeout(() => memory().catch(() => {}), 12e3) };
  const memory = () => during('past', 'Past play time', 'Saves, Steam, launchers and Windows', memory1);
  async function memory1() {
    if (Date.now() - memAt < 3 * HOUR * 1000 && memN == S().games.length + S().before.length) return; memAt = Date.now(); memN = S().games.length + S().before.length;
    const s = S(), P = kept._past ??= {}, all = s.games.filter(app.counts), join = (o, k, v) => o[k] = [...new Set([...(o[k] || []), ...v])].sort((a, b) => a - b);
    for (const k of ['un', 'sh', 'win', 'sv', 'yr', 'ft']) P[k] ??= {};
    try {
      const got = await run('saves', { games: [...all, ...s.before].map(g => ({ id: g.id, name: g.t, dir: g.path || '', steam: +g.app || 0 })) });
      for (const [id, v] of Object.entries(got)) {
        P.sv[id] = join({ x: P.sv[id] }, 'x', v.days); const g = app.any(id); if (!g || app.from1(g)) continue;
        g.save = { dir: v.dir, first: Math.min(v.first, P.sv[id][0] || v.first), last: v.last, n: P.sv[id].length, bytes: v.bytes }; if (!g.src) { if (v.played && g.hs != 3 && !(g.hs == 6 && v.played.h <= g.hrs)) { g.hrs = v.played.h; g.hs = v.played.sure ? 1 : 2 } continue }
        /* the game's own count in its save. It wins when it is more than what was seen here */
        if (v.played && app.counts(g) && (v.played.h > (g.hrs || 0) || v.played.sure && g.hs == 3)) { g.hrs = v.played.h; delete g.told; g.hs = v.played.sure ? 1 : 2 }
        g.last = Math.max(g.last || 0, v.last * 1000);
        if (!g.sv0) { g.sv0 = 1; if (g.stat == 'new' && P.sv[id].length > 1) g.stat = Date.now() - g.last < 45 * DAY ? 'playing' : 'paused' }
      }
    } catch {}
    for (const g of all) if (!app.from1(g)) await localMine(g).catch(() => {});
    try {
      const h = await run('history', { games: [...all.flatMap(g => { const l = app.copies(g).filter(c => c.path || c.src == 'steam'); return (l.length ? l : [{}]).map(c => ({ id: g.id, name: app.from1(g) ? '' : g.t, dir: c.path || '', steam: c.src == 'steam' ? String(c.ref) : '' })) }), ...s.before.map(b => ({ id: b.id, name: b.t, dir: '', steam: '' }))] });
      for (const [a, b] of [['unlocked', 'un'], ['shots', 'sh']]) for (const [id, v] of Object.entries(h[a])) join(P[b], 's' + id, v);
      for (const x of h.sessions) { const g = own({ app: x.app }), at = Date.parse(x.from.replace(' ', 'T')), to = Date.parse(x.to.replace(' ', 'T')); if (g && app.counts(g) && at && to > at && to - at < 20 * HOUR * 1000) app.logPlay(g.id, at, to - at, 's') }
      for (const x of h.windows) { P.win[x.id] = { m: x.minutes, last: x.last }; const g = app.any(x.id), h = +(x.minutes / 60).toFixed(2); if (!g || app.from1(g)) continue; if (h > (g.hrs || 0) && g.hs != 1) { g.hrs = h; g.hs = 4; delete g.told } if (g.src) g.last = Math.max(g.last || 0, x.last * 1000) }
      /* Unity games without a save file often keep their time in the registry */
      for (const x of h.prefs || []) { const g = app.any(x.id); if (g && !app.from1(g) && x.h > (g.hrs || 0)) { g.hrs = x.h; g.hs = x.sure ? 1 : 2; delete g.told } }
    } catch {}
    if (s.told.steamIn && Date.now() - (P.ry || 0) > 3 * DAY) try {
      const r = await run('steam_replay', { year: new Date().getFullYear() });
      if (r) { P.ry = Date.now(); for (const y of r.years) P.yr[y.year] = y; for (const [a, m, , f, l] of Array.isArray(r.times) ? r.times : []) P.ft['s' + a] = [f, l, m] }
    } catch {}
    facts.keep('_past', P); app.sync(); app.save(); await bkRead().catch(() => {}); draw(0); if (S().conn.xbox) goneCheck().catch(() => {});
  }
  /* ---------- copies of the saves ----------
     Plain folders, 5 for each game. A save is only written over when the owner restores a copy, and is copied first. */
  let BK = { folder: '', games: {} };
  const bkAsk = g => ({ id: g.id, name: g.t, dir: g.path || '', steam: +g.app || 0, kept: S().saves.nm?.[g.id] || '' }), bkTo = () => S().saves.dir || '';
  const bkLabel = (d = new Date(), z = n => String(n).padStart(2, '0')) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}`;
  const hasSave = id => !!kept._past?.sv?.[id];
  async function bkRead() { const s = S(); BK = await run('backups', { games: [...s.games, ...s.before].map(bkAsk), to: bkTo() }) }
  async function bkOne(g, auto) {
    const k = await run('backup_make', { game: bkAsk(g), to: bkTo(), label: bkLabel(), auto: !!auto });
    if (k) (S().saves.nm ??= {})[g.id] ??= g.t; return k;
  }
  /* after a game closes, or before it is removed: said only when it fails for a reason the owner can fix */
  async function bkQuiet(g) {
    if (!S().saves.auto) return; try { if (await bkOne(g, 1)) { await bkRead(); app.save(); draw(0) } } catch (e) { if (/drive|space|full|denied/i.test(e)) app.toast(`The saves of ${g.t} were not backed up. ${e}`) }
  }
  async function bkMany(l) {
    const bad = []; let n = 0;
    await cover(l.length == 1 ? 'Backing up its saves' : 'Backing up your saves', async at => { for (const [i, g] of l.entries()) { at((i + .3) / l.length, g.t); try { if (await bkOne(g)) n++ } catch (e) { bad.push([g, e]) } } await bkRead() }, () => n ? `${n == 1 ? '1 copy' : n + ' copies'} made` : bad.length ? 'Not copied' : 'Already backed up', 1);
    app.save(); app.render(1); app.toast(bad.length ? `${bad[0][0].t}: ${bad[0][1]}${bad.length > 1 ? `, and ${bad.length - 1} more` : ''}` : n ? 'Your saves are backed up' : 'Nothing changed since the last copy');
  }
  async function bkBack(g, folder) {
    if (!folder) return; if (app.playing?.id == g.id) return app.toast(`Close ${g.t} first`);
    try { const n = await run('backup_restore', { game: bkAsk(g), to: bkTo(), folder, label: bkLabel() }); app.toast(`${n} save file${n == 1 ? '' : 's'} restored. The ones before are kept as a copy.`) } catch (e) { app.toast(String(e)) }
    await bkRead().catch(() => {}); app.render(1);
  }

  /* games that left saves here, also when the game itself is gone. The ones the owner already has are left out */
  const LEFTS = { list: ['Getting the list of known games', 0, .1], places: ['Checking where games keep their saves', .1, .4], saves: ['Reading the saves it found', .4, .92] };
  async function savesFound(say) {
    const off = await event.listen('left', ({ payload: [part, at, of, name] }) => { const [t, a, b] = LEFTS[part]; say?.(a + (b - a) * at / Math.max(1, of), t, part == 'saves' ? `${at + 1} of ${of}, ${name}` : part == 'places' ? `${at.toLocaleString('en-US')} of ${of.toLocaleString('en-US')} games` : 'Once a month, so the first time takes longer') });
    try { return await run('saves_left') } finally { off() }
  }
  async function leftover(say, only) {
    if (only) { const x = (await xbGone(say)).map(goneRow); x.all = x.length; x.theirs = {}; x.only = only; return x }
    const { games: l, theirs } = await savesFound(say), s = S(), names = new Set([...s.games, ...s.before].map(g => plainT(g.t))), has = x => [x.name, ...x.others].some(n => names.has(plainT(n))) || own({ id: x.steam ? 's' + x.steam : '', app: x.steam ? String(x.steam) : '', t: x.name }) || s.before.some(b => x.steam && b.app == x.steam || norm(b.t) == norm(x.name));
    const out = l.filter(x => !has(x)).map(x => ({ id: x.steam ? 's' + x.steam : 'n' + hash(norm(x.name)).toString(36), app: x.steam ? String(x.steam) : '', t: x.name.replace(/ \((19|20)\d\d\)$/, ''), save: { dir: x.save.dir, first: x.save.first, last: x.save.last, n: x.save.days.length, bytes: x.save.bytes, played: x.save.played } }));
    say?.(.94, 'Getting their covers', app.games(out.length)); await assets(out.map(x => x.id)); say?.(.97, 'Looking for Xbox and Game Pass games', ''); const xb = (await xbGone().catch(() => [])).map(goneRow); out.push(...xb); out.all = l.length + xb.length; out.theirs = theirs; if (GONE?.length) delete out.theirs.xbox; return out;
  }
  /* ---------- games of Xbox and Game Pass that were played and removed ----------
     The PC remembers them by their saves and by Windows' own count, and the account by its history. Microsoft's store gives the names. */
  const byFamily = async f => {
    const d = JSON.parse((await read(`https://displaycatalog.mp.microsoft.com/v7.0/products/lookup?alternateId=PackageFamilyName&value=${encodeURIComponent(f)}&market=US&languages=en-us&fieldsTemplate=Details`, 90 * 24 * HOUR)).body), l = (d.Products || []).filter(p => p.ProductKind == 'Game').map(p => msItem(p.ProductId, p)).filter(Boolean);
    /* one package can be sold in several editions. The shortest name is the game itself */
    return l.sort((a, b) => a.t.length - b.t.length)[0] || null;
  };
  let GONE = null, goneAt = 0;
  async function xbGone(say) {
    if (boot.pc.os != 'windows') return []; if (GONE && !say && Date.now() - goneAt < 10 * 60e3) return xbNew(GONE);
    if (S().conn.pass && !raw.length) await gamepass().catch(() => {});
    const pcs = await run('xbox_past').catch(() => []) || [], by = new Map, k = kept._xb?.l || [];
    for (const [id, t, fam, img, pc, last, m, got] of k) if (last || m || got) by.set((fam || id).toLowerCase(), { t, fam, img: link(img), pc, last, m, got, acc: 1 });
    for (const x of pcs) { const o = by.get(x.family.toLowerCase()); if (o) { o.first = x.first; o.last = Math.max(o.last, x.last); if (!o.m) { o.m = x.minutes; o.win = 1 } o.pc = 1 } else by.set((x.family || '?' + x.name).toLowerCase(), { t: x.name, fam: x.family, last: x.last, first: x.first, m: x.minutes, win: 1, pc: 1 }) }
    const l = [...by.values()].slice(0, 500), ask = l.filter(x => x.fam && !(x.acc && xbHas(x)));
    for (let i = 0; i < ask.length; i += 4) { say?.(i / ask.length, 'Asking Microsoft’s store about them', ask[i].t || ''); await Promise.allSettled(ask.slice(i, i + 4).map(async x => { const p = await byFamily(x.fam); if (!p) { if (!x.acc) x.no = 1; return } x.pid = p.pid; x.year = p.year; x.dev = p.dev; x.tags = p.tags; x.about = p.about; x.wide = p.wide; x.img = p.tall || x.img; if (!x.acc) x.t = p.t })) }
    const pass = new Set(raw.map(([id]) => more[id]?.pid)), one = new Map;
    for (const x of l) { if (x.no || !x.t) continue; x.at = x.pc && (pass.has(x.pid) || PASS.some(p => norm(xbName(p[0])) == norm(x.t))) ? 'pass' : 'xbox'; const o = one.get(plainT(x.t)); if (!o || x.last > o.last) one.set(plainT(x.t), { ...x, got: Math.max(x.got || 0, o?.got || 0), m: Math.max(x.m || 0, o?.m || 0) }) }
    GONE = [...one.values()].sort((a, b) => b.last - a.last); goneAt = Date.now(); xbTold(); const l1 = xbNew(GONE);
    /* the same game on Steam brings its cover and pictures */
    try { const no = l1.filter(x => !x.app); (await run('book_named', { names: no.map(x => x.t) })).forEach((n, i) => { if (n) no[i].app = String(n) }); await assets(l1.filter(x => x.app).map(x => 's' + x.app)) } catch {}
    return l1;
  }
  const xbName = id => app.game(id)?.t || more[id]?.t || CAT.find(g => g.id == id)?.t || '';
  const xbHas = x => { const k = plainT(x.t); return S().games.some(g => plainT(g.t) == k) || S().before.some(b => plainT(b.t) == k) }, xbNew = l => l.filter(x => !xbHas(x));
  /* a game the owner had written down already learns where and how long it was played */
  function xbTold() {
    let n = 0; for (const b of S().before) { const x = GONE.find(x => plainT(x.t) == plainT(b.t)); if (!x) continue; if (b.at == 'pc' || b.at == 'xbox' && x.at == 'pass') { b.at = x.at; n++ } if (x.m / 60 > (b.hrs || 0) && b.hs != 1 && b.hs != 5) { b.hrs = +(x.m / 60).toFixed(2); b.hs = x.win ? 4 : 5; delete b.told; n++ } if (!b.when && x.last) { b.when = year(x.last * 1000); n++ } if (x.got && b.ga != x.got) { b.ga = x.got; n++ } }
    if (n) app.save();
  }
  const goneRow = x => ({ id: x.app ? 's' + x.app : 'n' + hash(norm(x.t)).toString(36), app: x.app || '', t: x.t, img: x.app && ART['s' + x.app]?.[0] ? '' : x.img || '', xb: { at: x.at, last: x.last || 0, hrs: x.m ? +(x.m / 60).toFixed(2) : 0, hs: x.win ? 4 : 5, got: x.got || 0, year: x.year || 0, dev: x.dev || '', tags: x.tags || [], about: x.about || '', wide: x.wide || '' }, save: { last: x.last || 0, n: 1 } });
  const goneSay = n => app.toast(`${app.games(n)} you played on Xbox or Game Pass ${n == 1 ? 'is' : 'are'} not in your library`, () => app.A.saves({ id: 'xbox' }), 'Show');
  /* once, and again only when more turn up */
  async function goneCheck() { const n = (await xbGone()).length; if (n > (S().told.gone || 0)) { S().told.gone = n; app.save(); goneSay(n) } draw(0) }
  /* a name without what an edition adds to it, so that a save finds the game that a launcher calls by a longer name */
  const plainT = t => { const x = clean(t).replace(/\((19|20)\d\d\)$/, '').replace(/\b(game of the year|goty|definitive|ultimate|complete|enhanced|special|deluxe|digital|gold|standard|premium|anniversary|legendary|director'?s cut|windows|xbox|pc)\b/gi, ' ').replace(/\bedition\b/gi, ' '); return norm(x) || norm(t) };
  /* a game that was added from its save, and that a launcher turns out to have: one game, read from the launcher. What the owner wrote about it stays */
  function saveTwins() {
    const s = S(), from = s.games.filter(g => app.copies(g).some(c => c.src != 'local')), by = new Map; for (const g of from) { by.set(plainT(g.t), g); if (g.app) by.set('a' + g.app, g); const k = keyOf(g); if (/^s\d+$/.test(k)) by.set('a' + k.slice(1), g) }
    const l = s.games.filter(g => g.save && !g.path && g.inst == 'none' && !g.also?.length && !app.linked(g)).map(g => [g, g.app && by.get('a' + g.app) || by.get(plainT(g.t))]).filter(([g, o]) => o && o != g); if (!l.length) return;
    app.withUndo(l.length == 1 ? `${l[0][0].t} is read from ${app.SRC[app.copies(l[0][1]).find(c => c.src != 'local').src]} now, not from its save` : `${app.games(l.length)} are read from their launcher now, not from their saves`, () => {
      for (const [a, b] of l) {
        const g = app.game(a.id), o = app.game(b.id); if (!g || !o) continue; o.save ??= g.save; o.rate = Math.max(o.rate || 0, g.rate || 0); o.last = Math.max(o.last || 0, g.last || 0); o.cols = [...new Set([...(o.cols || []), ...(g.cols || [])])]; o.stops = [...(o.stops || []), ...(g.stops || [])].sort((x, y) => y.at - x.at);
        if (g.notes) o.notes = [o.notes, g.notes].filter(Boolean).join('\n'); if (o.stat == 'new' && g.stat != 'new') o.stat = g.stat; if (!app.from1(o) && !(o.hrs > g.hrs)) { o.hrs = g.hrs; o.hs = g.hs } S().games = S().games.filter(x => x.id != g.id);
      }
    });
  }
  /* ---------- moving in from Playnite ----------
     `playnite.js` decides what comes in. Here are its files, the names on Steam of what no store gave, and what follows once the games are in. */
  const playnite = {
    find: () => run('playnite_here').catch(() => null), pick: () => run('pick_folder').catch(() => null),
    async read(dir, say) { const off = await event.listen('playnite', ({ payload: [at, of] }) => say(.1 + .75 * at / Math.max(1, of), 'Reading your Playnite library', `${at.toLocaleString('en-US')} of ${app.games(of)}`)); try { return await run('playnite_read', { dir }) } finally { off() } },
    /* the number on Steam brings the cover, the pictures and the list of achievements */
    async name(l) { if (!l.length) return; try { (await run('book_named', { names: l.map(r => r.t) })).forEach((n, i) => { if (n) l[i].app = String(n) }) } catch {} },
    done() { ver++; (async () => { for (const g of S().games) if (g.pm) await localMine(g).catch(() => {}); app.sync(); app.save(); draw(0) })(); app.sync(); app.save(); targets(); later(); app.render(1); memAt = 0; memSoon() },
    /* said once, when Playnite is on this PC */
    async ask() { if (S().told.pn || boot.pc.os != 'windows' || !await playnite.find()) return; S().told.pn = 1; app.save(); app.toast('Playnite is on this PC. Your hours, ratings and achievements can come with you', () => app.A.playnite(), 'Bring them') },
  };
  const NOT = 'Requeue cannot read achievements from';
  function noAch(g) {
    const n = INFO[keyOf(g)]?.[7], st = app.copies(g).some(c => c.src == 'steam');
    if (st) return n ? `This game has ${n} achievements. Steam has not saved yours on this PC yet. Open the game once, and they show up here.` : INFO[keyOf(g)] ? 'This game has no achievements.' : 'Steam has not said yet if this game has achievements.';
    const k = WITH.find(k => app.copies(g).some(c => c.src == k));
    if (k) return reads[k] ? `Reading your achievements from ${app.SRC[k]}.` : signed(k) && !signed(k).late ? kept._none?.[k]?.[g.id] ? `${app.SRC[k]} has no achievements for this game.` : `${app.SRC[k]} has not given the achievements of this game yet.` : `Sign in to ${app.SRC[k]} once, in Settings, Connections, and your achievements show up here.`;
    if (app.linked(g)) return `${NOT} ${app.SRC[g.src]} yet.`;
    return 'This game has no achievements.';
  }
  const achLine = g => app.linked(g) && !g.un && INFO[keyOf(g)]?.[7] !== 0 ? 'Not known yet' : 'None';

  /* ---------- prices ---------- */
  function prices(g) {
    if (g.offer) return [{ s: 'epic', list: INFO[g.id]?.[2] || 0, off: 100, now: 0 }];
    const k = keyOf(g), i = INFO[k], out = [];
    if (i?.[2] && g.stores?.includes('steam')) out.push({ s: 'steam', list: i[2], off: i[3], now: i[14] || Math.round(i[2] * (100 - i[3])) / 100 });
    for (const [s, o] of Object.entries(OFFER[g.id] || OFFER[k] || {})) out.push({ s, list: o.list, off: o.off, now: o.now });
    const l = out.filter(p => app.shopOn(p.s)); return (l.length ? l : out).sort((a, b) => a.now - b.now || (a.s == 'steam' ? -1 : 1));
  }

  /* ---------- the library's own index ---------- */
  let ix = null;
  function own(g) {
    if (!live()) return;
    if (ix?.v != ver || ix.s != S() || ix.n != S().games.length) { ix = { v: ver, s: S(), n: S().games.length, m: new Map }; for (const x of S().games) for (const k of [x.id, keyOf(x), 'n:' + norm(x.t)]) if (!ix.m.has(k)) ix.m.set(k, x) }
    return ix.m.get(g.id) || g.app && ix.m.get('s' + g.app) || g.t && ix.m.get('n:' + norm(g.t));
  }
  /* a Game Pass or Epic page borrows the trailer and the genres of the same game on Steam */
  const twins = new Set, needing = g => { const k = keyOf(g), wait = x => live() && navigator.onLine && hold < Date.now() && (queue.has(x) || nowK == x); return twins.has(g.id) || wait(/^s\d+$/.test(k) ? k : g.app0 || '') };
  async function twin(g) {
    if (/^s\d+$/.test(keyOf(g)) || g.app0 !== undefined) return; g.app0 = ''; twins.add(g.id);
    const t = (await find1(g.t).catch(() => []).finally(() => twins.delete(g.id)))[0]; if (t?.s == 1) { g.app0 = t.g.id; if (!g.tags?.length) g.tags = t.g.tags; assets([t.g.id]); want(t.g.id, 1) }
  }
  const extra = id => more[id] || S?.()?.shop?.[id];

  /* ---------- drives ---------- */
  const under = (p, l) => { const a = p.replace(/\\/g, '/').toLowerCase(), b = l.replace(/\\/g, '/').toLowerCase().replace(/\/$/, ''); return a == b || a.startsWith(b + '/') };
  function driveOf(p) {
    const f = S().folders.find(f => f.path == p && f.drive); if (f) return app.drv(f.drive);
    return S().drives.filter(d => d.on && under(p, d.l)).sort((a, b) => b.l.length - a.l.length)[0];
  }
  const eachCopy = fn => S().games.forEach(g => { fn(g, g); (g.also || []).forEach(c => fn(c, g)) });
  /* what is plugged in now. A drive that is gone keeps everything the app knew about it */
  function drives(list) {
    const s = S(), was = s.drives.map(d => d.id + d.on + d.l + Math.round(d.cap - d.other)).join(); let back = 0; const on = [];
    s.drives.forEach(d => { if (!list.some(x => x.id == d.id)) d.on = 0 });
    for (const x of list) {
      let d = s.drives.find(d => d.id == x.id);
      if (!d) s.drives.push(d = { id: x.id, n: x.name || (x.external ? 'External drive' : x.letter == 'C:' || x.letter == '/' ? 'System drive' : 'Drive'), l: x.letter, on: 1, other: 0, scan: Date.now() });
      if (!d.on) { back = 1; on.push(d) }
      if (d.l != x.letter) { const from = d.l; eachCopy(c => { if (c.drive == d.id) for (const k of ['path', 'launch', 'exe']) if (c[k]?.startsWith(from)) c[k] = x.letter + c[k].slice(from.length) }); s.folders.forEach(f => { if (f.drive == d.id) { const p = x.letter + f.path.slice(from.length); if (SCAN[f.path]) SCAN[p] = SCAN[f.path]; f.path = p } }); d.l = x.letter }
      Object.assign(d, { on: 1, cap: x.total / GB, ext: x.external ? 1 : 0, free: x.free / GB });
    }
    const used = {}; eachCopy(c => { if (c.inst && c.inst != 'none' && c.drive) used[c.drive] = (used[c.drive] || 0) + (c.size || 0) });
    s.drives.forEach(d => { if (d.on) d.other = Math.max(0, d.cap - d.free - (used[d.id] || 0)) });
    s.drives.sort((a, b) => (a.ext || 0) - (b.ext || 0) || a.l.localeCompare(b.l));
    return { back, on, changed: was != s.drives.map(d => d.id + d.on + d.l + Math.round(d.cap - d.other)).join() };
  }

  /* ---------- what the launchers have on this PC ---------- */
  function bring(found, asked) {
    const s = S(); let added = 0; const seenRef = new Set;
    for (const f of found) {
      const same = s.games.find(g => g.same?.includes(f.src + ':' + f.id)); if (same) { seenRef.add(f.src + ':' + f.id); if (f.minutes) same.hrs = Math.max(same.hrs, +(f.minutes / 60).toFixed(2)); continue }
      const ref = f.src + ':' + f.id, hrs = f.minutes == null ? 0 : +(f.minutes / 60).toFixed(2), last = f.last * 1000, steam = f.src == 'steam';
      seenRef.add(ref);
      const fact = { src: f.src, ref: f.id, inst: f.installed ? 'installed' : 'none', path: f.installed ? f.path : '', size: f.installed ? f.size / GB : 0, drive: f.installed ? driveOf(f.path)?.id || '' : '', launch: f.launch, ...(f.pid ? { pid: f.pid } : {}), ...(f.alt ? { alt: f.alt } : {}) };
      let g = s.games.find(g => app.copies(g).some(c => c.src == f.src && c.ref == f.id)), c;
      if (g) { c = g.src == f.src && g.ref == f.id ? g : g.also.find(c => c.src == f.src && c.ref == f.id); Object.assign(c, fact); if (c.inst == 'installed') delete c.lost }
      else {
        const o = own({ id: steam ? 's' + f.id : '', app: steam ? f.id : '', t: f.name }), wait = f.src == 'ea' && f.installed && o && app.copies(o).find(c => c.src == 'ea' && c.inst == 'none');
        /* EA's account and its files on the PC give one game two numbers */
        if (wait) { g = o; c = wait; Object.assign(c, fact) }
        else if (o && !o.alone) { g = o; (g.also ??= []).push(c = { ...fact, h: 0 }) }
        else {
          const id = steam ? 's' + f.id : f.src + '-' + String(f.id).replace(/\W+/g, '_');
          g = c = { id: s.games.some(x => x.id == id) ? id + Date.now().toString(36) : id, t: clean(f.name), ...fact, app: steam ? f.id : '', hrs: 0, stat: 'new', pct: 0, got: 0, tot: 0, rate: 0, tags: [], year: f.year, dev: clean(f.dev), last: 0, added: Date.now(), notes: '', cols: [] };
          s.games.push(g); added++;
          if (hrs) g.stat = Date.now() - last < 45 * DAY ? 'playing' : 'paused';
        }
        ver++;
      }
      if (f.unlocked?.length) g.gu = f.unlocked;
      if (steam) g.app ||= f.id; if (f.tool && !g.tool) { g.tool = 1; if (!g.nc && /playing|paused/.test(g.stat)) g.stat = 'new' }
      if (!g.tags.length) g.tags = [...f.tags]; g.year ||= f.year; g.dev ||= clean(f.dev); g.meta ||= f.meta;
      for (const [a, b] of [['cover0', f.cover], ['hero0', f.hero], ['logo0', f.logo]]) if (b && (steam || !g[a])) { if (g[a] != b) delete logos[keyOf(g)]; g[a] = b }
      /* Steam counts its own hours. The app may be a little ahead of Steam's file, so the larger one stays */
      if (f.minutes != null) { const rest = c == g ? (g.also || []).reduce((a, x) => a + (x.h || 0), 0) : g.hrs - (c.h || 0), mineH = c == g ? g.hrs - rest : c.h || 0, h = Math.max(mineH, hrs); if (g.hs == 6 && h > mineH) delete g.hs; if (c != g) c.h = h; g.hrs = +(rest + h).toFixed(2) }
      g.last = Math.max(g.last, last);
      if (c != g && g.inst == 'none' && c.inst == 'installed') app.useCopy(g, app.copies(g).findIndex(x => x.src == f.src && x.ref == f.id));
    }
    /* no longer in a launcher that was just read: it was removed there. A game on a drive that is not connected is left alone */
    eachCopy(c => { if (c.ref && asked.includes(c.src) && !seenRef.has(c.src + ':' + c.ref) && c.inst == 'installed' && app.drv(c.drive)?.on !== 0) Object.assign(c, { inst: 'none', path: '', size: 0, drive: '' }) });
    // a Steam game that also registers with its maker's launcher is one copy
    s.games.forEach(g => { if (g.also?.some(c => /^(ubisoft|ea|rockstar)$/.test(c.src) && c.inst == 'none') && app.copies(g).some(c => c.src == 'steam')) g.also = g.also.filter(c => !(/^(ubisoft|ea|rockstar)$/.test(c.src) && c.inst == 'none')) });
    s.games.forEach(g => g.also?.length && app.sameFolder(g));
    ver++;
    return added;
  }
  const connected = () => app.LAUNCH.filter(k => S().conn[k]);
  let account = null, reading = null;
  async function readAll(want) {
    if (!want.length) { drives(await run('drives')); return 0 }
    const r = await run('scan', { want }); if (r.account) account = r.account; isHere(r.here);
    // a game that was played but is not installed can come without a name. The store knows it, and says if it is a game at all
    const bare = r.games.filter(f => !f.name); if (bare.length) { await assets(bare.map(f => 's' + f.id), 1); bare.forEach(f => { if (kinds['s' + f.id] === 0) f.name = names1['s' + f.id] || '' }); r.games = r.games.filter(f => f.name) }
    drives(r.drives); const n = bring(r.games, want); drives(r.drives);
    want.forEach(k => S().link[k] = { at: Date.now(), n: r.games.filter(g => g.src == k && g.installed).length });
    if (want.includes('gog')) galaxyMine().catch(() => {});
    if (want.includes('steam')) { for (const g of S().games) if (app.copies(g).some(c => c.src == 'steam')) await mine(g); }
    app.sync();
    /* a game that arrives with every achievement is finished; after that the owner decides */
    S().games.forEach(g => { if (!g.met) { g.met = 1; if (app.perfect(g)) g.stat = 'done' } });
    if (n) { feature(); linkPass() } saveTwins();
    app.save(); targets(); draw(0); later();
    return n;
  }
  /* what is missing about the games in the library is looked up in the background */
  function later() {
    if (memAt) memSoon();
    const s = S(); assets([...s.games, ...(s.before || [])].map(keyOf));
    [...s.games].sort(app.byLast).forEach(g => want(keyOf(g), 2, 14 * DAY));
    names();
  }
  let naming = 0;
  /* a game from another launcher, or a local one, is the same game on Steam: that gives its cover, logo, trailer, genres and achievement list */
  function isOnSteam(e, id, p) {
    e.asked = 2; if (!id) return;
    const twin = S().games.find(x => x != e && keyOf(x) == 's' + id && !x.alone && !e.alone);
    e.app = String(id); if (!e.tags.length && p?.tags) e.tags = p.tags; e.year ||= p?.year || 0; delete logos[e.id];
    if (twin) { const [a, b] = twin.hrs >= e.hrs ? [twin, e] : [e, twin]; app.join(a, b) }
    want('s' + id, 2); if (app.byHand(e)) list1('s' + id);
  }
  async function names() {
    if (naming) return; naming = 1;
    const todo = () => S().games.filter(g => !g.app && !(g.asked > 1)), l = todo();
    /* most names are in the list on this PC, so they need no question at all */
    if (l.length) try { const ids = await run('book_named', { names: l.map(g => g.t) }); l.forEach((g, i) => { const e = ids[i] && app.game(g.id); if (e) isOnSteam(e, ids[i]) }); ver++; await assets(S().games.map(keyOf)); app.save(); draw() } catch {}
    for (const g of todo()) {
      const l = await find1(g.t); if (l.bad) { if (!navigator.onLine) break; await sleep(2e4); continue }
      let top = l[0]; if (!(top?.s >= .85)) { const b = (await begins(g.t)).map(x => ({ g: x, s: close(g.t, x.t) })).sort((a, b) => b.s - a.s)[0]; if (b?.s >= .85) top = b }
      const e = app.game(g.id); if (!e) continue;
      isOnSteam(e, top?.s >= .85 ? top.g.app : 0, top?.g); if (e.app) assets([keyOf(e)]);
      ver++; app.save(); draw(); await sleep(700);
    }
    naming = 0; msArt().then(() => moreArt([...S().games, ...S().before])).catch(() => {});
  }
  async function connect(k, quiet) {
    const n = S().games.length, go = async at => { at(.35, 'Reading your games'); S().conn[k] = 1; await readAll([k]); return S().games.length - n };
    app.busy[k] = S().conn[k] ? 2 : 1; if (app.cur == 'connections') app.render(1);
    try { quiet ? await inLine(() => go(() => {})) : await cover(`Reading ${app.SRC[k]}`, go, n => n > 0 ? `${app.games(n)} added` : 'Up to date') } catch (e) { app.toast(`${app.SRC[k]} could not be read: ${e}`) } finally { delete app.busy[k]; app.save(); app.render(1); if (memAt) memSoon() }
  }

  /* ---------- the game that is running ---------- */
  function targets() {
    const s = S(), on = !!s.ui.watch, games = !on ? [] : s.games.filter(app.counts).flatMap(g => app.copies(g).filter(c => c.inst == 'installed' && c.path).flatMap(c => [c.path, c.alt].filter(Boolean).map(dir => ({ id: g.id, dir, steam: c.src == 'steam' ? c.ref : '' }))));
    run('watch_for', { games, background: on });
  }
  let asked1 = { id: '', at: 0 };
  function started(p) {
    const g = app.game(p.id); if (!g || !app.counts(g) || app.playing?.id == g.id) return;
    app.begin(g, asked1.id == g.id && Date.now() - asked1.at < 18e4 ? '' : app.linked(g) ? app.SRC[g.src] : 'the desktop');
    app.playing.at = p.at; app.playing.off = Math.max(0, Date.now() - p.at - p.ms); app.playing.got = g.got; app.drawNow();
  }
  /* Steam's own file is watched in Rust. A local game writes its achievements file or its save, so the date of those is asked every 15 seconds */
  const eye = { id: '', at: 0, stamp: 0, none: '' };
  async function look1(id) {
    const g = app.game(id); if (!g?.app || app.from1(g) || app.copies(g).some(c => c.src == 'steam') || eye.id == id && Date.now() - eye.at < 15e3) return;
    const first = eye.id != id; if (first) eye.stamp = 0; Object.assign(eye, { id, at: Date.now() }); const t = await run('local_stamp', { steam: +g.app, dir: g.path || '', save: g.save?.dir || '' }).catch(() => 0);
    if (eye.id != id || !first && t == eye.stamp) return; eye.stamp = t; if (first) { await mine(g); /* nothing was known until now, so the first one that shows up is new */ eye.none = g.un ? '' : id } else await unlockedNow(id);
  }
  /* what was unlocked since the last look, shown one after the other. Nobody sees this window behind a game, so Windows says it too, except for Steam's games: Steam does that */
  async function unlockedNow(id) {
    const g = live() && app.game(id); if (!g) return; const full = app.perfect(g), n = await mine(g); app.save(); if (S().ui.pop) shown1(g, n);
    if (!full && app.perfect(g)) app.cheer(); app.render(1); app.drawNow();
  }
  const shown1 = (g, n) => { n.slice(0, 3).forEach((i, k) => setTimeout(() => app.popAch(g, i), k * 5400)); if (n.length && !document.hasFocus() && !app.copies(g).some(c => c.src == 'steam')) run('notify', { title: n.length > 1 ? `${n.length} achievements unlocked` : 'Achievement unlocked', body: `${n.length > 1 ? '' : app.ach(g)[n[0]][0] + ', '}${g.t}` }).catch(() => {}) };
  event.listen('play-start', e => live() && started(e.payload));
  event.listen('play-tick', ({ payload: p }) => {
    if (!live()) return; if (app.playing?.id != p.id) return started(p); look1(p.id).catch(() => {});
    const off = Date.now() - p.at - p.ms; if (off - (app.playing.off || 0) > 2e4) app.playing.off = off;
    if (app.restDue() && app.playing.told != app.playing.next) { app.playing.told = app.playing.next; const g = app.game(p.id); run('notify', { title: g.t, body: app.restText() }) }
  });
  event.listen('play-stop', async ({ payload: p }) => {
    if (!live() || app.playing?.id != p.id) return;
    const g = app.game(p.id); if (g) { eye.id = ''; await unlockedNow(g.id); app.sync(); setTimeout(() => app.playing?.id != g.id && bkQuiet(g), 1e4) }
    /* the store needs a moment to know what was unlocked */
    const sk = g && !onSteamToo(g) && WITH.find(k => signed(k) && app.copies(g).some(c => c.src == k)); if (sk) setTimeout(() => readStore(sk, g).then(l => { if (S().ui.pop) shown1(g, l.map(x => x[1])); if (l.length && app.perfect(g)) app.cheer() }).catch(() => {}), 2e4);
    app.playing.off = Date.now() - p.at - p.ms; app.A.closed();
    setTimeout(() => reread(connected().filter(k => k == 'steam')).catch(() => {}), 15e3);
  });
  event.listen('achievements', ({ payload: id }) => unlockedNow(id));

  /* ---------- Epic's free games, the exchange rate, Game Pass, the Steam wishlist ---------- */
  let nextFree = Infinity, freeAt = Infinity, freeT = 0;
  /* the list changes at a set hour, and Epic gives a new game every day in the holidays, so the next look is set for that hour */
  const freeAgain = ms => { clearTimeout(freeT); freeAt = Date.now() + ms; freeT = setTimeout(() => { freeAt = Infinity; free().then(() => draw()).catch(() => freeAgain(6e5)) }, ms) };
  const freeWhen = () => { if (!isFinite(nextFree)) return ''; const h = (nextFree - Date.now()) / 36e5, d = new Date(nextFree); return h < 1 ? 'Epic’s next one arrives any minute.' : `Epic’s next one arrives ${d.toDateString() == new Date().toDateString() ? 'today' : d.toDateString() == new Date(Date.now() + DAY).toDateString() ? 'tomorrow' : 'on ' + d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` };
  async function epicFree() {
    const list = async age => JSON.parse((await read(`https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=${where().toUpperCase()}&allowCountries=${where().toUpperCase()}`, age)).body).data.Catalog.searchStore.elements;
    const given = (x, k) => (x.promotions?.[k] || []).flatMap(p => p.promotionalOffers).filter(p => p.discountSetting?.discountPercentage === 0), now = Date.now(), out = [];
    /* an offer that has ended, or one still listed as coming after it began, means the copy is an old one */
    const old = l => l.some(x => given(x, 'promotionalOffers').some(p => Date.parse(p.endDate) <= now) || given(x, 'upcomingPromotionalOffers').some(p => Date.parse(p.startDate) <= now));
    let l = await list(3 * HOUR); if (old(l)) l = await list(600);
    for (const x of l) {
      /* a game that has started can still stand under "coming". A mystery game has no name of its own until Epic shows it */
      const o = [...given(x, 'promotionalOffers'), ...given(x, 'upcomingPromotionalOffers')].find(p => Date.parse(p.startDate) <= now && now < Date.parse(p.endDate)); if (!o || /^mystery game\b/i.test(x.title)) continue;
      const p = x.price?.totalPrice || {}; let was = p.originalPrice ? inUsd(p.originalPrice / 10 ** (p.currencyInfo?.decimals ?? 2), p.currencyCode) : 0; const id = 'e' + String(x.id).replace(/\W/g, ''), img = t => link(x.keyImages?.find(i => i.type == t)?.url), slug = x.catalogNs?.mappings?.[0]?.pageSlug || x.offerMappings?.[0]?.pageSlug || x.productSlug || '';
      const g = more[id] = { id, t: clean(x.title), tags: [], stores: ['epic'], dev: clean(x.seller?.name), year: 0, rel: '', time: 0, soon: 0, meta: 0, offer: 1, tall: img('OfferImageTall') || img('Thumbnail'), wide: img('OfferImageWide'), url: /^[\w/-]+$/.test(slug) ? `https://store.epicgames.com/en-US/p/${slug.replace(/\/home$/, '')}` : 'https://store.epicgames.com/en-US/free-games' };
      /* Epic gives no price for some of them, so the one on Steam stands in */
      if (!was) { const t = (await find1(g.t))[0]; if (t?.s == 1) { was = INFO[t.g.id][2]; g.tags = t.g.tags; g.app0 = t.g.id; assets([t.g.id]) } }
      INFO[id] = [0, 0, was, 100, '', 0, 0, 0, plain(x.description), g.dev, 0, '', '', 0, 0]; g.i = INFO[id];
      out.push([id, 'epic', Date.parse(o.endDate)]);
    }
    const later = (k, f) => l.flatMap(x => given(x, k).map(p => Date.parse(p[f]))).filter(t => t > now);
    nextFree = Math.min(...later('upcomingPromotionalOffers', 'startDate'));
    freeAgain(old(l) ? 6e5 + 5e3 : Math.min(nextFree, ...later('promotionalOffers', 'endDate'), now + 3 * HOUR * 1000) - now + 5e3);
    return out;
  }
  /* games on Steam that cost nothing for a few days and are kept. The page does not say when an offer ends */
  async function steamFree() {
    const l = (await listing('maxprice=free&specials=1', 3 * HOUR)).filter(g => INFO[g.id][3] == 100);
    for (const g of l) more[g.id] = Object.assign(more[g.id] || {}, g, { offer: 1 }); assets(l.map(g => g.id));
    return l.map(g => [g.id, 'steam', null]);
  }
  /* GamerPower keeps a list of what every store gives away. A key that has to be won or asked for is not a free game, and neither is one for a phone or a headset */
  const GIVES = [[/epic/i, 'epic'], [/steam/i, 'steam'], [/\bgog\b/i, 'gog'], [/itch/i, 'itch'], [/ubisoft|uplay/i, 'ubisoft'], [/\b(ea|origin)\b/i, 'ea'], [/battle\.?net|blizzard/i, 'battlenet'], [/microsoft|xbox/i, 'xbox'], [/indie ?gala/i, 'indiegala']];
  async function powerFree() {
    const l = JSON.parse((await read('https://www.gamerpower.com/api/giveaways?type=game', 3 * HOUR)).body), now = Date.now(), out = [], time = t => Date.parse(String(t || '').replace(' ', 'T') + 'Z') || 0;
    if (!Array.isArray(l)) throw 'no list';
    for (const x of l) {
      const m = String(x.title || '').match(/^(.+?)\s*\(([^()]+)\)\s*(key\s+)?giveaway$/i), end = time(x.end_date), url = link(x.open_giveaway_url); if (!m || m[3] || !url || !/^https:\/\/www\.gamerpower\.com\//.test(url) || x.status && x.status != 'Active') continue;
      const on = String(x.platforms || ''), shop = GIVES.find(([r]) => r.test(m[2]))?.[1]; if (!shop || !/\bPC\b/.test(on) || /mobile|\bvr\b|\brift\b/i.test(m[2])) continue;
      /* with no last day, an old line in the list is more likely to be over than still on */
      if (end ? end <= now : now - time(x.published_date) > 45 * DAY) continue;
      const id = 'gp' + (+x.id || 0), was = +String(x.worth || '').replace(/[^\d.]/g, '') || 0, t = clean(plain(m[1])), wide = link(x.image) || link(x.thumbnail);
      const g = more[id] = Object.assign(more[id] || {}, { id, t, tags: more[id]?.tags || [], stores: TINY.includes(shop) ? [] : [shop], dev: '', year: 0, rel: '', time: 0, soon: 0, meta: 0, offer: 1, shop, url, wide });
      INFO[id] = [0, 0, was, 100, '', 0, 0, 0, plain(x.description), '', 0, '', '', 0, 0]; g.i = INFO[id]; out.push([id, shop, end || null]);
    }
    return out;
  }
  const TINY = ['itch', 'indiegala'], GIVEN = { epic: null, steam: null, power: null };
  /* one game stands once: the store's own word first, then the list. The last day comes from whichever knows it */
  function freeMix() {
    const now = Date.now(), by = new Map;
    for (const [id, shop, end] of Object.values(GIVEN).flatMap(l => l || [])) {
      if (end && end <= now || !more[id]) continue; const k = norm(more[id].t), was = by.get(k); if (was) { if (was[1] == shop) was[2] ??= end; continue } by.set(k, [id, shop, end]);
    }
    /* claimed from one source, it is not offered again from another */
    const mine = new Set(S().claimed.map(id => app.cat(id)).filter(Boolean).map(g => norm(g.t)));
    const l = [...by].filter(([k, x]) => S().claimed.includes(x[0]) || !mine.has(k)).map(([, [id, shop, end]]) => [id, shop, end ? Math.max(0, Math.ceil((end - now) / DAY)) : null]);
    FREE.splice(0, 999, ...l.sort((a, b) => (TINY.includes(a[1]) - TINY.includes(b[1])) || (a[2] ?? 99) - (b[2] ?? 99) || (INFO[b[0]][2] || 0) - (INFO[a[0]][2] || 0)));
  }
  /* a cover for the games of the large stores. Steam is asked about a few names at most, and remembers them for a month */
  async function freeArt() {
    for (const [id, shop] of FREE.filter(x => /^gp/.test(x[0]) && !TINY.includes(x[1])).slice(0, 10)) {
      const g = more[id]; if (g.seen1) continue; g.seen1 = 1;
      const t = (await find1(g.t))[0]; if (t?.s == 1) { g.tags = t.g.tags; g.app0 = t.g.id; await assets([t.g.id]) } else if (shop == 'gog') { const a = await gogArt(g.t).catch(() => null); if (a) { g.tall = a.tall; g.wide = a.wide || g.wide } }
    }
  }
  async function free() {
    const jobs = { epic: epicFree(), steam: steamFree(), power: powerFree() }, fine = {};
    /* a source that does not answer keeps what it said last */
    await Promise.all(Object.entries(jobs).map(([k, p]) => p.then(l => { GIVEN[k] = l; fine[k] = 1; if (live()) { freeMix(); draw() } }, () => {})));
    if (!live()) return; const t = S().told, known = t.free || [], met = t.free2 ??= {}, of = id => /^gp/.test(id) ? 'power' : /^s\d/.test(id) ? 'steam' : 'epic', name = id => 'n:' + norm(more[id].t);
    /* the first time a source is read, what is already there is no news */
    const news = FREE.filter(([id, shop]) => !TINY.includes(shop) && !known.includes(id) && !known.includes(name(id)) && (of(id) == 'epic' ? t.free : met[of(id)]) && app.shopOn(shop) && !S().claimed.includes(id) && !own(more[id]));
    if (S().ui.fbell && news.length) news.length < 3 ? news.forEach(([id, shop, d]) => run('notify', { title: `${more[id].t} is free on ${app.SRC[shop]}`, body: d == null ? 'It is free for a limited time.' : d < 2 ? 'Claim it today.' : `Claim it within ${app.days(d)}.` }))
      : run('notify', { title: `${news.length} games are free to keep`, body: news.slice(0, 3).map(x => more[x[0]].t).join(', ') + (news.length > 3 ? ' and more' : '') });
    for (const k in fine) met[k] = 1;
    t.free = [...new Set([...FREE.flatMap(x => [x[0], name(x[0])]), ...known.filter(k => k[1] != ':' && !fine[of(k)])])]; app.save();
    freeArt().then(() => draw()).catch(() => {}); if (!fine.epic) throw 'no answer from Epic';
  }
  async function rate() {
    const d = JSON.parse((await read('https://open.er-api.com/v6/latest/USD', 12 * HOUR)).body); if (!d.rates?.EGP) return;
    FX.rates = Object.fromEntries(Object.entries(d.rates).filter(([k, v]) => v > 0 && !/^(X[ADP]|KID|TVD|CLF|CNH)/.test(k)).map(([k, v]) => [k, +v.toPrecision(5)])); FX.date = new Date(d.time_last_update_unix * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    S().fx = { rates: FX.rates, date: FX.date };
  }
  /* the lists behind the PC tab of Game Pass, by their public ids */
  const LISTS = { all: 'fdd9e2a7-0fee-49f6-ad69-4354098401ff', new: '163cdff5-442e-4957-97f5-1050a3546511', soon: '4165f752-d702-49c8-886b-fb57936f6bae', leaving: 'cc7fc951-d00f-410e-9e02-5e4628e04163' };
  let raw = [], passAt = 0, passBad = 0;
  const XTAG = { 'Action & adventure': ['Action', 'Adventure'], 'Role playing': ['RPG'], Shooter: ['Shooter'], 'Puzzle & trivia': ['Puzzle'], Simulation: ['Simulation'], Strategy: ['Strategy'], 'Racing & flying': ['Racing'], Sports: ['Sports'], Fighting: ['Fighting'], Platformer: ['Platformer'], 'Family & kids': [], Classics: ['Classic'] };
  async function gamepass() {
    /* the first time in a run, the last reading shows at once and the new one follows */
    if (!raw.length) { begun('pass', 30); await readPass(KEPT).catch(() => {}) }
    if (raw.length) delete READ.pass;
    try { await readPass() } finally { delete READ.pass; draw(50) }
  }
  async function readPass(kept) {
    passBad = 0; const age = kept || 6 * HOUR;
    const got = await Promise.allSettled(Object.entries(LISTS).map(async ([k, id]) => { const p = await read(`https://catalog.gamepass.com/sigls/v2?id=${id}&language=en-us&market=US`, age); passAt = Math.max(passAt, p.at * 1000); step('pass'); return [k, JSON.parse(p.body).filter(x => x.id).map(x => x.id)] }));
    const by = Object.fromEntries(got.filter(x => x.value).map(x => x.value)); if (!by.all?.length) { passBad = 1; return draw() }
    const kind = {}; for (const k of ['all', 'new', 'leaving', 'soon']) (by[k] || []).forEach(i => kind[i] = k);
    const ids = Object.keys(kind); if (READ.pass) READ.pass.of = 4 + Math.ceil(ids.length / 20);
    const prod = await products(ids, () => step('pass'), kept);
    raw = ids.flatMap(i => { const x = msItem(i, prod[i.toUpperCase()]); if (!x) return []; more[x.id] = Object.assign(more[x.id] || {}, { soon: 0, meta: 0, stores: more[x.id]?.stores || [], ...x }); cost(x.id, 'xbox', x); if (kind[i] == 'leaving') more[x.id].ends = passEnd(prod[i.toUpperCase()]); return [[x.id, kind[i]]] });
    /* the lists name one game more than once, by edition or by product */
    const one = new Map, weight = { leaving: 3, soon: 2, new: 1, all: 0 };
    for (const r of raw) { const k = norm(more[r[0]].t), had = one.get(k); if (!had || weight[r[1]] > weight[had[1]]) one.set(k, r) }
    raw = [...one.values()];
    linkPass(); draw(50);
  }
  /* Microsoft's store says until when the free copy of a member lasts. That is the last day only for a game on the "Leaving soon" list */
  const MEMBER = ['9WNZS2ZC9L74', 'B1FFW2F7JKV0'];
  const passEnd = p => { const l = (p?.DisplaySkuAvailabilities || []).flatMap(s => s.Availabilities || []).filter(a => MEMBER.includes(a.AffirmationId) && a.OrderManagementData?.Price?.ListPrice === 0).map(a => Date.parse(a.Conditions?.EndDate || '')).filter(t => t > Date.now() && t < Date.now() + 45 * DAY); return l.length ? Math.max(...l) : 0 };
  const daysTo = g => g.ends ? Math.max(0, Math.floor((g.ends - Date.now()) / DAY)) : null;
  /* a Game Pass game that is already in the library or on Steam's list uses that page, so nothing shows twice */
  function linkPass() {
    if (!raw.length) return; const steam = new Map(CAT.map(g => [norm(g.t), g.id]));
    const taken = new Set;
    PASS.splice(0, 9999, ...raw.flatMap(([id, k]) => { const g = more[id], o = own(g), s = steam.get(norm(g.t)), to = o?.id || s || id; if (taken.has(to)) return []; taken.add(to); pids[to] = g.pid; if (o && !o.tall) { o.tall = g.tall; o.wide ||= g.wide } return [[to, k, k == 'leaving' ? daysTo(g) : null]] }));
    lastDays();
  }
  /* one word, once, for a game that was started and is about to go */
  function lastDays() {
    if (!live()) return; const s = S(), was = s.told.left ??= {}; for (const p of app.leaving()) { const e = more['x' + (pids[p.g.id] || '').toLowerCase()]?.ends || 1; long(keyOf(p.g)); if (was[p.g.id] == e) continue; was[p.g.id] = e; app.save(); HOST.notify(`${p.g.t} leaves Game Pass ${app.inDays(p.d)}`, `${app.leaveWord(p)}.`) }
  }
  const pids = {};
  const passNote = () => passBad && !PASS.length ? 'The catalogue could not be read. Requeue tries again in a while.' : !PASS.length ? 'Reading the PC catalogue from Microsoft.' : `The PC catalogue, ${PASS.length} games, read ${app.agoText(passAt)}.`;
  /* The wishlist comes from the owner's own sign-in when there is one, which also works for a private profile. Without it, Steam only answers for a public one */
  let wishState = '';
  async function steamWish() {
    if (!S().conn.steam) return; if (sendable().length) await sendWish();
    if (S().told.steamIn) { const l = await steamLibrary(false).catch(() => null); if (l) return }
    if (!account) return wishState = 'none';
    try {
      const l = JSON.parse((await read(`https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${account.id}`, HOUR)).body).response?.items;
      if (!l?.length) return wishState = 'none';
      await takeWish(l.sort((a, b) => (a.priority || 1e9) - (b.priority || 1e9)).map(x => x.appid)); wishState = 'ok';
    } catch { wishState = 'none' }
  }
  async function takeWish(apps) {
    const s = S(), ids = apps.slice(0, 500).map(x => 's' + x), all = new Set(apps.map(x => 's' + x));
    // a change from here that is still on its way, or that Steam has not shown yet, is not turned back by an older list
    const mine = id => s.wq?.[id] || Date.now() - (s.told.wsent?.[id] || 0) < HOUR * 1000;
    s.wish = s.wish.filter(w => !w.steam || all.has(w.id) || mine(w.id));
    for (const id of ids) { const w = s.wish.find(w => w.id == id); if (w) w.steam = 1; else if (!mine(id) && !(s.told.unwish || []).includes(id)) s.wish.push({ id, al: 1, target: 0, steam: 1 }) }
    s.told.wread = Date.now();
    app.save(); await assets(ids, 1); ids.forEach(shopEntry); app.save(); draw(50);
  }
  /* A change to the wishlist also happens on Steam, with the owner's own sign-in. It waits until Undo is gone, and pressing the heart twice sends nothing.
     S.wq holds what Steam has not taken yet: 1 to add, -1 to take off */
  const inStep = () => S().ui.wsync && S().conn.steam && S().told.steamIn, isApp = id => /^s\d+$/.test(id);
  const steamId = id => isApp(id) ? id : (k => isApp(k) ? k : '')(keyOf(app.cat(id) || { id }));
  let wishT, sending = 0; const failed = new Set;
  const sendable = () => inStep() ? Object.entries(S().wq || {}) : [];
  function wishTo(id, on) {
    const k = steamId(id), s = S(); if (!k || !inStep()) return; s.wq ??= {}; failed.delete(k);
    if (s.wq[k] == (on ? -1 : 1)) delete s.wq[k]; else s.wq[k] = on ? 1 : -1;
    app.save(); clearTimeout(wishT); wishT = setTimeout(sendWish, 7e3);
  }
  async function sendWish() {
    const l = sendable(); if (!l.length || sending) return; sending = 1; draw(0);
    try {
      const ok = await run('steam_wish', { changes: l.map(([k, v]) => [+k.slice(1), v > 0]) }), s = S();
      if (!ok) { s.told.steamLate = 1; l.forEach(([k]) => failed.add(k)); return }
      for (const [k, v] of l) {
        if (!ok.includes(+k.slice(1))) { failed.add(k); continue }
        failed.delete(k); if (s.wq?.[k] == v) delete s.wq[k]; (s.told.wsent ??= {})[k] = Date.now(); if (s.told.unwish) s.told.unwish = s.told.unwish.filter(x => x != k);
        const w = s.wish.find(w => steamId(w.id) == k); if (w && v > 0) w.steam = 1;
      }
    } catch { l.forEach(([k]) => failed.add(k)) } finally { sending = 0; app.save(); draw(0); if (sendable().some(([k]) => !failed.has(k))) { clearTimeout(wishT); wishT = setTimeout(sendWish, 7e3) } }
  }
  const onlyHere = () => S().told.wread && !S().told.wkeep ? S().wish.filter(w => !w.steam && steamId(w.id) && !S().wq?.[steamId(w.id)]) : [];
  const wishSync = () => { const s = S(); if (!s.conn.steam || !s.told.steamIn || s.told.steamLate) return null; const l = sendable(); return { on: s.ui.wsync, wait: l.length, bad: sending ? 0 : l.filter(([k]) => failed.has(k)).length, old: onlyHere().length } };

  /* everything the account owns, installed or not. The sign-in happens on Steam's own page in its own window */
  async function steamLibrary(ask) {
    const l = await run('steam_library', { signIn: ask }), s = S();
    if (!l) { if (!ask && s.told.steamIn) s.told.steamLate = 1; return null }
    s.told.steamIn = Date.now(); delete s.told.steamLate; s.conn.steam = 1;
    const have = new Set; eachCopy(c => { if (c.src == 'steam') have.add(String(c.ref)) });
    const ids = l.owned.map(String).filter(x => !have.has(x)); await assets(ids.map(x => 's' + x), 1);
    const add = ids.filter(x => kinds['s' + x] === 0 && names1['s' + x]).map(id => ({ src: 'steam', id, name: names1['s' + id], installed: false, path: '', size: 0, launch: `steam://rungameid/${id}`, minutes: null, last: 0, tags: [], dev: '', year: 0, meta: 0 }));
    const n = bring(add, []); await leftSteam(l.owned).catch(() => {}); await takeWish(l.wish); wishState = 'ok';
    if (n) { feature(); linkPass(); later() } app.sync(); app.save(); targets(); draw(0);
    return { n, wish: l.wish.length };
  }
  /* A game that Steam no longer lists for the account was refunded, or somebody shared it. It is never offered for install, and one that was
     hardly played is archived too. Nothing about it is deleted, and it comes back by itself when Steam lists it again. The list has to look
     whole first: it must know most of the games that are installed here, and not be much shorter than last time */
  async function leftSteam(owned) {
    const s = S(), has = new Set(owned.map(String)), only = s.games.filter(g => app.copies(g).every(c => c.src == 'steam'));
    for (const g of s.games) if (g.left && (!only.includes(g) || g.inst == 'installed' || has.has(String(g.ref)))) { if (g.stat == 'archived') g.stat = g.left.stat; delete g.left }
    const who = account?.id || '', was = s.told.owned0?.[who] || 0, out = only.filter(g => !has.has(String(g.ref)));
    if (!has.size || has.size < was / 2) return; s.told.owned0 = { ...(s.told.owned0 || {}), [who]: has.size };
    const miss = out.filter(g => g.inst != 'installed' && !g.keep && !g.left), paid = g => INFO['s' + g.ref] && !INFO['s' + g.ref][13] && !g.tool; if (!miss.length) return;
    await assets(miss.map(g => 's' + g.ref), 1);
    const here = only.filter(g => g.inst == 'installed' && paid(g)), known = only.filter(paid);
    if (here.filter(g => has.has(String(g.ref))).length < here.length * .8 || known.filter(g => has.has(String(g.ref))).length < known.length * .6) return;
    for (const g of miss) if (paid(g)) { g.left = { stat: g.stat }; if (g.hrs <= 3 && !/done|archived/.test(g.stat) && !g.rate) g.stat = 'archived' }
  }
  /* a game on the wishlist is remembered whole, so it still shows when it is on no list today */
  function shopEntry(id) {
    const s = S(), c = app.cat(id); if (c && c != s.shop[id]) { const { hits, ...x } = c; s.shop[id] = x }
    if (/^s\d+$/.test(id)) { want(id, 2, 6 * HOUR * 1000); const i = INFO[id], w = s.shop[id]; if ((!w || !w.t) && names1[id]) s.shop[id] = { id, app: id.slice(1), t: names1[id], tags: [], stores: ['steam'], dev: i?.[9] || '', year: year(i?.[5]), rel: i?.[4] || '', time: i?.[5] || 0, soon: i?.[6] || 0, meta: i?.[1] || 0 } }
  }
  const names1 = {};
  /* hear about a drop once, and again only if the price goes lower */
  function drops() {
    const s = S(), t = s.told.price ??= {}; for (const w of app.wishAlerts()) { const g = app.cat(w.id), p = prices(g)[0]; if (t[w.id] != null && t[w.id] <= p.now) continue; const first = !s.told.drops; t[w.id] = p.now; if (!first) run('notify', { title: `${g.t} is ${app.usd(p.now)}`, body: `${p.off}% off on ${app.SRC[p.s]}${app.rateOf() ? ', about ' + app.near(p.now) : ''}.` }) }
    for (const id in t) if (!prices(app.cat(id) || {})[0]?.off) delete t[id]; s.told.drops = 1; app.save();
  }
  async function refresh(games) {
    if (!live()) return;
    job('shops', 'Stores', 'Prices, free games and your wishlist');
    // the rate comes first, because a price in another money is turned into dollars with it
    if (!CAT.length) begun('shop', SHOP.length + 4);
    /* when the last run knew both, the lists do not wait for them */
    const money1 = Promise.all([rate().catch(() => {}), charge().catch(() => {})]); if (!S().fx || !S().told.sc) await money1;
    /* the wishlist needs the Steam account, which is known once this PC is read */
    const jobs = [shop(), free(), Promise.resolve(games).then(steamWish), S().conn.pass && gamepass(), others3()].map(p => Promise.resolve(p).catch(() => {}));
    await Promise.allSettled(jobs); delete READ.shop; if (games) { feature(); linkPass() } S().wish.forEach(w => shopEntry(w.id)); if (shopState == 'reading') shopState = 'offline'; jobEnd('shops'); draw(50); setTimeout(drops, 2e4);
  }

  /* ---------- folders of games ---------- */
  /* The game that a folder or a file holds. Its Steam number is the surest, then a name from its own files, then the folder's name.
     A long name is tried again with fewer words, and that only gives something to choose from */
  const HOLDS = /^((my |old |new |pc |local |installed |steam |epic |gog )?(games?|setups?|library)|gaming|downloads?|desktop|documents|program files.*|common|steamapps|steam|epic|gog|backups?|new folder.*|stuff|files|others?)$/i;
  async function whose({ name, names = [], app: id, exe = '', path = '', root = '' }) {
    if (id) { await assets(['s' + id], 1); const t = names1['s' + id]; if (t) { remember({ id: 's' + id, app: id, t }); return { t, sure: 1 } } }
    const parts = path.split(/[\\/]/), stem = exe.split(/[\\/]/).pop(), tidied = l => l.map(x => app.tidy(x || '')).filter(x => x.length > 1 && !app.PLAIN.test(x)), said = [...new Set(tidied([...names, name, stem]))];
    /* the folder that holds it is only for a game whose own names say nothing. It is a guess that the owner confirms, and a folder that holds many games, such as D:\Games, says nothing about one */
    const over = parts.slice(0, -1).join('/') == root.replace(/[\\/]+$/, '').split(/[\\/]/).join('/') ? [] : tidied(parts.slice(-2, -1)).filter(x => !HOLDS.test(x) && !said.includes(x)), all = [...said, ...over];
    let best = null;
    for (const [i, n] of all.entries()) {
      let m = app.match(n); const o = m.k?.own;
      // an entry that an earlier scan made from this very folder proves nothing
      if (o && !o.app && !o.kept && o.src == 'local' && o.path == path) m = {};
      const own1 = i < said.length; if (!own1 && best) break;
      if (m.sure && own1) return { t: m.k.t, sure: 1 };
      const l = await find1(n), top = l[0]; if (top?.s >= .9 && own1) { remember(top.g); return { t: top.g.t, sure: 1 } }
      if (!own1 && !(top?.s >= .9 || m.sure)) break;
      if (top && top.s >= .55 && (!best || top.s > best.s)) best = { t: top.g.t, g: top.g, s: top.s };
      if (m.k && (!best || m.s > best.s)) best = { t: m.k.t, s: m.s };
      if (best && !own1) best.s = Math.min(best.s, .8);
      if (best && i >= names.length) break;
    }
    if (!best) { const w = app.tidy(names[0] || name).split(' '); for (let n = w.length - 1; n > 0 && n > w.length - 4 && !best; n--) { const top = (await find1(w.slice(0, n).join(' ')))[0]; if (top?.s >= .75) best = { t: top.g.t, g: top.g, s: .6 } } }
    if (best?.g) remember(best.g);
    return best ? { t: best.t, s: best.s } : {};
  }
  const remember = g => { if (!known.some(k => k.id == g.id)) known.push({ id: g.id, t: g.t, g: { tags: [], stores: ['steam'], ...g } }) };
  /* `l` is the loader, when the owner is waiting for this folder */
  async function lookIn(dir, l) {
    let off = 0; if (l) off = await event.listen('look', ({ payload: [d, at, of, name] }) => { if (d == dir) l.at(at / of / 2, name) });
    try {
      const list = await run('look', { dir }), rows = [];
      await assets(list.filter(c => c.app).map(c => 's' + c.app), 1);
      // four names at a time, so a folder of many games is read quickly
      let next = 0, done = 0;
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (next < list.length && !l?.gone) {
          const i = next++, c = list[i], w = await whose({ ...c, root: dir }).catch(() => ({})); if (l?.gone) return;
          rows[i] = [c.name, c.kind, c.size / GB, c.path, c.exe, c.sure, w.t, w.sure ? 1 : w.s || 0];
          if (l) { l.at(.5 + ++done / list.length / 2, `${done} of ${list.length}`); if (w.sure || c.sure || w.s >= .75) l.row(c.name, w.sure && w.t) }
        }
      }));
      if (l?.gone) return 0;
      SCAN[dir] = rows; odd(dir, rows); assets(known.map(k => k.id)); return rows.length;
    } finally { if (off) off() }
  }
  /* an older scan took every folder for a game. What it added and this one does not know is shown to the owner, who decides */
  function odd(dir, rows) {
    const by = new Map(rows.map(r => [r[3], r]));
    for (const g of S().games) {
      if (g.src != 'local' || g.fixed || g.kept || g.hrs || g.also?.length || g.inst == 'none' || !g.path || !under(g.path, dir) || !app.drv(g.drive)?.on) continue;
      const r = by.get(g.path); if (r ? r[5] || r[7] >= .75 : g.app) delete g.odd; else g.odd = 1;
    }
  }
  /* a copy that an older scan took for a setup, or the other way round, is put right. What the owner chose stays */
  /* every setup opens its own setup file, found in its folder. What the owner browsed to stays (`hand`), and a drive that is unplugged waits */
  async function setups() {
    const l = []; eachCopy(c => { if (c.src == 'local' && c.inst == 'setup' && c.path && !c.hand && !c.lost && app.drv(c.drive)?.on) l.push(c) }); if (!l.length) return 0;
    const at = await run('setup_files', { paths: l.map(c => c.path) }); let n = 0;
    l.forEach((c, i) => { const f = at[i]; if (f ? c.launch == f && !c.bare : c.bare && !c.launch) return; if (f) { c.launch = c.exe = f; delete c.bare; n++ } else { delete c.launch; delete c.exe; c.bare = 1 } });
    app.save(); if (n) draw(0); return n;
  }
  function rightKinds() {
    let n = 0; const by = new Map(S().folders.flatMap(f => SCAN[f.path] || []).map(r => [r[3], r]));
    eachCopy(c => { const r = by.get(c.path); if (!r || c.src != 'local' || c.fixed || c.inst == 'none' || r[1] == c.inst) return; c.inst = r[1]; if (r[4]) c.launch = c.exe = r[4]; n++ });
    if (n) { app.save(); targets(); draw(0) }
  }
  /* Reading launchers goes one after another, so two readings never mix. A folder has its own turn: one at a time by `adding`, and it never waits for the launchers. What the owner starts covers the app until it is done; what starts by itself never does */
  let line = Promise.resolve();
  const inLine = fn => { const p = line.then(fn); line = p.catch(() => {}); return p };
  const reread = want => inLine(() => readAll(want));
  async function cover(title, fn, said, now) {
    let l; const t = setTimeout(() => l = app.loader('', title), 200), at = (v, x) => l?.at(v, x);
    try { const r = await (now ? fn(at) : inLine(() => fn(at))); clearTimeout(t); if (l && !l.gone) await l.end(said?.(r)); return r }
    catch (e) { clearTimeout(t); if (l && !l.gone) l.none(String(e)); else app.toast(String(e)) }
  }
  /* one folder at a time: the file window belongs to the app's window, and the loader covers everything until the folder is read */
  let adding = 0;
  async function readOne(then) {
    if (adding) return; adding = 1; let l;
    try {
      const dir = await run('pick_folder'); if (!dir) return;
      l = app.loader(dir); const n = await lookIn(dir, l); if (l.gone) return;
      if (!n) return l.none('No game or setup file in this folder');
      await l.end(); app.save(); then(dir);
    } catch (e) { l ? l.none(String(e)) : app.toast(String(e)) } finally { adding = 0 }
  }
  const addDir = () => readOne(dir => app.open('found', { dir, kind: '' }));
  /* the first run adds what it is sure about, and leaves the rest for the owner to check in Storage */
  function addSure(dir) {
    const d = driveOf(dir); const f = S().folders.find(f => f.path == dir); if (f) f.drive = d?.id;
    for (const [n, x] of app.scanRows(dir, '').entries()) { if (x.here || !x.sure || x.odd) continue; const fact = { path: x.path, inst: x.inst, size: x.size, drive: d?.id || '', ...x.more }, o = own({ t: x.k.t }); if (o) app.addCopy(o, fact); else app.make(x.k.t, fact, 'l' + Date.now().toString(36) + n); ver++ }
    app.save(); targets(); later();
  }
  async function picked(id, is) {
    if (adding) return; adding = 1; let p; try { p = await run('pick_game') } catch (e) { app.toast(String(e)) } finally { adding = 0 } if (!p) return;
    const fact = { path: p.path, inst: p.kind, size: p.size / GB, drive: driveOf(p.path)?.id || '', launch: p.file, exe: p.file, hand: p.kind == 'setup' ? 1 : 0 };
    const same = is && app.cat(is); if (same?.t) return app.open('add', { fact, name: p.name, t: same.t, sure: 1 });
    if (id?.[0] == '+') { app.dlg.close(); return app.withUndo('Copy added', () => app.addCopy(app.game(id.slice(1)), fact)) }
    if (id) { if (app.dlg.open) app.dlg.close(); return app.withUndo(p.kind == 'setup' ? 'Setup found' : 'Game found', () => { if (S().before.some(b => b.id == id)) { app.promote(id, fact); return later() } const g = app.game(id); delete g.lost; delete g.bare; Object.assign(g, fact) }) }
    const file = app.bare(p.name), n = app.PLAIN.test(file) || !file ? p.folder : file, m = await cover('Finding ' + (app.tidy(n) || n), at => { at(.5, 'Looking for its cover and details'); return whose({ name: n, names: p.names, app: p.app }) }, m => m.sure ? m.t : 'Choose its name', 1) || {};
    app.open('add', { fact, name: p.name, t: m.t || app.tidy(n), sure: m.sure });
  }
  /* files of connected drives are checked. A missing one is flagged and never removed */
  const check = tell => tell ? cover('Scanning your drives', at => checkAll(1, at), n => n ? `${n} moved or missing` : 'Everything is in its place') : inLine(() => checkAll(0));
  async function checkAll(tell, at = () => {}) {
    at(.1, 'Reading your launchers'); try { await readAll(connected()) } catch (e) { app.toast(String(e)) }
    const s = S(), on = s.drives.filter(d => d.on), off = s.drives.filter(d => !d.on); let n = 0;
    const local = []; eachCopy(c => { if (c.src == 'local' && c.inst != 'none' && c.path && app.drv(c.drive)?.on) local.push(c) });
    const gone = new Set(await run('missing', { paths: local.map(c => c.path) }));
    local.forEach(c => { if (gone.has(c.path)) { c.lost = 1; n++ } else delete c.lost });
    for (const [i, f] of s.folders.entries()) if (driveOf(f.path)?.on) { at(.3 + i / s.folders.length * .7, f.path); await lookIn(f.path).catch(() => {}) }
    rightKinds(); await setups().catch(() => {});
    on.forEach(d => d.scan = Date.now()); app.save(); app.render(1);
    if (tell) app.toast(`Scanned ${on.map(d => d.l).join(', ')}. ${n ? `${n} game${n == 1 ? ' was' : 's were'} not where ${n == 1 ? 'it' : 'they'} used to be.` : 'Everything is where it was.'}${off.length ? ` ${off.map(d => d.l).join(', ')} is unplugged, so its list was kept.` : ''}`);
    return n;
  }
  /* games are removed by their own launcher, which asks first. The app never deletes a game's files */
  async function remove(list) {
    const steam = list.filter(g => g.src == 'steam'), local = list.filter(g => g.src == 'local'), rest = list.filter(g => !/steam|local/.test(g.src)); if (!list.length) return;
    for (const c of list) { const g = S().games.find(g => g.id == c.id || app.copies(g).includes(c)); if (g && hasSave(g.id)) await bkQuiet(g) }
    try {
      for (const g of steam) { await run('launch', { target: 'steam://uninstall/' + g.ref }); await sleep(500) }
      if (rest.length) { if (boot.pc.os == 'windows') await run('launch', { target: 'ms-settings:appsfeatures' }); else if (rest[0].path) await run('open_folder', { path: rest[0].path }) }
      if (local[0]) await run('open_folder', { path: local[0].path });
      app.toast(steam.length ? 'Steam asks you to confirm. Requeue updates when it is gone.' : rest.length ? 'Remove it in the list that opened. Requeue updates when it is gone.' : 'This is its folder. Run its uninstaller, then scan the drive.');
      [3e4, 12e4].forEach(t => setTimeout(() => reread(connected()).catch(() => {}), t));
    } catch (e) { app.toast(String(e)) }
  }

  /* a store page opens in its launcher when that launcher is on this PC, and in the browser when it is not */
  function inStore(url) {
    let m; const windows = boot.pc.os == 'windows';
    if (here.includes('steam') && /^https:\/\/store\.steampowered\.com\//.test(url)) return (m = url.match(/\/app\/(\d+)/)) ? 'steam://store/' + m[1] : 'steam://openurl/' + url;
    if (windows && here.includes('epic')) {
      if (m = url.match(/^https:\/\/store\.epicgames\.com\/(?:[\w-]+\/)?p\/([\w/-]+)/)) return 'com.epicgames.launcher://store/p/' + m[1];
      if (/^https:\/\/store\.epicgames\.com\/(?:[\w-]+\/)?free-games/.test(url)) return 'com.epicgames.launcher://store/free-games';
    }
    if (windows && here.includes('xbox') && (m = url.match(/^https:\/\/www\.xbox\.com\/.*\/store\/[\w-]+\/(\w+)$/))) return 'msxbox://game/?productId=' + m[1];
    return url;
  }
  const openStore = url => { const to = inStore(url); return run('launch', { target: to }).catch(e => to == url ? Promise.reject(e) : run('launch', { target: url })) };

  /* ---------- the screens that differ from the prototype ---------- */
  const startNote = () => { const n = S().folders.reduce((a, f) => a + app.scanRows(f.path, f.kind).filter(x => !x.here).length, 0); return n ? `<p class="dim sm2">${n} folder name${n == 1 ? '' : 's'} could not be matched for sure. Settings, Storage asks you about ${n == 1 ? 'it' : 'them'}.</p>` : reading ? '<p class="dim sm2">Covers and details keep arriving for a minute.</p>' : '' };
  let atLogin = false;
  const login = () => app.op('Start with the computer', `<span class="pv-tray${atLogin ? ' on' : ''}">${app.ic('scr')}<b>${atLogin ? 'On' : 'Off'}</b></span>`, app.sw('login', atLogin, 'Start with the computer'), 'Quietly, in the tray');

  /* ---------- the window: its buttons are in the header, and the header moves it ---------- */
  function frame() {
    const top = document.querySelector('.top'), w = document.createElement('div'); document.body.dataset.app = '1'; w.id = 'win';
    w.innerHTML = [['min', 'Minimize', '<path d="M3 8h10"/>'], ['max', 'Maximize', '<path class="one2" d="M3.500 5a1.500 1.500 0 0 1 1.500-1.500h6A1.500 1.500 0 0 1 12.500 5v6a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 11z"/><path class="two2" d="M3 6.500A1.500 1.500 0 0 1 4.500 5h5A1.500 1.500 0 0 1 11 6.500v5A1.500 1.500 0 0 1 9.500 13h-5A1.500 1.500 0 0 1 3 11.500zM6 3h4.500A2.500 2.500 0 0 1 13 5.500V10"/>'], ['close', 'Close', '<path d="M4 4l8 8M12 4l-8 8"/>']].map(([k, n, p]) => `<button data-w="${k}" tabindex="-1" aria-label="${n}" title="${n}"><svg viewBox="0 0 16 16" aria-hidden="true">${p}</svg></button>`).join('');
    top.append(w); const b = [...w.children], win = what => run('win', { what }).catch(() => {}), at = e => b.find(x => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom });
    w.addEventListener('click', e => { const x = e.target.closest('button'); if (x) win(x.dataset.w) });
    /* an open pop-up covers the header, and the window must still move, shrink and close */
    let down = null; const under = e => e.target.nodeName == 'DIALOG' && (r => e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)(e.target.getBoundingClientRect());
    addEventListener('mousedown', e => {
      if (e.button) return; const deep = under(e), x = deep && at(e); if (x) { down = x; e.preventDefault(); return }
      if (e.clientY < top.getBoundingClientRect().bottom && (deep || (top.contains(e.target) || e.target.closest('.d-start')) && !e.target.closest('button,#nav,input,a')) && e.detail < 2) win('drag');
    }, true);
    addEventListener('click', e => { if (!down) return; if (at(e) == down) win(down.dataset.w); down = null; e.stopPropagation(); e.preventDefault() }, true);
    addEventListener('dblclick', e => { if (top.contains(e.target) && !e.target.closest('button,#nav')) win('max') });
    /* the first-run screens cover the whole window, so they get buttons of their own */
    const full = d => { if (!d.open || d.querySelector(':scope>.winc') || !d.matches('.d-start')) return; const c = w.cloneNode(true); c.removeAttribute('id'); c.className = 'winc'; c.addEventListener('click', e => { const x = e.target.closest('button'); if (x) win(x.dataset.w) }); d.append(c) };
    new MutationObserver(() => full(app.dlg)).observe(app.dlg, { childList: true, attributes: true, attributeFilter: ['open', 'class'] }); full(app.dlg);
    let sent = ''; const place = () => { if (document.body.dataset.tv) { sent = ''; return void run('win_place', { right: 0, top: 0, width: 0, height: 0 }).catch(() => {}) } const r = b[1].getBoundingClientRect(), k = devicePixelRatio, p = [innerWidth - r.right, r.top, r.width, r.height].map(n => Math.round(n * k)); if (p + '' != sent) { sent = p + ''; run('win_place', { right: p[0], top: p[1], width: p[2], height: p[3] }).catch(() => {}) } };
    new ResizeObserver(place).observe(w); addEventListener('resize', place); place(); HOST.full = on => { run('win', { what: on ? 'full' : 'unfull' }).catch(() => {}); place() };
    /* the web view missed the window's new size: it is told again */
    let fits = 0; event.listen('win-size', ({ payload: [x, y] }) => { const k = devicePixelRatio, off = Math.abs(innerWidth * k - x) > 3 || Math.abs(innerHeight * k - y) > 3; if (!off) fits = 0; else if (fits++ < 3) run('win_fit') });
    event.listen('win', e => { const p = e.payload; if (p == 'over') b[1].dataset.over = 1; else if (p == 'out') delete b[1].dataset.over; else document.body.toggleAttribute('data-max', p == 'max') });
  }

  /* ---------- newer versions of the app ---------- */
  function upSay(p) { Object.assign(app.up, p); draw(0) }
  async function upGet() {
    const u = app.up; if (u.st == 'get') return; upSay({ st: 'get', part: 0 });
    try { const r = await run('update_get', { auto: S().ui.upd == 'auto' }); upSay(r ? { st: 'ready', v: r.version, notes: r.notes, at: Date.now() } : { st: '', at: Date.now() }) } catch (e) { upSay({ st: 'err', err: String(e) }) }
  }
  /* `asked` is when the owner pressed the button, and then a failure is told */
  async function upLook(asked) {
    const u = app.up, m = S().ui.upd; if (u.st == 'get' || u.st == 'ready' || !asked && m == 'off') return; if (asked) upSay({ st: 'look' });
    try {
      const r = await run('update_look'); u.at = Date.now(); if (!r) return upSay({ st: '' });
      upSay({ st: 'new', v: r.version, notes: r.notes }); if (m == 'auto') return upGet();
      if (!asked && S().told.up != r.version) { S().told.up = r.version; app.save(); run('notify', { title: `Requeue ${r.version} is out`, body: 'Open Settings, Updates and data to get it.' }) }
    } catch (e) { if (asked) upSay({ st: 'err', err: e == 'none' ? 'No version has been published yet' : navigator.onLine ? String(e) : 'You are offline' }) }
  }
  /* in the tray with nothing to do, a ready update goes in quietly. While the window is open it waits for the owner */
  let away = 0;
  function upTick() { if (document.hidden && !app.playing && app.up.st == 'ready' && S().ui.upd == 'auto') { away ||= Date.now(); if (Date.now() - away > 6e5) run('update_now', { quiet: true }).catch(() => {}) } else away = 0 }
  async function upStart() {
    app.up.now = version; app.up.store = boot.store; if (boot.store) { S().told.now = version; return app.save() }
    const r = await run('update_ready', { auto: S().ui.upd == 'auto' }).catch(() => null);
    if (r) upSay({ st: 'ready', v: r.version, notes: r.notes });
    S().told.now = version; app.save();
    setTimeout(upLook, 45e3); setInterval(upLook, 6 * HOUR * 1000); setInterval(upTick, 6e4);
  }

  /* the owner's own characters come only with the owner's build. They are kept on this PC, so a public update does not take them away */
  const facePic = (s, c) => app?.MINE[c] ? '' : kept._faces?.pics[s + '-' + c] || '';
  async function keepFaces(a) {
    const names = a.MINE, ks = Object.keys(names); if (!ks.length || ks.every(k => kept._faces?.names[k])) return; await sleep(4000); const pics = {};
    for (const s in a.FSTYLE) for (const c of ks) { const i = new Image; i.src = `avatars/${s}-${c}.webp`; await i.decode(); const x = document.createElement('canvas'); x.width = i.naturalWidth; x.height = i.naturalHeight; x.getContext('2d').drawImage(i, 0, 0); pics[s + '-' + c] = x.toDataURL('image/webp', .92); await sleep(30) }
    facts.keep('_faces', { names: { ...names }, pics });
  }
  function attach(a) {
    app = a; const { A, V, D, esc, ic } = a, s0 = a.S;
    if (!s0.saves.on) { s0.saves.on = 1; s0.saves.auto = 1 }
    s0.shop ??= {}; s0.told ??= {}; s0.link ??= {}; for (const x of Object.values(s0.shop)) if (x.i) INFO[x.id] = x.i;
    /* the owner took one character out: its saved copy goes too */
    if (kept._faces?.names.kid) { delete kept._faces.names.kid; for (const k in kept._faces.pics) if (k.endsWith('-kid')) delete kept._faces.pics[k]; facts.keep('_faces', kept._faces) }
    if (kept._faces) for (const k in kept._faces.names) a.FACE[k] ??= kept._faces.names[k];
    keepFaces(a).catch(() => {});
    for (const k of a.LAUNCH) a.GIVES[k] = 'Installed games only';
    Object.assign(a.GIVES, { steam: 'Games, hours, achievements, wishlist', epic: 'Your Epic games, installed or not', gog: 'Your GOG games and hours, from Galaxy', ubisoft: 'Your Ubisoft games, installed or not', ea: 'Installed games. Sign in for the rest and achievements', xbox: 'Installed games. Sign in for hours and achievements' });
    if (boot.pc.os != 'windows') a.GIVES.epic = a.GIVES.gog = 'Games installed with Heroic';

    /* a page asks for what it is missing when it opens */
    const page = V.game, shopPage = V.title, pass0 = V.pass, disc0 = V.discover;
    V.game = (id, pane) => { const g = a.game(id), k = keyOf(g); want(k, 1); if (ACH[k] || a.byHand(g) && INFO[k]?.[7]) list1(k); return page(id, pane) };
    V.title = id => { const g = a.cat(id); want(keyOf(g), 1, 12 * HOUR * 1000); dealsFor([keyOf(g)]).catch(() => {}); shopsFor(g).catch(() => {}); if (g.about && !INFO[id]) INFO[id] = [0, 0, 0, 0, g.rel, g.time, 0, 0, g.about, g.dev, 0, '', '', 0, 0]; if (g.old) told(g); else twin(g).catch(() => {}); moreArt([g]).catch(() => {}); return shopPage(id) };
    const past = V.past; const game0 = V.game; V.game = (id, ...x) => { const g = a.game(id); if (g && !g.app && g.asked) told(g); return game0(id, ...x) }; V.past = (id, pane) => { const b = a.any(id); want(keyOf(b), 1, 7 * DAY); if (!b.app && b.app0 === undefined) twin(b).catch(() => {}); told(b); moreArt([b]).catch(() => {}); return past(id, pane) };
    const wishPage = V.wishlist;
    V.wishlist = () => {
      const s = a.S, h = wishPage(); if (!here.includes('steam') || s.told.steamIn && !s.told.steamLate || wishState == 'ok') return h;
      return h.replace('<div class="rows">', `<div class="conn st ask"><span class="mt">${a.mark('steam')}</span><div><h3>${s.told.steamLate ? 'Your Steam sign-in has ended' : 'Bring your Steam wishlist'}</h3><p class="dim">Steam did not share it. Sign in on Steam's own page, and Requeue reads your wishlist and every game you own. It never sees your password.</p></div>${a.busy.steamIn ? '<i class="spin" role="status" aria-label="Working"></i>' : '<button class="btn hot" data-a="steamin">Sign in to Steam</button>'}</div><div class="rows">`);
    };
    const wait = b => a.discPage(b, shopState == 'offline' ? a.empty('Steam did not answer', 'Check your connection. Your library works without it.', '<button class="btn hot" data-a="again">Try again</button>') : waiting('shop', 'Reading the stores', 'Prices and new games arrive in a moment. You can leave this page, it goes on.'));
    /* once something shows, one line says how much is still to come */
    const more1 = h => h.replace('</nav></div>', `</nav></div>${reading1('shop')}`);
    V.pass = () => { const h = pass0(); return a.S.conn.pass && !PASS.length && !passBad ? h.replace('<div class="row between">', `${waiting('pass', 'Reading Game Pass', 'The PC catalogue comes from Microsoft, game by game. You can leave this page, it goes on.')}<div hidden><div class="row between">`) + '</div>' : h };
    for (const k of ['deals', 'soon', 'browse']) { const f = V[k]; V[k] = () => CAT.length ? more1(f()) : wait(k) }
    V.discover = () => CAT.length && FEATURED.length ? more1(disc0()) : wait('discover');
    /* Steam's lists carry the players' score, so this tab ranks by it */
    V.top = () => { const l = CAT.filter(g => !own(g) && g.rev?.[1] >= 2000).sort((x, y) => y.rev[0] - x.rev[0] || y.rev[1] - x.rev[1]).slice(0, 48); return l.length ? a.discPage('top', `<p class="sub">Highest share of positive reviews on Steam, from 2,000 reviews up.</p><div class="grid bigg">${l.map(g => `<div class="sc" data-n="${g.rev[0]}">${a.tile(g)}</div>`).join('')}</div>`) : wait('top') };
    V.connections = () => {
            const count = k => a.S.games.filter(g => a.copies(g).some(c => c.src == k)).length;
      const said = k => { const n = count(k), l = a.S.link[k] || {}, all = k == 'steam' ? a.S.told.steamIn : 1, si = signed(k), rd = reads[k]; if (!here.includes(k) && !si) return ['warn', `Its program is not on this PC any more. ${n ? `Its ${a.games(n)} ${n == 1 ? 'stays' : 'stay'} in your library.` : ''}`];
        const ln = sign.line(k); if (ln) return ['dim', ln]; if (sign.fail(k)) return ['warn', `${esc(sign.fail(k))}. ${n ? 'Your games stay.' : ''}${BROWSER.includes(k) ? ` <button class="lnk" data-a="storein" data-id="${k}" data-how="browser">Use my browser instead</button>` : ''}`];
        if (si?.late) return ['warn', `Your sign-in ended. ${n ? `Its ${a.games(n)} ${n == 1 ? 'stays' : 'stay'}, and achievements stopped updating` : 'Sign in again to update'}.`];
        if (si?.why) return ['warn', `${n ? a.games(n) + '. ' : ''}Some achievements could not be read: ${esc(si.why)}.`];
        if (!n) return ['dim', k == 'epic' ? 'Open its launcher once so it saves your library here, then update.' : `Read, and no game is installed with ${a.SRC[k]} on this PC.`];
return ['ok', `${a.games(n)}${l.n != null ? `, ${l.n} installed` : ''}${si ? `. Achievements read ${esc(a.agoText(si.at || Date.now()))}` : ''}`] };
      /* what the owner would get, and only while it is not there yet */
      const need = k => a.S.conn[k] && sign.can(k) && !sign.on(k) && !sign.busy(k) && !sign.reading(k) && !a.busy[k];
      const row = k => { const l = a.S.link[k] || {}, on = a.S.conn[k], [how, t] = a.busy[k] ? ['dim', 'Reading'] : on ? said(k) : ['dim', 'Off. Turn it on to bring its games.'];
        const acts = !a.busy[k] && on ? `${sign.can(k) && sign.on(k) ? `<span class="sgd">${ic('check')}Signed in</span>` : ''}${sign.busy(k) || sign.reading(k) ? '<i class="spin" role="status" aria-label="Working"></i>' : need(k) ? `<button class="btn${k == 'steam' ? ' hot' : ''}" data-a="${k == 'steam' ? 'steamin' : 'storein'}" data-id="${k}" aria-label="Sign in to ${a.SRC[k]}">${sign.fail(k) ? 'Try again' : signed(k)?.late || k == 'steam' && a.S.told.steamLate ? 'Sign in again' : 'Sign in'}</button>` : ''}<button class="btn sq flat lcr" data-a="relink" data-id="${k}" aria-label="Read ${a.SRC[k]} again" title="${home[k] ? `Found in ${esc(home[k])}. ` : ''}Read again${l.at ? `. Last read ${esc(a.agoText(l.at))}` : ''}">${ic('scan')}</button>` : '';
        return `<div class="conn st lcard" data-key="l-${k}"><div class="lct"><span class="mt">${a.mark(k)}</span><div class="lcn"><h3>${a.SRC[k]}</h3>${k == 'steam' && account?.name ? `<small class="dim" title="${esc(account.name)}">${esc(account.name)}</small>` : ''}</div>${a.busy[k] ? '<i class="spin" role="status" aria-label="Working"></i>' : a.sw('conn', on, `Bring games from ${a.SRC[k]}`, k)}</div><p class="${how}">${how == 'ok' ? ic('check') : ''}<span>${t}</span></p>${need(k) && !sign.fail(k) ? `<p class="dim">Sign in to add ${a.GAIN[k][0].toLowerCase() + a.GAIN[k].slice(1)}.</p>` : ''}${k == 'xbox' && on && GONE && xbNew(GONE).length ? `<button class="lnk" data-a="saves" data-id="xbox">${a.games(xbNew(GONE).length)} you played, not in your library</button>` : ''}${acts ? `<div class="lca">${acts}</div>` : ''}</div>` };
      const step = a.why;
      const seen = a.LAUNCH.filter(k => here.includes(k) || a.S.conn[k] || a.busy[k]), none = a.LAUNCH.filter(k => !seen.includes(k));
      return a.setPage('connections', `${a.localCard()}<section class="lch"><div class="head"><h2>Launchers on this PC</h2>${seen.some(k => a.S.conn[k]) ? '<button class="btn flat" data-a="linkall">Read all again</button>' : ''}</div>${seen.some(need) ? '<p class="sub">Sign in opens the store’s own page in a window here, and it closes when you are in. Requeue never sees your password.</p>' : ''}${seen.length ? `<div class="lcg">${seen.map(row).join('')}</div>` : '<p class="sub">No launcher was found. When you install one, read the drives again from Storage.</p>'}
 ${none.length ? `<h2 class="gap">Not on this PC</h2><div class="nol">${none.map(k => `<span>${a.mark(k)}${a.SRC[k]}</span>`).join('')}</div>` : ''}
 <h2 class="gap">Another library</h2>${a.pnLine()}
 <h2 class="gap">Subscription</h2><div class="conn st"><span class="mt">${a.mark('xbox')}</span><div><h3>Game Pass</h3><p class="dim">The PC catalogue, what leaves soon, and your renewal date.</p></div>${a.sw('conn', a.S.conn.pass, 'Game Pass subscription', 'pass')}</div></section>
 <div class="two"><section>${a.watched()}</section><section class="stack">${step('Where the facts come from', [['The launcher on this PC', 'What is installed, where, how big, and how it starts'], ['Steam’s store', 'Covers, descriptions, genres, prices for your country and PC requirements'], ['Your own image or video', 'Always wins when you set one']])}${step('How achievements are read', [['Steam games', 'From the files Steam keeps on this PC. You cannot edit them.'], ['Local games', 'Names from Steam’s list. What you unlocked comes from the game’s own file, and you tick it only when there is none.'], ['Epic, GOG, EA, Ubisoft and Xbox', 'Sign in once on the store’s own page. Requeue never sees the password.'], ['Battle.net, Rockstar and Riot', 'Not yet.']])}</section></div>`);
    };
    HOST.dataRows = () => `${a.gapRow()}${a.NW.moveRow()}${a.line('file', 'Export your library', 'Games, ratings, notes and collections, as text', '<button class="btn" data-a="copy">Copy</button>')}${a.line('flag', 'Something missing or wrong?', 'Saves what Requeue sees on this PC. It stays here until you send it', '<button class="btn" data-a="report">Save a report</button>')}${a.line('bin', 'Start over', 'Clears Requeue. Your games stay on the PC', '<button class="btn" data-a="reset">Start over</button>')}`;
    D.reset = () => `<h2>Clear everything in Requeue?</h2><p class="dim">Your ratings, notes, collections and local games are removed from Requeue. The games themselves are not touched. This cannot be undone.</p>`;
    D.scan = () => `<h2>Add games</h2><div class="ways w3"><button type="button" data-a="add1"><span class="med">${ic('file')}</span><span><strong>One game</strong><small>Pick its program, its shortcut or its setup file</small></span></button><button type="button" data-a="addf"><span class="med">${ic('folder')}</span><span><strong>A whole folder</strong><small>Every folder inside is matched to a game by its name</small></span></button><button type="button" data-a="saves"><span class="med">${ic('down')}</span><span><strong>From its saves</strong><small>Games you played here, even if they are gone</small></span></button><button type="button" data-a="oldadd"><span class="med">${ic('clock')}</span><span><strong>One you no longer have</strong><small>From a console, a disc or an old account</small></span></button></div>${a.pnLine()}<p class="dim">Games from the launchers you connected appear without this.</p>`;

    /* actions that touch the computer */
    const tell = e => a.toast(String(e)), kind0 = A.kind, wish0 = A.wish, unwish0 = A.unwish, wsync0 = A.wsync, unwatch = A.watch, claim0 = A.claim, free0 = A.free;
    Object.assign(A, {
      async play(d) {
        const g = a.game(d.id), p = a.playing; if (p) return a.toast(p.id == g.id ? `${g.t} is already running` : `Close ${a.game(p.id)?.t} first`);
        if (!g.launch) return a.toast('Requeue does not know which file starts this game. Browse for it on its page.');
        try { await run('launch', { target: g.launch }); asked1 = { id: g.id, at: Date.now() }; a.toast(`Opening ${g.t}`) } catch (e) { tell(e) }
      },
      async install(d) {
        const g = a.game(d.id); if (g.inst == 'none' && !a.linked(g)) return picked(g.id);
        if (g.inst == 'setup') {
          try {
            if (!g.hand) { await setups(); if (!g.launch) { await run('open_folder', { path: g.path }); return a.toast('There is no setup file here, only packed files. Unpack them, then press Browse for the setup file.') } }
            const f = g.launch || g.path; await run('launch', { target: f }); a.toast(/\.iso$/i.test(f) ? 'The disc image is open. Run the setup inside it, then press Browse for folder here.' : `${f.split(/[\\/]/).pop()} is open. When it finishes, press Browse for folder here.`);
          } catch (e) { tell(e) } return;
        }
        const via = { steam: `steam://install/${g.ref}`, epic: g.launch?.replace('action=launch&silent=true', 'action=install'), xbox: g.launch, gog: 'https://www.gog.com/account', ubisoft: `uplay://install/${g.ref}` }[g.src] || g.launch;
        try { await run('launch', { target: via }); a.toast(`Continue in ${a.SRC[g.src]}. This page updates when it is installed.`); [12e4, 6e5].forEach(t => setTimeout(() => reread([g.src]).catch(() => {}), t)) } catch (e) { tell(e) }
      },
      async bkopen() { try { await run('open_folder', { path: BK.folder }) } catch { a.toast('No copies were made yet') } },
      bkall() { const l = a.S.games.filter(g => hasSave(g.id)); l.length ? bkMany(l) : a.toast('No saves were found on this PC yet') }, bk(d) { bkMany([a.any(d.id)]) },
      async bkdir() { const p = await run('pick_folder').catch(tell); if (!p) return; a.S.saves.dir = p; a.save(); await bkRead().catch(tell); a.render(1); a.toast('New copies go there. The old ones stay where they are.') },
      async savedir(d) { try { await run('open_folder', { path: a.any(d.id).save.dir }) } catch (e) { tell(e) } },
      async opendir(d) { try { await run('open_folder', { path: a.copies(a.game(d.g))[+d.id].path }) } catch (e) { tell(e) } },
      unin(d) { remove([a.game(d.id)]) }, rmcopy(d) { remove([a.copies(a.game(d.g))[+d.id]]) },
      free(d) { a.S.games.some(g => g.inst == 'installed' && a.drv(g.drive)?.on) ? free0(d) : a.toast('No installed games to look at yet') },
      folder(d) { picked(d.id) }, refile(d) { picked(d.id) }, add1(d) { if (a.dlg.open && !a.hi) a.dlg.close(); picked('', d?.id) }, addf: addDir,
      async scanf(d) { try { if (await cover('Reading ' + d.id, at => lookIn(d.id, { at, row() {} }), n => `${n} read`, 1) == null) return; a.open('found', { dir: d.id, kind: a.S.folders.find(f => f.path == d.id)?.kind }) } catch (e) { tell(e) } },
      rescan() { check(1) }, async relink(d) { await connect(d.id); if (signed(d.id)) { signed(d.id).full = 0; readStore(d.id) } a.toast(`${a.SRC[d.id]} is up to date`) }, async linkall() { const l = connected(), n = a.S.games.length; await cover('Updating your launchers', async at => { for (const [i, k] of l.entries()) { at((i + .4) / l.length, a.SRC[k]); await readAll([k]) } return a.S.games.length - n }, n => n > 0 ? `${a.games(n)} added` : 'Up to date'); a.render(1) },
      async conn(d) {
        const k = d.id, s = a.S; if (k == 'pass') { s.conn.pass = s.conn.pass ? 0 : 1; a.save(); a.render(1); if (s.conn.pass) gamepass().catch(() => { passBad = 1; draw() }); return }
        if (s.conn[k]) { if (k == 'steam' && s.told.steamIn) { delete s.told.steamIn; run('steam_forget').catch(() => {}) } if (signed(k)) { delete s.told.in[k]; run('store_forget', { store: k }).catch(() => {}) } return a.withUndo(`${a.SRC[k]} is off. Its games stay in your library.`, () => a.S.conn[k] = 0) }
        const n = a.S.games.length; await connect(k); const got = a.S.games.length - n, l = a.S.link[k]; a.toast(got > 0 ? `${a.SRC[k]}: ${a.games(got)} added` : l?.n ? `${a.SRC[k]}: its ${a.games(l.n)} were already in your library` : `${a.SRC[k]} was read. No game is installed with it.`); if (k == 'steam') steamWish().then(() => draw(0), () => {});
      },
      storein(d) { storeIn(d.id, d.how) }, storestop(d) { if (d.id == 'steam') { quit.steam = 1; run('store_stop', { store: 'steam' }).catch(() => {}) } else storeStop(d.id) },
      async steamin() {
        if (a.busy.steamIn) return; a.busy.steamIn = 1; delete fails.steam; delete quit.steam; a.render(1);
        try { const r = await steamLibrary(true); if (r) a.toast(`Steam: ${a.games(r.n)} added, ${r.wish} on your wishlist`); else if (!quit.steam) fails.steam = 'The page was closed before you were in' } catch (e) { fails.steam = String(e).replace(/\.$/, '') } finally { delete a.busy.steamIn; a.render(1) }
      },
      kind(d) { kind0(d); targets()
      },
      hipick() { return readOne(dir => { a.hi?.dirs.add(dir); if (a.dk?.[0] == 'start') a.open('start', { n: 2 }) }) },
      gpinstall(d) { const p = pids[d.id] || a.cat(d.id)?.pid; run('launch', { target: p ? here.includes('xbox') ? `msxbox://game/?productId=${p}` : `ms-windows-store://pdp/?ProductId=${p}` : 'https://www.xbox.com/play' }).catch(tell) },
      wish(d) { const w = a.S.wish.find(w => w.id == d.id); wish0(d); shopEntry(d.id); if (w?.steam && !inStep()) (a.S.told.unwish ??= []).push(d.id); wishTo(d.id, !w); a.save() },
      unwish(d) { const w = a.S.wish.find(w => w.id == d.id); unwish0(d); if (inStep()) wishTo(d.id, 0); else if (w?.steam) (a.S.told.unwish ??= []).push(d.id); a.save() },
      wsend() { failed.clear(); sendWish() }, wold() { const l = onlyHere(); a.S.told.wkeep = 1; l.forEach(w => wishTo(w.id, 1)); a.render(1) }, wkeep() { a.S.told.wkeep = 1; a.save(); a.render(1) },
      wsync() { wsync0(); if (!a.S.ui.wsync) a.S.wq = {}; a.save(); a.render(1) },
      claim(d) { const g = more[d.id]; if (g) { a.S.shop[d.id] = { ...g, offer: 0 } } claim0(d); freeMix(); a.render(1) },
      watch(d) { unwatch(d); targets() },
      async login() { try { atLogin = await run('at_login', { on: !atLogin }) } catch (e) { tell(e) } a.render(1) },
      async report() { try { a.toast('Saved ' + await run('report_here')) } catch (e) { tell(e) } },
      uplook() { upLook(1) }, upget() { upGet() }, async upnow() { if (a.playing) return a.toast(`Close ${a.game(a.playing.id)?.t} first`); await run('save', { state: JSON.stringify(a.S) }).catch(() => {}); run('update_now', { quiet: false }).catch(e => { upSay({ st: 'err', err: String(e) }); a.go('updates') }) },
      again() { shopState = 'reading'; a.render(1); refresh() }, plug() {}, simach() {}, skiph() {}, outside() {}, demcol() {}, nofree() {}, pcset() {},
    });
    /* a store link never loads inside the app */
    document.addEventListener('click', e => { const l = e.target.closest?.('a[href^="https:"]'); if (!l) return; e.preventDefault(); if (l.dataset.in) run('reader', { url: l.href, title: l.dataset.in }).catch(() => openStore(l.href).catch(tell)); else openStore(l.href).catch(tell) });
    document.addEventListener('contextmenu', e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.nodeName)) e.preventDefault() });
    addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
    frame(); begin();
  }
  /* what is new shows once, when the window is in front and nothing else is open. A version with nothing to show gets one line */
  let greeting = 0;
  function greet(was) {
    greeting = 1; let n = 0;
    const show = () => { if (document.hidden || app.dlg.open || app.playing || document.getElementById('splash')) return ++n < 2400 ? setTimeout(show, 1500) : void 0; greeting = 0; if (!app.NW.news(was)) app.toast(`Requeue ${boot.version} is here`, () => app.go('updates'), 'See what is new') };
    setTimeout(show, 900);
  }
  async function begin() {
    upStart(); widget();
    drives(boot.drives); app.save(); if (boot.playing) started(boot.playing);
    seriesKept(); lazy();
    run('at_login', { on: null }).then(v => atLogin = v, () => {});
    /* an earlier version called a game in progress when its folder was only opened once, or when it was a setup file */
    if (!S().told.real) { S().told.real = 1; for (const g of S().games) if (/playing|paused/.test(g.stat) && !app.played(g) && (g.last || g.inst == 'setup')) g.stat = 'new'; app.save() }
    /* after an update, one line that leads to what is new */
    if (S().told.ver != boot.version) { const old = S().told.ver || S().hi; S().told.ver = boot.version; app.save(); if (old) greet(typeof old == 'string' ? old : '0') }
    if (S().hi && S().ui.tv?.first && !document.hidden) app.TV.show();
    /* the interface shows first, from what was saved, and the news follows */
    await sleep(600);
    /* the stores are read while this PC is, so Discover does not wait for the drives */
    let gamesRead; const shops = refresh(new Promise(ok => gamesRead = ok)).catch(() => {});
    const put = await setups().catch(() => 0);
    app.TWN.begin();
    if (put && !S().told.setups) { S().told.setups = 1; app.save(); app.toast(`${put} setup${put == 1 ? ' now opens' : 's now open'} the right setup file`) }
    if (S().hi) { reading = 1; await during('pc', 'Your launchers', 'New games, and what is installed now', () => reread(connected())).catch(() => {}); reading = null }
    const pnAsk = () => greeting || app.dk?.[0] == 'fresh' && app.dlg.open ? setTimeout(pnAsk, 2000) : playnite.ask().catch(() => {}); pnAsk();
    for (const f of S().folders) { f.drive ||= driveOf(f.path)?.id; if (app.drv(f.drive)?.on) await lookIn(f.path).catch(() => {}) }
    rightKinds(); await setups().catch(() => {}); gamesRead(); await shops; draw(); await memory().catch(() => {}); series().catch(() => {}); storesDaily().catch(() => {}); longNow();
    const plugs = async () => { if (document.hidden) return; const r = drives(await run('drives')); if (r.changed) { app.save(); draw(0) } if (r.back) { check(0); r.on.forEach(d => app.cameBack(d)) } };
    setInterval(plugs, 2e4); document.addEventListener('visibilitychange', plugs);
    /* a PC that slept through the hour looks as soon as the window is back */
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() > freeAt) freeAgain(0) });
    setInterval(() => refresh().then(memory).then(series).then(storesDaily).then(longNow).catch(() => {}), 3 * HOUR * 1000 + 6e4);
    setInterval(async () => { if (document.hidden) return; const c = await run('accent'); if (c && c != HOST.accent) { HOST.accent = S().ui.acc.win = c; app.tintAll(); draw(0) } }, 6e4);
    let was = Date.now(); addEventListener('focus', () => { if (Date.now() - was > 6e4 && !app.playing) { was = Date.now(); reread(connected()).catch(() => {}) } });
    /* a game that was installed while Requeue sat in the background has to be known before it can be noticed */
    setInterval(() => document.hidden && !app.playing && reread(connected()).catch(() => {}), 6e5);
    const pay = () => { const r = S().sub && S().conn.pass && S().sub.remind ? app.renewal() : null, k = r && r.n.toDateString(); if (r && r.left <= S().sub.remind && S().told.sub != k) { S().told.sub = k; app.save(); run('notify', { title: 'Game Pass', body: `${S().sub.auto ? 'Renews' : 'Ends'} ${app.renewText(r)}${S().sub.price ? ', ' + S().sub.price : ''}.` }) } }; pay(); setInterval(pay, HOUR * 1000);
  }

  return {
    os: () => boot.pc.os, canSay: () => boot.say, say: m => run('say', { said: m }),
    moveOut: (name, text) => run('move_out', { name, text: JSON.stringify(text) }), moveIn: () => run('move_in'), drivesNow: () => boot.drives,
    span: g => { const k = keyOf(g); return long(/^s\d+$/.test(k) ? k : g.app0 || '') },
    health, readAgain, notify: (title, body) => run('notify', { title, body }).catch(() => {}), unlockedAt: g => g.ul || null,
    /* one library on two PCs: the folder, and this PC's own last page, which says what changed here since */
    pcName: () => boot.name, twin: {
      pick: () => run('pick_folder'), read: dir => run('twin_read', { dir }), write: (dir, id, text) => run('twin_write', { dir, id, text }), keep: d => facts.keep('_twin', d), took: () => { targets(); later() },
      kept(pc, l) { if (kept._twin?.pc == pc) return kept._twin; for (const t of l) try { const d = JSON.parse(t); if (d.pc == pc && d.g) return d } catch {} return null },
    },
    /* the library of the other PC takes this one's place. Nothing is saved from here after that, and the app starts again with it */
    async moveHere(s, past) { clearTimeout(saveT); saveT = 0; shut = 1; try { await run('move_here', { state: JSON.stringify(s) }) } catch (e) { shut = 0; throw e } for (const k of ['_xb', '_none', '_series', '_twin']) await facts.keep(k, undefined); await facts.keep('_past', past && typeof past == 'object' ? past : undefined); await sleep(300); location.reload() },
    state: null, accent: null, here, known, pc: null, money, moved: () => moved(), lookup, chosen: g => remember(g), again: (id, p) => again(id, p).catch(e => app.toast(String(e))), watching: () => targets(), rescan: () => reread(connected()).catch(() => {}),
    itch: () => ITCH, playnite, best, needing, snap: g => g.snap || '', tags: g => { const a = ART[keyOf(g)]?.[6] || ART[g.app0]?.[6]; return a?.t?.length ? a : null }, firstYear: g => { const a = ART[keyOf(g)]?.[6]?.y || ART[g.app0]?.[6]?.y || 0, b = born.get(keyOf(g)) || 0; return a && b ? Math.min(a, b) : a || b }, widgetPlace: spot => run('widget_place', { spot }).catch(e => app.toast(String(e))), atLogin: () => atLogin, sets: () => [...groups.values()], setsBusy: () => serBusy ? serAt || { n: 0, of: 0, t: '' } : serFor != serHow() && serHow() > 1 && !groups.size && !kept._series ? { n: 0, of: 0, t: '', wait: 1 } : null, jobs: () => [...jobs.values()], link: (g, s) => OFFER[g.id]?.[s]?.url || OFFER[keyOf(g)]?.[s]?.url || (g.url && (g.shop == s || !g.shop && s == (g.pid ? 'xbox' : 'epic')) ? g.url : ''), guides, stuck, askStuck, stuckMore, stuckAsking, stuckAsked, elsewhere: g => OTHER[g.id]?.l || [], low: g => LOWS[g.id] || LOWS[keyOf(g)] || 0, priceNote, shopsChanged: () => others3().catch(() => {}), dealKey: async v => { await run('deals_key', { key: v }); dealt = {}; if (v) dealShops().catch(() => {}); else for (const k in LOWS) delete LOWS[k] }, facePic, sign, keepPicture: async (n, b) => { const u = new Uint8Array(await b.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); const to = await run('picture_keep', { name: n, data: btoa(t) }); app.YEAR.note('Saved in your Pictures folder'); run('open_folder', { path: to }).catch(() => {}) }, wishSync, onSteam: id => !!(inStep() && steamId(id)), pic, noPic, logo, trailer, stream, own: g => own(g), extra: id => live() ? extra(id) : undefined, prices, driveOf, freeWhen, noAch, achLine, passNote, search, others, stills, leftover, kept: id => BK.games[id] || [], hasSave, keptIn: () => BK.folder, backup: bkMany, restore: bkBack, past: () => kept._past, told, connect, addSure, remove, startNote, login, attach, save: s => { keep(s); serSoon() }, upMode: () => run('update_ready', { auto: S().ui.upd == 'auto' }).then(() => { if (S().ui.upd == 'auto' && app.up.st == 'new') upGet() }, () => {}),
    /* starting over also signs out everywhere, and lets go of what the accounts and the past gave */
    restart(was) {
      if (was?.told?.steamIn) run('steam_forget').catch(() => {}); for (const k of WITH) if (was?.told?.in?.[k]) run('store_forget', { store: k }).catch(() => {});
      run('deals_key', { key: '' }).then(() => app.itad.on = 0).catch(() => {}); for (const k of ['_past', '_xb', '_none', '_series', '_twin']) facts.keep(k, undefined); GONE = null; for (const k in LOWS) delete LOWS[k];
      drives(boot.drives); app.save(); targets(); app.A.hello() },
    /* reads the PC and what was saved, then the interface can start */
    async start() {
      const t0 = facts.open(); boot = await run('boot'); await t0;
      /* the web view that Linux ships closes the whole app when pages cross over, so a short fade stands in there */
      if (boot.pc.os != 'windows') document.startViewTransition = fn => {
        const done = Promise.resolve(fn()).then(() => { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) document.getElementById('main')?.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }) });
        return { finished: done, ready: done, updateCallbackDone: done, skipTransition() {} };
      };
      const p = boot.pc; tagName = Object.fromEntries(boot.tags); version = boot.version; isHere(boot.here);
      this.state = boot.state ? JSON.parse(boot.state) : null; if (this.state?.fx?.rates) Object.assign(FX, this.state.fx); this.accent = boot.accent;
      this.pc = { cpu: [p.cpu.replace(/\((R|TM)\)/gi, '').replace(/ (CPU )?@.*| \d+-Core Processor| Processor|\d+th Gen /g, '').trim() || 'Unknown processor', SCORE.cpu(p.cpu)], gpu: [p.gpu.replace(/\((R|TM)\)/gi, '').trim() || 'Unknown graphics card', SCORE.gpu(p.gpu)], vram: p.vram, ram: p.ram, scr: boot.screen, scrs: boot.screens };
      for (const [k, f] of await facts.all()) { if (k[0] == '_') { kept[k] = f; if (k == '_long') for (const i in f) if (f[i].l) LEN[i] = Math.round(f[i].l[1]); continue } if (f.info) INFO[k] = f.info; if (f.info && f.info.length < 16) f.at = 0; if (f.ach) ACH[k] = f.ach; if (f.req !== undefined) REQ[k] = f.req; if (f.art) ART[k] = f.art; seen[k] = f.at; listed[k] = f.lat }
    },
  };
})();

/* the interface starts after the PC has answered */
(async () => {
  try {
    await HOST.start();
    if (sessionStorage.getItem('loadout-open') || !(HOST.state?.ui?.splash ?? 1)) document.getElementById('splash')?.remove();
    sessionStorage.setItem('loadout-open', 1);
    for (const f of ['room.js', 'tv.js', 'gem.js', 'widget-view.js', 'series.js', 'sound.js', 'cards.js', 'wrap.js', 'wrap2.js', 'tips.js', 'stuck.js', 'playnite.js', 'story.js', 'start.js', 'fresh.js', 'whatif.js', 'mood.js', 'look.js', 'daily.js', 'keep.js', 'twin.js', 'pad.js', 'app.js']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = no; document.body.append(s) });
  } catch (e) {
    document.getElementById('splash')?.remove();
    const p = document.createElement('p'); p.style.cssText = 'padding:40px;font:16px sans-serif'; p.textContent = 'Requeue could not start: ' + (e?.message || e); document.body.append(p);
  }
})();
