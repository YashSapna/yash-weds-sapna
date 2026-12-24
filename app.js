(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rngOf = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
const img = src => { const i = new Image(); i.src = src; return i; };
const coupleImg = img('art/couple.svg'), cowImg = img('art/cow.svg');

/* ---------- one loop, scenes only draw while on screen ---------- */
const scenes = []; let slow = false, avg = .016;
function scene(el, cv, draw, size, dprMax = 1.5) {
  const s = { el, cv, g: cv.getContext('2d'), draw, vis: false, W: 0, H: 0 };
  s.fit = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; if (s.W === r.width && Math.abs(s.H - r.height) < 90 && s.H) return;
    s.d = Math.min(devicePixelRatio || 1, slow ? 1 : dprMax); s.W = r.width; s.H = r.height; cv.width = s.W * s.d; cv.height = s.H * s.d; size && size(s); s.drawn = 0; };
  new IntersectionObserver(e => { s.vis = e[e.length - 1].isIntersecting; if (s.vis) s.fit(); }, { rootMargin: '10%' }).observe(el);
  scenes.push(s); s.fit(); return s;
}
let last = 0;
function loop(ms) {
  requestAnimationFrame(loop); const t = ms / 1000, dt = Math.min(.05, t - last); last = t;
  if (goAt && opened && !document.hidden) { avg = avg * .97 + dt * .03; if (!slow && avg > .031) { slow = true; scenes.forEach(s => { s.H = 0; s.fit(); }); } } // lighter drawing on slower phones
  for (const s of scenes) if (s.vis && s.W && !(calm && s.still && s.drawn > 30)) { s.g.setTransform(s.d, 0, 0, s.d, 0, 0); s.draw(s, t, dt); s.drawn = (s.drawn || 0) + 1; }
  scrolled && onScroll(); scrolled = false;
}
let scrolled = true; addEventListener('scroll', () => scrolled = true, { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { scenes.forEach(s => s.fit()); layoutRiver(); scrolled = true; }, 200); });
const prog = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const pass = el => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight + r.height)); };

/* ---------- the peacock feather eye, painted hair by hair ---------- */
function featherEye(R) {
  const c = layer(R * 2.6, R * 3), g = c.getContext('2d'), rnd = rngOf(77); g.translate(c.width / 2, c.height / 2);
  const bands = [[1, .8, ['#7fa63a', '#9cbf4d', '#c4b04a']], [.86, .62, ['#8a5a1c', '#b9762a', '#d49a3c', '#6d4316']], [.68, .56, ['#f2d272', '#d8f08a']], [.6, .34, ['#1fb4c4', '#35d6d2', '#1593b8', '#6ff0dc']], [.38, .02, ['#1a1f73', '#101653', '#2a2f9a', '#0c1040']]];
  g.lineCap = 'round';
  bands.forEach(([o, i, cols], bi) => { for (let k = 0; k < 900; k++) {
    const a = rnd() * TAU, r = lerp(i, o, rnd()), l = .1 + rnd() * .08; let sx = .8, sy = 1, oy = 0;
    if (bi === 4) { oy = .06 * R; if (Math.sin(a) < -.75 && r > .24) continue; } // heart-shaped pupil
    const x = Math.cos(a) * sx, y = Math.sin(a) * sy, r0 = Math.max(0, r - l);
    g.strokeStyle = cols[rnd() * cols.length | 0]; g.globalAlpha = .55 + rnd() * .45; g.lineWidth = R * (.012 + rnd() * .014);
    g.beginPath(); g.moveTo(x * r0 * R, y * r0 * R + oy); g.lineTo(x * r * R, y * r * R + oy); g.stroke(); } });
  g.globalAlpha = 1; return c;
}

