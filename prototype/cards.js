/* Player type cards: one card for each year, made from what was played in that year. The owner turns it over in the year in games, and from then on
   it stays on Profile (`S.cards`), so next year's card has something to stand beside.
   The pictures are the owner's own (`cards/`), black only. What is left see-through shows the colour behind: the app's own, or the rainbow of The Wildcard.
   Load before wrap.js. app.js calls CARDS once, and the year in games uses `typeOf`, `art`, `turn` and `collect`. */
const CARDS = X => {
const { TYPE, perfect, esc, ic, save, open, dlg, A } = X, S = () => X.S, still = matchMedia('(prefers-reduced-motion:reduce)'), YEAR = () => X.YEAR;
const NAMES = Object.keys(TYPE), WILD = 'Wildcard', SAY = { ...Object.fromEntries(NAMES.map(n => [n, TYPE[n][1]])), [WILD]: 'No single kind of game can hold you. You play them all.' };
const mark = () => `<svg viewBox="-131 -126.500 262 253" aria-hidden="true"><path fill-rule="evenodd" d="${document.querySelector('.brand svg path').getAttribute('d')}"/></svg>`;

/* ---------- which card a year gets ---------- */
/* the same weights as the taste on Profile, but only from the games of that year: hours, what was finished, and the rating.
   Four kinds that are close to each other make The Wildcard. Fewer than five games never do, because that says nothing yet */
let as = ''; // the preview's guide shows any card with it. The app never sets it
function typeOf(d) {
  const w = Object.fromEntries(NAMES.map(n => [n, 0]));
  for (const r of d.rows) { const v = Math.min(r.h / 20, 3) + (r.fin ? 3 : 0) + (r.full || r.fin && perfect(r.g) ? 1 : 0) + (r.g.rate ? Math.max(0, r.g.rate - 2.5) * .5 : 0) + .1; for (const n of NAMES) w[n] += v * (r.g.tags || []).filter(t => TYPE[n][0].includes(t)).length }
  if (as) { const m = Math.max(...Object.values(w)); NAMES.forEach((n, i) => w[n] = as == WILD ? m * (1 - i * .06) : w[n] * (n == as ? 1 : .6)); if (as != WILD) w[as] = m * 1.1 }
  const all = Object.values(w).reduce((a, b) => a + b, 0), l = NAMES.map(n => ({ n, w: w[n], p: all ? Math.round(w[n] / all * 100) : 0 })).sort((a, b) => b.w - a.w); if (!all) return null;
  const wild = as ? as == WILD : d.n >= 5 && l[3].w >= l[0].w * .55, n = as || (wild ? WILD : l[0].n);
  return { n, d: SAY[n], l, wild };
}
/* the card is kept with its numbers, because the library behind them goes on changing. A year that is over keeps the card it ended with */
function collect(d) {
  const t = typeOf(d), was = S().cards[d.y]; if (!t || was?.over) return; const g = d.rows[0];
  S().cards[d.y] = { n: t.n, s: Object.fromEntries(t.l.map(x => [x.n, x.p])), h: Math.round(d.h), g: d.n, fin: d.fin.length, top: g ? [g.g.id, g.g.t] : 0, at: Date.now(), ...(d.over ? { over: 1 } : {}) }; save();
}
/* a card from a year that was still running: is there a newer one to turn over? */
const memo = {};
const now = y => { const k = `${S().log.length} ${S().games.length} ${Math.floor(Date.now() / 6e4)}`; if (memo[y]?.k != k) memo[y] = { k, d: YEAR().yearOf(y) }; return memo[y].d };
const newer = y => { const c = S().cards[y]; if (!c || c.over) return ''; const d = now(y), t = typeOf(d); return !t ? '' : d.over ? 'The final card is ready' : t.n != c.n ? 'It changed. Turn it again' : '' };

/* ---------- how a card looks ---------- */
const src = n => `cards/${n.toLowerCase()}.svg`;
/* every card has a back of its own: a pattern in the colour, and one thing in off-white that says what is on the other side */
const P = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), pt = (r, a) => `${(548 + r * Math.cos(a)).toFixed(0)} ${(689 + r * Math.sin(a)).toFixed(0)}`, DISC = '<circle class="bk" cx="548" cy="689" r="372"/>';
const rays = (n, cls = '') => `<g class="${cls}">${P(n, i => { const a = i / n * 6.2832 - 1.5708, w = 1.5708 / n; return `<path class="bc" d="M548 689L${pt(1300, a - w)}L${pt(1300, a + w)}Z"/>` })}</g>`;
const BACK = {
  Challenger: () => `${rays(16)}<path class="bk" d="${P(32, i => `${i ? 'L' : 'M'}${pt(i % 2 ? 340 : 455, i / 32 * 6.2832 - 1.5708)}`)}Z"/><g transform="rotate(30 548 689)"><path class="bw" d="M548 312L604 392V800H492V392Z"/><path class="bs" d="M548 432V742"/><rect class="bw" x="398" y="812" width="300" height="62" rx="31"/><rect class="bw" x="517" y="886" width="62" height="118" rx="14"/><circle class="bw" cx="548" cy="1040" r="44"/></g>`,
  Explorer: () => `${P(9, k => `<path class="bl" d="${P(49, i => { const a = i / 48 * 6.2832, r = 300 + k * 92; return `${i ? 'L' : 'M'}${pt(r + (18 + k * 7) * Math.sin(a * 3 + k * .5) + (10 + k * 5) * Math.sin(a * 5 - k * .8), a)}` })}Z"/>`)}<circle class="bk" cx="548" cy="689" r="352"/><circle class="bo" cx="548" cy="689" r="262"/>${P(4, i => `<path class="bt" d="M${pt(168, i * 1.5708)}L${pt(196, i * 1.5708)}"/>`)}<g class="ndl" transform="rotate(32 548 689)"><path class="bw" d="M548 478L614 689H482Z"/><path class="bc" d="M548 900L614 689H482Z"/><circle class="bk" cx="548" cy="689" r="24"/></g>`,
  Storyteller: () => `${P(15, k => `<path class="br" d="${P(41, i => { const x = i * 30 - 50; return `${i ? 'L' : 'M'}${x} ${(k * 104 - 30 + 34 * Math.sin(x / 118 + k * .7)).toFixed(0)}` })}"/>`)}${DISC}<path class="bw" d="M530 610C462 556 372 546 288 566V866C372 846 462 856 530 908ZM566 610C634 556 724 546 808 566V866C724 846 634 856 566 908Z"/><path class="bs" d="M352 648C396 642 434 650 470 668M352 734C396 728 434 736 470 754M744 648C700 642 662 650 626 668M744 734C700 728 662 736 626 754"/><path class="bw" d="M548 372C558 440 576 458 644 468C576 478 558 496 548 564C538 496 520 478 452 468C520 458 538 440 548 372Z"/>`,
  Strategist: () => `${P(80, i => { const c = i % 8, r = i / 8 | 0; return (c + r) % 2 ? '' : `<rect class="bc" x="${c * 137}" y="${r * 137.8}" width="138" height="138.800"/>` })}${DISC}<path class="bw" d="M548 452m-34 0a34 34 0 1 0 68 0a34 34 0 1 0-68 0M392 500a30 30 0 1 1 42 26L484 590L530 490H566L612 590L662 526a30 30 0 1 1 42 26L656 690H440L392 552Z"/><path class="bw" d="M446 712H650a24 24 0 0 1 0 48H446a24 24 0 0 1 0-48ZM474 780H622C624 850 646 892 678 922H418C450 892 472 850 474 780ZM402 942H694a26 26 0 0 1 26 26V1004H376V968a26 26 0 0 1 26-26Z"/>`,
  Teammate: () => `${P(130, i => { const c = i % 10, r = i / 10 | 0, X = c * 116 - 20, Y = r * 116 - 40; return (c + r) % 2 ? `<rect class="bc" x="${X}" y="${Y + 30}" width="112" height="44" rx="22"/>` : `<rect class="bc" x="${X + 34}" y="${Y - 4}" width="44" height="112" rx="22"/>` })}${DISC}<g transform="rotate(-30 548 689)"><circle class="bo" cx="448" cy="689" r="146"/><circle class="bo bh" cx="648" cy="689" r="146"/><path class="bo" d="M${448 + 146 * Math.cos(-1.1)} ${689 + 146 * Math.sin(-1.1)}A146 146 0 0 1 ${448 + 146 * Math.cos(-.35)} ${689 + 146 * Math.sin(-.35)}"/></g>`,
  [WILD]: () => `${rays(18, 'spin')}<circle class="bk" cx="548" cy="689" r="350"/><path class="bw" d="M548 372C578 590 647 659 865 689C647 719 578 788 548 1006C518 788 449 719 231 689C449 659 518 590 548 372Z"/><path class="bk" d="M548 560C560 648 589 677 677 689C589 701 560 730 548 818C536 730 507 701 419 689C507 677 536 648 548 560Z"/>`,
};
/* the playing card in the hand of The Wildcard is a piece of its own, so that it can leave the frame when the card opens */
let hands = 0;
const HANDP = ['M634.8 534C631.8 534.5 629.8 536.2 628.3 539.8C627.8 540.9 626.6 543.5 625.7 545.5C624.8 547.5 622.9 551.9 621.4 555.2C619.9 558.5 617.8 563.1 616.7 565.5C614.8 569.4 612.8 573.9 610.3 579.7C609.8 580.9 609 582.6 608.5 583.6C607.7 585.3 602.4 597 600.7 601C600.1 602.2 599.1 604.6 598.3 606.3C593.7 616.8 594.4 618.3 605.7 622.9C613.2 625.9 623.3 630.9 624.8 632.3C625.5 632.9 626.2 633.2 628 633.4C629.6 633.5 631.3 634 632.9 634.8C642.1 638.9 649.7 642.3 650.7 642.7C651.3 642.9 652 643.2 652.1 643.4C652.7 643.8 654.8 643.7 656.5 643.1C658.9 642.3 660.3 640.7 661.9 636.8C662.7 635 664.6 630.6 666.2 627.2C667.7 623.7 669.9 618.9 670.9 616.5C671.9 614.1 673.9 609.8 675.2 607C676.6 604.2 678.8 599.5 680 596.7C681.3 593.8 684.2 587.3 686.5 582.2C694.8 563.9 694.6 564.5 693.6 561.2C693.2 559.8 690.7 557 689.9 557C689.6 557 688.8 556.7 688 556.4C687.2 556 683.5 554.4 679.8 552.8C676.2 551.2 671.6 549.2 669.7 548.3C667.9 547.4 666.2 546.7 666.1 546.7C666 546.7 662.3 545 657.7 542.9C641.5 535.4 636.9 533.6 634.8 534', 'M653.8 564.4C645.4 574 639.7 576.9 628.4 577.3C621 577.5 620.4 577.7 621.5 579.1C621.9 579.6 623.2 581.2 624.4 582.7C632 592 634 599.7 632.3 612.4C631.7 616.9 631.9 616.9 637.4 611.5C646.7 602.3 650.9 600.4 662 600C669.5 599.8 669.5 599.8 665.5 595.6C657.1 586.5 655.3 580.5 657 566.3C657.2 564.6 657.4 562.8 657.4 562.3C657.6 560.7 656.5 561.3 653.8 564.4'];
const HAND = () => { const id = 'tch' + ++hands; return `<svg class="ptpop" viewBox="0 0 1048 1330" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff7fc0"/><stop offset=".5" stop-color="#7fb4ff"/><stop offset="1" stop-color="#4fe0a8"/></linearGradient></defs><g><path class="e" d="${HANDP[0]}"/><path fill="#0b0c0d" fill-rule="evenodd" d="${HANDP.join('')}"/><path class="s" fill="url(#${id})" d="${HANDP[1]}"/></g></svg>` };
const art = (n, cls = '') => `<span class="ptc${n == WILD ? ' wild' : ''} ${cls}"><span class="tci"><img src="${src(n)}" alt="The ${n}" draggable="false"></span>${n == WILD ? HAND() : ''}</span>`;
const back = (n = '', cls = '') => `<span class="ptc bk1 ${n == WILD ? 'wild' : ''} ${cls}"><span class="tci">${BACK[n] ? `<svg class="tbk" viewBox="0 0 1096 1378" aria-hidden="true">${BACK[n]()}</svg>` : mark()}</span></span>`;
/* both sides of one card. `on` shows the picture */
const both = (n, on) => `<span class="tcf${on ? ' on' : ''}${n == WILD ? ' iswild' : ''}" data-n="${n}"><span class="tcs">${back(n)}</span><span class="tcs fr">${art(n, 'big')}</span></span>`;

