/* The room TV mode opens in: the disc of the game played last goes into the console, the old TV comes on, and the owner goes in through its glass.
   The pictures are made by room-source and are 480 by 270 dots. What the TV lights comes apart from them, so it takes the app's colour. ROOM says where things stand, in those dots.
   Load before tv.js. `all` is what TV mode shows: it stands behind the glass from the start, small, and grows with it. */
const ROOM = X => {
const W = 480, H = 270, GL = [180.3, 55.1, 297.1, 142.2], SEAT = [237.5, 222, 23.7, 9.9], LID = [210, 167, 95, 67], N = 7, NIGHT = [82, 92], LEAN = .55;
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), part = (t, a, b) => cl((t - a) / (b - a)), io = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, out = t => 1 - (1 - t) ** 3;
const load = u => new Promise(ok => { const i = new Image; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; setTimeout(() => ok(null), 1500) });
const flat = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d') };
let art = null, run = 0;
const ready = () => art ??= Promise.all(['room', 'light', 'lid'].map(n => load(`room/${n}.webp`))).then(a => a.every(Boolean) ? a : (art = null));

/* the disc: the game's cover on it, a hole, and light that turns with it */
function disc(img, hot, logo) {
  const x = flat(128, 128); x.save(); x.beginPath(); x.arc(64, 64, 63, 0, 7); x.clip(); x.fillStyle = hot; x.fillRect(0, 0, 128, 128);
  if (img) { const s = Math.min(img.naturalWidth, img.naturalHeight), y = Math.max(0, (img.naturalHeight - s) * .3); x.drawImage(img, (img.naturalWidth - s) / 2, y, s, s, 0, 0, 128, 128) } else { x.fillStyle = '#101213'; x.save(); x.translate(14, 14); logo.forEach(d => x.fill(new Path2D(d))); x.restore() }
  x.restore(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(64, 64, 61.5, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(64, 64, 19, 0, 7); x.fill(); x.fillStyle = '#16181a'; x.beginPath(); x.arc(64, 64, 9, 0, 7); x.fill(); return x.canvas;
}
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/* way: 'full' puts the disc in, a little quicker (pace) once it was seen, 'out' goes back to the room. Resolves at the end, or at once when a press skips it */
async function play(box, all, { way, cover, logo, snd, pace = 1 }) {
  const me = ++run, a = await ready(); if (!a || me != run || !box.isConnected) return; const img = cover && way == 'full' ? await load(cover) : null; if (me != run || !box.isConnected) return;
  const [room0, light, lid0] = a, hot = getComputedStyle(document.body).getPropertyValue('--hot').trim() || '#c6ff00', x = flat(W, H), c = x.canvas, wrap = document.createElement('div'); wrap.className = 'tv-room'; wrap.append(c); box.append(wrap); x.imageSmoothingEnabled = false;
  const tint = i => { const t = flat(i.naturalWidth, i.naturalHeight); t.drawImage(i, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = hot; t.fillRect(0, 0, W * 2, H); return t.canvas }, glowRoom = tint(light), [lx, ly, lw, lh] = LID;
  /* The furniture leans to the app's colour too. The night behind the window (NIGHT) and the disc keep their own */
  const lean = (i, night) => { const t = flat(i.naturalWidth, i.naturalHeight), w = i.naturalWidth, h = i.naturalHeight; t.drawImage(i, 0, 0); t.save(); t.beginPath(); t.rect(0, 0, w, h); if (night) t.rect(0, 0, ...NIGHT); t.clip('evenodd'); t.globalCompositeOperation = 'color'; t.globalAlpha = LEAN; t.fillStyle = hot; t.fillRect(0, 0, w, h); t.restore(); t.globalCompositeOperation = 'destination-in'; t.drawImage(i, 0, 0); return t.canvas }, room = lean(room0, 1), lid = lean(lid0);
  const cut = flat(lw * N, lh); cut.drawImage(lid0, 0, -lh); cut.globalCompositeOperation = 'source-in'; cut.fillStyle = hot; cut.fillRect(0, 0, lw * N, lh); const cd = way == 'full' ? disc(img, hot, logo) : null;
  const T = way == 'full' ? { in: .45, drop: [.35, 1.15], open: [.95, 1.45], seat: [1.5, 2.1], shut: [2.12, 2.5], on: 2.72, clear: [3, 3.5], go: [3.35, 4.6] } : { in: 0, on: -9, clear: [-9, -8], go: [0, .8], off: .82, end: 1.25 }, end = T.end || T.go[1];
  const heard = new Set, say = (k, at, t) => { if (t >= at && !heard.has(k)) { heard.add(k); snd(k) } };
  const place = z => {
    const vw = innerWidth, vh = innerHeight, b = Math.max(vw / W, vh / H), left = (vw - W * b) / 2, top = (vh - H * b) / 2, gw = (GL[2] - GL[0]) * b, gh = (GL[3] - GL[1]) * b, gx = left + (GL[0] + GL[2]) / 2 * b, gy = top + (GL[1] + GL[3]) / 2 * b;
    c.style.cssText = `left:${left}px;top:${top}px;width:${W * b}px;height:${H * b}px`; const K = Math.max(vw / gw, vh / gh) * 1.08, k = K ** z, s0 = Math.max(gw / vw, gh / vh) * 1.03, q = z >= 1 ? 1 : Math.min(1, s0 * k), m = (q - s0) / (1 - s0), px = gx + (vw / 2 - gx) * m, py = gy + (vh / 2 - gy) * m;
    wrap.style.transform = `translate(${px - gx * k}px,${py - gy * k}px) scale(${k})`; all.style.transform = z >= 1 ? '' : `translate(${px - vw / 2 * q}px,${py - vh / 2 * q}px) scale(${q})`;
  };
  const draw = t => {
    const lit = T.off ? 1 - part(t, T.off, T.off + .18) : t < T.on ? 0 : t < T.on + .3 ? [.5, .15, .8, .35, 1][Math.floor((t - T.on) / .06)] ?? 1 : .94 + Math.sin(t * 23) * .03;
    const k = way != 'full' ? 0 : t < 2.11 ? io(part(t, ...T.open)) : 1 - io(part(t, ...T.shut)), f = Math.round(k * (N - 1)); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
    /* the glass: off, a line that opens, snow, and then the dots go one by one and what is behind shows */
    const [x0, y0, x1, y1] = GL.map(Math.round), gone = T.off ? 1 - part(t, T.off, T.off + .1) : part(t, ...T.clear), on = part(t, T.on, T.on + .22);
    if (gone < 1) for (let y = y0 - 2; y < y1 + 3; y += 2) for (let i = x0 - 2; i < x1 + 3; i += 2) { if (BAY[(y >> 1) % 4 * 4 + (i >> 1) % 4] / 16 < gone) continue; const v = T.off || !on ? 0 : Math.abs(y - (y0 + y1) / 2) > on ** 3 * 50 ? 0 : on < .9 ? 235 : 40 + Math.random() * 130 | 0; x.fillStyle = v ? `rgb(${v},${v},${v})` : '#0a0c0d'; x.fillRect(i, y, 2, 2) }
    if (T.off && gone < 1) { const w = (x1 - x0) * (1 - part(t, T.off + .06, T.off + .3)) / 2; if (w > 1) { x.fillStyle = '#fff'; x.fillRect((x0 + x1) / 2 - w, (y0 + y1) / 2 - 1, w * 2, 2) } }
    const z = T.off ? 1 - io(part(t, ...T.go)) : io(part(t, ...T.go)); x.fillStyle = `rgba(0,0,0,${.26 * (1 - z)})`; for (let y = y0; y < y1; y += 2) x.fillRect(x0 - 2, y, x1 - x0 + 4, 1);
    x.drawImage(room, 0, 0); if (f) x.drawImage(lid, f * lw, 0, lw, lh, lx, ly, lw, lh);
    let held = null; if (cd && t > T.drop[0] && !(t > T.shut[0] && f == 0)) {
      const d = out(part(t, ...T.drop)), s = io(part(t, ...T.seat)), r = 54 + (SEAT[2] - 54) * s, ry = r * (1 - s) + SEAT[3] / SEAT[2] * r * s, cx = 240 + (SEAT[0] - 240) * s, cy = -70 + 170 * d + (SEAT[1] - 100) * s - Math.sin(s * Math.PI) * 14, face = Math.cos((1 - d) * 5);
      const e = flat(128, 128); e.translate(64, 64); e.rotate(t * 1.6 + s * 5); e.drawImage(cd, -64, -64); e.rotate(-t * 2.6); e.globalCompositeOperation = 'source-atop'; for (const w of [0, Math.PI]) { e.beginPath(); e.moveTo(0, 0); e.arc(0, 0, 64, w, w + .5); e.fillStyle = 'rgba(255,255,255,.28)'; e.fill() }
      const go = () => { const rx = Math.max(1, Math.abs(face) * r); x.drawImage(e.canvas, Math.round(cx - rx), Math.round(cy - ry), Math.round(rx * 2), Math.round(ry * 2)) }; if (s < 1) held = go; else go();
    }
    if (f) x.drawImage(lid, f * lw, lh * 2, lw, lh, lx, ly, lw, lh);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = lit * .74; x.save(); x.beginPath(); x.rect(0, 0, W, H); if (f) x.rect(lx, ly, lw, lh); x.clip('evenodd'); x.drawImage(glowRoom, 0, 0); x.restore(); if (f) x.drawImage(cut.canvas, f * lw, 0, lw, lh, lx, ly, lw, lh);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; held?.(); place(z); wrap.style.opacity = T.off ? 1 : part(t, 0, T.in);
  };
  if (way != 'out') all.style.visibility = 'hidden';
  await new Promise(done => {
    let t0 = 0; const stop = () => { play.skip = null; done() }; play.skip = stop;
    const step = now => { if (me != run || !box.isConnected || !play.skip) return done(); t0 ||= now; const t = (now - t0) / 1000 * pace; if (cd) { say('drop', T.drop[0], t); say('lid', T.open[0], t); say('seat', T.seat[1] - .05, t); say('click', T.shut[1] - .03, t) } if (!T.off) say('tv', T.on, t); else say('off', T.off, t); if (t >= T.clear[0]) all.style.visibility = ''; draw(Math.min(t, end)); if (t >= end) return stop(); requestAnimationFrame(step) };
    requestAnimationFrame(step);
  });
  if (T.off) return; all.style.visibility = all.style.transform = ''; const o = wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); o.finished.then(() => wrap.remove(), () => wrap.remove());
}
return { ready, play, skip: () => play.skip?.() };
};
