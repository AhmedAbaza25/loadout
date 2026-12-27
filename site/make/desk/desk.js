/* The night desk behind the widget, as a 3D scene. shoot.js draws it at 480 by 270 and turns it into pixel art with a small palette.
   DRAW(t) draws one moment of a loop that goes from 0 to 1: the leaves and the grass sway, the mug steams, and fireflies go round. */
import * as T from 'three';
const W = 480, H = 270, q = new URLSearchParams(location.search), S = new T.Scene, cam = new T.PerspectiveCamera(33, W / H, .1, 100);
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647) };
const R = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; document.body.append(R.domElement);
R.toneMapping = T.NoToneMapping; S.background = new T.Color('#0c1a14'); S.fog = new T.Fog('#0b1c17', 14, 34);
cam.position.set(0, 5.3, 15.4); cam.lookAt(0, 2.45, 0);
const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o }), add = (g, m, x, y, z, to = S) => { const a = new T.Mesh(g, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; to.add(a); return a }, box = (w, h, d) => new T.BoxGeometry(w, h, d);
/* light: a cool night, a lime moon through the leaves, and the glow of the monitor */
S.add(new T.HemisphereLight('#4d8f8a', '#14201a', 1.15));
const sun = new T.DirectionalLight('#e9ffb0', 3.1); sun.position.set(-3.5, 11, 5.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -8, far: 40 }); sun.shadow.bias = -.002; S.add(sun);
const glow = new T.PointLight('#c6ff00', 26, 9, 1.6); glow.position.set(0, 2.1, 2.2); S.add(glow);

/* the desk: planks with a gap and grain */
const top = new T.Group; S.add(top);
for (let i = 0; i < 6; i++) { const z = -1.5 + i * 1.02; let x = -12; while (x < 12) { const w = rnd(3.5, 7), c = new T.Color('#8a5a34').offsetHSL(rnd(-.012, .012), rnd(-.06, .04), rnd(-.05, .04)); add(box(w - .05, .3, .97), mat(c), x + w / 2, -.15 + rnd(-.012, .012), z, top); for (let k = 0; k < 7; k++) add(box(rnd(.4, 1.9), .012, .035), mat(c.clone().multiplyScalar(rnd(.6, .82))), x + rnd(.5, w - .5), .005, z + rnd(-.42, .42), top).castShadow = false; x += w } }
add(box(26, .7, .2), mat('#5c3a22'), 0, -.62, 4.16);

