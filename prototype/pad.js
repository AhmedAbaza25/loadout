/* Requeue with a controller, in the normal window: move with the stick or the D-pad, and what is chosen carries a thick ring.
   Nothing listens while a game runs or another window is in front, so a press in a game never reaches Requeue.
   Load before app.js, which calls PAD once with the parts it shares. */
const PAD = X => {
const { ic, A, dlg, go, game, toast, still, save, render } = X, S = () => X.S, root = document.documentElement;
/* what the buttons are called, by the standard numbers of a game controller */
const KEY = { 0: 'a', 1: 'b', 2: 'x', 3: 'y', 4: 'lb', 5: 'rb', 8: 'view', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' }, SONY = /054c|dualsense|dualshock|^wireless controller/i;
const shape = { a: '<path d="M7 7l10 10M17 7L7 17"/>', b: '<circle cx="12" cy="12" r="5.500"/>', x: '<path d="M7 7h10v10H7z"/>', y: '<path d="M12 6.500l6 10.500H6z"/>' };
let kind = 'xbox', on = false, look = false, raf = 0, hold = {}, last = null;
const glyph = k => `<kbd class="pdk ${k}">${k == 'start' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7.500h12M6 12h12M6 16.500h12"/></svg>' : kind == 'sony' && shape[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${shape[k]}</svg>` : { lb: kind == 'sony' ? 'L1' : 'LB', rb: kind == 'sony' ? 'R1' : 'RB' }[k] || k.toUpperCase()}</kbd>`;

/* ---------- where to go ---------- */
const ABLE = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])', OUT = '#win,#drv,#pdv,.skip,#pdh';
const top1 = () => document.querySelector('#yr') || (dlg.open ? dlg : null), menu = () => X.menu;
const seenBox = e => { const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 ? r : null };
const all = () => [...(top1() || document).querySelectorAll(ABLE)].filter(e => !e.disabled && !e.closest(OUT) && !e.closest('[inert],[hidden]') && e.type != 'hidden' && e.checkVisibility?.({ visibilityProperty: true }) !== false && getComputedStyle(e).pointerEvents != 'none');
const cur = () => { const e = document.activeElement; return e && e != document.body && e.isConnected && !e.closest(OUT) && (!top1() || top1().contains(e)) && e.matches(ABLE) && seenBox(e) ? e : null };
/* the first thing to stand on: what is chosen already, or the main button of what is in view */
function land() {
  const box = top1() || document.querySelector('main') || document, l = all().filter(e => box.contains(e)), inView = l.filter(e => { const r = seenBox(e); return r && r.top >= 0 && r.bottom <= innerHeight + 2 });
  const e = inView.find(e => e.matches('.btn.hot')) || inView[0] || l[0]; if (e) stand(e); return e;
}
function stand(e) {
  e.focus({ preventScroll: true }); if (document.activeElement != e) return; const r = e.getBoundingClientRect(), up = top1() ? 0 : (document.querySelector('header.top')?.offsetHeight || 60) + 20;
  if (r.top < up + 10 || r.bottom > innerHeight - 90 || r.left < 0 || r.right > innerWidth) e.scrollIntoView({ block: e.closest('header.top') ? 'nearest' : 'center', inline: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}
/* the nearest thing that way: how far along counts most, and what is out of line counts twice */
function move(d) {
  const e = cur(); if (!e) return land(); const a = e.getBoundingClientRect(), side = d == 'left' || d == 'right', s = d == 'left' || d == 'up' ? -1 : 1; let best = null, min = 1e9;
  for (const o of all()) {
    if (o == e || e.contains(o) || o.contains(e)) continue; const r = seenBox(o); if (!r) continue;
    const far = side ? s > 0 ? r.left - a.right : a.left - r.right : s > 0 ? r.top - a.bottom : a.top - r.bottom, mid = side ? (r.left + r.right - a.left - a.right) / 2 * s : (r.top + r.bottom - a.top - a.bottom) / 2 * s;
    if (far < -Math.min(side ? Math.min(a.width, r.width) : Math.min(a.height, r.height), 60) * .5 || mid <= 2) continue;
    const off = side ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right), bend = side ? Math.abs(r.top + r.height / 2 - a.top - a.height / 2) : Math.abs(r.left - a.left);
    if (side && off > 24) continue; const v = Math.max(0, far) + off * 2.2 + bend * .22; if (v < min) { min = v; best = o }
  }
  if (best) stand(best); else if (!side) scroller().scrollBy({ top: s * 320, behavior: still.matches ? 'auto' : 'smooth' }); return best;
}
const scroller = () => { let e = cur() || top1() || document.querySelector('main'); while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; return e || document.querySelector('main') };
const send = k => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

/* a page takes a moment to come, and then the focus is on the page itself */
const settle = () => [420, 800].forEach(t => setTimeout(() => cur() || !look || menu() || land(), t));

/* ---------- what a button does ---------- */
function press(k) {
  if (k == 'view') return X.tv.on ? X.tv.close() : X.tv.show(); if (X.tv.on && !dlg.open) return X.tv.press(k);
  show(true); const m = menu(), t = top1(), e = cur(), way = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[k];
  if (m) { if (way) send(way); else if (k == 'a') send('Enter'); else if (k == 'b') send('Escape'); return }
  if (way) { if (e?.type == 'range' && (k == 'left' || k == 'right')) { k == 'left' ? e.stepDown() : e.stepUp(); e.dispatchEvent(new Event('input', { bubbles: true })); return } return void move(k) }
  if (k == 'a') { if (!e) return void land(); if (e.nodeName == 'SELECT') return void send('Enter'); if (/^(text|search|number|)$/.test(e.type || 'x') || e.nodeName == 'TEXTAREA') return; e.click(); return void settle() }
  if (k == 'b') {
    if (t?.id == 'yr') return void (t.querySelector('[data-y=close]')?.click()); if (dlg.open) { (dlg.querySelector('[data-a=close]') || { click() { dlg.close() } }).click(); return }
    const b = document.querySelector('main .bk'); if (b) b.click(); else if (X.at() != 'home') go('home'); return void settle();
  }
  if (t && k != 'x') return;
  if (k == 'lb' || k == 'rb') { const l = [...document.querySelectorAll('header.top nav [data-go]')].filter(x => x.checkVisibility()), i = l.findIndex(x => x.getAttribute('aria-current')); l[(i + (k == 'rb' ? 1 : -1) + l.length) % l.length]?.click(); return void settle() }
  if (k == 'y') return void A.find(); if (k == 'start') return void go('connections');
  if (k == 'x') { const id = e?.closest('[data-id],[data-go^="game-"]'), g = game(id?.dataset.go?.replace('game-', '') || id?.dataset.id) || (X.at().startsWith('game-') ? game(X.at().slice(5)) : null); if (g?.inst == 'installed') A.play({ id: g.id }); else if (g) toast(`${g.t} is not installed here`) }
}

/* ---------- the line at the bottom that says what the buttons do ---------- */
const bar = document.createElement('div'); bar.id = 'pdh'; bar.hidden = true; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar);
const hints = () => { const t = top1(), h = t ? [['a', 'Choose'], ['b', 'Close']] : [['a', 'Choose'], ['b', 'Back'], ['x', 'Play'], ['y', 'Search'], ['lb', ''], ['rb', 'Tabs']], s = kind + h.length; if (bar.dataset.s != s) { bar.dataset.s = s; bar.innerHTML = h.map(([k, n]) => `<span>${glyph(k)}${n}</span>`).join('') } };
function show(v) { if (v) hints(); if (look == v) return; look = v; root.toggleAttribute('data-pad', v); bar.hidden = !v; if (bar.showPopover && v) { bar.popover = 'manual'; try { bar.showPopover() } catch {} } }
for (const t of ['pointermove', 'pointerdown', 'wheel']) addEventListener(t, e => { if (!look || e.target?.closest?.('#pdv') || t == 'pointermove' && !e.movementX && !e.movementY || $pv()) return; show(false) }, { passive: true });
/* a dialog opens above the bar, so the bar goes up again */
new MutationObserver(() => { if (look && bar.matches(':popover-open')) { bar.hidePopover(); bar.showPopover(); hints() } }).observe(dlg, { attributes: true, attributeFilter: ['open'] });

/* ---------- the controller itself ---------- */
const awake = () => document.hasFocus() && !document.hidden && !X.playing && S().ui.pad;
function tick(now) {
  raf = requestAnimationFrame(tick); const p = [...navigator.getGamepads()].find(p => p?.connected && p.mapping == 'standard'); if (!p) return stop();
  if (!awake()) { hold = { wait: 1 }; return }
  const down = new Set; p.buttons.forEach((b, i) => { if (b.pressed && KEY[i]) down.add(KEY[i]) }); const [x, y, , ry] = p.axes, big = Math.abs(x) > Math.abs(y);
  if (Math.hypot(x, y) > .55) down.add(big ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up');
  /* a button that was held while a game closed is not a press here */
  if (hold.wait) { if (down.size) return; hold = {} }
  if (Math.abs(ry) > .18 && !X.tv.on) { show(true); scroller().scrollBy(0, ry * Math.abs(ry) * 26) }
  for (const k in hold) if (!down.has(k)) delete hold[k];
  for (const k of down) { const again = /up|down|left|right/.test(k); if (!hold[k]) { hold[k] = now + 380; press(k) } else if (again && now > hold[k]) { hold[k] = now + 110; press(k) } }
}
const stop = () => { cancelAnimationFrame(raf); raf = 0; on = false; hold = {}; if (!$pv()) show(false) };
addEventListener('gamepadconnected', e => { if (e.gamepad.mapping != 'standard') return; kind = SONY.test(e.gamepad.id) ? 'sony' : 'xbox'; last = e.gamepad.id; bar.dataset.s = ''; if (!on) { on = true; hold = { wait: 1 }; raf = requestAnimationFrame(tick); if (S().ui.pad && !S().told?.pad) { (S().told ??= {}).pad = 1; save(); toast('A controller is connected. Move with the stick', () => X.tv.show(), 'TV mode') } } });
addEventListener('gamepaddisconnected', () => { if (![...navigator.getGamepads()].some(p => p?.connected)) stop() });

/* a drawn controller, to try it without one. It is also the picture in Settings */
const art = `<svg viewBox="0 0 260 168" aria-hidden="true"><path class="bd" d="M78 22C48 22 36 40 26 78C16 116 14 150 38 152C58 153 66 122 84 118H176C194 122 202 153 222 152C246 150 244 116 234 78C224 40 212 22 182 22C170 22 166 30 156 30H104C94 30 90 22 78 22Z"/><circle class="st" cx="76" cy="60" r="17"/><circle class="st" cx="156" cy="92" r="17"/><path class="pdb" d="M97 78h14v9h9v14h-9v9H97v-9h-9V87h9z"/><circle class="pdb" cx="190" cy="88" r="9"/><circle class="pdb" cx="214" cy="64" r="9"/><circle class="pdb" cx="166" cy="62" r="9"/><circle class="pdb" cx="190" cy="40" r="9"/></svg>`;
const $pv = () => document.getElementById('pdv'), away = () => { const e = $pv(); if (e) { e.off = 1; e.remove() } };
function tryIt() {
  if ($pv()) { away(); show(false); return } const e = document.createElement('div'); e.id = 'pdv'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'A controller to try');
  const b = (k, n, h) => `<button type="button" class="p-${k}" data-pd="${k}" aria-label="${n}" tabindex="-1">${h ?? k.toUpperCase()}</button>`, ar = r => `<svg viewBox="0 0 24 24" style="rotate:${r}deg"><path d="M7 14l5-5 5 5"/></svg>`;
  e.innerHTML = `${art}${b('up', 'Up', ar(0))}${b('right', 'Right', ar(90))}${b('down', 'Down', ar(180))}${b('left', 'Left', ar(270))}${b('a', 'A, choose')}${b('b', 'B, back')}${b('x', 'X, play')}${b('y', 'Y, search')}${b('lb', 'LB, the tab before')}${b('rb', 'RB, the next tab')}<button type="button" class="p-off" data-pd="off" aria-label="Put it away">${ic('x')}</button>`;
  /* the press must not move the focus, because the focus is what moves */
  e.addEventListener('pointerdown', v => { v.preventDefault(); const k = v.target.closest('[data-pd]')?.dataset.pd; if (k == 'off') tryIt(); else if (k) press(k) }); e.addEventListener('mousedown', v => v.preventDefault()); e.popover = 'manual'; document.body.append(e); e.showPopover?.(); show(true); land();
  /* an open dialog makes everything outside it deaf, so the controller stands inside it, also after the dialog is filled again */
  const place = () => { if ($pv() && $pv() != e || e.off) return up.disconnect(); const to = dlg.open ? dlg : document.body; if (e.parentElement != to) { to.append(e); e.showPopover?.() } }, up = new MutationObserver(place);
  up.observe(dlg, { attributes: true, attributeFilter: ['open'], childList: true });
}
return { press, land, quiet: () => show(false), tryIt, art, glyph, name: () => last, off() { away(); show(false) }, A: { padsw() { S().ui.pad = S().ui.pad ? 0 : 1; if (!S().ui.pad) show(false); save(); render(1) }, padtry() { tryIt() } } };
};
