/* The owner's picture and any colour they pick: the page to choose a character (`board`, in the dialog and in the first run) and the app's own colour picker.
   A button with `data-cp` opens the picker. Its value says what the colour is for: `mb` behind the picture, `acc` the colour of the app.
   Load before app.js. */
const LOOK = X => {
const { esc, ic, FACE, MINE, FSTYLE, face, save, again, tintAll, accent, anim, still, A, $ } = X, S = () => X.S;

/* ---------- the characters ---------- */
const OURS = Object.keys(FACE).filter(k => !MINE[k] || k == 'buttons'), FAMOUS = Object.keys(MINE).filter(k => k != 'buttons');
const back = () => { const m = S().me; return m.b == 'hot' ? 'var(--hot)' : m.b };
const pic = (s, c) => face({ ...S().me, img: '', s, c });
/* the nickname is optional, stays on the PC, and is only on a picture that the owner shares */
const said = () => { const m = S().me; return String(m.name || '').trim() || (m.img ? 'Your picture' : FACE[m.c] || '') };
const tile = k => { const m = S().me; return `<button type="button" data-key="f${k}" data-a="mchar" data-id="${k}" aria-pressed="${!m.img && m.c == k}" aria-label="${FACE[k]}" title="${FACE[k]}">${pic(m.s, k)}</button>` };
const hook = () => { const d = document.querySelector('.brand svg path')?.getAttribute('d'); return d ? `<svg viewBox="-131 -126.500 262 253" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>` : '' };
/* the stage on one side, everything there is to choose from on the other. `more` stands on top of the characters */
function board(colours, more = '') {
  const m = S().me, n = said();
  return `<div class="lok" style="--fb:${back()}"><div class="lks"><div class="lkp${m.img ? ' own' : ''}">${m.img ? '' : hook()}<strong dir="auto" style="--n:${Math.max(6, n.length)}">${esc(n)}</strong>${face()}<button type="button" class="lkr" data-a="mmix" aria-label="Surprise me" title="Surprise me">${ic('shuffle')}</button></div>
 <div class="lkt" role="group" aria-label="Style">${Object.entries(FSTYLE).map(([s, t]) => `<button type="button" data-a="mstyle" data-id="${s}" aria-pressed="${!m.img && m.s == s}">${pic(s, FACE[m.c] ? m.c : 'astronaut')}<span>${t}</span></button>`).join('')}</div>
 ${m.img ? '' : `<div class="lkc"><h3>Colour behind it</h3>${colours}</div>`}</div>
 <div class="lkl"><label class="lkn"><span>Nickname</span><input type="text" data-nick maxlength="24" dir="auto" autocomplete="off" spellcheck="false" placeholder="Optional" value="${esc(S().me.name || '')}"></label>${more}<h3>The crew</h3><div class="lkg">${OURS.map(tile).join('')}</div>${FAMOUS.length ? `<h3>Famous faces</h3><div class="lkg">${FAMOUS.map(tile).join('')}</div>` : ''}<button type="button" class="lkm" data-a="mpic" aria-pressed="${!!m.img}"><span>${ic('img')}</span><span><strong>${m.img ? 'Change my picture' : 'Use my own picture'}</strong><small>Any image on this PC</small></span></button></div></div>`;
}
/* the new character jumps in where the old one stood */
function jump() { const e = document.querySelector('.lkp .face img'); if (!e || still.matches) return; anim(e, [{ translate: '0 26%', scale: '.86 1.06', opacity: 0 }, { translate: '0 -4%', scale: '1.03 .98', opacity: 1, offset: .55 }, { translate: '0 0', scale: '1 1', opacity: 1 }], 420); anim(document.querySelector('.lkp strong'), [{ opacity: 0, translate: '-12px 0' }, { opacity: 1, translate: '0 0' }], 300) }
const change = f => { const m = S().me, k = m.s + m.c + (m.img || ''); f(m); again(); if (k != m.s + m.c + (m.img || '')) jump() };
Object.assign(A, {
  mchar: d => change(m => { delete m.img; m.c = d.id }), mstyle: d => change(m => { delete m.img; m.s = d.id }),
  mmix: () => change(m => { const r = (l, was) => { const o = l.filter(x => x != was); return o[Math.random() * o.length | 0] }; delete m.img; m.c = r(Object.keys(FACE), m.c); m.s = r(Object.keys(FSTYLE)); if (m.b != 'hot') m.b = r(X.FBACK.slice(1, 7), m.b) }),
});

document.addEventListener('input', e => { if (!e.target.matches?.('[data-nick]')) return; S().me.name = e.target.value; save(); const s = document.querySelector('.lkp strong'), n = said(); s.textContent = n; s.style.setProperty('--n', Math.max(6, n.length)) });

/* ---------- colours ---------- */
const two = n => Math.round(n).toString(16).padStart(2, '0'), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const toHex = ([h, s, v]) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) }; return '#' + [f(5), f(3), f(1)].map(x => two(x * 255)).join('') };
const toHsv = x => { const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), c = v - Math.min(r, g, b), h = !c ? 0 : v == r ? (g - b) / c : v == g ? 2 + (b - r) / c : 4 + (r - g) / c; return [(h * 60 + 360) % 360, v ? c / v : 0, v] };
/* what a person may type or paste: 3 or 6 digits, with or without the # */
const read = t => { t = t.trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(t)) t = [...t].map(c => c + c).join(''); return /^[0-9a-f]{6}$/i.test(t) ? '#' + t.toLowerCase() : '' };
const FOR = {
  mb: { say: 'Colour behind your picture', get: () => { const b = S().me.b; return b == 'hot' ? accent() : b }, set(v) { S().me.b = v; document.querySelectorAll('.lok,.lok .face,.mef .face,#me .face').forEach(e => e.style.setProperty('--fb', v)) }, keep: () => S().me.b, undo(v) { S().me.b = v } },
  acc: { say: 'App colour', get: () => S().ui.acc.m == 'own' ? S().ui.acc.own : accent(), set(v) { Object.assign(S().ui.acc, { m: 'own', own: v }); tintAll() }, note: v => { const a = toHsv(accent()), b = toHsv(v); return Math.abs(a[2] - b[2]) + Math.abs(a[1] - b[1]) > .12 ? 'Shown lighter in the app, so words stay readable' : '' } },
};
/* the strongest colours of the character, so the ground can match it. Comic has hardly any, so it asks the toy of the same character */
const pals = {};
async function palette() {
  const m = S().me, u = m.img || face({ ...m, s: 'toy' }).match(/src="([^"]+)"/)?.[1]; if (!u) return []; if (pals[u]) return pals[u];
  try {
    const i = new Image; i.src = u; await i.decode(); const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), bins = {}; c.width = c.height = 64; x.drawImage(i, 0, 0, 64, 64); const p = x.getImageData(0, 0, 64, 64).data;
    for (let k = 0; k < p.length; k += 4) { if (p[k + 3] < 200) continue; const [h, s, v] = toHsv('#' + two(p[k]) + two(p[k + 1]) + two(p[k + 2])); if (s < .28 || v < .25) continue; const b = bins[Math.round(h / 24) % 15] ??= [0, 0, 0, 0], w = s * v; b[0] += p[k] * w; b[1] += p[k + 1] * w; b[2] += p[k + 2] * w; b[3] += w }
    return pals[u] = Object.values(bins).filter(b => b[3] > 6).sort((a, b) => b[3] - a[3]).slice(0, 6).map(b => { const [h, s, v] = toHsv('#' + [0, 1, 2].map(n => two(b[n] / b[3])).join('')); return toHex([h, clamp(s * 1.1), Math.max(.62, v)]) });
  } catch { return [] }
}