/* leaves: around the picture, dark in front and lit where the light comes in */
const leaf = (() => { const s = new T.Shape; s.moveTo(0, 0); s.quadraticCurveTo(.34, .32, 0, 1); s.quadraticCurveTo(-.34, .32, 0, 0); const g = new T.ShapeGeometry(s, 3); return g })();
const sway = [];
const leaves = (n, color, place, size, move = 0) => { const m = new T.InstancedMesh(leaf, new T.MeshLambertMaterial({ side: 2 }), n), o = new T.Object3D, c = new T.Color; for (let i = 0; i < n; i++) { const [x, y, z, l = 1] = place(i); o.position.set(x, y, z); o.rotation.set(rnd(-1.1, .5), rnd(-.8, .8), rnd(0, 6.28)); o.scale.setScalar(size * rnd(.7, 1.35)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (move) sway.push([m, i, o.position.clone(), o.rotation.clone(), o.scale.clone(), move, o.position.x * .5 + o.position.y * .3]); m.setColorAt(i, c.set(color).offsetHSL(rnd(-.03, .03), rnd(-.1, .1), rnd(-.045, .05)).multiplyScalar(l)) } m.castShadow = m.receiveShadow = true; S.add(m) };
leaves(5200, '#17443d', () => { const x = rnd(-17, 17), y = rnd(-1, 11); return [x, y, rnd(-11, -8), .75] }, 1.25);
leaves(2600, '#2f7a4a', () => { const a = rnd(-1, 1), x = a * 15; return [x, rnd(-.6, 2.1) + Math.abs(a) * 1.6, rnd(-7, -4.5), .9] }, .95, .035);
leaves(1500, '#6fb52c', () => { const s = rnd() < .5 ? -1 : 1, a = rnd(); return [s * (3.5 + a * 9), 7.6 + rnd(-.9, 1.6) - a * 1.7, rnd(-4, -2), 1.25] }, .85, .1);
leaves(1500, '#0e2c2a', () => { const s = rnd() < .5 ? -1 : 1, y = rnd(-1, 9); return [s * rnd(8.9 + Math.max(0, 3.2 - y) * .2, 13), y, rnd(.5, 2.4), .9] }, 1.35);
leaves(900, '#123a33', () => [rnd(-11, 11), rnd(8, 9.6), rnd(1, 3), .9], 1.25);
/* grass behind the desk */
{ const g = new T.ConeGeometry(.05, 1, 3), m = new T.InstancedMesh(g, new T.MeshLambertMaterial, 2600), o = new T.Object3D, c = new T.Color; for (let i = 0; i < 2600; i++) { o.position.set(rnd(-14, 14), rnd(-.6, .2), rnd(-7, -2.3)); o.rotation.set(0, 0, rnd(-.35, .35)); o.scale.set(1, rnd(.8, 2.1), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (i % 3 == 0) sway.push([m, i, o.position.clone(), o.rotation.clone(), o.scale.clone(), .1, o.position.x * .6]); m.setColorAt(i, c.set('#3f8a35').offsetHSL(rnd(-.03, .03), 0, rnd(-.1, .06))) } S.add(m) }

/* A window can cut up to 48 of the 480 dots on each side, so nothing stands there. With ?few only the keyboard and the mouse are on the desk, for a phone */
const few = q.has('few');
/* a mug, on the notebook. The monitor of the page covers what is higher than its lower edge, so both are small and stand near the front of the desk */
if (!few) { const g = new T.Group; g.position.set(-4.3, .24, 3.05); g.scale.setScalar(.74); S.add(g); const m = mat('#dfe6d6'); add(new T.CylinderGeometry(.62, .56, 1.15, 20, 1, true), Object.assign(m, { side: 2 }), 0, .6, 0, g); add(new T.CylinderGeometry(.6, .56, .3, 20), mat('#9bd000'), 0, .17, 0, g); add(new T.CylinderGeometry(.57, .57, .02, 20), mat('#3a2216'), 0, .98, 0, g); const h = add(new T.TorusGeometry(.33, .1, 8, 18), m, .68, .6, 0, g); h.scale.y = 1.1 }
/* a notebook with a pen */
if (!few) { const g = new T.Group; g.position.set(-4.02, 0, 3.2); g.rotation.y = .2; g.scale.setScalar(.88); S.add(g); add(box(1.7, .2, 1.25), mat('#eef2dc'), 0, .12, 0, g); add(box(1.76, .06, 1.32), mat('#20584c'), 0, .25, 0, g); add(box(.16, .07, 1.33), mat('#b7ee00'), -.6, .262, 0, g); const p = add(new T.CylinderGeometry(.055, .055, 1.5, 8), mat('#17191a'), .3, .34, .05, g); p.rotation.set(0, .5, Math.PI / 2 - .02) }
/* a handheld of our own: wide, with the slot of the logo on its screen */
if (!few) { const g = new T.Group; g.position.set(4.1, .4, 1.75); g.rotation.set(-.72, -.16, 0, 'YXZ'); g.scale.setScalar(.5); S.add(g); const c = mat('#23282a'); add(box(3.3, 1.5, .3), c, 0, 0, 0, g); for (const s of [-1, 1]) { const a = add(new T.CylinderGeometry(.75, .75, .3, 24), c, s * 1.65, 0, 0, g); a.rotation.x = Math.PI / 2 }
  add(box(1.95, 1.2, .04), mat('#0a0c0b'), 0, 0, .16, g); add(box(1.75, 1.02, .04), mat('#000', { emissive: '#8fc400' }), 0, 0, .175, g);
  for (const s of [-1, 1]) { const a = add(new T.CapsuleGeometry(.075, .42, 4, 8), mat('#000', { emissive: '#10160a' }), s * .16, s * -.05, .2, g); a.rotation.z = -.9 }
  add(box(.5, .15, .08), mat('#cfd6c6'), -1.55, .12, .19, g); add(box(.15, .5, .08), mat('#cfd6c6'), -1.55, .12, .19, g); for (const [x, y] of [[0, .2], [.2, 0], [0, -.2], [-.2, 0]]) { const a = add(new T.CylinderGeometry(.085, .085, .09, 10), mat('#c6ff00', { emissive: '#4d6300' }), 1.55 + x, .12 + y, .19, g); a.rotation.x = Math.PI / 2 } }
/* cartridges */
if (!few) { const cart = (c, x, z, ry, y = 0, tilt = -Math.PI / 2) => { const g = new T.Group; g.position.set(x, y, z); g.rotation.set(tilt, 0, ry, 'YXZ'); S.add(g); add(box(1, 1.42, .2), mat('#1b1f20'), 0, 0, .1, g); add(box(.76, .98, .03), mat(c), 0, .1, .215, g); for (let i = 0; i < 5; i++) add(box(.09, .22, .05), mat('#ffc53d', { emissive: '#5a3c00' }), -.3 + i * .15, -.62, .21, g) };
  cart('#ffd83c', 4.36, 3.2, .16); cart('#e2502f', 3.42, 3.32, -.1) }
/* a keyboard in front of the monitor */
{ const g = new T.Group; g.position.set(-.66, 0, 2.7); g.scale.setScalar(.88); S.add(g); add(box(5, .2, 1.5), mat('#1b1f21'), 0, .1, 0, g); for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) { if (r == 3 && i > 3 && i < 10) continue; const hot = (r == 1 && i == 2) || (r == 2 && i > 0 && i < 4); add(box(.27, .12, .27), mat(hot ? '#c6ff00' : '#48514f', hot ? { emissive: '#5c7800' } : {}), -2.21 + i * .34, .25, -.51 + r * .34, g) } add(box(2, .12, .27), mat('#48514f'), .17, .25, .51, g) }
/* a mouse, with a lime wheel and its cable going off behind the monitor */
{ const g = new T.Group; g.position.set(2.3, 0, 2.86); g.rotation.y = -.1; g.scale.setScalar(1.12); S.add(g); const w = .52, h = .34, d = .96, on = (x, z) => new T.Vector3(x, .035 + h * Math.sqrt(Math.max(0, 1 - (x / w) ** 2 - (z / d) ** 2)), z), dark = mat('#0b0f0e');
  add(new T.SphereGeometry(1, 32, 18, 0, 7, 0, Math.PI / 2), mat('#6d7a74'), 0, .03, 0, g).scale.set(w, h, d); add(new T.CylinderGeometry(1, 1, .07, 32), dark, 0, .03, 0, g).scale.set(w + .035, 1, d + .035);
  const seam = pts => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, .026, 5), dark, 0, 0, 0, g); seam([-.9, -.6, -.3, 0, .2].map(z => on(0, z))); seam([-.48, -.3, 0, .3, .48].map(x => on(x, .22 - x * x * .5)));
  const r = add(new T.CylinderGeometry(.15, .15, .13, 16), mat('#c6ff00', { emissive: '#7a9e00' }), 0, .33, -.2, g); r.rotation.z = Math.PI / 2;
  const line = new T.CatmullRomCurve3([[2.5, .1, 2], [2.5, .06, 1.2], [2.3, .05, .5], [1.9, .05, -.4], [1.5, .05, -1.6]].map(p => new T.Vector3(...p))); add(new T.TubeGeometry(line, 40, .045, 6), mat('#0c0f0f'), 0, 0, 0) }