/* ---------- gate ---------- */
const gate = $('#gate'); let goAt = 0, opened = false;
{
  const cv = $('canvas', gate), g = cv.getContext('2d'); let W, H, d, eye, R, stars;
  const fit = () => { d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; R = Math.min(W * .235, H * .135); eye = featherEye(R * d * 1.6); const r = rngOf(5); stars = Array.from({ length: 70 }, () => [r() * W, r() * H, r() * 1.4 + .3, r() * 6]); };
  fit(); const onrs = () => { if (!opened) fit(); }; addEventListener('resize', onrs);
  const notes = [];
  (function draw(ms) {
    if (opened) return; const t = calm ? 2 : ms / 1000, e = goAt ? (ms - goAt) / 1000 : 0;
    if (goAt && e > (calm ? .6 : 4.1)) return finish();
    const glow = ss(.5, 1.7, e), z = calm ? 0 : Math.pow(clamp((e - 1.75) / 2.3), 1.7), S = Math.exp(z * Math.log(60)), sway = Math.sin(t * .8) * .035 + Math.sin(t * 1.9) * .012;
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = calm && goAt ? clamp(1 - e / .6) : 1; if (calm && goAt) g.clearRect(0, 0, W, H);
    const bg = g.createRadialGradient(W / 2, H * .34, 10, W / 2, H * .4, Math.hypot(W, H) * .62); bg.addColorStop(0, '#125a68'); bg.addColorStop(.45, '#0b2f5a'); bg.addColorStop(1, '#050f2a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffe9b0'; for (const [x, y, r, p] of stars) { g.globalAlpha = .25 + .35 * Math.sin(t * 1.4 + p) ** 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    const ex = W / 2 + sway * H * .28, ey = H * .335, bx = W * .5, by = H * 1.04, cx = W * .56, cy = H * .72;
    g.save(); g.translate(lerp(ex, W / 2, z), lerp(ey, H / 2, z)); g.scale(S, S); g.translate(-ex, -ey);
    const P = u => { const v = 1 - u; return [v * v * bx + 2 * v * u * cx + u * u * ex, v * v * by + 2 * v * u * cy + u * u * ey]; };
    const Wd = Math.min(W * .47, H * .27); g.lineCap = 'round';
    if (S < 12) { // loose barbs along the quill
      const N = 150; for (let i = 0; i < N; i++) { const u = .1 + .86 * i / N, [x, y] = P(u), L = Wd * (.55 + .45 * Math.sin(u * 2.6)) * (.86 + .14 * Math.sin(i * 7.3)), wave = Math.sin(t * 1.3 - u * 7) * 7, shine = .5 + .5 * Math.sin(u * 13 - t * 2.4 - glow * e * 6);
        for (const s of [-1, 1]) { const droop = L * (.34 - u * .62) + Math.sin(i * 3.1 + s) * 5; g.strokeStyle = `hsl(${lerp(158, 82, shine) - u * 18} ${58 + glow * 20}% ${22 + shine * 24 + glow * 12}%)`; g.lineWidth = .8 + u * .9; g.globalAlpha = .45 + u * .5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * L * .5, y - L * .36 + wave * .4, x + s * L, y + droop - L * .28 + wave); g.stroke(); } }
      const M = 120; for (let i = 0; i <= M; i++) { const a = lerp(-2.25, 2.25, i / M), L = R * (1.62 + .16 * Math.sin(i * 5.7)) * (1 + .12 * Math.cos(a)), w = Math.sin(t * 1.5 + a * 2) * .03, shine = .5 + .5 * Math.sin(a * 4 - t * 2); g.strokeStyle = `hsl(${lerp(150, 70, shine)} 60% ${26 + shine * 24 + glow * 10}%)`; g.lineWidth = 1.7; g.globalAlpha = .85; g.beginPath(); g.moveTo(ex + Math.sin(a) * R * .6, ey - Math.cos(a) * R * .75); g.quadraticCurveTo(ex + Math.sin(a * .97) * L * .85, ey - Math.cos(a * .97) * L * .9, ex + Math.sin(a + w) * L, ey - Math.cos(a + w) * L * 1.16); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#e9dcae'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(cx, cy, ex, ey + R * .8); g.stroke();
    }
    const k = 1 / (d * 1.6); g.save(); g.translate(ex, ey); g.rotate(sway); g.drawImage(eye, -eye.width * k / 2, -eye.height * k / 2, eye.width * k, eye.height * k);
    if (glow) { g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.9); q.addColorStop(0, `rgba(150,240,255,${.5 * glow})`); q.addColorStop(.5, `rgba(255,205,90,${.28 * glow})`); q.addColorStop(1, 'rgba(255,205,90,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R * 1.9, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.restore();
    if (z > 0) { const hr = R * .36 * ss(0, .3, z); g.globalCompositeOperation = 'destination-out'; const q = g.createRadialGradient(ex, ey, hr * .55, ex, ey, hr); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(ex, ey, hr, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.restore();
    if (goAt && !calm && e < 2.6) { // the melody, as light, climbs to the feather
      for (let i = 0; i < 5; i++) if (e < 1.7) notes.push({ b: e, o: Math.random() * TAU, s: Math.random() });
      const fx = W / 2 - Math.min(W * .84, 390) * .27, fy = H - Math.max(H * .06, 30) - 74; g.globalCompositeOperation = 'lighter';
      for (const n of notes) { const u = (e - n.b) / (1 + n.s * .35); if (u > 1) continue; const q = u * u * (3 - 2 * u), a = u * 9 + n.o * .25, w = Math.sin(u * Math.PI) * W * .3; const x = lerp(fx, W / 2, q) + Math.cos(a) * w, y = lerp(fy, H * .335, q) + Math.sin(a) * w * .22; g.globalAlpha = Math.sin(u * Math.PI); const r = 1.4 + n.s * 3; const q2 = g.createRadialGradient(x, y, 0, x, y, r * 4); q2.addColorStop(0, '#fff6cf'); q2.addColorStop(.25, 'rgba(255,205,96,.8)'); q2.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = q2; g.beginPath(); g.arc(x, y, r * 4, 0, TAU); g.fill(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    requestAnimationFrame(draw);
  })(performance.now());
  function finish() { opened = true; gate.remove(); removeEventListener('resize', onrs); }
}
const song = $('#song'), snd = $('#sound'); let want = true;
const play = () => { song.volume = .75; song.play().then(() => snd.setAttribute('aria-pressed', 'true')).catch(() => snd.setAttribute('aria-pressed', 'false')); };
function openGate() {
  if (goAt) return; goAt = performance.now(); gate.classList.add('go'); play();
  scrollTo(0, 0); setTimeout(() => { document.documentElement.classList.remove('locked'); document.body.classList.add('open'); snd.hidden = false; scrolled = true; if (!calm) shower(); }, calm ? 200 : 2700);
}
$('#flute').addEventListener('click', openGate); $('canvas', gate).addEventListener('click', openGate);
snd.addEventListener('click', () => { want = song.paused; if (want) play(); else { song.pause(); snd.setAttribute('aria-pressed', 'false'); } });
document.addEventListener('visibilitychange', () => { if (!goAt) return; if (document.hidden) song.pause(); else if (want) play(); });

/* ---------- petals ---------- */
function petal(g, r, c1, c2) { const q = g.createLinearGradient(0, -r, 0, r); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.beginPath(); g.moveTo(0, -r); g.bezierCurveTo(r * .9, -r * .3, r * .6, r * .8, 0, r); g.bezierCurveTo(-r * .6, r * .8, -r * .9, -r * .3, 0, -r); g.fill(); }
const PC = [['#ffd1dc', '#e8588a'], ['#fff1f4', '#f48fb1'], ['#ffd45c', '#f0922c']];
function shower() {
  const c = $('#shower'), g = c.getContext('2d'), W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5); c.width = W * d; c.height = H * d; const t0 = performance.now();
  const ps = Array.from({ length: Math.min(80, W / 9 | 0 + 34) }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * .9, v: H * (.22 + Math.random() * .22), r: 6 + Math.random() * 9, p: Math.random() * 6, c: PC[Math.random() * 3 | 0] }));
  (function f(ms) { const t = (ms - t0) / 1000; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (t > 5.5) { c.width = c.height = 1; return; } for (const p of ps) { g.save(); g.globalAlpha = 1 - ss(4, 5.4, t); g.translate(p.x + Math.sin(t * 1.4 + p.p) * 30, p.y + p.v * t); g.rotate(p.p + t * 1.1); g.scale(Math.cos(t * 2.4 + p.p), 1); petal(g, p.r, ...p.c); g.restore(); } requestAnimationFrame(f); })(t0);
}

/* ---------- hero: jhula over the moonlit Yamuna ---------- */
$$('.nm').forEach((n, j) => n.innerHTML = [...n.textContent].map((c, i) => `<i style="--i:${j * 5 + i}">${c}</i>`).join(''));
function leaf(g, l, w, c1, c2) { const q = g.createLinearGradient(-w, 0, w, 0); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, l * .25, w * .8, l * .8, 0, l); g.bezierCurveTo(-w * .8, l * .8, -w, l * .25, 0, 0); g.fill(); g.strokeStyle = '#ffffff30'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * .9); g.stroke(); }
function kadamba(g, x, y, r) { const rn = rngOf(9 + x * 3 | 0); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = rn() * TAU, k = Math.sqrt(rn()); g.strokeStyle = k > .7 ? '#ffe9a0' : ['#f7a928', '#ffbf45', '#e8851c'][i % 3]; g.lineWidth = r * .1; g.beginPath(); g.moveTo(x + Math.cos(a) * r * k * .6, y + Math.sin(a) * r * k * .6); g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); g.stroke(); } g.fillStyle = '#fff6d8'; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * r * 1.06, y + Math.sin(a) * r * 1.06, r * .07, 0, TAU); g.fill(); } }
function lotusOn(g, x, y, r, c = ['#ffe3ea', '#e2558a']) { g.save(); g.translate(x, y); for (const [n, sp, l, w] of [[7, 1.45, 1, .3], [5, .95, .82, .3], [3, .42, .66, .28]]) for (let i = 0; i < n; i++) { const a = lerp(-sp, sp, i / (n - 1)); g.save(); g.rotate(a); const q = g.createLinearGradient(0, -r * l, 0, 0); q.addColorStop(0, c[1]); q.addColorStop(.6, c[0]); q.addColorStop(1, '#fff'); g.fillStyle = q; g.strokeStyle = '#b52e6a55'; g.lineWidth = .7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * w, -r * l * .4, -r * w * .7, -r * l * .8, 0, -r * l); g.bezierCurveTo(r * w * .7, -r * l * .8, r * w, -r * l * .4, 0, 0); g.fill(); g.stroke(); g.restore(); } g.restore(); }
function pad(g, x, y, r) { g.fillStyle = '#0f6a5a'; g.beginPath(); g.ellipse(x, y, r, r * .3, 0, .15, TAU - .1); g.lineTo(x, y); g.fill(); g.strokeStyle = '#58c9a355'; g.lineWidth = 1; for (let i = 1; i < 9; i++) { const a = i / 9 * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .27); g.stroke(); } }
function heroSize(s) {
  const { W, H, d } = s, wide = W / H > 1.1, rn = rngOf(21); s.wide = wide; s.hz = H * (wide ? .74 : .585);
  s.R = wide ? Math.min(W * .2, H * .31) : Math.min(W * .4, H * .205); s.mx = wide ? W * .7 : W * .5; s.my = wide ? H * .41 : H * .325; s.by = wide ? H * .055 : H * .085;
  const b = s.bg = layer(W * d, s.hz * d), g = b.getContext('2d'); g.scale(d, d);
  let q = g.createLinearGradient(0, 0, 0, s.hz); q.addColorStop(0, '#060f2c'); q.addColorStop(.55, '#123a78'); q.addColorStop(1, '#3c8fa0'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { g.globalAlpha = .2 + rn() * .7; g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(rn() * W, rn() * s.hz * .8, rn() * 1.2 + .2, 0, TAU); g.fill(); } g.globalAlpha = 1;
  q = g.createRadialGradient(s.mx, s.my, s.R * .8, s.mx, s.my, s.R * 2.3); q.addColorStop(0, 'rgba(255,240,190,.62)'); q.addColorStop(.35, 'rgba(160,215,235,.24)'); q.addColorStop(1, 'rgba(120,190,230,0)'); g.fillStyle = q; g.fillRect(0, 0, W, s.hz);
  q = g.createRadialGradient(s.mx - s.R * .3, s.my - s.R * .3, s.R * .1, s.mx, s.my, s.R); q.addColorStop(0, '#fffdf0'); q.addColorStop(.7, '#fff0c4'); q.addColorStop(1, '#f7d98f'); g.fillStyle = q; g.beginPath(); g.arc(s.mx, s.my, s.R, 0, TAU); g.fill();
  g.save(); g.clip(); g.fillStyle = '#e9c98322'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(s.mx + (rn() - .5) * 1.8 * s.R, s.my + (rn() - .5) * 1.8 * s.R, s.R * (.08 + rn() * .26), s.R * (.06 + rn() * .18), rn() * 3, 0, TAU); g.fill(); } g.restore();
  // Vrindavan ghats
  const base = s.hz, u = Math.min(W, 900) / 100; const far = (o, col, k, n) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = W * (i + .2 + rn() * .6) / n + o, h = u * (7 + rn() * 10) * k, w = h * .5; g.beginPath(); g.moveTo(x - w * .5, base); g.lineTo(x - w * .5, base - h * .34); g.bezierCurveTo(x - w * .5, base - h * .72, x - w * .1, base - h * .8, x - w * .07, base - h * .95); g.lineTo(x, base - h * 1.14); g.lineTo(x + w * .07, base - h * .95); g.bezierCurveTo(x + w * .1, base - h * .8, x + w * .5, base - h * .72, x + w * .5, base - h * .34); g.lineTo(x + w * .5, base); g.fill(); g.fillRect(x - w * 1.2, base - h * .24, w * 2.4, h * .24); g.fillRect(x - .5, base - h * 1.3, 1, h * .2); } };
  far(0, '#2f7590', .9, 8); far(20, '#1b4d74', 1.05, 6); g.fillStyle = '#153f63'; g.fillRect(0, base - u * 1.3, W, u * 1.3);
  g.fillStyle = '#ffd46e'; for (let i = 0; i < 46; i++) { g.globalAlpha = .5 + rn() * .5; g.fillRect(rn() * W, base - u * (.3 + rn() * 2.4), 1.8, 2.4); } g.globalAlpha = 1;
  // kadamba tree
  const T = s.tree = layer(W * d, H * d), h = T.getContext('2d'); h.scale(d, d); const by = s.by, tw = Math.min(W * .1, 70), end = wide ? W * .44 : -20; let tg = h.createLinearGradient(W - tw * 2, 0, W, 0); tg.addColorStop(0, '#14323f'); tg.addColorStop(1, '#0a1c30');
  h.fillStyle = tg; h.beginPath(); h.moveTo(W + 10, s.hz + 40); h.lineTo(W - tw * .5, s.hz + 34); h.bezierCurveTo(W - tw * .1, s.hz * .7, W - tw * .5, s.hz * .4, W - tw * 1.2, by + 34); h.bezierCurveTo(W * .75, by + 6, W * .5 + end * .4, by + 14, end, by + 4); h.bezierCurveTo(W * .5 + end * .4, by - 4, W * .75, by - 14, W - tw * .6, by - 26); h.lineTo(W + 10, -10); h.fill();
  const lc = [['#0d3b46', '#175a58'], ['#114c4e', '#22785f'], ['#0a2c40', '#12504f'], ['#1b6a58', '#3f9a70']], sc = clamp(W / 700, .62, 1.05);
  const spots = []; for (let x = end - 10; x < W + 30; x += 11 * sc) spots.push([x, by - 8 + rn() * 20]);
  for (let pass = 0; pass < 3; pass++) for (const [x, y] of spots) { const edge = Math.abs(x - s.mx) / W, l = (34 + rn() * 26) * sc; h.save(); h.translate(x + (rn() - .5) * 20, y - 30 + pass * 14 + rn() * 12 + edge * 24 * rn()); h.rotate((rn() - .5) * 1.7); leaf(h, l, l * .27, ...lc[rn() * 4 | 0]); h.restore(); }
  for (let i = 0; i < 90; i++) { const l = (34 + rn() * 26) * sc; h.save(); h.translate(W - rn() * tw * 1.5, rn() * s.hz * .62); h.rotate(.5 + rn() * 1.2); leaf(h, l, l * .27, ...lc[rn() * 4 | 0]); h.restore(); }
  const n = wide ? 13 : 9; for (let i = 0; i < n; i++) { const x = lerp(end + 24, W - 14, (i + rn() * .5) / n); if (Math.abs(x - s.mx) < s.R * .5) continue; const y = by + 30 * sc + rn() * 34 * sc; h.strokeStyle = '#1b6a58'; h.lineWidth = 1.5; h.beginPath(); h.moveTo(x, by); h.lineTo(x, y); h.stroke(); kadamba(h, x, y, (11 + rn() * 5) * sc); }
  for (let i = 0; i < 6; i++) kadamba(h, W - rn() * tw * 1.1 - 8, by + 60 + i * s.hz * .085, (10 + rn() * 5) * sc);
  s.lot = (wide ? [[.56, .9, 1.1], [.63, .95, 1.4], [.93, .87, 1.2], [.87, .965, 1.7], [.8, .84, .8]] : [[.09, .655, .8], [.93, .7, 1], [.07, .83, 1.15], [.95, .88, 1.3], [.88, .625, .55]]).map((l, i) => ({ x: l[0] * W, y: l[1] * H, r: l[2] * Math.min(26, W * .062), p: i * 1.7 }));
  s.fly = Array.from({ length: 16 }, () => ({ x: rn() * W, y: H * (.12 + rn() * .5), p: rn() * 9, v: .3 + rn() * .6 }));
}
scene($('#hero'), $('#hero canvas'), (s, t) => {
  const { g, W, H, hz, d, cv } = s; if (!s.bg) return; const sy = Math.min(scrollY, H); if (calm) t = 1;
  g.fillStyle = '#071634'; g.fillRect(0, 0, W, H); g.drawImage(s.bg, 0, 0, W, hz);
  // swing
  const a = Math.sin(t * .95) * .052, py = s.by, plank = s.my + s.R * (s.wide ? .74 : .72), h = s.R * 2.02, k = h / 460, w = 400 * k;
  g.save(); g.translate(s.mx, py); g.rotate(a); const top = plank - py - 325 * k;
  for (const sx of [-1, 1]) { const x = sx * 156 * k; g.strokeStyle = '#c98a2c'; g.lineWidth = Math.max(1.6, 4 * k); g.beginPath(); g.moveTo(x * .96, 0); g.lineTo(x, plank - py); g.stroke(); const n = 26, L = plank - py; for (let i = 0; i < n; i++) { const u = i / n; g.fillStyle = i % 5 === 0 ? '#e2447c' : i % 2 ? '#ffb52e' : '#fff3da'; g.beginPath(); g.arc(x * lerp(.96, 1, u) + Math.sin(i * 1.3 + t) * 1, u * L, (i % 5 === 0 ? 9 : 7) * k + .5, 0, TAU); g.fill(); } }
  if (coupleImg.complete && coupleImg.naturalWidth) g.drawImage(coupleImg, -w / 2, top, w, h); g.restore();
  // water mirrors everything above it
  const st = slow ? 6 : 3; for (let y = 0; y < H - hz; y += st) { const src = hz - y * .92 - st; if (src < 0) break; const amp = 1 + y * .045, dx = Math.sin(y * .16 - t * 2.1) * amp + Math.sin(y * .05 + t * 1.1) * amp * .7; g.drawImage(cv, 0, src * d, W * d, st * d, dx - 4, hz + y, W + 8, st + .6); }
  let q = g.createLinearGradient(0, hz, 0, H); q.addColorStop(0, 'rgba(6,42,64,.18)'); q.addColorStop(.3, 'rgba(4,36,56,.62)'); q.addColorStop(1, 'rgba(4,37,47,.985)'); g.fillStyle = q; g.fillRect(0, hz, W, H - hz + 1);
  g.fillStyle = '#ffeebc'; for (let i = 0; i < 54; i++) { const y = hz + 4 + (i / 54) ** 1.5 * (H - hz) * .8, l = (6 + i * .7) * (.5 + .5 * Math.sin(t * 2.2 + i * 2.7)), x = s.mx + Math.sin(i * 12.9) * s.R * (.35 + i * .012); g.globalAlpha = .55 * (1 - i / 60); g.fillRect(x - l / 2, y, l, 1.5); } g.globalAlpha = 1;
  for (const l of s.lot) { const b = Math.sin(t * .9 + l.p) * 2.4; pad(g, l.x - l.r * .7, l.y + l.r * .16 + b * .5, l.r * 1.25); lotusOn(g, l.x, l.y + b, l.r); }
  g.drawImage(s.tree, 0, -sy * .12, W, H);
  for (const f of s.fly) { const b = Math.max(0, Math.sin(t * f.v * 2 + f.p)); const x = f.x + Math.sin(t * f.v + f.p) * 34, y = f.y + Math.cos(t * f.v * .8 + f.p) * 22; g.globalAlpha = b; q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, '#f8ffc0'); q.addColorStop(.25, 'rgba(226,255,120,.7)'); q.addColorStop(1, 'rgba(200,255,90,0)'); g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); } g.globalAlpha = 1;
}, heroSize).still = true;