/* ---------- the paper it comes in ---------- */
/* every year's card is wrapped the same way, so nothing outside says which one is in it. The edge that tears is one jagged line, and the strip and
   the rest are the same drawing cut along it */
const JAG = Array.from({ length: 41 }, (_, i) => `${i * 2.5}% ${(11 + (i % 2 ? .75 : -.55) + Math.sin(i * 12.9) * .5).toFixed(2)}%`), LO = `polygon(${JAG.join(',')},100% 100%,0 100%)`, UP = `polygon(0 0,100% 0,${[...JAG].reverse().join(',')})`;
const sheet = y => { const d = document.querySelector('.brand svg path').getAttribute('d'), id = 'wr' + ++hands; return `<svg viewBox="0 0 1220 1520" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}"><stop stop-color="#000" stop-opacity=".2"/><stop offset=".045" stop-color="#000" stop-opacity="0"/><stop offset=".3" stop-color="#000" stop-opacity=".05"/><stop offset=".312" stop-color="#fff" stop-opacity=".5"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".06"/><stop offset=".712" stop-color="#fff" stop-opacity=".5"/><stop offset=".74" stop-color="#fff" stop-opacity="0"/><stop offset=".95" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs><rect width="1220" height="1520" rx="26" fill="#fff6e9"/><g fill="#0b0c0d" opacity=".08">${P(70, i => `<path transform="translate(${i % 7 * 190 - 40 + (i / 7 | 0) % 2 * 95 + 59} ${(i / 7 | 0) * 150 + 259}) scale(.27)" fill-rule="evenodd" d="${d}"/>`)}</g><rect width="1220" height="168" fill="#0b0c0d"/><g fill="none" stroke="#fff6e9" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">${P(7, i => `<path opacity="${.25 + i * .12}" d="M${370 + i * 74} 56l28 28-28 28"/>`)}</g><circle cx="610" cy="800" r="286" fill="#0b0c0d"/><g fill="#fff6e9" transform="translate(610 800) scale(1.300)"><path fill-rule="evenodd" d="${d}"/></g><text x="84" y="1424" font-size="150" font-weight="700" letter-spacing="-8" fill="#0b0c0d">${y}</text><text x="1136" y="1424" font-size="54" font-weight="600" letter-spacing="-1.500" text-anchor="end" fill="#0b0c0d">One card. Yours.</text><rect width="1220" height="1520" rx="26" fill="url(#${id})"/></svg>` };
const paper = y => { const s = sheet(y); return `<span class="wrp wrb"><svg viewBox="0 0 1220 1520" preserveAspectRatio="none" aria-hidden="true"><rect y="26" width="1220" height="1494" rx="26" fill="#b9b0a1"/><rect y="26" width="1220" height="200" rx="26" fill="#8f8678"/></svg></span><span class="wrl"></span><span class="wrp wrf" style="--lo:${LO};--up:${UP}"><i class="wlo">${s}</i><i class="wst"><b class="wup">${s}</b></i><i class="wto"><b><b class="wup">${s}</b></b></i></span>` };
const nap = ms => new Promise(r => setTimeout(r, ms));
/* `e` is the button that holds the card. Dragging along the strip tears it as far as the finger went, and a press tears the rest in three pulls */
const setT = (e, t) => { e.dataset.t = t; e.querySelectorAll('.wrp,.wrl').forEach(x => x.style.setProperty('--t', t)) };
const pull = (e, to, ms) => new Promise(done => { const a = +e.dataset.t || 0, t0 = performance.now(), f = n => { if (!e.isConnected) return done(); const k = Math.min(1, (n - t0) / ms); setT(e, a + (to - a) * (1 - (1 - k) ** 2)); if (k < 1) requestAnimationFrame(f); else done() }; requestAnimationFrame(f) });
async function tear(e) {
  if (!e.querySelector('.wrp')) return; const f = e.querySelector('.tcf'), off = () => { e.querySelectorAll('.wrp,.wrl').forEach(x => x.remove()); e.classList.remove('shutp', 'torn', 'held') }; if (still.matches) return off(); e.classList.add('held', 'torn');
  for (const [to, ms, rest] of [[.3, 260, 300], [.62, 280, 460], [1, 260, 60]]) if ((+e.dataset.t || 0) < to - .04) { X.SND.fx('rip', ms / 1000, to); await pull(e, to, ms); if (to < 1) await nap(rest) }
  if (!e.isConnected) return; setT(e, 1); go(e.querySelector('.wto'), [{ transform: 'rotate(10deg) translateY(-1.2%)', opacity: 1 }, { transform: 'translate(34%,-46%) rotate(38deg)', opacity: 0 }], 620, 'cubic-bezier(.2,.6,.4,1)');
  /* the card looks out, waits, and only then comes all the way */
  X.SND.fx('slide'); await go(f, M([['none'], ['translateY(-13%)', .3, 'ease-out'], ['translateY(-13%)', .52, 'cubic-bezier(.6,0,.3,1)'], ['translateY(-30%)', 1]]), 1500, 'ease-out').finished.catch(() => {}); if (!e.isConnected) return;
  const down = [...e.querySelectorAll('.wrb,.wrf,.wrl')].map(x => go(x, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .5 }, { transform: 'translateY(60%) rotate(5deg)', opacity: 0 }], 560, 'cubic-bezier(.5,0,.8,.6)')); go(f, M([['translateY(-30%)'], ['none']]), 560, 'cubic-bezier(.3,0,.2,1)');
  await Promise.all(down.map(a => a.finished.catch(() => {}))); if (!e.isConnected) return; f.getAnimations().forEach(a => a.cancel()); off();
}

