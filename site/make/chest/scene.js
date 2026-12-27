/* The chest of the privacy section, as a 3D scene from the same night garden as the desk and the arcade. shoot.js draws it small, on nothing, and turns it into pixel art.
   DRAW(f) draws one picture of N: it opens, four cartridges drop in, it closes, and the lock, with the two halves of the logo, lights up. The first is closed and dark, the last closed and lit. */
import * as T from 'three';
const W = 176, H = 184, N = 45, S = new T.Scene, R = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }), cam = new T.PerspectiveCamera(23.4, W / H, .1, 60);
R.setSize(W, H, false); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; document.body.append(R.domElement);
cam.position.set(0, 7.2, 17.6); cam.lookAt(0, 2.26, 0);
let seed = 5; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647) };
const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o }), lit = (c, e) => mat(c, { emissive: e }), box = (w, h, d) => new T.BoxGeometry(w, h, d), add = (g, m, x = 0, y = 0, z = 0, to = S) => { const a = new T.Mesh(g, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; to.add(a); return a };
S.add(new T.HemisphereLight('#a8d8c4', '#2c3a22', 1.7));
const sun = new T.DirectionalLight('#f4ffd0', 2.7); sun.position.set(-5, 10, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, far: 30 }); sun.shadow.bias = -.002; S.add(sun);

/* a round piece of the garden to stand on */
add(new T.CylinderGeometry(3.45, 3.3, .22, 40), lit('#2b5a24', '#173a14'), 0, -.13, .1).castShadow = false;
{ const n = 1500, a = new T.InstancedMesh(new T.ConeGeometry(.06, 1, 3), mat('#fff'), n), o = new T.Object3D, c = new T.Color; for (let i = 0; i < n; i++) { const t = rnd(0, 6.283), r = Math.sqrt(rnd()) * 3.4; o.position.set(Math.cos(t) * r, .08, .1 + Math.sin(t) * r); o.rotation.set(rnd(-.2, .2), 0, rnd(-.35, .35)); o.scale.set(1, rnd(.3, .75), 1); o.updateMatrix(); a.setMatrixAt(i, o.matrix); a.setColorAt(i, c.set('#4a9a35').offsetHSL(rnd(-.03, .03), 0, rnd(-.11, .06))) } a.receiveShadow = true; S.add(a) }

/* the chest: planks, iron bands with a gold stud, and a rounded lid that turns on its back edge */
const X = 2.15, Z = 1.35, Y = 1.75, chest = new T.Group; chest.rotation.y = -.42; S.add(chest);
const iron = mat('#1f5a4a'), gold = lit('#ffc53d', '#4a3000'), inside = lit('#5a3a20', '#2c3a00'), tone = i => mat(new T.Color('#9a6238').offsetHSL([0, .008, -.006][i % 3], 0, [-.035, .03, 0][i % 3]));
for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = Y / 3 * (i + .5); add(box(X * 2, Y / 3 - .05, .2), tone(i), 0, y, s * Z, chest); add(box(.2, Y / 3 - .05, Z * 2), tone(i + 1), s * X, y, 0, chest) }
add(box(X * 2 - .1, Y - .1, Z * 2 - .1), mat('#4a2c18', { side: 1 }), 0, Y / 2, 0, chest); add(box(X * 2 - .3, .1, Z * 2 - .3), lit('#c6ff00', '#8fc400'), 0, .5, 0, chest);
for (const s of [-1, 1]) for (const z of [-1, 1]) add(box(.42, Y + .02, .42), iron, s * (X - .06), Y / 2, z * (Z - .06), chest);
for (const s of [-1, 1]) { add(box(X * 2 + .3, .24, .3), iron, 0, .14, s * Z, chest); add(box(.3, .24, Z * 2 + .3), iron, s * X, .14, 0, chest); add(box(X * 2 + .3, .16, .3), iron, 0, Y - .06, s * Z, chest); add(box(.3, .16, Z * 2 + .3), iron, s * X, Y - .06, 0, chest); for (const y of [.55, 1.2]) add(box(.14, .14, .1), gold, s * (X - .06), y, Z + .17, chest) }
const lid = new T.Group; lid.position.set(0, Y + .04, -Z); chest.add(lid);
{ const K = 9, ry = 1.12, rz = Z + .1, at = i => { const a = Math.PI * i / K; return [Math.sin(a) * ry, Z + Math.cos(a) * rz] };
  for (let i = 0; i < K; i++) { const [y0, z0] = at(i), [y1, z1] = at(i + 1), l = Math.hypot(y1 - y0, z1 - z0), r = Math.atan2(z1 - z0, y1 - y0), put = (w, d, m, x = 0) => { const p = add(box(w, l + .03, d), m, x, (y0 + y1) / 2, (z0 + z1) / 2, lid); p.rotation.x = r }; put(X * 2, .16, tone(i)); for (const s of [-1, 1]) put(.46, .32, iron, s * (X - .06)) }
  const cap = new T.Shape(Array.from({ length: K + 1 }, (_, i) => new T.Vector2(at(i)[1], at(i)[0]))); for (const s of [-1, 1]) { const g = new T.ExtrudeGeometry(cap, { depth: .12, bevelEnabled: false }); g.rotateY(-Math.PI / 2); add(g, mat('#80502c', { side: 2 }), s * X + .06, 0, 0, lid) }
  add(box(X * 2 + .3, .18, .3), iron, 0, .1, Z * 2, lid); for (const s of [-1, 1]) for (const i of [1.4, 3]) { const [y, z] = at(i); add(box(.15, .15, .15), gold, s * (X - .06), y * 1.13, Z + (z - Z) * 1.12, lid) } }
