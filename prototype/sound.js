/* The sound of the year in games: music and effects, all made here while it plays. No file, nothing downloaded and no licence.
   One song, 100 beats a minute, sixteen bars that go round. It keeps its own time from the first page to the last: a page never starts it
   again, stops it or takes a part out. Pages only let the next part in, on a new bar (`MIX`), and what came in stays (`got`). Before a card
   opens the same song goes low and dark (`less`), and opens up with it, on the beat it was on (`drop`).
   It plays only while the show is open. Load before cards.js. app.js calls SOUND once. */
const SOUND = X => {
const BEAT = .6, S16 = BEAT / 4, hz = n => 440 * 2 ** ((n - 69) / 12), db = v => 10 ** (v / 20);
const Am = [45, [57, 60, 64, 67]], F = [41, [57, 60, 65, 69]], C = [48, [55, 60, 64, 67]], G = [43, [55, 59, 62, 67]], Em = [40, [55, 59, 64, 67]];
const CH = [Am, F, C, G, Am, F, C, G, F, G, Am, C, F, G, Em, G], LONG = CH.length * 16;
/* the tune, four bars in each line: [sixteenth, note, length in sixteenths] */
const TUNE = [
  [[0, 76, 3], [3, 79, 3], [6, 81, 4], [12, 79, 2], [14, 76, 2], [16, 77, 3], [19, 76, 3], [22, 72, 6], [30, 74, 2], [32, 76, 3], [35, 79, 3], [38, 84, 5], [44, 83, 2], [46, 79, 2], [48, 74, 3], [51, 79, 3], [54, 83, 6], [61, 79, 1], [62, 74, 2]],
  [[0, 76, 3], [3, 79, 3], [6, 81, 4], [12, 79, 2], [14, 76, 2], [16, 77, 3], [19, 76, 3], [22, 72, 6], [30, 74, 2], [32, 76, 3], [35, 79, 3], [38, 84, 3], [41, 86, 3], [44, 88, 4], [48, 86, 6], [54, 83, 4], [58, 79, 6]],
  [[0, 81, 6], [6, 79, 2], [8, 77, 4], [12, 76, 4], [16, 74, 6], [22, 76, 2], [24, 79, 8], [32, 76, 6], [38, 81, 2], [40, 84, 4], [44, 83, 4], [48, 79, 10], [60, 76, 4]],
  [[0, 81, 6], [6, 84, 2], [8, 86, 4], [12, 84, 4], [16, 83, 6], [22, 79, 2], [24, 83, 8], [32, 79, 6], [38, 83, 2], [40, 88, 6], [46, 86, 2], [48, 86, 8], [56, 83, 4], [60, 79, 4]],
];
/* what a page lets in and how loud, how open the sound is (`cut`, in hertz), and what steps back while it is there (`less`, a share of its loudness) */
const FULL = { pad: .75, arp: .8, bass: 1, hat: 1, kick: 1, snare: 1, tune: .85 };
const MIX = {
  open: { pad: .75, arp: .6, cut: 1500 }, hours: { pad: .75, arp: .7, bass: .9, hat: .6, cut: 4000 }, games: { pad: .75, arp: .8, bass: 1, hat: .9, kick: .9, cut: 7000 }, most: { pad: .75, arp: .8, bass: 1, hat: 1, kick: 1, snare: .9, cut: 9500 },
  genre: { ...FULL, cut: 12000 }, months: { ...FULL, cut: 14000 }, clock: { ...FULL, cut: 11000 }, done: { ...FULL, cut: 14000 },
  who: { ...FULL, cut: 5000, less: { tune: .7, snare: .7 } }, down: { ...FULL, cut: 1900, less: { kick: .7, snare: .5, hat: .8, tune: .7 } }, dark: { ...FULL, cut: 1100, less: { kick: .8, snare: .4, hat: .7, tune: .5 } }, hush: { ...FULL, cut: 650, less: { kick: .7, snare: .3, hat: .6, tune: .5 } },
  told: { ...FULL, cut: 16000 }, wild: { ...FULL, spark: 1, cut: 18000 }, card: { ...FULL, cut: 10000, less: { tune: .8, snare: .8, kick: .9 } },
};
const PART = { pad: -23, arp: -21, bass: -15, hat: -21, kick: -9, snare: -13, tune: -17, spark: -24 };
let c = null, out, mus, open, duck, sfx, room, part = {}, noise, timer = 0, at = 0, step = 0, where = 'open', dim = 0, held = null, got = {}, now = {};

/* ---------- the instruments ---------- */
const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g };
const filt = (type, f, to, q = .7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(f, 20000); b.Q.value = q; b.connect(to); return b };
const side = (p, to) => { if (!p) return to; const n = c.createStereoPanner(); n.pan.value = p; n.connect(to); return n };
/* up in `a` seconds and then away, so nothing ends with a click */
const env = (t, v, a, d, to) => { const g = gain(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d); return g };
const osc = (t, f, len, to, type = 'sine', f2) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); o.connect(to); o.start(t); o.stop(t + len + .05); return o };
const hiss = (t, len, to) => { const n = c.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(to); n.start(t, Math.random()); n.stop(t + len); return n };
const ping = (t, f, v, d, to, type = 'sine', f2) => osc(t, f, d * 5, env(t, v, .003, d, to), type, f2);
const puff = (t, lo, hi, v, d, to) => hiss(t, d * 6 + .02, filt('highpass', lo, filt('lowpass', hi, env(t, v, .001, d, to))));
const kick = (t, v, to) => { ping(t, 150, v, .12, to, 'sine', 43); puff(t, 900, 5000, v * .14, .005, to) };
/* the lower room for the big moments: enough above 100 Hz to be heard from a laptop */
const thud = (t, v, to = sfx, f = 90) => { ping(t, f * 2.2, v * .8, .22, to, 'triangle', f * .55); puff(t, 120, 900, v * .6, .07, to) };
const clack = (t, f, v, p = 0) => { const to = side(p, sfx); puff(t, f, f * 5, v, .016, to); ping(t, f * .5, v * .7, .04, to, 'sine', f * .38); puff(t + .028, f * 2, f * 7, v * .4, .008, to) };
const tick = (t, f, v, p = 0) => { const to = side(p, sfx); puff(t, f * .6, f * 2.4, v, .008, to); ping(t, f, v * .5, .012, to) };
const pop = (t, f, v, p = 0) => ping(t, f * 1.6, v, .04, side(p, sfx), 'sine', f * .7);
const bell = (t, f, v, d = .4, p = 0, wet = .5) => { const to = side(p, sfx); ping(t, f, v, d, to); ping(t, f * 2, v * .3, d * .6, to); ping(t, f * 3.01, v * .12, d * .35, to); if (wet) ping(t, f, v * wet, d, room) };
/* wind that rises to `hi` and falls. `peak` is where, from 0 to 1 */
const whoosh = (t, len, lo, hi, v, peak = .6, p0 = 0, p1 = 0) => { const n = c.createStereoPanner(), g = gain(0, n), b = filt('bandpass', lo, g, 1.1), m = t + len * peak; n.connect(sfx); n.pan.setValueAtTime(p0, t); n.pan.linearRampToValueAtTime(p1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, m); g.gain.exponentialRampToValueAtTime(.0001, t + len); b.frequency.setValueAtTime(lo, t); b.frequency.exponentialRampToValueAtTime(hi, m); b.frequency.exponentialRampToValueAtTime(lo * 1.6, t + len); hiss(t, len, b) };
const riser = (t, len, v, f = 110) => { const g = gain(0, sfx); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * .97); g.gain.linearRampToValueAtTime(0, t + len); const b = filt('lowpass', 500, g); b.frequency.setValueAtTime(400, t); b.frequency.exponentialRampToValueAtTime(7000, t + len); osc(t, f, len, b, 'sawtooth', f * 4); osc(t, f * 1.5, len, b, 'triangle', f * 6); hiss(t, len, filt('highpass', 900, gain(.5, b))) };

