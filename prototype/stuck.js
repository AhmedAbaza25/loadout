/* Get unstuck: answers that players wrote on Arqade (Stack Exchange), read inside the app, and how far players get by Steam's achievements.
   Load before app.js, which calls STUCK once with the parts it shares. The answers are CC BY-SA, so each one carries its writer and its page.
   Nothing is put into the page as it came: `safe()` rebuilds every answer from a short list of tags. What gives the story away stays covered. */
const STUCK = X => {
const { esc, ic, ach, unlocked, render, open } = X;
let at = { id: '', q: '', k: '', n: 6, far: 0 }; const bare = new Set, read = new WeakMap;
const KIND = { all: ['All', 'list'], boss: ['Fights', 'sword'], where: ['Where is it', 'where'], how: ['How to', 'help'], choice: ['Choices', 'fork'], ach: ['Achievements', 'cup'], fix: ['Fixes', 'wrench'], know: ['Good to know', 'star4'] };
const kind = (t, tags) => /technical|controller|performance|mods|graphics|crash/.test(tags) || /\b(crash|fps|black screen|stutter|controller|resolution|save files?|cloud save|won.?t (start|launch|load|run)|error)\b/i.test(t) ? 'fix' : /achievement|trophies/.test(tags) || /achievement|100%|platinum/i.test(t) ? 'ach'
  : /\b(endings?|choices?|choose|should i|consequences?|happens? if|locked out|missable|permanent\w*|affect)\b/i.test(t) ? 'choice' : /\bboss|\b(beat|defeat|fight|kill|dodge|survive|counter)\b/i.test(t) ? 'boss' : /^where|\b(find|locations?|get (to|out|into|past|through|back)|maps?|doors?|keys?|locked|reach|unlock|access|open)\b/i.test(t) ? 'where' : /^(how|can i|what do i need)|\b(best way|efficient|faster?|farm)\b/i.test(t) ? 'how' : 'know';
const tells = t => /\b(endings?|final boss|last boss|dies|death of|epilogue|true end|after (finishing|beating|completing) the (game|story)|killer|twist)\b/i.test(t);
const words = h => new DOMParser().parseFromString(h, 'text/html').body.textContent;

/* ---------- an answer, rebuilt from what is allowed ---------- */
const KEEP = { P: 'p', UL: 'ul', OL: 'ol', LI: 'li', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', CODE: 'code', KBD: 'kbd', PRE: 'pre', BR: 'br', H1: 'h4', H2: 'h4', H3: 'h4', H4: 'h4', SUP: 'sup', SUB: 'sub', TABLE: 'table', THEAD: 'thead', TBODY: 'tbody', TR: 'tr', TD: 'td', TH: 'th', S: 's', DEL: 's' }, DROP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|FORM|TEMPLATE)$/i;
const https = u => { try { const x = new URL(u); return x.protocol == 'https:' ? x.href : '' } catch { return '' } };
function safe(n) {
  let o = ''; for (const c of n.childNodes) {
    if (c.nodeType == 3) { o += esc(c.nodeValue); continue } if (c.nodeType != 1 || DROP.test(c.nodeName)) continue; const t = c.nodeName, inn = t == 'IMG' ? '' : safe(c);
    if (t == 'BLOCKQUOTE') o += c.classList.contains('spoiler') ? `<details class="skv"><summary>${ic('eye')}<span>Spoiler. Show it</span></summary><div>${inn}</div></details>` : `<blockquote>${inn}</blockquote>`;
    else if (t == 'IMG') { const u = https((c.getAttribute('src') || '').replace(/^(https?:)?\/\/i\.stack\.imgur\.com/, 'https://i.sstatic.net')); if (/^https:\/\/i\.sstatic\.net\//.test(u)) o += `<img src="${esc(u)}" alt="${esc(c.getAttribute('alt') || '')}" loading="lazy" referrerpolicy="no-referrer">` }
    else if (t == 'A') { const u = https(c.getAttribute('href')); o += !u || c.querySelector('img') ? inn : `<a href="${esc(u)}" target="_blank" rel="noopener">${inn}</a>` }
    else if (t == 'BR') o += '<br>'; else o += KEEP[t] ? `<${KEEP[t]}>${inn}</${KEEP[t]}>` : inn;
  } return o;
}
/* the first lines of an answer without its spoilers, for the card */
function lead(b) { const c = b.cloneNode(true); c.querySelectorAll('blockquote,pre,table,h1,h2,h3').forEach(x => x.remove()); const p = [...c.querySelectorAll('p,li')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(x => x.length > 12); let s = p[0] || c.textContent.replace(/\s+/g, ' ').trim(); if (s.length < 60 && p[1]) s += ' ' + p[1]; return s.length > 190 ? s.slice(0, 188).replace(/\s\S*$/, '') + '…' : s }
/* questions as the site gives them, to what the page shows. A question without a good answer is left out */
function parse(l) {
  if (read.has(l)) return read.get(l);
  const out = l.map(q => { const a = (q.answers || []).filter(a => a.score > 0 || a.is_accepted).sort((x, y) => (y.is_accepted ? 1 : 0) - (x.is_accepted ? 1 : 0) || y.score - x.score).slice(0, 3); if (!a.length) return; const t = words(q.title).replace(/\*+([^*]+)\*+/g, '$1'), tags = (q.tags || []).join(' ');
    const an = a.map(a => { const b = new DOMParser().parseFromString(a.body, 'text/html').body; return { h: safe(b), lead: lead(b), by: words(a.owner?.display_name || 'a player'), n: a.score, w: b.textContent.toLowerCase(), ok: !!a.is_accepted, li: a.content_license || 'CC BY-SA 4.0' } }).filter(a => a.w.trim().length > 20);
    return an.length && { id: String(q.question_id), t, k: kind(t, tags), sp: tells(t), s: q.score, u: https(q.link), ask: new DOMParser().parseFromString(q.body || '', 'text/html').body, a: an, w: (t + ' ' + an.map(a => a.w).join(' ')).toLowerCase() } }).filter(Boolean).sort((a, b) => (a.k == 'know') - (b.k == 'know') || b.s - a.s);
  read.set(l, out); return out;
}
const src = g => HOST ? HOST.stuck(g) : demo(), all = g => { const l = src(g); if (!l) return l; const m = HOST?.stuckMore(g, at.q) || [], x = parse(l); return m.length ? [...x, ...parse(m).filter(q => !x.some(y => y.id == q.id)).map(q => ({ ...q, q: 1 }))] : x };
const STOP = new Set('how what where when which the and for with can does did get this that from into you your are was not have has any is do to in of a i my it on'.split(' '));
function found(l, q) { const w = q.toLowerCase().match(/[\p{L}\p{N}']{2,}/gu)?.filter(x => !STOP.has(x)) || []; if (!w.length) return l; return l.map(x => [w.reduce((n, y) => n + (x.t.toLowerCase().includes(y) ? 3 : x.w.includes(y) ? 1 : 0), 0), w.filter(y => x.w.includes(y)).length, x]).filter(x => x[1] >= Math.ceil(w.length * .6) || x[2].q).sort((a, b) => b[0] - a[0]).map(x => x[2]) }

/* ---------- on the page ---------- */
const card = q => { const hid = q.sp && !bare.has(q.id); return `<button class="skc" data-key="q${q.id}" data-a="stuck" data-id="${q.id}"><i class="skk">${ic(KIND[q.k][1])}</i><strong dir="auto">${hid ? 'A question that gives part of the story away' : esc(q.t)}</strong><small dir="auto">${hid ? 'Press to see it' : esc(q.a[0].lead)}</small></button>` };
function ask(g) {
  const l = all(g); if (l && !l.length && !at.q) return ''; const busy = !l;
  const hit = busy ? [] : found(l, at.q), ks = Object.keys(KIND).filter(k => k == 'all' || hit.some(q => q.k == k)), k = ks.includes(at.k) ? at.k : 'all', show = hit.filter(q => k == 'all' || q.k == k), wait = HOST?.stuckAsking(g, at.q);
  return `<section class="block stuck"><div class="head"><h2>Get unstuck</h2><p class="sub">Answers from players. Spoilers stay covered.</p></div><label class="skq">${ic('find')}<input type="search" id="skq" autocomplete="off" placeholder="What are you stuck on?" aria-label="What are you stuck on?" value="${esc(at.q)}"></label>
 ${busy ? '<div class="skl" aria-busy="true"><span class="skw"></span><span class="skw"></span><span class="skw"></span></div>' : `${ks.length > 2 ? `<div class="skf" role="group" aria-label="Kind of question">${ks.map(x => `<button data-a="stuckk" data-id="${x}" aria-pressed="${x == k}">${ic(KIND[x][1])}${KIND[x][0]}<small>${x == 'all' ? hit.length : hit.filter(q => q.k == x).length}</small></button>`).join('')}</div>` : ''}
 ${show.length ? `<div class="skl">${show.slice(0, at.n).map(card).join('')}</div>` : `<p class="sub">${wait ? 'Asking the players' : `Nothing here about “${esc(at.q)}” yet.`}</p>`}
 <div class="row">${show.length > at.n ? `<button class="btn" data-a="stuckn">Show ${Math.min(12, show.length - at.n)} more</button>` : ''}${at.q.trim().length > 2 && HOST && !HOST.stuckAsked(g, at.q) ? `<button class="btn${show.length ? ' flat' : ' hot'}" data-a="stuckq"${wait ? ' disabled' : ''}>${ic('find')}Look for more answers</button>` : ''}</div>`}</section>`;
}
/* the share of players who have each achievement, from the most common to the rarest: where the line falls is where people stop */
function far(g) {
  const a = (ach(g) || []).map((x, i) => ({ i, n: x[0], d: x[1], p: x[2], h: x[3] })).filter(x => x.p != null && x.p > 0).sort((x, y) => y.p - x.p); if (a.length < 8) return '';
  const un = unlocked(g), N = 48, bars = a.length <= N ? a : Array.from({ length: N }, (_, i) => a[Math.round(i * (a.length - 1) / (N - 1))]), nm = x => x.h && !un.has(x.i) ? 'a hidden achievement' : `“${esc(x.n)}”`, top = a.slice(0, Math.max(6, Math.ceil(a.length * .7)));
  let k = 1, d = 0; for (let i = 1; i < top.length; i++) { const v = top[i - 1].p - top[i].p; if (v > d) { d = v; k = i } }
  const next = a.filter(x => !un.has(x.i) && !x.h).slice(0, 3), mine = a.filter(x => un.has(x.i)).length;
  return `<section class="block skfar"><div class="head"><h2>How far players get</h2><p class="sub">${mine ? `Lit: the ${mine} you have` : 'From the most common achievement to the rarest'}</p></div><div class="skb" role="img" aria-label="Share of players with each achievement, from ${a[0].p}% down to ${a.at(-1).p}%">${bars.map(x => `<i class="${un.has(x.i) ? 'on' : ''}" style="--h:${Math.max(3, x.p / a[0].p * 100)}%" title="${x.h && !un.has(x.i) ? 'Hidden' : esc(x.n)}: ${x.p}%"></i>`).join('')}</div><p class="ske"><span>${a[0].p}% of players</span><span>${a.at(-1).p}%</span></p>
 ${d >= 6 ? `<p>Many stop after ${nm(top[k - 1])}: ${top[k - 1].p}% of players have it, and ${top[k].p}% have ${nm(top[k])}.</p>` : ''}${next.length ? `<div class="skn"><h3>What most players have that you don't</h3>${next.map(x => `<div><b>${x.p}%</b><span><strong dir="auto">${esc(x.n)}</strong><small dir="auto">${esc(x.d || '')}</small></span><button class="btn flat" data-a="stuckf" data-id="${esc(x.n)}">${ic('find')}Find how</button></div>`).join('')}</div>` : ''}</section>`;
}
const swap = id => { if (at.id != id) at = { id, q: '', k: '', n: 6 } };
const block = g => { if (g.tool) return ''; swap(g.id); return ask(g) + far(g) };
let hold = 0; document.addEventListener('input', e => { if (e.target.id != 'skq') return; at.q = e.target.value; at.n = 6; clearTimeout(hold); hold = setTimeout(() => render(1), 90) });
document.addEventListener('keydown', e => { if (e.target.id == 'skq' && e.key == 'Enter') { e.preventDefault(); if (HOST && at.q.trim().length > 2) HOST.askStuck(X.game(at.id), at.q) } });

/* ---------- one question ---------- */
const D = { stuck(a) {
  const l = all(X.game(at.id)) || [], q = l.find(x => x.id == a.id); if (!q) return '<h2>This answer is not here any more</h2>'; const n = Math.min(a.n || 0, q.a.length - 1), x = q.a[n], more = l.filter(y => y.k == q.k && y.id != q.id && !y.sp).slice(0, 3), body = q.ask.textContent.trim().length > 40 ? safe(q.ask) : '';
  return `<div class="skd"><span class="skh">${ic(KIND[q.k][1])}${KIND[q.k][0]}</span><h2 dir="auto">${esc(q.t)}</h2>${body ? `<details class="skask"><summary>Read the whole question</summary><div class="skt">${body}</div></details>` : ''}<div class="skt" dir="auto">${x.h}</div>
 <p class="skby">${x.ok ? ic('check') : ''}<span>${x.ok ? 'Answer the player picked, by' : 'Answer by'} <bdi>${esc(x.by)}</bdi>${q.u ? ` on <a href="${esc(q.u)}" target="_blank" rel="noopener">Arqade</a>, ${esc(x.li)}` : ''}</span></p>
 ${q.a.length > 1 ? `<button type="button" class="btn" data-a="stucka" data-id="${q.id}" data-n="${(n + 1) % q.a.length}">${ic('chat')}Read another answer (${n + 1} of ${q.a.length})</button>` : ''}${more.length ? `<div class="skm"><h3>Close to this</h3>${more.map(card).join('')}</div>` : ''}</div>`;
} };
/* samples for the browser. The app asks HOST */
let made = null; const demo = () => made ??= [
  ['How do I beat the first real boss?', 'boss', 41, '<p>Stay close and to its left. Almost every swing goes to its right side, so you are safe there and get two hits after each one.</p><ol><li>Wait for the long wind-up.</li><li>Step in, not back.</li><li>Hit twice, then stop. A third hit is what gets people.</li></ol><blockquote class="spoiler"><p>It changes at half health and starts to jump. Run under it.</p></blockquote>'],
  ['Where is the key for the locked door near the start?', 'where', 33, '<p>It is behind you when you first see the door. Go back one room and look up: there is a ledge you can only reach from the left.</p>'],
  ['How do I carry more healing items?', 'how', 27, '<p>Talk to the merchant after every new area. Each time one more place is for sale, and it gets cheaper if you bring what they ask for.</p>'],
  ['Can I get locked out of anything by going to the last area?', 'choice', 22, '<p>Two side stories close. Finish both before you go down.</p><ul><li>The letter in the old house</li><li>The race by the lake</li></ul>'],
  ['Which achievements can be missed?', 'ach', 19, '<p>Three of them. All the others can be done after the story.</p>'], ['How many endings are there, and how do I get each one?', 'choice', 17, '<p>There are three.</p><blockquote class="spoiler"><p>It depends on who you helped.</p></blockquote>'],
  ['Controller does nothing after the update', '', 12, '<p>Turn Steam Input off for this game, then plug the controller in again.</p>'], ['Does the difficulty change what I find?', '', 9, '<p>No. It only changes how much damage you take.</p>'],
].map(([title, , score, body], i) => ({ question_id: i + 1, title, score, tags: [], link: '', body: '', answers: [{ is_accepted: true, score, body, owner: { display_name: 'a sample' } }, ...(i ? [] : [{ score: 8, body: '<p>If it is still too hard, come back after the next area. You will have a better weapon by then.</p>', owner: { display_name: 'a sample' } }])] }));

return { block, has: g => !g.tool, D, A: {
  stuck(d) { bare.add(d.id); open('stuck', { id: d.id }); render(1) }, stucka(d) { open('stuck', { id: d.id, n: +d.n }) }, stuckk(d) { at.k = d.id; at.n = 6; render(1) }, stuckn() { at.n += 12; render(1) },
  stuckq() { HOST?.askStuck(X.game(at.id), at.q); render(1) }, stuckf(d) { at.q = d.id; at.k = ''; at.n = 6; const i = document.querySelector('#skq'); if (i) i.value = d.id; HOST?.askStuck(X.game(at.id), at.q); render(1); document.querySelector('.stuck')?.scrollIntoView({ block: 'start', behavior: 'smooth' }) } } };
};