/* ---------- kamal mandala ---------- */
function mandala(rings, fill) {
  let o = ''; rings.forEach(([n, r, l, w, c1, c2], j) => { let p = ''; const id = 'm' + (fill ? 'f' : 'l') + j; for (let i = 0; i < n; i++) p += `<path transform="rotate(${i / n * 360})" d="M0 ${-r + l * .12}C${-w} ${-r - l * .3} ${-w * .8} ${-r - l * .7} 0 ${-r - l}C${w * .8} ${-r - l * .7} ${w} ${-r - l * .3} 0 ${-r + l * .12}Z"/>${fill ? '' : `<circle transform="rotate(${(i + .5) / n * 360})" cy="${-r - l * .72}" r="3"/>`}`;
    o += `<g class="ring" data-k="${j % 2 ? -1 : 1}" ${fill ? `fill="url(#${id})" stroke="#fff1c9" stroke-width="1.6"` : 'fill="#f2c76714" stroke="#f2c767" stroke-width="1.6"'}>${fill ? `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>` : ''}${p}</g>`; });
  return `<svg viewBox="-420 -420 840 840">${o}${fill ? '<circle r="196" fill="#ffe08a"/><circle r="186" fill="#fff6e0"/><circle r="177" fill="none" stroke="#d99a2b" stroke-width="5" stroke-dasharray=".1 13.9" stroke-linecap="round"/>' : ''}</svg>`;
}
$('.mandala').innerHTML = mandala([[32, 300, 110, 30], [24, 220, 100, 28], [16, 140, 100, 27], [12, 70, 84, 19]]);
const wEl = $('.words'); wEl.innerHTML = wEl.textContent.trim().split(' ').map(w => `<span>${w}</span>`).join(' '); const wds = $$('span', wEl), rings0 = $$('.mandala .ring');

