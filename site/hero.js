/* The first screen: games as cartridges, in a stream that never stops. The two halves of the logo hold each cover.
   The page opens on the logo, which fills while the parts load (.gate). Its halves part, and the stream flies in and settles into its loop.
   The wave is drawn in 3D. Where that is not possible or too slow, the same cartridges move as flat pictures (make/flat.js).
   With reduced motion img/wave.webp stands in, which is this same scene as a picture (make/wave.js). */
const $ = s => document.querySelector(s), test = window.HERO_TEST, hero = $('.hero'), say = $('.say'), wave = $('.wave'), tag = $('.tag'), play = $('.play'), calm = matchMedia('(prefers-reduced-motion:reduce)');
/* the games, in the order they stand in the wave, and what the sample library says about each: its name, where it is from, hours */
const FACTS = { eldenring: ['Elden Ring', 'Steam', 112], cyberpunk: ['Cyberpunk 2077', 'GOG', 57], silksong: ['Hollow Knight: Silksong', 'Steam', 41], minecraft: ['Minecraft', 'Xbox', 73], hades2: ['Hades II', 'Steam', 26], takestwo: ['It Takes Two', 'EA app', 13], sekiro: ['Sekiro', 'Steam', 34], stardew: ['Stardew Valley', 'Steam', 64], phantomblade: ['Phantom Blade Zero', 'Steam', 14], celeste: ['Celeste', 'Epic Games', 12], witcher3: ['The Witcher 3', 'GOG', 0], rdr2: ['Red Dead Redemption 2', 'Steam', 48], factorio: ['Factorio', 'Local folder', 38], tlou: ['The Last of Us Part I', 'Epic Games', 16] };
const GAMES = Object.keys(FACTS), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;

/* ---- the wave ---- */
/* front is the place in the stream that stands in front, push what the buttons still have to move it, pace how much of its speed it has, off how far the whole stream still is from its place, first the place in line of the cartridge that leads it in */
const SPEED = .82, SWELL = .6, FAR = 8.6, ENTER = 3000;
let layer, size, front = 0, push = 0, pace = 1, hold = false, over = false, rest = false, off = 0, enter = 1, first = -Infinity;
const N = GAMES.length, go = d => { push += d };
/* on a pause, and while the pointer is on the buttons, the nearest game comes to a stop in front */
const move = dt => { const stop = hold || over; if (stop != rest) { rest = stop; if (stop) push = Math.round(front + push + .12) - front } pace += ((stop ? 0 : 1) - pace) * (1 - Math.exp(-dt * 6)); if (stop && pace < .02) pace = 0; const flow = dt * SPEED * pace * (1 - SWELL * Math.cos(front * 2 * Math.PI)), d = push * (1 - Math.exp(-dt * 6)); front += flow + d; push -= d + (stop ? flow : 0) };
play?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(+b.dataset.go); else { hold = !hold; b.setAttribute('aria-label', hold ? 'Play the games' : 'Pause the games'); b.classList.toggle('on', hold) } });
play?.addEventListener('pointerenter', () => over = true); play?.addEventListener('pointerleave', () => over = false);

/* where a cartridge stands, by how many places it is from the front: how far across and down the screen its middle is, how near,
   how much it leans back, turns and rolls. The stream comes in at the lower right, turns over as it climbs, and leaves at the upper left.
   A cartridge is W wide and D deep, its label H high and LY above the middle; the eye is EYE away and sees FOV degrees */
