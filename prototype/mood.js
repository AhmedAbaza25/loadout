/* What a game feels like, and which one to play. Steam's players put up to 20 tags on a game, each with a weight: that says far more than its four genres.
   Load before app.js, which calls FEEL once with the parts it shares. In the app the tags come from Steam (HOST.tags), in the browser from feel.js. */
const FEEL = X => {
const { key, counts, left, offline } = X, S = () => X.S, DAY = 864e5;
/* the tags that say something about a feeling, a length or a taste. The rest ("Singleplayer", "2D") say nothing here */
const TAG = { 9: 'Strategy', 19: 'Action', 21: 'Adventure', 122: 'RPG', 597: 'Casual', 599: 'Simulation', 699: 'Racing', 701: 'Sports', 128: 'MMO', 1625: 'Platformer', 1628: 'Metroidvania', 1643: 'Building', 1644: 'Driving', 1645: 'Tower defense', 1646: 'Hack and slash', 1654: 'Relaxing', 1659: 'Zombies', 1662: 'Survival', 1663: 'FPS', 1664: 'Puzzle', 1666: 'Card game', 1667: 'Horror', 1670: '4X', 1676: 'RTS', 1677: 'Turn-based', 1685: 'Co-op', 1687: 'Stealth', 1693: 'Classic', 1695: 'Open world', 1698: 'Point and click', 1702: 'Crafting', 1708: 'Tactical', 1710: 'Surreal', 1716: 'Roguelike', 1718: 'MOBA', 1719: 'Comedy', 1720: 'Dungeon crawler', 1721: 'Psychological horror', 1733: 'Unforgiving', 1734: 'Fast-paced', 1738: 'Hidden object', 1741: 'Turn-based strategy', 1742: 'Story rich', 1743: 'Fighting', 1752: 'Rhythm', 1754: 'MMO', 1755: 'Space', 1759: 'Permadeath', 1770: 'Board game', 1773: 'Arcade', 1774: 'Shooter', 1775: 'PvP', 3799: 'Visual novel', 3810: 'Sandbox', 3814: 'Third-person shooter', 3834: 'Exploration', 3835: 'Post-apocalyptic', 3841: 'Local co-op', 3843: 'Online co-op', 3854: 'Lore-rich', 3859: 'Multiplayer', 3877: 'Precision platformer', 3878: 'Competitive', 3916: 'Old school', 3920: 'Cooking', 3934: 'Immersive', 3942: 'Sci-fi', 3955: 'Character action', 3959: 'Roguelite', 3978: 'Survival horror', 3987: 'Historical', 4026: 'Difficult', 4036: 'Parkour', 4064: 'Thriller', 4106: 'Action-adventure', 4115: 'Cyberpunk', 4136: 'Funny', 4145: 'Cinematic', 4158: "Beat 'em up", 4166: 'Atmospheric', 4202: 'Trading', 4231: 'Action RPG', 4234: 'Short', 4236: 'Loot', 4255: "Shoot 'em up", 4325: 'Turn-based combat', 4328: 'City builder', 4342: 'Dark', 4345: 'Gore', 4364: 'Grand strategy', 4434: 'JRPG', 4474: 'CRPG', 4508: 'Co-op campaign', 4520: 'Farming', 4604: 'Dark fantasy', 4637: 'Top-down shooter', 4695: 'Economy', 4726: 'Cute', 4758: 'Twin-stick shooter', 4840: '4 players on one PC', 4885: 'Bullet hell', 5055: 'Esports', 5154: 'Score attack', 5186: 'Psychological', 5350: 'Family friendly', 5363: 'Destruction', 5379: '2D platformer', 5395: '3D platformer', 5411: 'Beautiful', 5537: 'Puzzle platformer', 5547: 'Arena shooter', 5608: 'Emotional', 5613: 'Detective', 5652: 'Collectathon', 5711: 'Team-based', 5716: 'Mystery', 5752: 'Robots', 5900: 'Walking simulator', 5923: 'Dark humour', 6129: 'Logic', 6276: 'Inventory management', 6426: 'Choices matter', 6971: 'Multiple endings', 7108: 'Party', 7178: 'Party game', 7332: 'Base building', 7368: 'Local multiplayer', 7432: 'Lovecraftian', 7702: 'Narrative', 8093: 'Minigames', 8369: 'Investigation', 8666: 'Runner', 8945: 'Resource management', 9157: 'Underwater', 9204: 'Immersive sim', 10235: 'Life sim', 10437: 'Trivia', 10695: 'Party-based RPG', 10816: 'Split screen', 11014: 'Interactive fiction', 11095: 'Boss rush', 12472: 'Management', 13070: 'Solitaire', 14139: 'Turn-based tactics', 15045: 'Flight', 15564: 'Fishing', 16598: 'Space sim', 17305: 'Strategy RPG', 17389: 'Tabletop', 21725: 'Tactical RPG', 23491: 'Cleaning', 24003: 'Word game', 29482: 'Souls-like', 30358: 'Nature', 32322: 'Deckbuilding', 35079: 'Job simulator', 42089: 'Jump scares', 42804: 'Action roguelike', 87918: 'Farming sim', 91114: 'Shop keeping', 97376: 'Cozy', 176981: 'Battle royale', 220585: 'Colony sim', 255534: 'Automation', 323922: 'Musou', 353880: 'Looter shooter', 379975: 'Clicker', 454187: 'Traditional roguelike', 552282: 'Wholesome', 615955: 'Idler', 620519: 'Hero shooter', 723991: 'Bullet heaven', 745697: 'Social deduction', 791774: 'Card battler', 889937: 'Decorating', 916648: 'Creature collector', 1023537: 'Boomer shooter', 1084988: 'Auto battler', 1091588: 'Roguelike deckbuilder', 1100689: 'Survival crafting', 1199779: 'Extraction shooter', 1239876: 'Organizing', 1254546: 'Football' };
const ID = Object.fromEntries(Object.entries(TAG).map(([i, n]) => [n, +i])), ids = o => Object.fromEntries(Object.entries(o).map(([n, w]) => [ID[n] ?? n, w]));
/* a game that is not on Steam has only its genres, in the words the app uses */
const ALIAS = { Farming: 'Farming sim', Hard: 'Difficult', Story: 'Story rich', Relaxed: 'Relaxing' };
/* what each mood looks for and what it cannot stand. A mood is a sum, so one wrong tag at the bottom of the list does not decide it */
const MOODS = {
  chill: ['Calm', 'sun', { Relaxing: 1.3, Cozy: 1.4, 'Farming sim': 1, 'Life sim': .8, Casual: .6, Wholesome: 1.2, Cute: .4, 'Walking simulator': .7, Puzzle: .5, 'Hidden object': .8, Building: .5, 'City builder': .6, Decorating: 1, Organizing: 1, Cleaning: 1, Fishing: .6, Nature: .5, 'Family friendly': .6, Beautiful: .3, 'Job simulator': .6, Farming: .8, Cooking: .5, Exploration: .25, Automation: .3, Idler: .5, Horror: -2, 'Psychological horror': -2, 'Survival horror': -2, Gore: -1.4, 'Souls-like': -2, Difficult: -1, 'Fast-paced': -.9, Shooter: -1.1, FPS: -1.1, PvP: -1, Competitive: -1, 'Hack and slash': -.9, 'Bullet hell': -1.2, 'Jump scares': -2, Unforgiving: -1.3, Zombies: -.8, Dark: -.6, Action: -.5, 'Dark fantasy': -.6, Survival: -.3 }],
  rush: ['Rush', 'bolt', { 'Fast-paced': 1.2, Action: .5, 'Hack and slash': 1.1, 'Boomer shooter': 1.4, 'Arena shooter': 1.2, 'Bullet heaven': 1.2, 'Bullet hell': 1, "Shoot 'em up": 1, "Beat 'em up": 1, FPS: .8, Shooter: .8, 'Third-person shooter': .8, Destruction: 1, Arcade: .8, Musou: 1.2, 'Character action': 1.2, 'Top-down shooter': .9, 'Twin-stick shooter': 1, Gore: .4, Racing: .8, 'Action roguelike': .8, Fighting: .9, 'Looter shooter': .8, Zombies: .4, Parkour: .5, Puzzle: -1, 'Turn-based': -1.3, 'Turn-based combat': -1.2, 'Turn-based strategy': -1.4, 'Walking simulator': -1.4, 'Visual novel': -1.4, Relaxing: -1, Cozy: -1.3, Management: -.8, 'Point and click': -1.3, Strategy: -.7, 'Story rich': -.2, Stealth: -.5 }],
  hard: ['Challenge', 'flame', { Difficult: 1.4, 'Souls-like': 1.5, 'Precision platformer': 1.3, 'Bullet hell': 1, Unforgiving: 1.4, Permadeath: .9, 'Boss rush': 1.1, Metroidvania: .5, Roguelike: .7, Roguelite: .6, 'Traditional roguelike': 1, 'Action roguelike': .5, 'Character action': .5, 'Dungeon crawler': .4, Tactical: .3, 'Turn-based tactics': .4, 'Survival horror': .3, Competitive: .3, Relaxing: -1.2, Casual: -.9, Cozy: -1.4, 'Walking simulator': -1.3, 'Family friendly': -.7, 'Hidden object': -1.2, 'Visual novel': -1.2, Cute: -.3 }],
  story: ['Story', 'book', { 'Story rich': 1.5, 'Choices matter': 1, Narrative: 1, 'Visual novel': .9, 'Interactive fiction': 1, 'Multiple endings': .6, Emotional: .9, 'Lore-rich': .5, Cinematic: .6, Detective: .7, Mystery: .5, CRPG: .6, JRPG: .5, RPG: .3, Adventure: .2, 'Point and click': .5, Thriller: .4, 'Walking simulator': .5, Atmospheric: .2, Psychological: .3, Competitive: -1.2, PvP: -1, Sports: -1.2, Racing: -.9, Sandbox: -.5, 'Battle royale': -1.5, MOBA: -1.5, Arcade: -.7, 'Bullet heaven': -1, 'City builder': -.7, Roguelike: -.3 }],
  think: ['Think', 'bulb', { Puzzle: 1.2, Logic: 1.3, Strategy: .9, 'Turn-based strategy': 1.1, 'Turn-based tactics': 1.1, Tactical: .7, 'Grand strategy': 1.1, '4X': 1.1, RTS: .8, Management: .8, 'City builder': .8, 'Colony sim': .9, Automation: 1.1, 'Resource management': .8, 'Puzzle platformer': .8, 'Card battler': .8, Deckbuilding: .9, 'Roguelike deckbuilder': 1, 'Board game': .9, Detective: .8, Investigation: .8, Mystery: .3, 'Turn-based': .6, 'Turn-based combat': .4, 'Base building': .5, 'Tower defense': .8, 'Auto battler': .6, 'Word game': 1, Economy: .6, 'Tactical RPG': .8, 'Strategy RPG': .8, FPS: -1, Shooter: -.9, 'Hack and slash': -1, 'Fast-paced': -.8, 'Souls-like': -1, Action: -.4, Racing: -1, Sports: -.8, Fighting: -1 }],
  roam: ['Explore', 'compass', { 'Open world': 1.4, Exploration: 1.1, Sandbox: .7, Immersive: .5, Atmospheric: .4, 'Space sim': .7, Underwater: .5, 'Survival crafting': .7, Beautiful: .5, Nature: .5, RPG: .3, 'Action RPG': .2, Metroidvania: .4, Crafting: .4, 'Walking simulator': .5, Adventure: .3, Collectathon: .5, 'Life sim': .3, Arcade: -.9, Competitive: -1, 'Card battler': -1, PvP: -.7, Roguelike: -.6, 'Turn-based strategy': -.7, Runner: -1, 'Visual novel': -.9, 'Bullet hell': -1, 'Tower defense': -.9, 'Precision platformer': -.7 }],
  dark: ['Scary', 'ghost', { Horror: 1.6, 'Psychological horror': 1.5, 'Survival horror': 1.6, 'Jump scares': 1.3, Lovecraftian: .8, Thriller: .4, Dark: .4, Zombies: .4, Gore: .3, Atmospheric: .1, Psychological: .3, Funny: -.8, Comedy: -.8, Cute: -.9, Relaxing: -1.2, Cozy: -1.5, 'Family friendly': -1.5, 'Fast-paced': -.2 }],
  coop: ['Together', 'duo', { 'Co-op': 1.2, 'Online co-op': 1.2, 'Local co-op': 1.2, 'Co-op campaign': 1.2, 'Party game': 1.2, Party: .8, 'Split screen': .9, 'Local multiplayer': 1, '4 players on one PC': 1, Multiplayer: .6, 'Team-based': .6, 'Social deduction': .9, Funny: .2, MMO: .3, 'Hero shooter': .4, Football: .5, 'Story rich': -.1 }]
};
for (const k in MOODS) MOODS[k][2] = ids(MOODS[k][2]);
/* how long a sitting of it is, when the owner's own sittings do not say yet */
const LONG = { s: ids({ Short: 1, Arcade: 1.2, Roguelite: .8, Roguelike: .7, 'Action roguelike': .8, 'Bullet heaven': 1.2, Puzzle: .7, Casual: .8, 'Card battler': .8, 'Roguelike deckbuilder': .7, Racing: .8, Fighting: 1, Rhythm: 1, 'Score attack': 1.2, '2D platformer': .7, 'Precision platformer': .8, Platformer: .5, Sports: .8, 'Party game': .8, Runner: 1.2, Solitaire: 1.2, Idler: 1, Clicker: 1, 'Auto battler': .7, 'Arena shooter': .7, 'Battle royale': .5, Football: .8, 'Hero shooter': .6, 'Grand strategy': -1.5, '4X': -1.5, JRPG: -1.3, CRPG: -1.4, 'Open world': -.9, 'Story rich': -.7, 'Lore-rich': -.5, RPG: -.6, 'City builder': -.6, Immersive: -.4, 'Survival crafting': -.7 }),
  m: ids({ 'Action-adventure': .9, Action: .4, Adventure: .5, Platformer: .5, Metroidvania: .8, 'Survival horror': .7, Horror: .5, 'Third-person shooter': .7, FPS: .5, Shooter: .4, 'Story rich': .4, Stealth: .6, 'Puzzle platformer': .6, 'Souls-like': .4, 'Farming sim': .5, 'Hack and slash': .5, Cinematic: .4, Atmospheric: .2, 'Point and click': .6, 'Walking simulator': .6, Roguelite: .3, '4X': -1.2, 'Grand strategy': -1.3, CRPG: -.6, Arcade: -.4 }),
  l: ids({ RPG: .7, 'Open world': 1, CRPG: 1.2, JRPG: 1.1, 'Grand strategy': 1.4, '4X': 1.4, 'City builder': .9, 'Colony sim': 1, 'Story rich': .3, Management: .7, 'Survival crafting': 1, Sandbox: .6, Automation: 1, 'Lore-rich': .4, 'Turn-based strategy': .8, 'Action RPG': .6, MMO: .9, 'Space sim': .7, Immersive: .3, 'Party-based RPG': .9, Arcade: -1.2, Casual: -.8, Short: -1.5, Runner: -1.4, Fighting: -.7, 'Bullet heaven': -.8, 'Precision platformer': -.6, Puzzle: -.5 }) };
/* what a person calls a genre, for the list beside the moods */
const GENRE = { RPG: [122, 4231, 4434, 4474, 21725, 17305], Action: [19, 4106, 1646, 3955], Adventure: [21, 4106, 1698], Shooter: [1774, 1663, 3814, 1023537, 353880], Horror: [1667, 1721, 3978], 'Open world': [1695], 'Souls-like': [29482], Metroidvania: [1628], Platformer: [1625, 5379, 5395, 3877, 5537], Roguelike: [1716, 3959, 42804, 1091588, 454187], Strategy: [9, 1741, 1676, 1670, 4364, 14139], Puzzle: [1664, 6129, 5537], Simulation: [599, 10235, 12472, 220585, 87918], Building: [1643, 4328, 7332, 255534], Survival: [1662, 1100689], Stealth: [1687], Racing: [699, 1644], Sports: [701, 1254546], Fighting: [1743, 4158], 'Card game': [1666, 791774, 32322], 'Visual novel': [3799, 11014] };
/* Steam's own word for how a game is played with others */
const TOGETHER = [9, 38, 39, 48, 24, 37], VERSUS = [1, 36, 47, 49, 20, 27];

const vecs = new Map, raw = g => { const k = key(g); return (HOST ? HOST.tags(g) : FEELS[k]) || null };
/* a game as its tags, each from 0 to 1 */
function vec(g) {
  const k = key(g), r = raw(g), had = vecs.get(k), mark = r ? r : (g.tags || []).join(); if (had && had.mark === mark) return had;
  const t = new Map; if (r) for (const [i, w] of r.t) { if (TAG[i]) t.set(i, w) } else (g.tags || []).forEach((n, j) => { const i = ID[ALIAS[n] || n]; if (i) t.set(i, 1 - j * .12) });
  const v = { mark, t, play: r?.p || [], sure: !!r, rv: r?.r || 0 }; vecs.set(k, v); return v;
}
const sum = (v, m) => { let a = 0; for (const [i, w] of v.t) if (m[i]) a += m[i] * w; return a };
/* how well a mood fits: from 0 up. Under 1 the game does not have that feeling */
function mood(g, m) {
  if (!m) return 1; const v = vec(g), s = sum(v, MOODS[m][2]);
  if (m == 'coop') { const t = v.play.filter(x => TOGETHER.includes(x)).length; return v.sure ? t ? 1 + Math.min(.6, s / 6) : v.play.some(x => VERSUS.includes(x)) && s > 1 ? 1 : 0 : s }
  return v.sure ? s : s * .85;
}
const isGenre = (g, n) => { if (!n) return true; const v = vec(g), want = GENRE[n] || []; let top = 0; for (const i of want) top = Math.max(top, v.t.get(i) || 0); return top >= (v.sure ? .3 : .1) };
/* the owner's own sittings with this game, when there are at least three of them */
function sitting(g) { const l = X.sessions(g.id); if (l.length < 3) return 0; const a = l.slice(-12).sort((x, y) => x - y); return a[a.length >> 1] }
function length(g, t) { if (!t) return 1; const h = sitting(g); if (h) return (t == 's' ? h <= .8 : t == 'm' ? h > .5 && h <= 2.6 : h > 1.8) ? 1.6 : 0; return sum(vec(g), LONG[t]) }
/* the tags that made a mood fit, in the players' words */
const because = (g, m, n = 3) => [...vec(g).t].filter(([i]) => (MOODS[m]?.[2][i] || 0) > .35).sort((a, b) => b[1] * MOODS[m][2][b[0]] - a[1] * MOODS[m][2][a[0]]).slice(0, n).map(x => TAG[x[0]]);

/* ---------- taste ---------- */
let memo = { at: -1e9 };
function profile() {
  if (performance.now() - memo.at < 2000) return memo;
  const s = S(), all = [...s.games.filter(counts), ...s.before], n = new Map; for (const g of all) for (const i of vec(g).t.keys()) n.set(i, (n.get(i) || 0) + 1);
  /* a tag that nearly every game has says nothing about anybody */
  const rare = i => Math.log(1 + all.length / (1 + (n.get(i) || 0))), p = new Map, love = [];
  for (const g of all) {
    const old = !g.src, h = g.hrs || 0, done = old ? g.done : g.stat == 'done'; if (!old && g.stat == 'new' && !g.rate) continue;
    const w = (g.rate ? (g.rate - 2.6) * 1.2 : 0) + (done ? 1.4 : 0) + Math.min(2, Math.log2(1 + h) / 3) - (!done && !g.rate && h && h < 2 && Date.now() - g.last > 60 * DAY ? .8 : 0); if (!w) continue;
    for (const [i, x] of vec(g).t) p.set(i, (p.get(i) || 0) + w * x * rare(i)); if (g.rate >= 4 || done && !(g.rate < 3) || h >= 25 && !(g.rate < 3)) love.push(g);
  }
  return memo = { at: performance.now(), p, rare, love, len: Math.hypot(...p.values()) || 1 };
}
const cos = (a, b, rare) => { let d = 0, x = 0, y = 0; for (const [i, w] of a) { const r = w * rare(i); x += r * r; if (b.has(i)) d += r * b.get(i) * rare(i) } for (const [i, w] of b) y += (w * rare(i)) ** 2; return x && y ? d / Math.sqrt(x * y) : 0 };
/* from -1 to 1: how near a game is to what the owner loves */
function likes(g) { const { p, rare, len } = profile(); let d = 0, x = 0; for (const [i, w] of vec(g).t) { const r = w * rare(i); x += r * r; d += r * (p.get(i) || 0) } return x ? d / Math.sqrt(x) / len : 0 }
/* the loved game that is most like this one */
function nearest(g) { const { love, rare } = profile(), v = vec(g).t; let best = null; for (const f of love) { if (f.id == g.id || key(f) == key(g)) continue; const c = cos(v, vec(f).t, rare); if (!best || c > best.c) best = { g: f, c } } return best && best.c >= .34 ? best : null }
/* people's own words for a genre they play much of, for the reason */
const day = () => Math.floor(Date.now() / DAY), dice = g => { let h = day(); for (const c of String(g.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000 };

/* ---------- which one today ---------- */
const open1 = g => counts(g) && !g.left && !g.lost && !/done|archived/.test(g.stat) && !offline(g);
const wanted = (g, old) => open1(g) && !g.ns && (old || !X.legacy(g) || g.stat == 'playing' || X.inMon(g));
const nearly = g => g.pct >= 60 && g.pct < 100 || g.hrs >= 1 && left(g) > 0 && left(g) <= 6;
function tonight({ m = '', t = '', g: genre = '' } = {}) {
  const s = S(), skip = s.skip || {}, now = Date.now(), out = [];
  for (const g of s.games) {
    if (!wanted(g) || !isGenre(g, genre)) continue;
    const f = mood(g, m), l = t == 'end' ? nearly(g) ? 1 : 0 : length(g, t); if (m && f < .9 || t && l < (t == 'end' ? 1 : .55)) continue;
    const v = vec(g), idle = g.last ? (now - g.last) / DAY : 999, crit = g.meta || v.rv || 72;
    out.push({ g, f, l, s: (m ? Math.min(f, 3.2) * 1.5 : 0) + (t && t != 'end' ? Math.min(l, 2.2) : 0) + likes(g) * 3.4 + (crit - 72) / 13 + (g.inst == 'installed' ? 1.1 : g.inst == 'setup' ? .4 : 0)
      + (g.stat == 'playing' ? .5 : g.stat == 'paused' && g.hrs > 2 ? .5 : 0) + (nearly(g) ? .7 : 0) - (idle < 1.5 ? 1 : 0) - (g.hrs && g.hrs < 2 && idle > 60 && !g.rate ? .7 : 0) - (g.rate && g.rate < 3 ? 2.5 : 0) - (now - (skip[g.id] || 0) < 3 * DAY ? 2.5 : 0) + dice(g) * .9 });
  }
  return out.sort((a, b) => b.s - a.s).map(x => x.g);
}
/* one line that can be checked: the players' tags for the mood, or the game it is like */
function reason(g, m, t) {
  const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0], h = t && t != 'end' && sitting(g);
  if (h) return `You usually play it for ${h < 1 ? `${Math.max(5, Math.round(h * 12) * 5)} minutes` : `${+h.toFixed(1)} hours`} at a time.`;
  if (m == 'coop' && vec(g).sure) { const p = vec(g).play, on = p.includes(38), here = p.includes(39) || p.includes(24) || p.includes(37); return on && here ? 'You can play it together online or on one screen.' : on ? 'You can play it together online.' : here ? 'You can play it together on one screen.' : 'It is made to be played with others.' }
  if (m) { const b = because(g, m); if (b.length) return `Players tag it ${list(b.map(x => /^.[A-Z0-9 ]/.test(x) ? x : x[0].toLowerCase() + x.slice(1)))}.` }
  const n = nearest(g); return n ? `It is close to ${n.g.t}, which you ${n.g.rate >= 4 ? `gave ${n.g.rate} stars` : n.g.stat == 'done' || n.g.done ? 'finished' : `played for ${Math.round(n.g.hrs)} hours`}.` : '';
}
const topTags = (g, n = 3) => [...vec(g).t].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => TAG[x[0]]);
/* the games of a list that feel most like this one */
function like(g, l) { const { rare } = profile(), v = vec(g).t; return l.map(x => [x, cos(v, vec(x).t, rare)]).filter(x => x[1] > .22).sort((a, b) => b[1] - a[1] || (b[0].rate || 0) - (a[0].rate || 0)) }
return { MOODS, like, GENRE, mood, length, isGenre, likes, nearest, tonight, reason, wanted, open1, topTags, nearly, vec, sure: g => vec(g).sure, fresh() { memo.at = -1e9 } };
};