/* ---------- the band ---------- */
function build() {
  c = new (window.AudioContext || window.webkitAudioContext)(); out = c.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.attack.value = .004; out.release.value = .18; const top = c.createDynamicsCompressor(); top.threshold.value = -5; top.knee.value = 0; top.ratio.value = 20; top.attack.value = .001; top.release.value = .08; top.connect(gain(.8, c.destination)); const all = gain(.9, top); out.connect(all); /* the second one only holds the loudest moment under the limit */ out.all = all;
  noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  /* a room of two seconds, so the bells do not stop dead */
  const ir = c.createBuffer(2, c.sampleRate * 2, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < d.length; i++) { y += .45 * (Math.random() * 2 - 1 - y); d[i] = y * Math.exp(-i / c.sampleRate / .42) } }
  const v = c.createConvolver(); v.buffer = ir; v.connect(gain(.55, out)); room = gain(1, v);
  sfx = gain(.95, out); mus = gain(.8, out); open = filt('lowpass', 900, mus, .5); duck = gain(1, open); const wet = gain(.22, room); open.connect(wet);
  for (const k in PART) part[k] = gain(0, /^(pad|arp|bass|tune)$/.test(k) ? duck : open);
}
function play(t, s) {
  const bar = s >> 4, i = s & 15, [root, ch] = CH[bar], on = k => now[k] > 0, v = k => db(PART[k]);
  if (!i && on('pad')) for (const [k, n] of ch.entries()) for (const cents of [-6, 7]) { const g = gain(0, part.pad); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v('pad'), t + .22); g.gain.setValueAtTime(v('pad'), t + 2.2); g.gain.linearRampToValueAtTime(0, t + 2.7); const o = osc(t, hz(n), 2.7, filt('lowpass', 1500, side((k - 1.5) / 3 * Math.sign(cents), g)), 'sawtooth'); o.detune.value = cents }
  if (on('bass') && [0, 3, 6, 10, 12].includes(i)) { const n = root - 12 + (i == 10 ? 12 : 0), g = env(t, v('bass'), .006, .16, part.bass); osc(t, hz(n), .8, g); osc(t, hz(n + 12), .8, filt('lowpass', 700, gain(.35, g)), 'sawtooth') }
  if (on('kick') && (i == 0 || i == 6 || i == 10 || bar % 4 == 3 && i == 14)) { kick(t, v('kick'), part.kick); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(.45, t); duck.gain.linearRampToValueAtTime(1, t + .26) }
  if (on('snare') && (i == 4 || i == 12)) { puff(t, 900, 8000, v('snare'), .06, part.snare); ping(t, 210, v('snare') * .6, .05, part.snare, 'sine', 160) }
  if (on('hat') && i % 2 == 0) puff(t + (i % 4 ? .012 : 0), 7000, 18000, v('hat') * (i % 4 ? 1.35 : .85), .016, part.hat);
  if (on('arp')) { const n = ch[[0, 2, 1, 3, 2, 3, 1, 2][i % 8]] + 12 * (1 + (i % 8 == 5)); ping(t, hz(n), v('arp'), .07, side(i % 2 ? .35 : -.35, part.arp), 'triangle') }
  if (on('spark') && i % 3 == 0) ping(t, hz(ch[(i / 3 + bar) % 4] + 24), v('spark'), .22, side(Math.sin(s) * .8, part.spark));
  if (on('tune')) for (const [a, n, len] of TUNE[bar >> 2]) if (a == s % 64) { const g = env(t, v('tune'), .008, len * S16 * .42, part.tune), f = filt('lowpass', 3200, g); osc(t, hz(n), len * S16 * 2.4, f, 'square').detune.value = -4; osc(t, hz(n), len * S16 * 2.4, f, 'sawtooth').detune.value = 5 }
}
/* half a second is always written ahead, so a page that is busy drawing leaves no hole. After a longer wait the song goes on where it would have been */
const pump = () => { if (!c || c.state != 'running') return; if (at < c.currentTime) { const n = Math.ceil((c.currentTime + .03 - at) / S16); at += n * S16; step = (step + n) % LONG } while (at < c.currentTime + .5) { play(at, step); at += S16; step = (step + 1) % LONG } };
/* what is heard on this page, from the time `t`. A new part waits for the bar that starts at `bar` */
function aim(t, bar, k = .35) {
  const M = MIX[where] || {}; for (const p in part) { const was = now[p] || 0; if (p != 'spark') got[p] = Math.max(got[p] || 0, M[p] || 0); now[p] = (p == 'spark' ? M[p] || 0 : got[p]) * (M.less?.[p] ?? 1); if (now[p] == was) continue; const g = part[p].gain; g.cancelScheduledValues(t); if (was) g.setTargetAtTime(now[p], t, k); else g.setTargetAtTime(now[p], bar, .02) }
  open.frequency.cancelScheduledValues(t); open.frequency.setTargetAtTime(dim ? 420 : M.cut || 1500, t, k);
}
const mix = quick => { if (!c) return; const t = c.currentTime; aim(t, Math.max(t, at + (16 - step % 16) % 16 * S16), quick); mus.gain.setTargetAtTime(dim ? .4 : .8, t, .12) };