const PATH = [[-3, -.17, .02, 2.6, 22, -74, -40], [-2, .08, .19, 1.9, 16, -60, -27], [-1, .285, .255, 1.1, 8, -45, -11], [0, .5, .305, .5, -4, -32, 7], [1, .67, .505, -.9, -9, -30, 23], [2, .8, .665, -2.1, -4, -36, 27], [3, .91, .785, -3.3, 2, -42, 18], [4, 1.01, .875, -4.5, 6, -48, 8], [5, 1.13, .96, -5.8, 8, -52, 0]];
const W = 2, H = 3, D = .42, LY = .31, EYE = 11, FOV = 38, RAD = Math.PI / 180;
let vw = 1, vh = 1, unit = 1, rock = [0, 0], aim = [0, 0], named = '', K = 1, low = 0, fit = 1;
/* a smooth line through the places */
const key = t => { const i = clamp(Math.floor(t) + 3, 0, PATH.length - 2), f = clamp(t - PATH[i][0], -.6, 1.6), [a, b, c, d] = [-1, 0, 1, 2].map(k => PATH[clamp(i + k, 0, PATH.length - 1)]); return b.map((_, j) => b[j] + f * ((c[j] - a[j]) / 2 + f * (a[j] - 2.5 * b[j] + 2 * c[j] - d[j] / 2 + f * (1.5 * (b[j] - c[j]) + (d[j] - a[j]) / 2)))).slice(1) };
size = () => {
  const b = wave.getBoundingClientRect(); vw = b.width; vh = b.height; unit = 2 * EYE * Math.tan(FOV / 2 * RAD) / vh;
  low = innerWidth > 900 ? 0 : .07; fit = low ? 1 : clamp((say.getBoundingClientRect().top - b.top) / vh / .53, .7, 1); K = Math.min(.39 * vh, .44 * vw) * fit * unit / 3.62; layer?.size(); // it keeps clear of the words: smaller over them in a low window, lower in a box of its own under them
};
/* where a point on the face of a cartridge is on the screen */
const spot = (p, z, X, Y) => { const [ca, sa, cb, sb, cc, sc] = [p[3], p[4], p[5]].flatMap(v => [Math.cos(v), Math.sin(v)]), x = (X * cc - Y * sc) * z, y = (X * sc + Y * cc) * z, w = y * sa, f = EYE / (EYE - p[2] - w * cb + x * sb) / unit; return [vw / 2 + (p[0] + x * cb + w * sb) * f, vh / 2 - (p[1] + y * ca) * f] };
/* the front one leads, and each one further away follows a little later, so a step runs through the stream as a wave. The way in is not part of it: at that speed the ones ahead would be pushed into each other */
const trail = Array(8).fill(0), follow = dt => { trail[0] = front; for (let i = 1; i < 8; i++) trail[i] += (trail[i - 1] - trail[i]) * (1 - Math.exp(-dt * 26)) };
const pose = [0, 0, 0, 0, 0, 0];
function draw(s) {
  let lead, close = 0; const calmer = Math.min(1, s), here = front - off;
  for (let c = 0; c < N; c++) {
    let k = c + Math.ceil((here - 5 - c) / N) * N; if (k < first) k += N; // its place in line: nobody stands before the leader, and only one that has left on the left goes to the end of the line
    let t = k - here; const far = Math.min(6.99, Math.abs(t)), i = Math.floor(far); t += front - mix(trail[i], trail[i + 1], far - i);
    const near = clamp(1 - Math.abs(t)), [x, y, z, a, b, r] = key(t), on = t > -3.4 && t < 5.4, w = s * .8 - t * .75;
    pose[2] = z * K; const f = (EYE - pose[2]) / EYE * unit; pose[0] = (x - .5) * vw * f; pose[1] = (.5 - y * fit - low) * vh * f + Math.sin(w) * .075 * K * calmer;
    pose[3] = (a + Math.sin(w + 1) * 1.6 * calmer) * RAD; pose[4] = (b + Math.sin(w + 2) * 2.2 * calmer) * RAD; pose[5] = (r + Math.sin(w + .6) * 1.5 * calmer) * RAD;
    layer.put(c, pose, on ? K : 1e-4, near, t); if (near > .5) { lead = GAMES[c]; close = near; const [X, Y] = spot(pose, K, 1.2, 1.25); tag.style.translate = `${X}px ${Y}px` }
  }
  rock[0] += (aim[0] - rock[0]) * .06; rock[1] += (aim[1] - rock[1]) * .06; layer.show(rock[1] * .04, rock[0] * .06);
  if (!lead) tag.classList.remove('on'); else { const f = FACTS[lead]; if (named != lead) { named = lead; tag.innerHTML = `<b>${f[0]}</b><span>${f[1]}, ${f[2] ? f[2] + ' h' : 'not started'}</span>` } tag.classList.toggle('on', close > .66 && off < .05) }
}
addEventListener('pointermove', e => { if (e.pointerType == 'mouse') aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1] }, { passive: true });
new ResizeObserver(() => { if (layer) { size(); draw(1) } }).observe(wave);
/* the gate: the logo fills with what has really loaded, then opens. It stays long enough to be seen: MIN from the moment the page is up, because a page inside another one is often shown only then. It never holds the page longer than WAIT */
const root = document.documentElement, gate = $('.gate'), fill = $('.gate .f'), num = $('.gate b'), MIN = 1500, WAIT = 4200, shut = () => root.classList.contains('load'); let ready = 0, filled = 0, held = 0, up = 0;
const load = dt => { held += dt * 1e3; if (document.readyState == 'complete' || held > 1500) up += dt * 1e3; const most = up ? Math.min(ready, .3 + up / MIN * .8) : Math.min(ready, .3); filled = Math.min(1, filled + Math.min(dt * 1.5, (Math.max(most, filled) - filled) * (1 - Math.exp(-dt * 9)) + (most == 1 ? dt * .25 : 0))); fill.style.clipPath = `inset(${(100 - filled * 100).toFixed(1)}% -100% -100%)`; num.textContent = Math.round(filled * 100); if (filled == 1 && up > MIN || held > WAIT) root.classList.remove('load') };
/* put a way of drawing on the page, in place of the picture or of the one before it */
function use(next) { const old = layer; layer = next; ready = 1; size(); layer.warm?.(); draw(0); /* once unseen, so nothing is prepared while it flies */ if (!old && !test) { front = -1.7; off = FAR; enter = 0; first = Math.ceil(front - off + 5.4); trail.fill(front); draw(0) } wave.append(next.el); play.hidden = false; count = -60; spent = 0; requestAnimationFrame(() => { wave.classList.add('live'); if (old) { old.el.classList.add('out'); setTimeout(old.stop, 500) } }) }