/* ---------- blue meets yellow and becomes green ---------- */
const stick = $('.stick'); let cp = 0;
{
  const c = $('.gl'), gl = c.getContext('webgl', { antialias: false, alpha: false }); let draw;
  if (gl) {
    const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', fs = `precision highp float;uniform vec2 r;uniform float t,p,w;
float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 q){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(q);q=mat2(1.6,1.2,-1.2,1.6)*q+3.1;a*=.5;}return s;}
void main(){vec2 u=gl_FragCoord.xy/r,q=gl_FragCoord.xy/min(r.x,r.y)*2.2;float a=mix(1.-u.y,u.x,w);
vec2 k=vec2(f(q+vec2(0,t*.06)),f(q+vec2(5.2,-t*.05)));float m=f(q+2.4*k+vec2(t*.04,p*2.)),e=((m-.5)*.95+(k.x-.5)*.35)*mix(1.,.5,smoothstep(.3,.5,p));
float g=h(gl_FragCoord.xy+floor(t*8.)*.0)*.5+.5;vec3 c=mix(vec3(.043,.11,.29),vec3(.03,.07,.2),u.y*.4);
float br=mix(-.75,.5,smoothstep(0.,.2,p)),yr=mix(1.75,.49,smoothstep(.3,.5,p)),b=smoothstep(.07,-.05,a+e-br),y=smoothstep(-.05,.07,a+e-yr);
vec3 B=mix(vec3(.07,.24,.60),vec3(.20,.48,.86),m*1.15),Y=mix(vec3(.96,.62,.10),vec3(1.,.86,.36),m*1.3);
c=mix(c,B*(.88+.16*g),b);c=mix(c,Y*(.93+.09*g),y);
float eg=(1.-smoothstep(0.,.09,abs(a+e-br)))*(1.-b)*.5+(1.-smoothstep(0.,.09,abs(a+e-yr)))*(1.-y)*.4;c+=eg*mix(vec3(.2,.5,1.),vec3(1.,.8,.3),step(.3,p))*g*.7*(1.-smoothstep(.45,.55,p));
float gr=smoothstep(.56,.8,p)*1.5,d=smoothstep(gr,gr-.16,abs(a-.5)+(m-.5)*.7+.03)*step(.561,p);vec3 G=mix(vec3(.02,.30,.25),vec3(.07,.52,.40),m*1.1);
float s=smoothstep(.0,.09,abs(gr-.08-(abs(a-.5)+(m-.5)*.7)));G=mix(vec3(.55,.80,.25),G,s);c=mix(c,G*(.92+.1*g),d);gl_FragColor=vec4(c,1.);}`;
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); const A = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(A); gl.vertexAttribPointer(A, 2, gl.FLOAT, false, 0, 0); const U = k => gl.getUniformLocation(pr, k), ur = U('r'), ut = U('t'), up = U('p'), uw = U('w');
      draw = (W, H, t) => { const k = Math.min(1, (slow ? 380 : 620) / Math.max(W, H)), w = W * k | 0, h = H * k | 0; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } gl.viewport(0, 0, w, h); gl.uniform2f(ur, w, h); gl.uniform1f(ut, t); gl.uniform1f(up, cp); gl.uniform1f(uw, W / H > 1.1 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }; }
  }
  if (!draw) draw = W => { stick.style.background = cp > .66 ? '#0f7a5c' : cp > .38 ? `linear-gradient(${W > innerHeight * 1.1 ? '90deg' : '180deg'},#2a62b8 50%,#ffc94a 50%)` : cp > .1 ? '#2a62b8' : '#0b1c4a'; };
  let pts = [];
  const when = $('.when'), big = $('.bigdate');
  scene(stick, $('.dust'), (s, t) => {
    const { g, W, H } = s; draw(W, H, calm ? 3 : t); g.clearRect(0, 0, W, H);
    const q = ss(.6, .84, cp), out = ss(.84, .9, cp); big.style.opacity = out; if (q <= 0 || out >= 1 || calm) return;
    const wide = W / H > 1.1; for (const p of pts) { const u = clamp((q - p.d * .3) / .7), e = u * u * (3 - 2 * u), sw = (1 - e) * (1 - e), a = p.a + (1 - e) * 5; const sx = p.s ? (wide ? W * (.8 + p.r * .3) : W * p.r2) : (wide ? W * (-.1 + p.r * .3) : W * p.r2), sy2 = wide ? H * p.r2 : p.s ? H * (.85 + p.r * .2) : H * (-.05 + p.r * .2); g.globalAlpha = clamp(q * 5 - p.d) * (1 - out); g.fillStyle = p.s ? p.c : e > .8 ? p.c : '#7db6ff'; const z = p.z * (1 + sw); g.fillRect(lerp(sx, p.x, e) + Math.cos(a) * 130 * sw * e * 3, lerp(sy2, p.y, e) + Math.sin(a) * 130 * sw * e * 3, z, z); } g.globalAlpha = 1;
  }, s => { // read the date's shape from the real text
    document.fonts.load('80px Rozha', '10 February 2027').then(() => { const c = layer(s.W, s.H), g = c.getContext('2d', { willReadFrequently: true }), o = stick.getBoundingClientRect(); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      for (const el of [$('b', big), $('em', big)]) { const r = el.getBoundingClientRect(), f = parseFloat(getComputedStyle(el).fontSize); g.font = `${f}px Rozha`; const m = g.measureText(el.textContent); g.fillText(el.textContent, r.left - o.left + r.width / 2, r.top - o.top + r.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
      const D = g.getImageData(0, 0, c.width, c.height).data, all = []; const st = 3; for (let y = 0; y < c.height; y += st) for (let x = 0; x < c.width; x += st) if (D[(y * c.width + x) * 4 + 3] > 120) all.push([x, y]); const N = Math.min(3600, all.length), k = all.length / N; pts = Array.from({ length: N }, (_, i) => { const [x, y] = all[i * k | 0]; return { x, y, d: Math.random(), a: Math.random() * TAU, r: Math.random(), r2: Math.random(), s: i % 2, z: 2 + Math.random() * 1.6, c: ['#ffe08a', '#ffc93c', '#fff3c4'][i % 3] }; }); });
  });
}
const cEl = Object.fromEntries($$('[data-c]').map(e => [e.dataset.c, e])), DAY = Date.parse('2027-02-10T11:00:00+05:30');
const tick = () => { let s = Math.max(0, (DAY - Date.now()) / 1000 | 0); if (!s) { $('.save').textContent = Date.now() - DAY < 5e7 ? 'The wedding is today' : 'Yash and Sapna were married on'; $('.count').style.display = 'none'; return; } for (const [k, v] of [['d', s / 86400 | 0], ['h', (s / 3600 | 0) % 24], ['m', (s / 60 | 0) % 60], ['s', s % 60]]) { const x = k === 'd' ? v : String(v).padStart(2, '0'); if (cEl[k].textContent != x) cEl[k].textContent = x; } }; tick(); setInterval(tick, 1000);

/* ---------- two days along the river ---------- */
const SKY = { dawn: ['#f7bfae', '#fff0d4', '#3b1440', '#a3164b'], morn: ['#bfe3dc', '#f6f4d6', '#16323f', '#a3164b'], noon: ['#fbe08a', '#fff6d6', '#3f1d10', '#a3164b'], haldi: ['#ffbe1f', '#ffe27a', '#4d0c38', '#8d0f45'], gold: ['#f79a5c', '#ffdc97', '#421029', '#7d0c3e'], dusk: ['#2c1c58', '#8c2f63', '#fff0d8', '#ffd06a'], night: ['#050f2c', '#123a6b', '#fff3da', '#ffd06a'], safa: ['#ee6a55', '#ffd98c', '#43082a', '#780a37'], red: ['#6d0a35', '#b01e4f', '#fff3da', '#ffd98a'], mid: ['#02081c', '#1c1f56', '#fff3da', '#ffd06a'] };
const D = [
  ['Day 1', 'Tuesday, 9 February', [
    ['8 AM', 'Welcome and high tea', 'dawn', 8, 'cup'], ['9 AM', 'Breakfast', 'dawn', 9, 'meal'],
    ['10:30 AM', 'Ganesh Pujan (Buki)', 'morn', 10.5, 'ganesh', 'Every good beginning is offered to Shri Ganesh first.'],
    ['11 AM', 'Pallav', 'morn', 11, 'pallav'], ['12 PM', 'Jasraj', 'morn', 12, 'kalash'],
    ['1 PM', 'Ghadi Puja', 'noon', 13, 'chakki', 'Wheat is ground by hand, with a wish for a home that is always full.'],
    ['1:30 PM', 'Lunch', 'noon', 13.5, 'meal'], ['3 PM', 'Haldi', 'haldi', 15, 'haldi', 'Turmeric for the couple, and for anyone standing close by.'],
    ['4 PM', 'High tea', 'gold', 16, 'cup'], ['6:30 PM', 'Baherana Saheb', 'dusk', 18.5, 'jyot', 'The light is lit and both families sing and pray to Jhulelal.'],
    ['8 PM', 'Engagement', 'night', 20, 'rings', 'Yash and Sapna exchange rings.'], ['9 PM', 'Dinner', 'night', 21, 'meal'], ['10 PM', 'Dhikh', 'night', 22, 'thal']]],
  ['Day 2', 'Wednesday, 10 February', [
    ['9 AM', 'Breakfast', 'dawn', 9, 'meal'], ['9:30 AM', 'Baraat', 'safa', 9.5, 'safa', 'The groom arrives with his family, music and dancing. Come ready to join in.'],
    ['11 AM', 'Wedding ceremony', 'red', 11, 'BIG'], ['1:30 PM', 'Lunch', 'noon', 13.5, 'meal'], ['4 PM', 'High tea', 'gold', 16, 'cup'],
    ['8 PM', 'Dinner', 'night', 20, 'meal'], ['12 AM', 'Bidaai', 'mid', 24, 'doli', 'At midnight, Sapna leaves for her new home with everyone’s blessings.']]]];
const G = 'stroke="#d9962b" stroke-width="2"', EM = {
  ganesh: `<path d="M-19-14C-28-20-27 4-15 2M19-14C28-20 27 4 15 2" fill="#f6b08c" ${G}/><path d="M-15-12C-15-25 15-25 15-12C15 0 10 4 7 5C7 14 4 21-4 21C-11 21-12 13-7 13C-4 13-5 17-2 16C1 15-1 9-3 4C-11 3-15-2-15-12Z" fill="#ffd0a8" ${G}/><path d="M-14-17L-9-30L-4-23L0-34L4-23L9-30L14-17Z" fill="#ffd25a" ${G}/><circle cx="-6.500" cy="-8" r="1.700"/><circle cx="6.500" cy="-8" r="1.700"/><path d="M-3-16V-11M0-17V-10M3-16V-11" stroke="#c22c5b" stroke-width="1.600"/><path d="M8 5l5 3" stroke="#fff" stroke-width="3"/>`,
  pallav: `<path d="M-30-14C-18-26-8-10-3 0L-10 6C-20-6-26-2-30-14Z" fill="#ffc93c" ${G}/><path d="M30-14C18-26 8-10 3 0L10 6C20-6 26-2 30-14Z" fill="#e2447c" ${G}/><path d="M-5 5L-15 25L-6 22L0 8L6 22L15 25L5 5Z" fill="#e2447c" ${G}/><path d="M-5 5L-15 25L-6 22L0 8Z" fill="#ffc93c" ${G}/><rect x="-9" y="-5" width="18" height="13" rx="6" fill="#1d8a72" ${G}/>`,
  kalash: `<path d="M-15 0C-20 12-12 22 0 22C12 22 20 12 15 0C10-5-10-5-15 0Z" fill="#e8a63a" ${G}/><path d="M-10-7H10V-2H-10Z" fill="#ffd25a" ${G}/><path d="M0-8C-12-10-18-18-20-24C-10-24-3-18 0-10C3-18 10-24 20-24C18-18 12-10 0-8Z" fill="#2c9a66"/><circle cy="-19" r="9" fill="#8a4b1c" ${G}/><path d="M0 4v12M-6 10H6" stroke="#c22c5b" stroke-width="3"/>`,
  chakki: `<ellipse cy="14" rx="27" ry="10" fill="#a98f7c" ${G}/><path d="M-22 3V10A22 8 0 0 0 22 10V3Z" fill="#8f7462" ${G}/><ellipse cy="3" rx="22" ry="8" fill="#d8c1ac" ${G}/><ellipse cy="3" rx="5" ry="2" fill="#4a2c1c"/><path d="M14 1V-18" stroke="#8a4b14" stroke-width="5"/><path d="M-6-2C-12-14-6-24-6-26M-6-10l-7-5M-6-14l6-5M-8-18l-6-4" stroke="#e2a020" stroke-width="3" fill="none"/>`,
  haldi: `<path d="M-24-2H24C22 14 12 20 0 20S-22 14-24-2Z" fill="#c9722a" ${G}/><ellipse cy="-2" rx="24" ry="7" fill="#ffb700" ${G}/><path d="M-10-4C-6-16 8-16 12-4Z" fill="#ffd23c"/><path d="M6-10L22-28" stroke="#2c9a66" stroke-width="4"/><path d="M22-28C16-34 28-38 30-30C36-26 28-20 22-28Z" fill="#ff8a1c"/>`,
  jyot: `<path d="M-28 6H28C20 20 10 22 0 22S-20 20-28 6Z" fill="#e2447c" ${G}/><path d="M-10-2H10L6 8H-6Z" fill="#ffd25a" ${G}/><path class="flame" d="M0-34C9-20 9-12 0-4C-9-12-9-20 0-34Z" fill="#ff9d2c"/><path d="M0-24C4-16 4-12 0-6C-4-12-4-16 0-24Z" fill="#fff3b0"/><g fill="#fff3da"><circle cx="-18" cy="12" r="2"/><circle cx="-9" cy="15" r="2"/><circle cy="16" r="2"/><circle cx="9" cy="15" r="2"/><circle cx="18" cy="12" r="2"/></g>`,
  rings: `<circle cx="-9" cy="5" r="15" fill="none" stroke="#ffd25a" stroke-width="5"/><circle cx="11" cy="5" r="15" fill="none" stroke="#f2a93a" stroke-width="5"/><path d="M-9-11L-17-20L-13-26H-5L-1-20Z" fill="#c6f4ff" stroke="#4aa8c0" stroke-width="1.500"/><path d="M-3-8A15 15 0 0 1 5-3" stroke="#ffd25a" stroke-width="5" fill="none"/>`,
  thal: `<ellipse cy="10" rx="30" ry="10" fill="#e8a63a" ${G}/><ellipse cy="8" rx="24" ry="7" fill="#ffe08a"/><path d="M-18 6V-8H-2V6Z" fill="#c22c5b" ${G}/><path d="M-10-8V6M-18-2H-2" stroke="#ffd25a" stroke-width="2"/><path d="M2 6C2-6 10-12 10-12S20-6 20 6Z" fill="#1d8a72" ${G}/><path d="M10-12c-4-8 4-8 4-14" stroke="#ff9d2c" stroke-width="3" fill="none"/><circle cx="-10" cy="-14" r="6" fill="#ffb52e"/>`,
  safa: `<path d="M-24 6C-30-14-12-26 4-24C22-22 28-8 24 6C10 0-10 0-24 6Z" fill="#e2305f" ${G}/><path d="M-24 6C-14-10 6-18 22-14M-20-8C-8-20 8-22 16-20M-25 0C-10-8 12-8 25-2" stroke="#ff9db4" stroke-width="2" fill="none"/><path d="M20 4C30 10 24 20 30 28L18 26C20 18 14 12 14 3Z" fill="#c22c5b" ${G}/><path d="M-6-18C-10-30-2-36 2-40C6-32 4-24-2-17Z" fill="#1d8a72" ${G}/><circle cx="-5" cy="-15" r="5" fill="#ffd25a" ${G}/>`,
  doli: `<path d="M-36-16C-14-24 14-24 36-16" stroke="#8a4b14" stroke-width="5" fill="none"/><path d="M-20-16C-14-32 14-32 20-16Z" fill="#ffc93c" ${G}/><path d="M-20-16H20V14H-20Z" fill="#e2305f" ${G}/><path d="M-20-16C-16 0-16 6-20 14H-8C-6 0-2-10 0-16C2-10 6 0 8 14H20C16 6 16 0 20-16Z" fill="#b01647"/><path d="M-22 14H22V20H-22Z" fill="#d9962b"/><path d="M-20-14H20" stroke="#ffe08a" stroke-width="4" stroke-dasharray=".1 6"/>` };
const PET = (a, k, c, w = 11) => `<path class="pt" style="--a:${a}deg;--k:${k}" d="M0 2C${-w}-10-${w * .8}-28 0-40C${w * .8}-28 ${w}-10 0 2Z" fill="${c}" stroke="#b52e6a" stroke-opacity=".5" stroke-width=".8"/>`;
const back = [-84, -56, -28, 0, 28, 56, 84].map(a => PET(a, 1, 'url(#lp1)')).join(''), front = [-66, 66, -36, 36, 0].map(a => PET(a, .76, 'url(#lp2)', 13)).join('');
const lotusSVG = e => `<svg viewBox="-52 -76 104 100"><ellipse cy="9" rx="46" ry="11" fill="#0f6a5a"/><ellipse cy="7" rx="40" ry="8" fill="#1c8f74"/>${back}<g class="emb" stroke-linejoin="round" stroke-linecap="round">${EM[e]}</g>${front}</svg>`;
const mealSVG = k => `<svg viewBox="-32 -32 64 64"><g class="leaf"><path d="M-29 6C-26-22 6-32 29-24C32 2 10 28-29 6Z" fill="#1c8f5e"/><path d="M-29 6C-8 2 12-8 29-24" stroke="#8fdca0" stroke-width="1.500" fill="none"/>${k === 'cup' ? '<path d="M-12-6H10V2C10 10 5 13-1 13S-12 10-12 2Z" fill="#c9722a" stroke="#ffd98a" stroke-width="1.500"/><path d="M-5-11c-2-4 2-5 0-9M3-11c-2-4 2-5 0-9" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' : '<circle r="11" fill="#ffd25a" stroke="#fff3da" stroke-width="1.500"/><circle cx="-3" cy="-2" r="4" fill="#fff"/><circle cx="4" cy="2" r="3" fill="#e2572b"/><circle cx="-1" cy="6" r="2.200" fill="#2c9a66"/>'}</g></svg>`;
const list = $('.list'); let side = 0;
list.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><linearGradient id="lp1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d63f7c"/><stop offset="1" stop-color="#ffc2d4"/></linearGradient><linearGradient id="lp2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f28ab0"/><stop offset="1" stop-color="#fff3f5"/></linearGradient></svg>` +
D.map(([h, sub, evs]) => `<header class="dayh" data-sky="${evs[0][2]}" data-h="${evs[0][3]}"><h2>${h}</h2><p>${sub}</p></header>` + evs.map(([tm, n, sk, hr, k, tx]) => {
  if (k === 'BIG') return `<article class="big" data-sky="${sk}" data-h="${hr}"><div class="kamal" aria-hidden="true">${mandala([[24, 300, 104, 38, '#7d0c3e', '#e2447c'], [18, 238, 110, 40, '#c22c62', '#f48fb1'], [14, 176, 104, 42, '#f07aa2', '#fff0f3']], 1)}</div><div class="txt"><time>${tm}</time><h3>${n}</h3><p>Yash and Sapna</p></div></article>`;
  const meal = k === 'meal' || k === 'cup'; side++; return `<article class="ev ${meal ? 'meal' : ''} ${side % 2 ? 'l' : ''}" style="--dx:${side % 2 ? -1 : 1}" data-sky="${sk}" data-h="${hr}"><div class="node" aria-hidden="true">${meal ? mealSVG(k) : lotusSVG(k)}</div><div class="txt"><time>${tm}</time><h3>${n}</h3>${tx ? `<p>${tx}</p>` : ''}</div></article>`; }).join('')).join('');
$('.boat').innerHTML = '<svg viewBox="-30 -36 60 60"><path d="M-27-4C-14 4 14 4 27-4C24 14 10 18 0 18S-24 14-27-4Z" fill="#c9722a" stroke="#ffd98a" stroke-width="2"/><g fill="#e2447c"><circle cx="-15" cy="6" r="3"/><circle cy="9" r="3"/><circle cx="15" cy="6" r="3"/></g><path class="flame" d="M0-30C8-16 8-8 0-2C-8-8-8-16 0-30Z" fill="#ff9d2c"/><path d="M0-20C4-12 4-8 0-4C-4-8-4-12 0-20Z" fill="#fff6c8"/></svg>';
const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('on', e.isIntersecting)), { rootMargin: '-14% 0px -14% 0px' });
$$('.ev,.big').forEach(e => io.observe(e));
const flow = $('.flow'), days = $('#days'), orb = $('.orb'), rp = $$('.river path'), boat = $('.boat'), stops = $$('[data-sky]'), kr = $$('.kamal .ring'), kamal = $('.kamal'); let tab = [], len = 0, curSky = '';
function layoutRiver() {
  const o = flow.getBoundingClientRect(), wide = innerWidth >= 860, A = wide ? 46 : 11, P = []; $$('.ev').forEach(e => { const dx = parseFloat(e.style.getPropertyValue('--dx')) > 0 ? 1 : -1; e.style.setProperty('--dx', dx * A + 'px'); });
  $$('.node,.kamal', list).forEach(n => { const r = n.getBoundingClientRect(); P.push([r.left - o.left + r.width / 2, r.top - o.top + r.height * (n.className === 'kamal' ? .5 : .78)]); });
  const x0 = P[0][0]; P.unshift([x0 + (wide ? 60 : 8), -60]); P.push([wide ? o.width / 2 : o.width * .5, o.height + 60]);
  let d = `M${P[0]}`; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], m = (b + y) / 2, w = wide ? 0 : i > 1 && y - b < 420 ? (i % 2 ? 1 : -1) * Math.min(30, (y - b) * .16) : 0; d += w ? `C${a - w * .5} ${lerp(b, y, .25)} ${(a + x) / 2 + w} ${lerp(b, y, .3)} ${(a + x) / 2 + w} ${m}S${x - w * .5} ${lerp(b, y, .8)} ${x} ${y}` : `C${a} ${m} ${x} ${m} ${x} ${y}`; } rp.forEach(p => p.setAttribute('d', d)); len = rp[3].getTotalLength(); rp[3].style.strokeDasharray = `${len} ${len}`; tab = []; const n = 260; for (let i = 0; i <= n; i++) { const p = rp[3].getPointAtLength(len * i / n); tab.push([p.y, p.x, len * i / n]); }
}
scene(days, $('.sky canvas'), (s, t, dt) => {
  const { g, W, H } = s; g.clearRect(0, 0, W, H); const m = { night: 2, mid: 2, dusk: 2, haldi: 1, noon: 1, gold: 1, safa: 1, red: 1 }[curSky] || 0; if (calm) return;
  s.ps ||= Array.from({ length: Math.min(34, 14 + W / 60 | 0) }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 9, v: .035 + Math.random() * .05, r: 5 + Math.random() * 7 }));
  s.a = s.m === m ? Math.min(1, (s.a || 0) + dt * 1.4) : Math.max(0, (s.a || 0) - dt * 2.5); if (s.a === 0 || s.m === undefined) s.m = m;
  if (s.m === 2) { for (let i = 0; i < 70; i++) { g.globalAlpha = s.a * (.2 + .6 * Math.sin(t * .9 + i * 2.3) ** 2); g.fillStyle = '#fff6d8'; g.fillRect((i * 97.3 % 100) / 100 * W, (i * 53.7 % 100) / 100 * H, 1.8, 1.8); } }
  for (const p of s.ps) { p.y += p.v * dt * (s.m === 2 ? -.35 : 1); if (p.y > 1.05) p.y = -.05; if (p.y < -.05) p.y = 1.05; const x = p.x * W + Math.sin(t * .8 + p.p) * 26, y = p.y * H;
    if (s.m === 2) { g.globalAlpha = s.a * Math.max(0, Math.sin(t * 1.3 + p.p)); const q = g.createRadialGradient(x, y, 0, x, y, 11); q.addColorStop(0, '#ffffd0'); q.addColorStop(.25, 'rgba(255,220,110,.6)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(x - 11, y - 11, 22, 22); }
    else { g.save(); g.globalAlpha = s.a * .8; g.translate(x, y); g.rotate(p.p + t * .7); g.scale(Math.cos(t * 1.6 + p.p), 1); petal(g, p.r, ...(s.m ? ['#ffcf3a', '#ee7a12'] : PC[0])); g.restore(); } } g.globalAlpha = 1;
});

/* ---------- venue: the peacock opens ---------- */
let vp = 0;
scene($('#venue'), $('#venue canvas'), (s, t) => {
  const { g, W, H } = s; if (calm) t = 1; g.drawImage(s.bg, 0, 0, W, H);
  const cx = W / 2, cy = H * .72, R = Math.min(W * .47, H * .6), o = ss(.16, .5, vp), sh = Math.sin(t * 9) * .006 * o;
  for (const [n, k, z] of [[25, 1, 1], [21, .82, .94], [17, .645, .86], [12, .475, .74]]) for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = u * 1.86 * o + sh * (i % 2 ? 1 : -1) + Math.sin(t * .8 + u * 3) * .01, l = R * k * lerp(.55, 1, o), x = cx + Math.sin(a) * l, y = cy - Math.cos(a) * l; g.strokeStyle = '#3c8f4e'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.sin(a * .9) * l * .5, cy - Math.cos(a * .9) * l * .5, x, y); g.stroke(); const w = R * .165 * z; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(s.eye, -w * .62, -w * .86, w * 1.24, w * 1.72); g.restore(); }
  // body
  g.save(); g.translate(cx, cy); const b = R / 200; g.scale(b, b); g.rotate(Math.sin(t * .7) * .02); for (let i = 0; i < 15; i++) { const a = lerp(-1.25, 1.25, i / 14) * o; g.save(); g.rotate(a); leaf(g, -70, 9, '#14746a', '#2fb59a'); g.restore(); }
  let q = g.createLinearGradient(-30, -90, 30, 60); q.addColorStop(0, '#2f7be8'); q.addColorStop(.5, '#1446b0'); q.addColorStop(1, '#0c7f86'); g.fillStyle = q; g.beginPath(); g.moveTo(-6, -104); g.bezierCurveTo(-24, -104, -22, -80, -14, -66); g.bezierCurveTo(-10, -40, -40, -12, -36, 24); g.bezierCurveTo(-32, 56, 32, 56, 36, 24); g.bezierCurveTo(40, -12, 14, -36, 10, -70); g.bezierCurveTo(10, -92, 6, -104, -6, -104); g.fill();
  g.strokeStyle = '#7fd6ff55'; g.lineWidth = 1.2; for (let r = 0; r < 6; r++) for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * 11 + (r % 2 ? 5 : 0), -18 + r * 11, 6, 0, Math.PI); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-10, -91, 8, 5, .1, 0, TAU); g.fill(); g.fillStyle = '#0c1040'; g.beginPath(); g.arc(-11, -91, 3, 0, TAU); g.fill(); g.fillStyle = '#e9b34a'; g.beginPath(); g.moveTo(-20, -94); g.lineTo(-38, -86); g.lineTo(-19, -84); g.fill();
  for (let i = -2; i <= 2; i++) { g.strokeStyle = '#2f7be8'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, -103); g.lineTo(-4 + i * 9, -126 + Math.abs(i) * 3); g.stroke(); g.fillStyle = '#5ee0d0'; g.beginPath(); g.arc(-4 + i * 9, -128 + Math.abs(i) * 3, 4, 0, TAU); g.fill(); }
  g.strokeStyle = '#ffd25a'; g.lineWidth = 3; g.setLineDash([.1, 5]); g.lineCap = 'round'; g.beginPath(); g.moveTo(-17, -58); g.quadraticCurveTo(0, -44, 12, -58); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d9962b'; g.lineWidth = 3; for (const x of [-12, 12]) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x, 70); g.moveTo(x - 9, 72); g.lineTo(x, 69); g.lineTo(x + 9, 72); g.stroke(); } g.restore();
  if (cowImg.complete && cowImg.naturalWidth) { const cw = Math.min(W * .37, 330), ch = cw * .733, inn = ss(.18, .46, vp), y = H * .985 - ch, nod = Math.sin(t * .9) * 1.5; for (const sx of [1, -1]) { g.save(); g.translate(cx + sx * lerp(W * .75, Math.min(W * .315, 420), inn), y + nod * sx); g.scale(sx, 1); g.drawImage(cowImg, -cw / 2, 0, cw, ch); g.restore(); } }
}, s => { const { W, H, d } = s, rn = rngOf(31); s.eye = featherEye(90); s.bg = layer(W * d, H * d); const g = s.bg.getContext('2d'); g.scale(d, d); let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#02081c'); q.addColorStop(.35, '#0b3f3c'); q.addColorStop(.8, '#1a6b4c'); q.addColorStop(1, '#062c2a'); g.fillStyle = q; g.fillRect(0, 0, W, H); const sc = clamp(W / 800, .6, 1.1);
  const lc = [['#0c4a40', '#17705a'], ['#0a3a38', '#125548'], ['#1b7a58', '#38a070']]; for (const sx of [0, 1]) { const x0 = sx ? W : 0; g.fillStyle = '#2a1c22'; g.beginPath(); g.moveTo(x0 - 18 * sc, H); g.bezierCurveTo(x0 - 8, H * .6, x0 - 14, H * .4, x0 - 10, 0); g.lineTo(x0 + 10, 0); g.bezierCurveTo(x0 + 14, H * .4, x0 + 8, H * .6, x0 + 18 * sc, H); g.fill(); for (let i = 0; i < 190; i++) { const r = Math.min(W * .3, 250) * Math.sqrt(rn()), a = rn() * TAU, l = (30 + rn() * 22) * sc; g.save(); g.translate(x0 + Math.cos(a) * r, H * .2 + Math.sin(a) * r * 1.05); g.rotate((rn() - .5) * 2); leaf(g, l, l * .27, ...lc[rn() * 3 | 0]); g.restore(); } for (let i = 0; i < 9; i++) { const r = Math.min(W * .26, 220) * rn(), a = rn() * TAU; kadamba(g, x0 + Math.cos(a) * r, H * .22 + Math.sin(a) * r, 11 * sc); } }
  for (let i = 0; i < 130; i++) { const x = rn() * W, y = H * (.86 + rn() * .14), h = 10 + rn() * 24; g.strokeStyle = rn() > .5 ? '#2f9a62' : '#1c6e4c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * .6, x + (rn() - .5) * 14, y - h); g.stroke(); } for (let i = 0; i < W / 26; i++) lotusOn(g, rn() * W, H * (.965 + rn() * .035), 8 + rn() * 7); }).still = false;

/* ---------- floating diyas ---------- */
{
  const ds = []; let mine = 0; const add = (x, z, m) => ds.push({ x, z, p: Math.random() * 9, m, b: 0 }); for (let i = 0; i < 15; i++) add(Math.random(), .06 + Math.random() * .94, 0);
  const S = scene($('#close'), $('#close canvas'), (s, t, dt) => {
    const { g, W, H } = s, hz = H * .42; if (calm) { t = 1; dt = 0; } g.clearRect(0, 0, W, H); let q = g.createLinearGradient(0, hz - 60, 0, H); q.addColorStop(0, 'rgba(18,58,107,0)'); q.addColorStop(.08, '#174a72'); q.addColorStop(.5, '#0a2a50'); q.addColorStop(1, '#050f2a'); g.fillStyle = q; g.fillRect(0, hz - 60, W, H);
    g.fillStyle = '#a8dcec'; for (let i = 0; i < 90; i++) { const z = (i / 90) ** 1.7, y = hz + z * (H - hz), l = 14 + z * 120; g.globalAlpha = .05 + .1 * Math.sin(t * 1.1 + i * 1.9) ** 2; g.fillRect((i * 61.8 % 100) / 100 * W + Math.sin(t * .4 + i) * 16 - l / 2, y, l, 1 + z); } g.globalAlpha = 1;
    ds.sort((a, b) => a.z - b.z); for (let i = ds.length - 1; i >= 0; i--) { const D = ds[i]; D.z -= dt * .035 * (.25 + D.z); D.b = Math.min(1, D.b + dt * 1.6); if (D.z < .035) { if (D.m || ds.length > 40) { ds.splice(i, 1); continue; } D.z = 1.04; D.x = Math.random(); D.b = 0; } }
    for (const D of ds) { const k = D.z ** 1.25, sz = (5 + 36 * k) * (D.m ? 1.2 : 1) * D.b, x = lerp(W / 2, D.x * W, .35 + .65 * D.z) + Math.sin(t * .5 + D.p) * 18 * k, y = hz + D.z ** 1.6 * (H - hz) + Math.sin(t * 1.4 + D.p) * 2 * k, fl = .88 + .12 * Math.sin(t * 11 + D.p); g.globalAlpha = clamp((D.z - .035) * 12);
      g.globalCompositeOperation = 'lighter'; q = g.createRadialGradient(x, y - sz * .4, 0, x, y - sz * .4, sz * 3.2 * fl); q.addColorStop(0, 'rgba(255,190,80,.6)'); q.addColorStop(1, 'rgba(255,140,30,0)'); g.fillStyle = q; g.fillRect(x - sz * 3.2, y - sz * 3.6, sz * 6.4, sz * 6.4); g.fillStyle = '#ffb84a'; for (let j = 0; j < 6; j++) { g.globalAlpha *= .8; g.fillRect(x - sz * .3 + Math.sin(t * 3 + j * 1.8) * sz * .16, y + sz * (.5 + j * .34), sz * .6, Math.max(1, sz * .1)); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp((D.z - .035) * 12);
      if (sz > 9) for (let j = 0; j < 7; j++) { const a = lerp(-1.4, 1.4, j / 6); g.save(); g.translate(x, y + sz * .1); g.rotate(a); g.fillStyle = D.m ? '#ff9ab8' : '#e2447c'; g.beginPath(); g.ellipse(0, -sz * .52, sz * .17, sz * .4, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = '#a8501c'; g.beginPath(); g.ellipse(x, y, sz * .62, sz * .3, 0, 0, Math.PI); g.fill(); g.fillStyle = '#ffd98a'; g.beginPath(); g.ellipse(x, y, sz * .62, sz * .13, 0, 0, TAU); g.fill(); g.fillStyle = '#fff3b0'; g.beginPath(); g.moveTo(x, y - sz * .75 * fl); g.quadraticCurveTo(x + sz * .2, y - sz * .2, x, y); g.quadraticCurveTo(x - sz * .2, y - sz * .2, x, y - sz * .75 * fl); g.fill(); } g.globalAlpha = 1;
  });
  const send = (x, z) => { mine++; add(x, z, 1); $('#dmsg').textContent = mine === 1 ? 'Your diya is on the river. Thank you for your blessing.' : `${mine} of your diyas are on the river.`; };
  $('#diya').addEventListener('click', () => send(.3 + Math.random() * .4, .62)); $('#close canvas').addEventListener('click', e => { const r = S.cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; if (y > .46) { const z = clamp((y - .42) / .58, .08, 1) ** (1 / 1.6); send(clamp(.5 + ((e.clientX - r.left) / r.width - .5) / (.35 + .65 * z)), z); } });
}

/* ---------- scroll ---------- */
const yEl = $('.yash'), sEl = $('.sapna'), wEn = $('.when'), inv = $('#invoke'), mand = $('.mandala'), cpl = $('#couple');
function onScroll() {
  const vh = innerHeight; const a = pass(inv); if (a > 0 && a < 1) { rings0.forEach((r, i) => r.style.transform = `rotate(${r.dataset.k * (a - .5) * (50 + i * 16)}deg) scale(${ss(.02 + i * .03, .45 + i * .03, a)})`); const r = wEl.getBoundingClientRect(), k = clamp((vh * .86 - r.top) / (vh * .3 + r.height * .8)) * (wds.length + 4); wds.forEach((w, i) => w.style.setProperty('--v', calm ? 1 : clamp((k - i) / 3, .14, 1))); }
  cp = prog(cpl); const y = ss(.1, .2, cp), s = ss(.38, .5, cp), o = 1 - ss(.56, .64, cp), w = ss(.72, .82, cp); yEl.style.opacity = y * o; yEl.style.transform = `translateY(${(1 - y) * -30}px)`; sEl.style.opacity = s * o; sEl.style.transform = `translateY(${(1 - s) * 30}px)`; wEn.style.opacity = w; wEn.style.visibility = w ? 'visible' : 'hidden';
  const fr = flow.getBoundingClientRect(); if (fr.top < vh && fr.bottom > 0) {
    const yy = vh * .56 - fr.top; let i = 1; while (i < tab.length - 1 && tab[i][0] < yy) i++; const [A, B] = [tab[i - 1], tab[i]], u = clamp((yy - A[0]) / ((B[0] - A[0]) || 1)), L = lerp(A[2], B[2], u); rp[3].style.strokeDashoffset = len - L; boat.style.transform = `translate(${lerp(A[1], B[1], u)}px,${lerp(A[0], B[0], u)}px) rotate(${clamp((B[1] - A[1]) * .5, -16, 16)}deg)`;
    let cur = stops[0]; for (const e of stops) if (e.getBoundingClientRect().top < vh * .5) cur = e; const sk = cur.dataset.sky, h = +cur.dataset.h; if (sk !== curSky) { curSky = sk; ['--s1', '--s2', '--ink', '--acc'].forEach((p, i) => days.style.setProperty(p, SKY[sk][i])); }
    const nt = h >= 18.5, f = nt ? (h - 17.5) / 7 : (h - 6.5) / 11.5; orb.classList.toggle('moon', nt); orb.style.opacity = sk === 'red' ? 0 : ''; orb.style.left = 8 + 84 * f + '%'; orb.style.top = 40 - 28 * Math.sin(f * Math.PI) + '%';
    const kp = pass(kamal); kr.forEach((r, i) => r.style.transform = `rotate(${r.dataset.k * (kp - .5) * 70}deg) scale(${ss(.1 + i * .02, .42, kp) * .5 + .5})`);
  }
  vp = pass($('#venue canvas'));
}
layoutRiver(); document.fonts.ready.then(() => { layoutRiver(); scrolled = true; });
new ResizeObserver(() => { layoutRiver(); scrolled = true; }).observe(list);
requestAnimationFrame(loop);
})();