const puffs = [...Array(few ? 0 : 7)].map((_, i) => { const a = add(new T.SphereGeometry(.16, 8, 6), new T.MeshBasicMaterial({ color: '#cfe0c0', transparent: true, depthWrite: false }), 0, 0, 0); a.castShadow = a.receiveShadow = false; a.userData.i = i; return a });
const flies = [...Array(11)].map((_, i) => { const a = add(new T.SphereGeometry(.05, 6, 4), new T.MeshBasicMaterial({ color: '#e6ff7a', fog: false, transparent: true }), 0, 0, 0); a.castShadow = a.receiveShadow = false; a.userData = { x: rnd(4.2, 8.6) * (i % 2 ? 1 : -1), y: rnd(1.5, 6.4), z: rnd(-2, 1), a: rnd(.2, .5), b: rnd(.15, .4), p: rnd(0, 6.28) }; return a });
const o = new T.Object3D, TAU = Math.PI * 2;
window.DRAW = t => {
  for (const [m, i, p, r, s, by, at] of sway) { o.position.copy(p); o.rotation.copy(r); o.rotation.z += Math.sin(t * TAU + at) * by; o.rotation.x += Math.sin(t * TAU + at * 1.7 + 1) * by * .6; o.scale.copy(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true }
  for (const a of puffs) { const k = (a.userData.i / 7 + t) % 1; a.position.set(-4.3 + Math.sin(k * 7) * .09 * (1 + k), 1.02 + k * .62, 3.05); a.scale.set(.45 + k * .35, .9, 1); a.material.opacity = .24 * Math.sin(k * Math.PI) }
  for (const a of flies) { const u = a.userData; a.position.set(u.x + Math.sin(t * TAU + u.p) * u.a, u.y + Math.sin(t * TAU * 2 + u.p) * u.b * .5, u.z); a.material.opacity = Math.max(0, Math.sin(t * TAU + u.p * 2.3)) }
  R.render(S, cam); return R.domElement.toDataURL();
};
await new Promise(r => setTimeout(r, 50)); DRAW(0); window.READY = 1;