/* ---- drawn flat: every part of a cartridge is a picture, and a stack of its outline makes it thick. For a computer without 3D ---- */
async function flat() {
  const el = document.createElement('canvas'), x = el.getContext('2d'), at = []; el.setAttribute('aria-hidden', 'true'); let level = 0, r = 1;
  const load = async u => { const i = new Image; i.src = u; await i.decode(); return i };
  const [body, hook, lime, rim, side] = await Promise.all(['body', 'hook', 'lime', 'rim', 'side'].map(n => load(`img/cart-${n}.webp`)));
  /* a cover with the corners of the label, on a sheet as large as the other parts: 3.4 by 5.2 units */
  const label = await Promise.all(GAMES.map(async k => { const c = document.createElement('canvas'); c.width = 442; c.height = 676; const g = c.getContext('2d'), i = await load(`img/covers/${k}-l.webp`).catch(() => load(`img/covers/${k}.webp`)).catch(() => 0); g.beginPath(); g.moveTo(91, 143); g.lineTo(160, 103); g.arcTo(351, 103, 351, 493, 19); g.arcTo(351, 493, 91, 493, 19); g.arcTo(91, 493, 91, 103, 19); g.closePath(); g.clip(); if (i) g.drawImage(i, 91, 103, 260, 390); return c }));
  const part = (img, p, z, d) => { // one part, d in front of the middle of a cartridge that stands at p and is z large
    const [ca, sa, cb, sb, cc, sc] = [p[3], p[4], p[5]].flatMap(v => [Math.cos(v), Math.sin(v)]), to = (X, Y, Z) => { const y = Y * ca - Z * sa, w = Y * sa + Z * ca; return [X * cb + w * sb, y, w * cb - X * sb] };
    const o = to(0, 0, d * z), X = p[0] + o[0], Y = p[1] + o[1], far = EYE - p[2] - o[2], f = EYE / far / unit * r, a = to(cc, sc, 0), b = to(-sc, cc, 0), q = z / 130;
    x.setTransform((a[0] + X * a[2] / far) * f * q, -(a[1] + Y * a[2] / far) * f * q, -(b[0] + X * b[2] / far) * f * q, (b[1] + Y * b[2] / far) * f * q, vw / 2 * r + X * f, vh / 2 * r - Y * f); x.drawImage(img, -221, -338, 442, 676);
  };
  return { el, level: () => level, slower: () => (level = Math.min(level + 1, 3), size(), true), stop() { el.remove() }, size() { r = Math.min(devicePixelRatio, 2) * [1, .75, .5, .4][level]; el.width = vw * r; el.height = vh * r },
    put(i, p, z, near, t) { at[i] = [i, [...p], z, near, t] },
    show(a, b) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, el.width, el.height); for (const [i, p, z, near] of at.filter(c => c[2] > .01).sort((a, b) => b[4] - a[4])) { p[0] += b * 3; p[1] -= a * 3;
      for (const d of [-.3, -.27]) part(rim, p, z, d); for (let d = -.25; d < .28; d += .035) { if (near < 1) part(side, p, z, d); if (near) { x.globalAlpha = near; part(rim, p, z, d); x.globalAlpha = 1 } }
      part(body, p, z, .2); part(label[i], p, z, .216); part(hook, p, z, .31); if (near) { x.globalAlpha = near; part(lime, p, z, .31); x.globalAlpha = 1 } } } };
}