/* ---------- how a card opens ---------- */
/* each one in its own way. First what it does while it is still closed (`wait`, on the whole card), then how the back `b` goes and the picture `c` comes (`open`) */
const OUT = 'cubic-bezier(.2,.8,.2,1)', SNAP = 'cubic-bezier(.3,1.5,.5,1)', go = (e, k, duration, easing = OUT, o = {}) => e.animate(k, { duration, easing, fill: 'both', ...o }), T = l => l.map(([transform, offset, easing]) => ({ transform, ...(offset == null ? {} : { offset }), ...(easing ? { easing } : {}) }));
/* the whole card moves in depth, so what turns inside it does too */
const M = l => T(l.map(([t, ...o]) => [`perspective(1300px)${t == 'none' ? '' : ' ' + t}`, ...o]));
const flipX = (b, c, ms, n = 1) => { go(b, T([['rotateX(0deg)'], [`rotateX(${180 * n}deg)`]]), ms); go(c, T([['rotateX(-180deg)'], [`rotateX(${180 * n - 180}deg)`]]), ms) }, flipY = (b, c, ms, n = 1) => { go(b, T([['rotateY(0deg)'], [`rotateY(${180 * n}deg)`]]), ms); go(c, T([['rotateY(-180deg)'], [`rotateY(${180 * n - 180}deg)`]]), ms) };
const HOW = {
  /* three blows, each harder, then it leaps, turns head over heels and slams down */
  Challenger: { ms: 900, wait: f => go(f, M([['none'], ['translate(-5%,1%) rotate(-3deg)', .1], ['none', .28], ['translate(7%,-1%) rotate(4deg)', .4], ['none', .58], ['translate(-10%,2%) rotate(-7deg)', .7], ['translate(0,3%) scale(1.04,.9)', 1]]), 900, 'ease-out'),
    open: (f, b, c) => { flipX(b, c, 620, 3); return go(f, M([['translate(0,3%) scale(1.04,.9)', 0, 'cubic-bezier(.1,.7,.4,1)'], ['translate(0,-24%) scale(1.12)', .5, 'cubic-bezier(.7,0,1,.6)'], ['translate(0,2%) scale(1.1,.9)', .8, 'ease-out'], ['translate(0,-1%) scale(.98,1.03)', .9], ['none', 1]]), 900, 'linear') } },
  /* it swings on its vine, wider each time, and the last swing brings it round */
  Explorer: { ms: 1250, wait: f => { f.style.transformOrigin = '50% -45%'; return go(f, M([['rotate(0deg)'], ['rotate(5deg)', .16], ['rotate(-9deg)', .46], ['rotate(13deg)', .8], ['rotate(8deg)', 1]]), 1250, 'ease-in-out') },
    open: (f, b, c) => { flipY(b, c, 820); return go(f, M([['rotate(8deg)', 0, 'ease-in'], ['rotate(-15deg) scale(1.06)', .4, 'ease-out'], ['rotate(5deg)', .7, 'ease-in-out'], ['rotate(0deg)', 1]]), 1150, 'linear') } },
  /* a book: the cover lifts, falls back, and opens on its spine */
  Storyteller: { ms: 1100, hinge: 1, wait: (f, b) => { b.style.transformOrigin = '0 50%'; return go(b, T([['rotateY(0deg)'], ['rotateY(-16deg)', .25], ['rotateY(0deg)', .48], ['rotateY(-30deg)', .8], ['rotateY(-24deg)', 1]]), 1100, 'ease-in-out') },
    open: (f, b, c) => { go(c, [{ transform: 'scale(.94)' }, { transform: 'none' }], 1000); b.style.backfaceVisibility = 'visible'; go(b, [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], 1000, 'linear'); return go(b, T([['rotateY(-24deg)'], ['rotateY(-172deg)']]), 1000, 'cubic-bezier(.4,0,.2,1)') } },
  /* a knight's move on the board: two up, one across. Then the piece is put down on its square */
  Strategist: { ms: 1150, wait: f => go(f, M([['none'], ['translate(0,-9%) scale(1.03)', .16], ['translate(0,-9%)', .3], ['translate(0,-18%) scale(1.03)', .46], ['translate(0,-18%)', .62], ['translate(17%,-18%) scale(1.03)', .8], ['translate(17%,-18%)', 1]]), 1150, SNAP),
    open: (f, b, c) => { flipX(b, c, 700); return go(f, M([['translate(17%,-18%)', 0, 'cubic-bezier(.5,0,.3,1)'], ['translate(3%,-10%) scale(1.14)', .5, 'cubic-bezier(.6,0,1,.7)'], ['translate(0,1%) scale(1.03,.97)', .8, 'ease-out'], ['none', 1]]), 900, 'linear') } },
  /* two halves that hold on to each other. They pull, come back, and let go to show who is behind them */
  Teammate: { ms: 1150, hinge: 1, halves: 1, wait: (f, a, c, z) => { const w = s => T([['none'], [`translate(${s * 3}%,${-s * 1.7}%)`, .18], ['none', .36], [`translate(${s * 6}%,${-s * 3.4}%)`, .6], ['none', .8], [`translate(${-s * 1}%,0)`, 1]]); go(z, w(1), 1150, 'ease-in-out'); return go(a, w(-1), 1150, 'ease-in-out') },
    open: (f, a, c, z) => { go(c, [{ transform: 'scale(.86)' }, { transform: 'scale(1.05)', offset: .5 }, { transform: 'none' }], 1000); const w = s => [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .5 }, { transform: `translate(${s * 105}%,${-s * 60}%) rotate(${s * 24}deg)`, opacity: 0 }]; go(z, w(1), 900, 'cubic-bezier(.4,0,.3,1)'); return go(a, w(-1), 900, 'cubic-bezier(.4,0,.3,1)') } },
  /* it shakes harder and harder, spins, and bursts in every colour. Its own card flies out of the frame (style.css) */
  [WILD]: { ms: 1100, wait: f => go(f, M([['none'], ...Array.from({ length: 14 }, (_, i) => [`rotate(${(1 + i / 4) * (i % 2 ? 1 : -1)}deg) scale(${1 - i * .006})`]), ['scale(.92)']]), 1100, 'ease-in'),
    open: (f, b, c) => { flipY(b, c, 1100, 5); return go(f, M([['scale(.92)'], ['scale(1.14)', .45], ['none', 1]]), 1100) } },
};
/* the light breaks out from behind it when it opens. The Wildcard has more of it, in every colour.
   `burst` is called at that moment, so the page can change with it */