/* ---------- the picker ---------- */
const box = document.createElement('div'); box.id = 'cpk'; box.popover = 'manual'; box.setAttribute('role', 'dialog');
let by = null, to = null, c = [0, 0, 0], was = '';
const dot = v => `<button type="button" data-v="${v}" style="--c:${v}" aria-label="${v}" title="${v}"></button>`;
function show() {
  const v = toHex(c), a = box.querySelector('.cpa'); box.style.setProperty('--v', v); box.style.setProperty('--h', c[0]); a.style.setProperty('--x', c[1] * 100 + '%'); a.style.setProperty('--y', (1 - c[2]) * 100 + '%'); a.setAttribute('aria-valuenow', Math.round(c[1] * 100)); a.setAttribute('aria-valuetext', `Strength ${Math.round(c[1] * 100)}%, brightness ${Math.round(c[2] * 100)}%`);
  const h = box.querySelector('.cph'), t = box.querySelector('.cpx input'); h.value = c[0]; if (document.activeElement != t) t.value = v.slice(1).toUpperCase(); box.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v == v)); const n = box.querySelector('.cpn'); if (n) n.textContent = FOR[to].note(v);
}
function set(n) { c = n; FOR[to].set(toHex(c)); show() }
/* grey has no hue of its own, so the slider keeps the one it had */
const take = v => { const n = toHsv(v); if (!n[1]) n[0] = c[0]; set(n) };
function open(b) {
  if (by == b) return shut(1); shut(); by = b; to = b.dataset.cp; const f = FOR[to], old = (S().ui.rec || []); was = f.get(); c = toHsv(was);
  box.setAttribute('aria-label', f.say); (b.closest('dialog') || document.body).append(box);
  box.innerHTML = `<div class="cpa" tabindex="0" role="slider" aria-label="Strength and brightness" aria-valuemin="0" aria-valuemax="100"><i></i></div><input class="cph" type="range" min="0" max="359.9" step="any" aria-label="Colour">
 <div class="cxr"><button type="button" class="cpw" data-v="${was}" style="--was:${was}" aria-label="Back to the colour before" title="Back to the colour before"><i></i><i></i></button><label class="cpx"><span>#</span><input maxlength="7" spellcheck="false" autocomplete="off" aria-label="Colour code"></label>${window.EyeDropper ? `<button type="button" class="cpe" data-eye aria-label="Pick a colour from the screen" title="Pick a colour from the screen"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M13 7l4 4M14.500 8.500L6 17l-2 3 3-2 8.500-8.500M12 6l6 6 1-2.500a3 3 0 0 0-4.500-4.500z"/></svg></button>` : ''}</div>
 ${f.note ? '<p class="cpn" aria-live="polite"></p>' : ''}<div class="cxs" hidden><span>From your picture</span><div></div></div>${old.length ? `<div class="cxs"><span>Used before</span><div>${old.map(dot).join('')}</div></div>` : ''}`;
  show(); box.showPopover(); place(); b.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => box.dataset.show = 1); box.querySelector('.cpa').focus({ preventScroll: true });
  palette().then(l => { if (by != b || !l.length) return; const e = box.querySelector('.cxs'); e.hidden = false; e.lastChild.innerHTML = l.map(dot).join(''); show(); place() });
}
/* beside its button where there is room, and at the bottom of a phone */
function place() {
  if (innerWidth < 600) return box.style.cssText += ';left:12px;right:12px;bottom:12px;top:auto;width:auto'; const b = by.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, side = b.right + 14 + w < innerWidth - 12;
  box.style.left = (side ? b.right + 14 : clamp(b.left + b.width / 2 - w / 2, 12, innerWidth - w - 12)) + 'px'; box.style.top = (side ? clamp(b.top + b.height / 2 - h / 2, 12, innerHeight - h - 12) : b.top - h - 10 > 12 ? b.top - h - 10 : Math.min(b.bottom + 10, innerHeight - h - 12)) + 'px';
}
function shut(focus) {
  if (!by) return; const b = by, v = toHex(c), k = to; by = null; delete box.dataset.show; box.hidePopover?.(); box.remove(); box.style.cssText = '';
  if (v != was) { S().ui.rec = [v, ...(S().ui.rec || []).filter(x => x != v)].slice(0, 6); save(); again() } b.setAttribute('aria-expanded', 'false');
  if (focus) (b.isConnected ? b : document.querySelector(`[data-cp="${k}"]`))?.focus({ preventScroll: true });
}
const drag = e => { const r = box.querySelector('.cpa').getBoundingClientRect(); set([c[0], clamp((e.clientX - r.left) / r.width), 1 - clamp((e.clientY - r.top) / r.height)]) };
box.addEventListener('pointerdown', e => { const a = e.target.closest('.cpa'); if (!a || e.button) return; a.setPointerCapture(e.pointerId); a.dataset.on = 1; drag(e) });
box.addEventListener('pointermove', e => { if (box.querySelector('.cpa')?.dataset.on) drag(e) });
for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, () => { const a = box.querySelector('.cpa'); if (a) delete a.dataset.on });
box.addEventListener('input', e => { e.stopPropagation(); if (e.target.matches('.cph')) return set([+e.target.value, c[1], c[2]]); const v = read(e.target.value); if (v) take(v) });
box.addEventListener('change', e => { e.stopPropagation(); if (e.target.matches('.cpx input')) e.target.value = toHex(c).slice(1).toUpperCase() });
box.addEventListener('click', async e => { e.stopPropagation(); const v = e.target.closest('[data-v]'); if (v) return take(v.dataset.v); if (e.target.closest('[data-eye]')) { const b = by; try { const r = await new EyeDropper().open(); if (by == b) take(r.sRGBHex) } catch { } } });
document.addEventListener('click', e => { const b = e.target.closest?.('[data-cp]'); if (b) { e.preventDefault(); open(b) } });
document.addEventListener('pointerdown', e => { if (by && !box.contains(e.target) && !e.target.closest?.('[data-cp]')) shut() }, true);
document.addEventListener('keydown', e => {
  if (!by) return; if (e.key == 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(1) } if (!box.contains(e.target)) return; e.stopPropagation();
  if (e.key == 'Enter' && !e.target.closest('button')) { e.preventDefault(); return shut(1) } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (d && e.target.matches('.cpa')) { e.preventDefault(); const n = e.shiftKey ? .1 : .02; set([c[0], clamp(c[1] + d[0] * n), clamp(c[2] + d[1] * n)]) }
}, true);
addEventListener('resize', () => shut()); $('#dlg').addEventListener('close', () => shut());
/* the round button that opens it, in a row of ready colours */
const any = (k, on, v) => `<button type="button" class="anyc" data-cp="${k}" data-on="${on}" aria-haspopup="dialog" aria-expanded="false" aria-label="Any colour" title="Any colour"${on ? ` style="--c:${esc(v)}"` : ''}><span>${ic('plus')}</span></button>`;
return { board, any, open, shut, toHsv, toHex, read };
};