/* ---- drawn in 3D ---- */
async function build() {
  const T = await import('./three.js'); ready = .3; const { Vector2, Vector3, Color, Mesh } = T;
  const BASE = .62, O = .2, CUT = .86, A = Math.tan(Math.PI / 6), hw = W / 2, hh = (H + BASE) / 2, LIME = '#C6FF00';
  const v = (x, y) => new Vector2(x, y);
  // a line through points, its corners rounded
  const round = (pts, r, n = 10) => { const out = [pts[0].clone()]; for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), la = a.length(), lb = b.length(); a.normalize(); b.normalize(); const half = Math.acos(clamp(a.dot(b), -1, 1)) / 2, t = Math.min(r / Math.tan(half), la * .49, lb * .49), R = t * Math.tan(half), c = p.clone().add(a.clone().add(b).normalize().multiplyScalar(R / Math.sin(half))), p1 = p.clone().addScaledVector(a, t), p2 = p.clone().addScaledVector(b, t), a1 = Math.atan2(p1.y - c.y, p1.x - c.x); let d = Math.atan2(p2.y - c.y, p2.x - c.x) - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; for (let k = 0; k <= n; k++) out.push(v(c.x + Math.cos(a1 + d * k / n) * R, c.y + Math.sin(a1 + d * k / n) * R)) } out.push(pts.at(-1).clone()); return out };
  const loop = (p, R) => p.flatMap((c, i) => round([c.clone().lerp(p[(i + p.length - 1) % p.length], .5), c, c.clone().lerp(p[(i + 1) % p.length], .5)], R[i]).slice(1, -1));
  // a line with a width and round ends
  const stroke = (l, s) => { const L = [], R = [], n = l.length; l.forEach((p, i) => { const d = l[Math.min(n - 1, i + 1)].clone().sub(l[Math.max(0, i - 1)]).normalize(), m = v(-d.y, d.x); L.push(p.clone().addScaledVector(m, s / 2)); R.push(p.clone().addScaledVector(m, -s / 2)) }); const cap = (c, f, k = 14) => { const a = Math.atan2(f.y - c.y, f.x - c.x), o = []; for (let i = 1; i < k; i++) o.push(v(c.x + Math.cos(a - Math.PI * i / k) * s / 2, c.y + Math.sin(a - Math.PI * i / k) * s / 2)); return o }; return [...L, ...cap(l[n - 1], L[n - 1]), ...R.reverse(), ...cap(l[0], R.at(-1))] };
  const solid = (pts, d, b, seg = 5) => { const g = new T.ExtrudeGeometry(new T.Shape(pts), { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg }); g.translate(0, 0, -(d - 2 * b) / 2); return b > 0 ? T.toCreasedNormals(g, .6) : g };
  const uv = (g, w, h, y = 0) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[2 * i] = p.getX(i) / w + .5; u[2 * i + 1] = (p.getY(i) - y) / h + .5 } g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g };
  const plate = (g, r, rc) => { const x = hw + g, y = hh + g, c = CUT + g * .55; return loop([v(-x, -y), v(-x, y - c * A), v(-x + c, y), v(x, y), v(x, -y + c * A), v(x - c, -y)], [r, rc, rc, r, rc, rc]) };
  const all = l => T.mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));

  /* the parts, each one geometry, shared by every cartridge */
  const hx = -(hw + O), hy = hh + O, hc = CUT + O * .55, half = pts => solid(stroke(round(pts, .42), .3), D + .3, .13, 7), top = half([v(hx, -hh + .62), v(hx, hy - hc * A), v(hx + hc, hy), v(hw - .62, hy)]), side = half([v(hx, -hh + .62), v(hx, hy - hc * A - .06)]).rotateZ(Math.PI); // the lower half is a straight bar that ends above the gold, so nothing covers it
  const lc = CUT * .62, lx = hw, lt = hh, lb = hh - H, r = .15;
  const face = new T.ShapeGeometry(new T.Shape(plate(-.05, .08, .3))); uv(face, W - .06, 2 * hh - .1); const back = face.clone().rotateY(Math.PI); face.translate(0, 0, .032); back.translate(0, 0, -.032);
  const pins = [], pin1 = solid([v(-.036, -.36), v(.036, -.36), v(.036, .36), v(-.036, .36)], .012, 0);
  for (let i = 0; i < 13; i++) { const x = -.72 + i * .12; if (Math.abs(x - .17) > .09) for (const s of [1, -1]) pins.push(pin1.clone().translate(x, -hh - .1, s * .04)) }
  const chip = (x, y, w, h) => solid(round([v(0, h / 2), v(w / 2, h / 2), v(w / 2, -h / 2), v(-w / 2, -h / 2), v(-w / 2, h / 2), v(0, h / 2)], .03, 4).slice(0, -1), .09, .012, 2).translate(x, y, -.08);
  const G = {
    hook: all([top, side]), glass: solid(plate(O, .2, .4), D, .075, 6), label: uv(solid(loop([v(-lx, lb), v(-lx, lt - lc * A), v(-lx + lc, lt), v(lx, lt), v(lx, lb)], [r, .16, .16, r, r]), .014, 0), W, H, LY).translate(0, 0, D / 2 + .006),
    board: all([face, back]), pcb: all([solid(plate(-.045, .08, .3), .06, 0), solid([v(-.8, -.2), v(-.74, -.26), v(.12, -.26), v(.12, -.1), v(.22, -.1), v(.22, -.26), v(.74, -.26), v(.8, -.2), v(.8, .3), v(-.8, .3)], .07, 0).translate(0, -hh - .24, 0)]),
    gold: all(pins), chip: all([chip(0, .626, .947, .619), chip(.43, -.474, .398, .344), chip(-.46, -.543, .36, .298)]),
  };
  const paper = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t };
  const board = paper(512, 768, x => { x.scale(.5, .5); x.fillStyle = '#0c0f0a'; x.fillRect(0, 0, 1024, 1536); x.strokeStyle = x.fillStyle = LIME; x.lineWidth = 6; x.lineCap = x.lineJoin = 'round'; x.globalAlpha = .85; for (let i = 0; i < 11; i++) { const a = 232 + i * 56, h = 330 + i * 7 % 5 * 70, b = a + (i - 5) * 22, y = 620 + i * 3 % 4 * 60; x.beginPath(); x.moveTo(a, 1536); x.lineTo(a, 1536 - h); x.lineTo(b, 1516 - h - Math.abs(b - a) * .577); x.lineTo(b, y); x.stroke(); x.beginPath(); x.arc(b, y, 11, 0, 7); x.fill() } x.globalAlpha = 1; x.fillStyle = '#b9bdb0'; for (const [X, Y, w, h] of [[262, 360, 500, 270], [180, 900, 210, 150], [660, 940, 190, 130]]) for (let i = 0; i < 9; i++) { x.fillRect(X + 22 + i * (w - 52) / 8, Y - 16, 9, 14); x.fillRect(X + 22 + i * (w - 52) / 8, Y + h + 2, 9, 14) } });

  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!test });
  R.setClearColor(0x0b0c0d, 0); R.toneMapping = T.NeutralToneMapping; const maxA = R.capabilities.getMaxAnisotropy();
  const S = new T.Scene, cam = new T.PerspectiveCamera(FOV, 1, .1, 100), group = new T.Group; S.add(group); cam.position.set(0, 0, EYE);
  /* the studio: soft boxes that only the reflections see */
  { const st = new T.Scene; st.background = new Color('#060707');
    const f = t => { t = Math.min(1, Math.min(t, 1 - t) * 3.8); return t * t * (3 - 2 * t) }, soft = paper(64, 64, x => { const d = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const k = f(i % 64 / 63) * f((i >> 6) / 63) * 255; d.data.set([k, k, k, 255], i * 4) } x.putImageData(d, 0, 0) }); soft.colorSpace = '';
    for (const [x, y, z, w, h, c, i] of [[-8, 4, -6, 2.4, 11, '#fff', 6.5], [8, 5, 1, 2.4, 12, '#fff', 9], [0, 10, 0, 12, 4, '#fff', 8], [0, -8, 3, 10, 3, LIME, 7], [6, -1, -7, 3, 10, LIME, 9], [-7, 0, -6, 3, 10, LIME, 7], [-3.4, 1, 9, .7, 9, '#fff', 4], [4.6, 2, 8, .5, 9, '#fff', 3]]) { const m = new Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: soft, color: new Color(c).multiplyScalar(i), side: 2, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m) }
    const g = new T.PMREMGenerator(R); S.environment = g.fromScene(st, .008, .1, 100).texture; g.dispose() }
  for (const [x, y, z, i] of [[-3, 4, 6, 1.5], [4, 3, -6, 1]]) { const l = new T.DirectionalLight('#fff', i); l.position.set(x, y, z); S.add(l) }
  const phys = o => new T.MeshPhysicalMaterial(o), M = {
    /* clear plastic: only what shines on it is drawn, over what is behind. Real refraction looks nearly the same here and costs the whole scene twice */
    glass: new T.MeshStandardMaterial({ color: '#0a0c0a', roughness: .06, metalness: 0, envMapIntensity: 1.6, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
    board: new T.MeshStandardMaterial({ map: board, roughness: .45 }), pcb: new T.MeshStandardMaterial({ color: '#11150c', roughness: .4 }), chip: new T.MeshStandardMaterial({ color: '#0a0b0b', roughness: .5 }), gold: new T.MeshStandardMaterial({ color: '#ffc53d', metalness: 1, roughness: .32, emissive: '#ffa800', emissiveIntensity: .34 }),
  };
  /* the page shows some of these covers as plain pictures too, and a browser can hand back that copy, which a graphics card may not read. A new address gets a new copy */
  const load = u => new Promise((ok, no) => { const i = new Image; i.crossOrigin = 'anonymous'; i.onload = () => i.decode().catch(() => 0).then(() => ok(i)); i.onerror = () => no(Error('no picture: ' + u)); i.src = u });
  const art = async u => { const t = new T.CanvasTexture(await load(u).catch(() => load(u + '?3d')).catch(() => fetch(u).then(r => r.blob()).then(b => load(URL.createObjectURL(b))))); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(12, maxA); return t }, up = t => { R.initTexture(t); return t };
  const small = await Promise.all(GAMES.map(k => art(`img/covers/${k}.webp`).then(t => { ready += .4 / N; return up(t) })));
  const dark = new Color('#17191a'), lime = new Color('#BEF800');
  const cards = GAMES.map((_, i) => { const g = new T.Group, hook = phys({ color: dark.clone(), roughness: .38, clearcoat: 1, clearcoatRoughness: .035 }), label = new T.MeshPhysicalMaterial({ map: small[i], emissiveMap: small[i], emissive: '#fff', emissiveIntensity: .62, roughness: .5, envMapIntensity: .45, clearcoat: .5, clearcoatRoughness: .3 }), glass = new Mesh(G.glass, M.glass); g.rotation.order = 'YXZ'; g.add(glass, new Mesh(G.hook, hook), new Mesh(G.label, label), new Mesh(G.board, M.board), new Mesh(G.pcb, M.pcb), new Mesh(G.gold, M.gold), new Mesh(G.chip, M.chip)); group.add(g); return { g, hook, label } });

  let level = 0;
  const mine = { el: cv, level: () => level, slower() { level++; if (level > 2) return false; mine.size(); return true }, stop() { cv.remove(); R.dispose() },
    size() { R.setPixelRatio(test?.dpr || Math.max(1, Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / (vw * vh))) * [1, .8, .62][level])); R.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix() },
    put(i, p, z, near) { const c = cards[i]; c.g.position.set(p[0], p[1], p[2]); c.g.rotation.set(p[3], p[4], p[5]); c.g.scale.setScalar(z); c.hook.color.lerpColors(dark, lime, near); c.hook.envMapIntensity = mix(1.1, .85, near) },
    /* every cartridge once in full view, so that the graphics card has all it needs before the first one comes in */
    warm() { cards.forEach(({ g }, i) => { g.position.set(i % 5 - 2, i % 3 - 1, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(.3); for (const m of g.children) m.frustumCulled = false }); R.render(S, cam); const gl = R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); for (const { g } of cards) for (const m of g.children) m.frustumCulled = true },
    show(x, y) { group.rotation.set(x, y, 0); R.render(S, cam) } };
  size(); mine.size(); await Promise.race([R.compileAsync(S, cam), new Promise(r => setTimeout(r, 3000))]); // some graphics drivers never say that they are done
  if (R.getContext().isContextLost()) throw Error('the graphics card let go');
  if (test) test.gl = { T, R, S, cards };
  /* the sharp covers come one at a time, once the stream is in its place, so that it flies in without a stutter */
  const nap = ms => new Promise(r => setTimeout(r, ms)), sharp = (async () => { while (!test && (off || enter < 1 || shut() || layer != mine)) await nap(300); for (let i = 0; i < N; i++) { if (!test) await nap(120); const t = await art(`img/covers/${GAMES[i]}-l.webp`).then(up).catch(() => 0); if (t) { cards[i].label.map = cards[i].label.emissiveMap = t; small[i].dispose() } } })();
  return Object.assign(mine, { sharp });
}