async function turn(f, burst) {
  const n = f.dataset.n, w = n == WILD; if (still.matches) { f.classList.add('on'); if (burst) burst(); return X.SND.fx('burst', w) }
  const h = HOW[n] || HOW[WILD], l = document.createElement('span'), [b, c] = f.querySelectorAll('.tcs'); l.className = 'tcb' + (w ? ' wild' : ''); l.setAttribute('aria-hidden', 'true');
  l.innerHTML = Array.from({ length: w ? 28 : 18 }, (_, i) => `<i style="--a:${i * 360 / (w ? 28 : 18)}deg;--k:${i % 3};--h:${i * 47 % 360}"></i>`).join('') + (w ? Array.from({ length: 44 }, (_, i) => `<u style="--a:${i * 137.5 % 360}deg;--r:${46 + i * 29 % 58};--h:${i * 61 % 360};--k:${i % 5}"></u>`).join('') : '');
  let z = null; if (h.halves) { z = b.cloneNode(true); b.after(z); b.classList.add('tcha'); z.classList.add('tchb') } f.classList.add('going', ...(h.hinge ? ['hinge'] : []));
  X.SND.scene('hush', .05); X.SND.fx('shake', h.ms / 1000, w); await h.wait(f, b, c, z).finished.catch(() => {});
  if (!f.isConnected) return; X.SND.drop(w ? 'wild' : 'told'); X.SND.fx('burst', w); if (burst) burst(); f.before(l); f.classList.add('on');
  await Promise.all([h.open(f, b, c, z).finished.catch(() => {}), new Promise(r => setTimeout(r, w ? 1700 : 1050))]); if (!w) l.remove();
}
/* a big card leans to the pointer and catches the light */
document.addEventListener('pointermove', e => { if (still.matches) return; for (const c of document.querySelectorAll('.tcf.on')) { const r = c.getBoundingClientRect(); if (!r.width) continue; const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width)), y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height)); for (const [k, v] of [['--rx', `${(-y * 10).toFixed(1)}deg`], ['--ry', `${(x * 14).toFixed(1)}deg`], ['--lx', `${(50 + x * 45).toFixed(0)}%`], ['--ly', `${(50 + y * 45).toFixed(0)}%`], ['--px', x.toFixed(2)], ['--py', y.toFixed(2)]]) c.style.setProperty(k, v) } });