/* the lock */
const lock = new T.Group; lock.position.set(0, Y - .2, Z + .16); chest.add(lock);
const plate = lit('#ffc53d', '#4a3000'), face = mat('#0d1511'); { const disc = (r, d, m, z) => { add(new T.CylinderGeometry(r, r, d, 28), m, 0, 0, z, lock).rotation.x = Math.PI / 2 }; disc(.78, .2, plate, .06); disc(.63, .1, face, .16) }
const mark = c => { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = k.height = 200; x.scale(2, 2); x.fillStyle = c; for (const d of ['M56.285 11.144L31.915 25.214A25.616 25.616 0 0 0 19.107 47.398L19.107 61.023A8.539 8.539 0 0 0 36.184 61.023L36.184 47.398A8.539 8.539 0 0 1 40.454 40.003L64.824 25.933A8.539 8.539 0 0 0 56.285 11.144Z', 'M43.715 88.856L68.085 74.786A25.616 25.616 0 0 0 80.893 52.602L80.893 38.977A8.539 8.539 0 0 0 63.816 38.977L63.816 52.602A8.539 8.539 0 0 1 59.546 59.997L35.176 74.067A8.539 8.539 0 0 0 43.715 88.856Z']) x.fill(new Path2D(d)); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; return t };
const DARK = mark('#4d5f45'), LIME = mark('#c6ff00'), half = new T.MeshBasicMaterial({ map: DARK, alphaTest: .5 }); add(new T.PlaneGeometry(1.32, 1.32), half, 0, 0, .23, lock).castShadow = false;

/* four cartridges: a dark shell, a coloured cover, gold contacts below */
const carts = [['#ff5a36', -.92, -.45, -.06], ['#7fd0ff', .9, -.5, .05], ['#ffd83c', -.72, .42, .08], ['#c6ff00', .98, .36, -.07]].map(([c, x, z, r]) => { const g = new T.Group; chest.add(g); add(box(1.42, 1.9, .3), mat('#20282a'), 0, 0, 0, g); add(box(1.12, 1.2, .06), lit(c, new T.Color(c).multiplyScalar(.45)), 0, .22, .16, g); add(box(.5, .5, .04), lit('#0d1511', '#000'), 0, .22, .2, g).rotation.z = .78; for (let i = 0; i < 5; i++) add(box(.13, .3, .06), gold, -.44 + i * .22, -.72, .15, g); return Object.assign(g, { at: [x, z, r] }) });
/* sparks: when a cartridge appears, when it lands, and when the lock lights */
const dot = (c, s = .11) => { const a = new T.Mesh(box(s, s, s), new T.MeshBasicMaterial({ color: c })); S.add(a); return a }, sparks = Array.from({ length: 10 }, (_, i) => dot(i % 2 ? '#ffc53d' : '#2f8a3c', .14));

const cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), OPEN = -1.95, FIRST = 7, EACH = 5, SHUT = 32, LIT = 39;
window.N = N; window.DRAW = f => {
  const o = cl(f, 1, 6), c = cl(f, SHUT, SHUT + 4), up = 1 - (1 - o) ** 3; let a = OPEN * up * (1 - c * c); if (f == 6) a = OPEN * 1.05; if (f == SHUT + 5) a = -.13; lid.rotation.x = a;
  let push = f == SHUT + 4 ? .06 : f == SHUT + 5 ? -.02 : f == LIT ? -.05 : f == 1 ? .04 : 0;
  carts.forEach((g, i) => { const t = f - FIRST - i * EACH, [x, z, r] = g.at, top = 4.6, end = 1.32; g.visible = t >= 0; const d = cl(t, 2, 6); g.position.set(x, t < 2 ? top + t * .1 : top - (top - end) * d * d, z); if (t == 7) g.position.y = end + .12; g.rotation.set(0, (1 - d) * (i % 2 ? -.5 : .5), r + (1 - d) * (i % 2 ? .25 : -.25)); g.scale.setScalar(t == 0 ? .45 : t == 1 ? 1.1 : 1); if (t == 6) push = .05 });
  /* closed, the cartridges are inside: they go down with the lid */
  if (f >= SHUT) carts.forEach(g => { g.visible = f < SHUT + 4; g.position.y -= c * .5 });
  chest.scale.set(1 + push * .5, 1 - push, 1 + push * .5);
  const on = f >= LIT; half.map = on ? LIME : DARK; face.color.set(on ? '#16301c' : '#0d1511'); plate.emissive.set(f == LIT || f == LIT + 1 ? '#c69a30' : on ? '#6a4800' : '#4a3000'); lock.scale.setScalar(f == LIT ? 1.18 : f == LIT + 1 ? 1.08 : 1);
  const s = f - LIT, p = new T.Vector3; chest.updateMatrixWorld(true); sparks.forEach((q, i) => { q.visible = s >= 0 && s < 5; if (!q.visible) return; const t = i / 10 * 6.283 + .3, r = .95 + s * .26; p.set(Math.cos(t) * r, Math.sin(t) * r, .5); q.position.copy(lock.localToWorld(p)); q.scale.setScalar(1.2 - s * .16) });
  R.render(S, cam); return R.domElement.toDataURL();
};
await new Promise(r => setTimeout(r, 50)); DRAW(0); window.READY = 1;