/* ---- the clock ---- */
let last = 0, s = 0, seen = true, count = 0, spent = 0;
new IntersectionObserver(e => { seen = e[0].isIntersecting; count = -8; spent = 0 }).observe(hero);
document.addEventListener('visibilitychange', () => { count = -8; spent = 0; last = 0 });
function frame(now) {
  requestAnimationFrame(frame);
  const raw = last ? now - last : 16, dt = Math.min(raw, 50); last = now; if (!seen && !shut()) return;
  if (shut()) return load(dt / 1e3);
  if (!layer) return;
  s += dt / 1e3;
  if (enter < 1) { enter = Math.min(1, enter + dt / ENTER); off = FAR * (1 - enter) ** 2 }
  move(dt / 1e3);
  follow(dt / 1e3); try { draw(s) } catch (e) { return give(e) }
  if (!test && level(raw) && !layer.slower()) give('too slow'); // fewer pixels first, then flat
}
/* 30 frames a second is a laptop that saves its battery, not a slow one */
function level(ms) { if (++count < 1 || ms > 1e3) return false; spent += ms; if (count < 45 && spent < 4e3) return false; const mean = spent / count, slow = mean > (layer.level() < 2 ? 42 : 90); count = -8; spent = 0; return slow }

/* 3D when it can be had, and flat when it cannot, or while it takes long to come */
let flatten;
const give = why => { if (wave.dataset.why) return; wave.dataset.why = why?.message || why; console.warn('The cartridges are drawn flat:', why); if (layer) { layer.stop(); layer = null; wave.classList.remove('live') } return flatten ??= flat().then(use) };
function start() {
  requestAnimationFrame(frame); const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return give('no WebGL');
  const card = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|software|basic render/i.test(card) && !window.HERO_3D) return give('no graphics card');
  const late = setTimeout(() => flatten ??= flat().then(l => layer || use(l)), 2600);
  build().then(l => { clearTimeout(late); if (wave.dataset.why) return l.stop(); l.el.addEventListener('webglcontextlost', () => layer == l && give('the graphics card let go')); const put = () => layer && enter < 1 && !wave.dataset.why ? setTimeout(put, 200) : wave.dataset.why ? l.stop() : use(l); put() }) /* never a change of picture while the stream comes in */.catch(e => { clearTimeout(late); give(e) });
}
if (test) root.classList.remove('motion', 'load'), (test.flat ? flat() : build()).then(l => { use(l); test.ready = Promise.resolve(l.sharp).then(() => ({ at(f = 0, o = 0) { front = f; off = o; trail.fill(f); draw(0) } })) });
else if (!calm.matches) start();