/* ---------- what the show asks for ---------- */
const on = () => !X.S.ui.mute, live = () => c && c.state != 'closed' && on() && timer;
const A5 = [69, 72, 76, 79, 81, 84, 88, 91];
const FX = {
  /* the two halves of the logo close, and the next colour opens */
  page(t) { whoosh(t, .42, 250, 3200, .2, .9, -.9, -.1); whoosh(t, .42, 300, 3800, .2, .9, .9, .1); clack(t + .34, 820, .28, -.35); clack(t + .37, 1040, .3, .35); thud(t + .37, .14); whoosh(t + .36, .6, 300, 4200, .12, .3) },
  tick(t, n = 0) { tick(t, 1500 * 1.03 ** n, .16) }, press(t) { pop(t, 420, .22); tick(t, 1900, .1) },
  lock(t) { clack(t, 700, .34); thud(t, .28, sfx, 110) },
  /* a number that rolls up and slows down on its last figure */
  roll(t, len = 1.3) { for (let i = 0; i < 26; i++) { const p = i / 26; tick(t + len * (1 - (1 - p) ** .42) * .9, 1300 * 1.022 ** i, .05 + p * .08, Math.sin(i) * .3) } bell(t + len * .9, hz(81), .13, .5) },
  tile(t, i = 0) { const p = i % 6 / 3 - .8; clack(t, 900 * 1.03 ** (i % 18), .13, p); pop(t + .05, 440 * 1.05 ** (i % 12), .07, p) },
  right(t) { [76, 81, 88].forEach((n, i) => bell(t + i * .09, hz(n), .17, .45, i / 4 - .2)) }, wrong(t) { [72, 67].forEach((n, i) => bell(t + i * .13, hz(n), .13, .3)) },
  bar(t, i = 0) { pop(t, 300 * 1.07 ** i, .1, (i - 5) / 8); tick(t, 1500 * 1.04 ** i, .06, (i - 5) / 8) },
  deal(t, i = 0) { whoosh(t, .24, 700, 3600, .1, .4, .5, -.2); clack(t + .2, 620, .24); bell(t + .24, hz(A5[i % 8]), .12, .4) },
  /* one more player goes dark, a step lower each time */
  light(t, i = 0) { thud(t, .42, sfx, 100 - i * 9); clack(t, 520 - i * 40, .22, i % 2 ? .5 : -.5); bell(t, hz(69 - i * 2), .06, .5) },
  found(t, w) { whoosh(t, .5, 400, 5000, .12, .3); (w ? [72, 76, 79, 84, 88] : [72, 76, 79, 84]).forEach((n, i) => bell(t + i * .05, hz(n), .14, .9, i / 5 - .4, .8)) },
  /* paper: many small cracks along the pull, and the card that slides out of it */
  rip(t, len = .3, k = 0) { whoosh(t, len + .08, 1800, 5200 + k * 1500, .2, .5, k - .8, k - .3); for (let i = 0; i < 26; i++) puff(t + len * (i / 26) + Math.random() * .012, 1400 + Math.random() * 2200, 9000, .1 + Math.random() * .16, .006, side(k * 1.4 - .9 + i / 50, sfx)) },
  slide(t) { whoosh(t, .5, 500, 1700, .1, .4); whoosh(t + .78, .8, 500, 2600, .16, .7); riser(t + .3, 1.2, .1, 110) },
  /* the card shakes harder and harder */
  shake(t, len, w) { riser(t, len, w ? .3 : .22, w ? 82 : 110); const n = w ? 14 : 8; for (let i = 0; i < n; i++) clack(t + len * (i + 1) / (n + 1), 480 + i * 30, .06 + i * .022, i % 2 ? .4 : -.4) },
  /* and opens: a hit, the light, and a chord that goes up */
  burst(t, w) {
    thud(t, .6, sfx, 70); ping(t, 64, .4, .5, sfx, 'sine', 36); puff(t, 900, 12000, .4, .07, sfx); puff(t, 2500, 9000, .3, .1, room); whoosh(t, w ? 1.5 : .9, 500, 7000, .2, .12);
    const l = w ? [72, 76, 79, 84, 88, 91, 96, 100, 103, 108] : [72, 76, 79, 84, 88, 91]; l.forEach((n, i) => bell(t + .04 + i * (w ? .075 : .045), hz(n), .13, w ? 1 : .7, Math.sin(i * 2) * .7, .8));
    if (w) for (let i = 0; i < 30; i++) ping(t + .25 + i * .05 + Math.random() * .03, hz([93, 96, 100, 103, 105][i * 7 % 5] + (i % 3 ? 0 : 12)), .035, .1, side(Math.sin(i * 5) * .9, sfx));
  },
  kept(t) { bell(t, hz(88), .1, .3); bell(t + .08, hz(93), .1, .4) },
  /* the card leaves its page, turns in the air and lands on the table */
  lift(t) { pop(t, 330, .16); whoosh(t, 1.15, 260, 3400, .18, .62, -.6, -.1); whoosh(t + .12, .5, 300, 2600, .1, .5) }, half(t) { clack(t, 1300, .16) }, land(t) { thud(t, .5, sfx, 84); clack(t, 640, .3); bell(t + .05, hz(81), .1, .6); bell(t + .1, hz(88), .08, .6) },
  save(t) { clack(t, 1500, .22); clack(t + .09, 1100, .22); bell(t + .16, hz(84), .1, .3) },
};
const wake = () => { if (!live()) return; if (document.hidden) c.suspend(); else c.resume() };
return {
  on, fx(k, ...a) { if (live() && c.state == 'running') try { FX[k]?.(c.currentTime + .012, ...a) } catch { } },
  /* the show opens, after a press of the owner */
  start(k, on1) {
    clearTimeout(held); where = k; dim = 0; if (!on() || !(window.AudioContext || window.webkitAudioContext)) return; try { if (!c) build() } catch { return c = null }
    c.resume(); const t = c.currentTime; out.all.gain.cancelScheduledValues(t); out.all.gain.setTargetAtTime(.9, t, .12); if (!timer) { if (!on1) { step = 0; got = {}; now = {}; for (const p in part) { part[p].gain.cancelScheduledValues(0); part[p].gain.value = 0 } } at = on1 ? Math.max(at, t + .08) : t + .08; timer = setInterval(pump, 50); document.addEventListener('visibilitychange', wake) } mix();
  },
  /* and closes: the sound goes out in half a second, and then the engine rests */
  stop() { if (!c || !timer) return; const t = c.currentTime; out.all.gain.cancelScheduledValues(t); out.all.gain.setTargetAtTime(0, t, .1); document.removeEventListener('visibilitychange', wake); clearInterval(timer); timer = 0; clearTimeout(held); held = setTimeout(() => timer || c.suspend(), 600) },
  scene(k, quick) { if (where == k) return; where = k; mix(quick) },
  /* the card opens: the song opens up at once and goes on from the note it was on */
  drop(k) { where = k; if (live()) mix(.015) },
  /* while the logo is held: the sound opens with it */
  pull(v) { if (live()) open.frequency.setTargetAtTime(dim ? 420 : (MIX[where].cut || 900) + v * v * 5000, c.currentTime, .03) },
  rest(v) { if (dim == v) return; dim = v; mix() },
  mute(v, k) { X.S.ui.mute = v ? 1 : 0; X.save(); if (v) this.stop(); else this.start(k || where, 1) },
  FX, PARTS: PART, MIX,
  /* for a test: the same sound into a buffer, without a speaker */
  async tape(sec, plan) {
    const was = [c, out, mus, open, duck, sfx, room, part, noise, where, got, now], C = window.AudioContext, O = new OfflineAudioContext(2, sec * 44100, 44100); part = {}; got = {}; now = {};
    try { window.AudioContext = function () { return O }; build(); let s = 0, z = 0; const ev = plan.filter(p => p[1] != 'fx').sort((a, b) => a[0] - b[0]); for (let t = .05; t < sec - .1; t += S16) { while (ev[z] && ev[z][0] <= t) { const [T, how, k] = ev[z++]; where = k; aim(T, t + (16 - s % 16) % 16 * S16, how == 'drop' ? .015 : how == 'hush' ? .05 : undefined) } play(t, s); s = (s + 1) % LONG } for (const [T, how, k, ...a] of plan) if (how == 'fx') FX[k](T, ...a); return await O.startRendering() } finally { window.AudioContext = C;[c, out, mus, open, duck, sfx, room, part, noise, where, got, now] = was }
  },
};
};
