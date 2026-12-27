/* The arcade machine of the last section can be played: the stick and the four buttons move, and a round is short. Gear falls, the pack catches it, and three pieces make a loadout.
   The stick and the buttons are pictures cut from the same scene (make/arcade). The game is drawn in the dots of that scene, in one colour, like an old handheld. */
{
const box = document.querySelector('#arcade'), $ = q => box.querySelector(q), stick = $('.stick'), keys = [...box.querySelectorAll('.bt')], coin = $('.coin'), cv = $('.game'), c = cv.getContext('2d'), title = $('h2'), ask = $('.ask'), say = $('[role=status]');
const GEAR = {
  Sword: ['.........##', '........###', '.......###.', '......###..', '.....###...', '#...###....', '##.###.....', '.####......', '..###......', '.##.##.....', '##...#.....'],
  Shield: ['###########', '#.........#', '#.###.###.#', '#.###.###.#', '#.###.###.#', '#.........#', '#.###.###.#', '.#.##.##.#.', '.#..#.#..#.', '..#.....#..', '...#####...'],
  Potion: ['...#####...', '....#.#....', '....#.#....', '...#...#...', '..#.....#..', '.#.......#.', '.#########.', '.#########.', '.###.#####.', '..#######..', '...#####...'],
  Cartridge: ['.#########.', '##.......##', '##.#####.##', '##.#####.##', '##.#####.##', '##.......##', '###########', '###########', '##.#.#.#.##', '##.#.#.#.##', '...........'],
  Heart: ['...........', '.###...###.', '#####.#####', '##..#######', '##.########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
  Key: ['...####....', '..######...', '..##..##...', '..##..##...', '..######...', '...####....', '....##.....', '....##.....', '....####...', '....##.....', '....####...'],
};
const PACK = ['....#######....', '...#.......#...', '..###########..', '.#############.', '.#############.', '.##.........##.', '.#############.', '###############', '###.#######.###', '###.#.....#.###', '###.#.###.#.###', '###.#.....#.###', '###.#######.###', '.#############.'];
const INK = '#0b0c0d', DIM = 'rgba(11,12,13,.22)', FLOOR = 4, NEED = 3;
const put = (g, x, y, k = INK) => { c.fillStyle = k; x = Math.round(x); y = Math.round(y); g.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] == '#') c.fillRect(x + i, y + j, 1, 1) }) };
let W = 0, H = 0, on = false, raf = 0, last = 0, idle = 0, over = 0, x = 0, y = 0, vy = 0, wait = 0, dir = '', drops = [], bag = [], dust = [], held = new Set;

const words = (a, b, k) => { title.textContent = a; ask.textContent = b; coin.textContent = k };
const push = d => { if (d == dir) return; dir = d; if (d) stick.dataset.to = d; else delete stick.dataset.to; if (d) idle = 0 };
const start = () => { if (on) return; const u = box.clientWidth / (matchMedia('(max-width:640px)').matches ? 240 : 480); W = cv.width = Math.round(cv.clientWidth / u); H = cv.height = Math.round(cv.clientHeight / u); on = true; over = idle = vy = 0; wait = .25; drops = []; bag = []; dust = []; x = W / 2; y = 0; box.classList.remove('won'); box.classList.add('playing'); coin.textContent = `Catch ${NEED}`; say.textContent = `Move with the stick or the arrow keys, jump with a button, and catch ${NEED} pieces of gear. Escape ends the round.`; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) };
const end = won => { on = false; cancelAnimationFrame(raf); box.classList.remove('playing'); box.classList.toggle('won', won); if (won) { words('Loadout ready', 'Now take it to your PC, for free', 'Play again'); say.textContent = 'You caught ' + bag.join(', ') + '. Your loadout is ready.' } else { words('Grab your loadout', 'Free for Windows 10 and 11', 'Press to play'); say.textContent = '' } };
const jump = () => { idle = 0; if (on && !y) vy = 92 };