/* ---------- Your cards, on Profile ---------- */
function shelf() {
  const c = S().cards, ys = [...new Set([...YEAR().years().filter(y => typeOf(now(y))), ...Object.keys(c).map(Number)])].sort((a, b) => b - a); if (!ys.length) return '';
  const have = ys.filter(y => c[y]).length, next = Math.max(...ys) + 1;
  return `<section class="yrs tcw" aria-label="Your cards"><div class="head"><div><h2>Your cards</h2><p>One card for each year, made from what you played in it. ${have > 1 ? 'Open one to see how you changed.' : 'Turn it over once, and it stays here for next year to stand beside.'}</p></div></div>
 <div class="tcl">${ys.map(y => { const k = c[y], n = k && newer(y); return `<button data-key="tc${y}" data-a="${k ? 'pcard' : 'cardopen'}" data-id="${y}" class="${k ? '' : 'shut'}">${k ? art(k.n) : back()}<span><strong>${k ? `The ${k.n}` : 'Turn it over'}</strong><small>${y}${k && !k.over ? ', so far' : ''}</small>${n ? `<em>${n}</em>` : ''}</span></button>` }).join('')}<span class="tcn"><span class="ptc nil"><span class="tci">${next}</span></span><span><strong>Next card</strong><small>Starts 1 January</small></span></span></div></section>`;
}
/* one card, open, with the year before it */
const D = {
  /* every year's page is laid on the same place and only one is seen, so the dialog keeps one size and nothing under the pointer moves */
  pcard(a) {
    const c = S().cards, y = +a.id; if (!c[y]) return ''; const ys = Object.keys(c).map(Number).sort((p, q) => q - p);
    return `<div class="pcd"><div class="pcs" data-key="pcs${y}">${both(c[y].n, 1)}</div><div class="pcy2">${ys.length > 1 ? `<div class="pcy" role="group" aria-label="Your cards">${ys.map(q => `<button type="button" data-a="pcard" data-id="${q}" aria-pressed="${q == y}">${q}</button>`).join('')}</div>` : ''}<div class="pcz">${ys.map(q => page(q, ys, q == y)).join('')}</div></div></div>`;
  },
};
function page(y, ys, on) {
    const c = S().cards, k = c[y], was = ys.find(q => q < y), o = c[was], l = Object.entries(k.s).sort((p, q) => q[1] - p[1]), m = Math.max(1, ...l.map(x => x[1]), ...(o ? Object.values(o.s) : [])), dif = o ? l.map(([n, v]) => [n, v - (o.s[n] || 0)]).sort((p, q) => q[1] - p[1]) : [], up = dif[0], dn = dif.at(-1), n = newer(y);
    const say = !o ? '' : `${o.n == k.n ? `The ${k.n} again, like in ${was}.` : `In ${was} you were The ${o.n}.`}${up[1] >= 4 && dn[1] <= -4 ? ` More ${up[0]} in you now, and less ${dn[0]}.` : ' The mix stayed much the same.'}`;
    return `<div class="pci" data-key="pci${y}"${on ? '' : ' inert aria-hidden="true"'}><p class="dim">${y}${k.over ? '' : ', so far'}</p><h2>The ${k.n}</h2><p>${SAY[k.n]}</p>
 <p class="dim pcf">${[k.h ? `${k.h.toLocaleString('en-US')} hours` : '', X.games(k.g), k.fin ? `${k.fin} finished` : '', k.top ? `most of all ${esc(k.top[1])}` : ''].filter(Boolean).join(', ')}</p>
 ${o ? `<div class="pcw"><button type="button" data-a="pcard" data-id="${was}" aria-label="Open the card of ${was}">${art(o.n)}</button><p>${say}</p></div>` : ''}
 <div class="pcb" role="img" aria-label="${l.map(([t, v]) => `${t} ${v}%${o ? `, ${o.s[t] || 0}% in ${was}` : ''}`).join('. ')}">${l.map(([t, v]) => { const g = o ? v - (o.s[t] || 0) : 0; return `<div><span>${t}</span><span class="pcr"><i style="width:${v / m * 100}%"></i>${o ? `<u style="left:${(o.s[t] || 0) / m * 100}%"></u>` : ''}</span><b>${v}%</b>${o ? `<small>${g > 0 ? '+' + g : g || '='}</small>` : ''}</div>` }).join('')}</div>${o ? `<p class="dim pck"><u></u>Where you were in ${was}</p>` : ''}
 ${n ? `<button type="button" class="btn hot" data-a="cardopen" data-id="${y}">${n}</button>` : ''}<div class="row"><button type="button" class="btn${n ? '' : ' hot'}" data-a="cardshare" data-id="${y}">${ic('down')}Make a picture to share</button><button type="button" class="btn" data-a="wrap2" data-id="${y}">Play ${y} again</button></div></div>`;
}
const out = f => d => { if (dlg.open) dlg.close(); f(d) };
Object.assign(A, { pcard: d => open('pcard', { id: +d.id }), cardopen: out(d => A.wrap2({ id: d.id, at: 'type' })), cardshare: out(d => A.wrap2({ id: d.id, at: 'card', kind: 'type' })) });
return { D, WILD, SAY, typeOf, collect, art, both, paper, setT, tear, turn, shelf, src, HANDP, get as() { return as }, set as(v) { as = v } };
};