function frame(t) {
  const dt = Math.min(.05, (t - last) / 1e3); last = t; idle += dt; const S = W / 189;
  if (over) { over -= dt; if (over <= 0) return end(true) }
  else {
    if (idle > 9) return end(false);
    x = Math.max(9, Math.min(W - 9, x + ({ l: -1, r: 1 }[dir] || 0) * Math.max(78, 105 * S) * dt)); y = Math.max(0, y + vy * dt); vy = y ? vy - 330 * dt : 0;
    wait -= dt; if (wait < 0 && drops.length < 3) { wait = .95; const free = Object.keys(GEAR).filter(k => !bag.includes(k) && !drops.some(d => d.k == k)), k = free[Math.random() * free.length | 0]; if (k) drops.push({ k, x: 8 + Math.random() * (W - 27), y: -12, v: 30 + Math.random() * 14 }) }
    for (const d of drops) { d.y += d.v * dt; if (Math.abs(d.x + 5.5 - x) < 12 && d.y + 10 > H - FLOOR - 14 - y && d.y < H - FLOOR - y - 2) { d.got = 1; bag.push(d.k); for (let i = 0; i < 10; i++) dust.push({ x: d.x + 5, y: d.y + 5, a: Math.cos(i * .63) * 40, b: Math.sin(i * .63) * 40, l: .4 }) } }
    drops = drops.filter(d => !d.got && d.y < H); if (bag.length >= NEED) { over = 1.3; drops = [] }
  }
  dust = dust.filter(d => { d.x += d.a * dt; d.y += d.b * dt; return (d.l -= dt) > 0 });
  c.clearRect(0, 0, W, H);
  /* three places on top: what is caught fills them. They blink when the loadout is full */
  for (let i = 0; i < NEED; i++) { const a = Math.round(W / 2 - 30 + i * 21), full = bag[i], off = over && over * 6 % 2 < 1; c.fillStyle = full && !off ? INK : DIM; c.fillRect(a, 4, 18, 1); c.fillRect(a, 21, 18, 1); c.fillRect(a, 5, 1, 16); c.fillRect(a + 17, 5, 1, 16); if (full && !off) put(GEAR[full], a + 3, 7) }
  /* gear that nobody catches goes behind the floor */
  for (const d of drops) put(GEAR[d.k], d.x, d.y); c.clearRect(0, H - FLOOR, W, FLOOR);
  c.fillStyle = INK; for (let i = 2; i < W - 2; i += 4) c.fillRect(i, H - FLOOR + 1, 2, 1); for (const d of dust) { c.fillStyle = INK; c.fillRect(d.x | 0, d.y | 0, 2, 2) }
  put(PACK, x - 7.5, H - FLOOR - 14 - y); raf = requestAnimationFrame(frame);
}

/* the stick follows the pointer that holds it, from the middle of its foot */
const lean = e => { const r = stick.getBoundingClientRect(), a = e.clientX - r.x - r.width * .37, b = e.clientY - r.y - r.height * .45; push(Math.hypot(a, b) < r.width * .12 ? '' : Math.abs(a) > Math.abs(b) * .8 ? a < 0 ? 'l' : 'r' : b < 0 ? 'u' : 'd') };
stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); start(); lean(e) });
stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) lean(e) });
for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, () => push(''));
const press = (i, down) => { keys[i].classList.toggle('on', down); if (down) { on ? jump() : start() } };
keys.forEach((b, i) => { b.addEventListener('pointerdown', () => press(i, true)); for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(n, () => press(i, false)) });
coin.addEventListener('click', () => { if (!on) { start(); stick.focus({ preventScroll: true }) } });
/* the keyboard: arrows for the stick, space or enter for a button. The page keeps its own keys while nobody plays */
const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r' };
addEventListener('keydown', e => {
  const here = document.activeElement, mine = here == stick || keys.includes(here); if (e.altKey || e.ctrlKey || e.metaKey || !(on || mine)) return; if (e.key == 'Escape') return on && end(false);
  const k = KEYS[e.key], i = keys.indexOf(here); if (k) { e.preventDefault(); start(); held.add(k); push(k) } else if ((e.key == ' ' || e.key == 'Enter') && (mine || here == coin || here == document.body)) { e.preventDefault(); if (!e.repeat) press(i < 0 ? 2 : i, true) }
});
addEventListener('keyup', e => { const k = KEYS[e.key]; if (k) { held.delete(k); push([...held].pop() || '') } else if (e.key == ' ' || e.key == 'Enter') keys.forEach((b, i) => press(i, false)) });
addEventListener('blur', () => { held.clear(); push('') });
new IntersectionObserver(a => { if (!a[0].isIntersecting && on) end(false) }).observe(cv);
}
