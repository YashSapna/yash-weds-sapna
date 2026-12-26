(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const pics = {}, pic = n => pics[n] ||= Object.assign(new Image(), { src: 'art/' + n + '?v=6' });
['basuri.webp', 'puff.webp', innerWidth / innerHeight > .5 ? 'swing-wide.webp' : 'swing.webp', 'sway.webp', 'petal.webp'].forEach(pic);
const ok = i => i.complete && i.naturalWidth, layer = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w | 0), height: Math.max(1, h | 0) });
let slow = false, avg = .016, goAt = 0, opened = false;

/* ---------- one shared WebGL painter; scenes copy its picture ---------- */
const GL = (() => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
  let dead = false; c.addEventListener('webglcontextlost', () => dead = true); const maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tex = new Map(), progs = {}, head = `precision highp float;varying vec2 v;uniform vec2 r;uniform float t;uniform sampler2D a,b;
float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 q){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(q);q=mat2(1.6,1.2,-1.2,1.6)*q+3.1;a*=.5;}return s;}
`;
  const src = {
    /* still water: mirrors the painted sky with slow ripples and a path of moonlight */
    water: `uniform float k,mx,fd;void main(){float y=v.y,z=1./(y+.05),as=r.x/r.y;vec2 q=vec2((v.x-.5)*as*z*1.2,z*1.7);float a1=n(q*vec2(1.7,2.6)+vec2(t*.12,t*.42)),a2=n(q*vec2(3.9,6.4)+vec2(-t*.16,t*.6)),w=(a1-.5)+.55*(a2-.5);
float e=.18+y*.9;vec2 s=vec2(v.x+w*.045*e,1.-min(.985,abs(y*k+w*.085*e)));vec3 c=texture2D(a,s).rgb;c=mix(c,texture2D(a,vec2(s.x+.012*e,s.y-.02*e)).rgb,.4);c*=mix(.86,.42,smoothstep(0.,.8,y));c=mix(c,vec3(.13,.09,.27),.20+.22*y);
float pw=exp(-pow((v.x-mx)*as/(.13+.30*y),2.)),gl=smoothstep(.60,.86,n(q*vec2(2.6,8.)+vec2(t*.2,t*.9)))*(.4+.6*a1);c+=vec3(1.,.90,.68)*gl*pw*.62*smoothstep(0.,.06,y)*(1.-.5*y);c+=vec3(.80,.60,.72)*smoothstep(.70,.95,a2)*.07;
c+=vec3(.90,.66,.68)*exp(-y*26.)*.20;gl_FragColor=vec4(mix(c,vec3(.075,.055,.205),smoothstep(.35,1.,y)*fd),1.);}`,
    /* the bansuri painting: colour soaks into the paper, the feather breathes */
    ink: `uniform float o,am,gl;void main(){float w=smoothstep(.50,.72,v.x)*smoothstep(.66,.30,v.y);vec2 u=v+am*w*vec2(.013*sin(t*.9-v.y*3.)+.004*sin(t*1.9+v.y*16.),.006*sin(t*1.1+v.x*7.));float sp=smoothstep(.085,.13,abs(v.x-.475));u+=am*sp*smoothstep(.42,.60,v.y)*.006*vec2(sin(t*.5+v.y*9.),cos(t*.6+v.x*8.));
vec4 c=texture2D(a,u);vec2 q=(v-vec2(.475,.55))*vec2(.59,1.);float d=length(q*vec2(1.25,.8))+(f(v*vec2(4.,6.8))-.5)*.42,k=mix(1.,smoothstep(o,o-.12,d),sp);float wv=pow(.5+.5*sin(v.y*6.-v.x*3.+t*1.),6.)*w;c.rgb*=1.+.30*wv;gl_FragColor=min(c,vec4(c.a))*k;}`,
    /* the couple on the swing moves, the evening behind them only drifts */
    swing: `uniform float an,sx,am;void main(){vec2 P=vec2(v.x*sx,v.y*1.5);vec2 c=vec2(.66,-.08),z=P-c;float ca=cos(an),sa=sin(an);vec2 rot=vec2(ca*z.x+sa*z.y,-sa*z.x+ca*z.y)+c-P;float m=texture2D(b,vec2(P.x,P.y/1.5)).r*step(P.x,1.0);vec2 D=rot*m;
float cl=(1.-m)*smoothstep(.10,.3,v.y+.3);D+=am*cl*vec2(.0035*sin(t*.35+P.y*7.)+.0018*sin(t*.8+P.y*19.+P.x*9.),.0022*sin(t*.42+P.x*8.));D+=am*m*smoothstep(.85,1.2,P.y)*smoothstep(.62,.0,P.x)*vec2(.004*sin(t*1.5+P.x*9.+P.y*6.),.005*sin(t*1.3+P.x*12.));
vec2 u=(P+D)/vec2(sx,1.5);vec3 k=texture2D(a,u).rgb;float g=f(P*2.4+vec2(-t*.03,t*.01));k+=vec3(1.,.70,.45)*pow(max(0.,g-.42),1.5)*(1.-m)*.55*(.7+.3*sin(t*.5));k*=1.+.03*sin(t*.4);gl_FragColor=vec4(k,1.);}`,
    /* the train opens like a hand fan, rattles, and light runs outward through the eyes */
    fan: `uniform float o,am;void main(){vec2 p=(v-vec2(.5,.7324))*vec2(2000.,1420.);float R=length(p),th=atan(p.x,-p.y),op=mix(.13,1.,o),rr=R/mix(.80,1.,o);th+=am*(.010*sin(t*.8+R*.003)+.0035*sin(t*31.+floor(th*26.)*2.1)*smoothstep(.75,1.,sin(t*.45)));float a0=th/op;vec2 u=vec2(sin(a0),-cos(a0))*rr/vec2(2000.,1420.)+vec2(.5,.7324);vec4 c=abs(a0)>2.10?vec4(0.):texture2D(a,u);
float lum=max(c.g,c.b),s=smoothstep(.25,.6,lum),w=pow(.5+.5*sin(R*.010-t*1.7+sin(th*3.)*.6),6.);c.rgb*=1.02+s*(.18+.75*w);c.rgb+=vec3(.02,.10,.09)*s*w*c.a;gl_FragColor=min(c,vec4(c.a))*step(0.,u.y)*step(u.y,1.);}`,
  };
  const prog = k => progs[k] ||= (() => { const s = (y, x) => { const o = gl.createShader(y); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(o)); return o; }, q = gl.createProgram(); gl.attachShader(q, s(gl.VERTEX_SHADER, 'attribute vec2 A;varying vec2 v;void main(){v=vec2(A.x*.5+.5,.5-A.y*.5);gl_Position=vec4(A,0.,1.);}')); gl.attachShader(q, s(gl.FRAGMENT_SHADER, head + src[k])); gl.bindAttribLocation(q, 0, 'A'); gl.linkProgram(q); q.u = {}; return q; })();
  const texOf = i => { let x = tex.get(i); if (!x) { x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); let I = i; if ((i.naturalWidth || 0) > maxT) { const q = maxT / Math.max(i.naturalWidth, i.naturalHeight); I = document.createElement('canvas'); I.width = i.naturalWidth * q; I.height = i.naturalHeight * q; I.getContext('2d').drawImage(i, 0, 0, I.width, I.height); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, I); for (const [p, y] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, y); tex.set(i, x); } return x; };
  return (k, W, H, cap, un, A, B) => { if (dead) return null; const q = Math.min(1, (slow ? cap * .62 : cap) / Math.max(W, H)), w = Math.max(2, W * q | 0), hh = Math.max(2, H * q | 0); if (c.width < w || c.height < hh) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, hh); }
    const g = prog(k); gl.useProgram(g); gl.viewport(0, c.height - hh, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const L = n => g.u[n] ??= gl.getUniformLocation(g, n); [A, B].forEach((i, j) => { if (i) { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, texOf(i)); gl.uniform1i(L('ab'[j]), j); } }); gl.uniform2f(L('r'), w, hh); for (const n in un) { const x = un[n]; Array.isArray(x) ? gl.uniform2f(L(n), ...x) : gl.uniform1f(L(n), x); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); return [c, 0, 0, w, hh]; };
})();
const put = (g, k, x, y, W, H, cap, un, A, B) => { const o = GL && GL(k, W, H, cap, un, A, B); if (o) g.drawImage(...o, x, y, W, H); return !!o; };

/* ---------- one loop, scenes only draw while on screen ---------- */
const scenes = [];
function scene(el, cv, draw, size, dprMax = 1.6) {
  const s = { el, cv, g: cv.getContext('2d'), draw, vis: false, W: 0, H: 0 };
  s.fit = () => { const W = cv.clientWidth, H = cv.clientHeight; if (!W || (s.W === W && Math.abs(s.H - H) < 90 && s.H)) return; s.d = Math.min(devicePixelRatio || 1, slow ? 1 : dprMax); s.W = W; s.H = H; cv.width = W * s.d; cv.height = H * s.d; size && size(s); s.drawn = 0; };
  new IntersectionObserver(e => { s.vis = e[e.length - 1].isIntersecting; if (s.vis) s.fit(); }, { rootMargin: '10%' }).observe(el); scenes.push(s); s.fit(); return s;
}
let last = 0, scrolled = true, px = 0, py = 0, tx = 0, ty = 0;
addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
addEventListener('scroll', () => scrolled = true, { passive: true });
function loop(ms) {
  requestAnimationFrame(loop); const t = ms / 1000, dt = Math.min(.05, t - last); last = t; px += (tx - px) * .05; py += (ty - py) * .05;
  if (opened && !document.hidden) { avg = avg * .97 + dt * .03; if (!slow && avg > .031) { slow = true; scenes.forEach(s => { s.H = 0; s.fit(); }); } }
  if (scrolled) { scrolled = false; onScroll(); }
  for (const s of scenes) if (s.vis && s.W && (goAt || s.el.id === 'hero')) { s.g.setTransform(s.d, 0, 0, s.d, 0, 0); s.draw(s, calm ? 2 : t, calm ? 0 : dt); }
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { scenes.forEach(s => s.fit()); layoutThread(); scrolled = true; }, 200); });
const pass = el => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight + r.height)); };

/* ---------- gate: the bansuri and mor pankh on paper; the flute opens the eye of the feather ---------- */
const gate = $('#gate'), PAPER = ['#fffaf0', '#fbeedb', '#f3dcc0'];
const tint = {}, puff = c => { if (tint[c]) return tint[c]; const I = pic('puff.webp'); if (!ok(I)) return null; const k = layer(256, 256), g = k.getContext('2d'); g.drawImage(I, 0, 0, 256, 256); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .90; g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.drawImage(I, 0, 0, 256, 256); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(I, 0, 0, 256, 256); return tint[c] = k; };
{
  const cv = $('canvas', gate), g = cv.getContext('2d'); let W, H, d, on = 0; const F = [.6262, .3137], notes = [], AR = 992 / 1683, HOLES = [.5455, .570, .595, .634, .674, .702, .735, .766], C = ['#2f8f8a', '#ee8a3c', '#cf1f4f', '#f3b52c'], src = [[.20, .27, 0], [.22, .50, 1], [.74, .64, 2], [.24, .76, 0], [.66, .78, 2], [.42, .44, 3]];
  const grains = Array.from({ length: 300 }, (_, i) => { const s = src[i % 6]; return { x: s[0], y: s[1], c: C[s[2]], a: Math.random() * TAU, v: .2 + Math.random() ** 2 * 1.3, z: .8 + Math.random() ** 3 * 3.6, d: Math.random() * .25 }; });
  const fit = () => { W = innerWidth; H = innerHeight; d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; };
  fit(); const onrs = () => opened || fit(); addEventListener('resize', onrs);
  (function draw(ms) {
    if (opened) return; const t = calm ? 2 : ms / 1000, e = goAt ? (ms - goAt) / 1000 : 0; if (goAt && e > (calm ? .6 : 4.3)) { opened = true; gate.remove(); removeEventListener('resize', onrs); return; }
    const z = calm ? 0 : Math.pow(clamp((e - 1.8) / 2.5), 2.1), I = pic('basuri.webp'); g.setTransform(d, 0, 0, d, 0, 0); if (calm) g.clearRect(0, 0, W, H); g.globalAlpha = calm && goAt ? clamp(1 - e / .6) : 1; g.imageSmoothingQuality = 'high';
    let v = g.createRadialGradient(W / 2, H * .42, 0, W / 2, H * .42, Math.hypot(W, H) * .62); PAPER.forEach((c, i) => v.addColorStop(i / 2, c)); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const h0 = Math.min(H * .76, W * 1.66), w0 = h0 * AR, X = W / 2 - w0 * .485, Y = H * .455 - h0 / 2 + Math.sin(t * .7) * 3;
    if (ok(I)) {
      on ||= ms; const rv = calm ? 1.4 : .10 + 1.15 * ss(.1, 3.0, (ms - on) / 1000), ex = lerp(X + F[0] * w0, W / 2, z), ey = lerp(Y + F[1] * h0, H / 2, z), S = Math.exp(z * Math.log(34)) * (1 + .05 * ss(.2, 1.7, e)), w = w0 * S, h = h0 * S;
      if (goAt && !calm && e > .5) for (const [i, [x, y, c]] of src.entries()) { const q = clamp((e - .5 - i * .10) / 2.2), P = puff(C[c]); if (!P || !q) continue; const r = w0 * (.22 + .85 * (1 - (1 - q) ** 3)) * lerp(1, 3, z); g.save(); g.globalAlpha = Math.min(1, q * 5) * (1 - ss(.55, 1, q)) * .9; g.translate(X + x * w0 + (x - .5) * w0 * .5 * q, Y + y * h0 + (y - .5) * h0 * .25 * q); g.rotate(i * 1.3 + q * .5); g.drawImage(P, -r, -r, r * 2, r * 2); g.restore(); }
      g.save(); g.translate(ex, ey); g.rotate(Math.sin(t * .6) * .010 * (1 - z) + z * .3); if (z > 0 || !put(g, 'ink', -F[0] * w, -F[1] * h, w, h, 1500, { t, o: rv, am: calm ? 0 : 1 - ss(1.2, 1.8, e) }, I)) g.drawImage(I, -F[0] * w, -F[1] * h, w, h); g.restore();
      if (z < .02) { g.globalCompositeOperation = 'lighter'; const T = calm ? 9 : goAt ? e * 7.5 : t * 2.1 % 14; HOLES.forEach((y, i) => { const k = Math.max(0, 1 - Math.abs(T - (goAt ? 7 - i + (T > 8 ? 8 : 0) : i)) / 1.3); if (!k) return; const x = X + w0 * .4775, yy = Y + y * h0, r = h0 * .034; v = g.createRadialGradient(x, yy, 0, x, yy, r); v.addColorStop(0, `rgba(255,236,170,${k})`); v.addColorStop(.35, `rgba(255,186,70,${k * .7})`); v.addColorStop(1, 'rgba(255,150,30,0)'); g.fillStyle = v; g.fillRect(x - r, yy - r, r * 2, r * 2); }); g.globalCompositeOperation = 'source-over'; }
    }
    if (goAt && !calm) for (const p of grains) { const q = clamp((e - .45 - p.d) / 2.4); if (!q || q === 1) continue; const k = 1 - (1 - q) ** 3, r = p.v * w0 * k; g.globalAlpha = (1 - q) * Math.min(1, q * 9); g.fillStyle = p.c; g.beginPath(); g.arc(X + p.x * w0 + Math.cos(p.a) * r, Y + p.y * h0 + Math.sin(p.a) * r + q * q * 90, p.z, 0, TAU); g.fill(); } g.globalAlpha = 1;
    if (goAt && !calm && e < 3) { for (let i = 0; i < 2; i++) if (e < 1.7) notes.push({ b: e, h: HOLES[Math.random() * 8 | 0], s: Math.random(), k: Math.random() * 9 | 0 }); g.textAlign = 'center'; for (const n of notes) { const u = (e - n.b) / (1.5 + n.s); if (u > 1) continue; const a = u * 5 + n.k, x = X + w0 * .478 + Math.sin(a) * w0 * .34 * u + (n.k % 2 ? 1 : -1) * w0 * .28 * u, y = Y + n.h * h0 - u * h0 * .55; g.globalAlpha = Math.sin(u * Math.PI) * .95; g.fillStyle = ['#8a1538', '#1d6f6c', '#c8791d'][n.k % 3]; g.font = `${15 + n.s * 17}px Georgia,serif`; g.save(); g.translate(x, y); g.rotate(Math.sin(a) * .3); g.fillText(n.k % 2 ? '♪' : '♫', 0, 0); g.restore(); } g.globalAlpha = 1; }
    if (z > 0) { const hr = Math.hypot(W, H) * .95 * ss(.30, 1, z); if (hr > 1) { g.globalCompositeOperation = 'destination-out'; v = g.createRadialGradient(W / 2, H / 2, hr * .35, W / 2, H / 2, hr); v.addColorStop(0, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.beginPath(); g.arc(W / 2, H / 2, hr, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; } }
    requestAnimationFrame(draw);
  })(performance.now());
}
const song = $('#song'), snd = $('#sound'); let want = true;
const play = () => { song.volume = .85; song.play().then(() => snd.setAttribute('aria-pressed', 'true')).catch(() => snd.setAttribute('aria-pressed', 'false')); };
function openGate() { if (goAt) return; goAt = performance.now(); gate.classList.add('go'); play(); scrollTo(0, 0); ['lotus-bloom.webp', 'sky.webp', 'clouds.webp', 'moon.webp', 'm1.webp', 'm2.webp', 'm3.webp', 'm4.webp', 'm5.webp', 'm6.webp', 'dona.webp', 'flame.webp', 'fan.webp', 'mayur.webp'].forEach(pic); setTimeout(() => { document.documentElement.classList.remove('locked'); document.body.classList.add('open'); snd.hidden = false; scrolled = true; if (!calm) shower(); }, calm ? 200 : 3300); }
$('#flute').addEventListener('click', openGate);
snd.addEventListener('click', () => { want = song.paused; if (want) play(); else { song.pause(); snd.setAttribute('aria-pressed', 'false'); } });
document.addEventListener('visibilitychange', () => { if (goAt) document.hidden ? song.pause() : want && play(); });

/* ---------- real lotus petals ---------- */
const petal = (g, x, y, s, r, tilt, a) => { const i = pic('petal.webp'); if (!ok(i)) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(r); g.scale(Math.cos(tilt), 1); g.drawImage(i, -s / 2, -s / 2, s, s * i.naturalHeight / i.naturalWidth); g.restore(); };
function shower() {
  const c = $('#shower'), g = c.getContext('2d'), W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5); c.width = W * d; c.height = H * d; const t0 = performance.now(), ps = Array.from({ length: Math.min(54, W / 12 + 22 | 0) }, () => { const z = Math.random(); return { x: Math.random() * W, y: -40 - Math.random() * H, v: H * (.16 + z * .24), s: 10 + z * z * 26, p: Math.random() * 6 }; }).sort((a, b) => a.s - b.s);
  (function f(ms) { const t = Math.max(0, ms - t0) / 1000; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (t > 7) { c.width = c.height = 1; return; } for (const p of ps) petal(g, p.x + Math.sin(t * 1.1 + p.p) * 34, p.y + p.v * t, p.s, p.p + t * .7, t * 1.5 + p.p, .94 * (1 - ss(5, 6.9, t))); requestAnimationFrame(f); })(t0);
}

/* ---------- the painted night: sky, moon and water ---------- */
function nightSky(s, hz, m, dusk = 0) { // composed once per size, then mirrored by the water
  const S = pic('sky.webp'), M = pic('moon.webp'), C = pic('clouds.webp'); if (!ok(S) || !ok(M) || !ok(C)) return null; const d = Math.min(s.d, 1500 / Math.max(s.W, hz)), c = layer(s.W * d, hz * d), g = c.getContext('2d'); g.scale(d, d); g.imageSmoothingQuality = 'high';
  const cover = I => { const k = Math.max(s.W / I.naturalWidth, hz / I.naturalHeight), w = I.naturalWidth * k, h = I.naturalHeight * k; g.drawImage(I, (s.W - w) * .5, hz - h, w, h); }, moon = () => { g.globalCompositeOperation = 'screen'; for (const [r, a] of [[3.2, .30], [1.55, .50]]) { const q = g.createRadialGradient(m.x, m.y, m.r * .8, m.x, m.y, m.r * r); q.addColorStop(0, `rgba(255,232,200,${a})`); q.addColorStop(.4, `rgba(255,190,190,${a * .34})`); q.addColorStop(1, 'rgba(220,150,200,0)'); g.fillStyle = q; g.fillRect(0, 0, s.W, hz); } g.globalCompositeOperation = 'source-over'; g.drawImage(M, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); };
  cover(S); if (!dusk) { moon(); cover(C); } else { cover(C); const q = g.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, `rgba(12,12,58,${dusk})`); q.addColorStop(1, `rgba(44,18,84,${dusk * .55})`); g.fillStyle = q; g.fillRect(0, 0, s.W, hz); moon(); } return c;
}
function water(s, t, hz, m, fd) { const { g, W, H } = s, h = H - hz; if (!put(g, 'water', 0, hz, W, h, 900, { t, k: h / hz, mx: m.x / W, fd }, s.bg)) { g.save(); g.globalAlpha = .5; g.translate(0, 2 * hz); g.scale(1, -1); g.drawImage(s.bg, 0, 0, W, hz); g.restore(); const q = g.createLinearGradient(0, hz, 0, H); q.addColorStop(0, 'rgba(7,30,58,.3)'); q.addColorStop(1, '#071634'); g.fillStyle = q; g.fillRect(0, hz, W, h); } }

/* ---------- hero: Radha and Krishna on the flower swing at dusk ---------- */
scene($('#hero'), $('#hero canvas'), (s, t, dt) => {
  const { g, W, H, wide, art, iw, ih, sx, x0 } = s, k = clamp(scrollY / H), I = pic(art), M = pic('sway.webp'), z = 1 + .05 * k + (calm ? 0 : .035 * (1 - ss(0, 6, (s.age = (s.age || 0) + (opened ? dt : 0))))); g.fillStyle = '#24123c'; g.fillRect(0, 0, W, H); if (!ok(I)) return;
  g.save(); g.translate(x0 + iw * .55, 0); g.scale(z, z); g.translate(-x0 - iw * .55 + px * -8, 0); g.imageSmoothingQuality = 'high'; const w = iw * sx; if (!ok(M) || !put(g, 'swing', x0 - 4, 0, w + 8, ih, 1700, { t, an: calm ? 0 : Math.sin(t * .95) * .017, sx, am: calm ? 0 : 1 }, I, M)) g.drawImage(I, x0 - 4, 0, w + 8, ih); g.restore();
  let q; if (wide) { q = g.createLinearGradient(iw * .92, 0, W, 0); q.addColorStop(0, 'rgba(58,22,78,0)'); q.addColorStop(.35, 'rgba(58,22,78,.60)'); q.addColorStop(1, 'rgba(40,16,66,.80)'); g.fillStyle = q; g.fillRect(iw * .9, 0, W, H); }
  else { q = g.createLinearGradient(0, ih * .77, 0, ih * .985); q.addColorStop(0, 'rgba(44,20,68,0)'); q.addColorStop(.45, 'rgba(42,19,64,.72)'); q.addColorStop(1, '#24123c'); g.fillStyle = q; g.fillRect(0, ih * .76, W, H - ih * .76); q = g.createRadialGradient(W / 2, H, 0, W / 2, H, W); q.addColorStop(0, 'rgba(190,70,110,.30)'); q.addColorStop(1, 'rgba(120,50,110,0)'); g.fillStyle = q; g.fillRect(0, H * .5, W, H * .5); }
  // petals and points of light on the evening breeze
  s.p ||= Array.from({ length: wide ? 44 : 28 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: Math.random() * 9 })); for (const p of s.p) { p.x -= (.018 + p.z * .03) * dt; p.y += (.022 + p.z * .035) * dt; if (p.x < -.05 || p.y > 1.02) { p.x = .25 + Math.random() * .85; p.y = -.03; } const q = 3 + p.z * 5, X = p.x * W + Math.sin(t * .8 + p.p) * 22, Y = p.y * H + Math.cos(t * 1.1 + p.p) * 9; g.save(); g.translate(X, Y); g.rotate(p.p + t * .8); g.scale(Math.cos(t * 1.7 + p.p), 1); g.globalAlpha = .92 * ss(-.03, .05, p.y) * ss(1, .85, p.y); g.fillStyle = ['#ffc4d6', '#f77fa2', '#e2456f', '#ffe3ea'][(p.p * 7 | 0) % 4]; g.beginPath(); g.moveTo(0, -q); g.quadraticCurveTo(q * .95, -q * .2, 0, q); g.quadraticCurveTo(-q * .95, -q * .2, 0, -q); g.fill(); g.restore(); }
  s.f ||= Array.from({ length: 22 }, () => [Math.random(), .1 + Math.random() * .85, Math.random() * 9, .3 + Math.random() * .6]); for (const [a, b, p, v] of s.f) { const x = a * W + Math.sin(t * v + p) * 34, y = b * H + Math.cos(t * v * .8 + p) * 22; g.globalAlpha = Math.max(0, Math.sin(t * v * 2 + p)) * .9; const q = g.createRadialGradient(x, y, 0, x, y, 8); q.addColorStop(0, '#fffbe0'); q.addColorStop(.25, 'rgba(255,226,150,.6)'); q.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = q; g.fillRect(x - 8, y - 8, 16, 16); } g.globalAlpha = 1;
}, s => { const { W, H } = s; s.wide = W / H > 1.1; s.ih = s.wide ? Math.max(H * 1.14, W / 1.76) : Math.min(W * 1.56, H * .72); s.iw = s.ih / 1.5; const n = s.iw >= W; s.art = n ? 'swing.webp' : 'swing-wide.webp'; s.sx = n ? 1 : 2.7; s.x0 = n ? (W - s.iw) * .45 : 0; pic(s.art); }, 2);

/* ---------- the turning mandala ---------- */
const RINGS = [1, 2, 3, 4, 5, 6].map(i => `m${i}.webp`), SPIN = [.035, -.05, .07, -.06, .085, -.11];
function mandala(s, t, D, from, to, open, turn) { // rings drawn on their own layer so light can sweep across the gold
  const px = Math.min(1500, D * s.d) | 0; if (!s.ml || Math.abs(s.ml.width - px) > 40) s.ml = layer(px, px); const c = s.ml, g = c.getContext('2d'), n = c.width; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, n, n);
  for (let i = to; i >= from; i--) { const I = pic(RINGS[i]), e = ss((5 - i) * .11, (5 - i) * .11 + .42, open); if (!ok(I) || !e) continue; const z = n * lerp(.55, 1, e) * (1 + .006 * Math.sin(t * .9 + i)); g.save(); g.globalAlpha = e; g.translate(n / 2, n / 2); g.rotate(t * SPIN[i] + (1 - e) * (i % 2 ? 2.2 : -2.2) + turn * (i % 2 ? -1 : 1) * (.5 + i * .12)); g.drawImage(I, -z / 2, -z / 2, z, z); g.restore(); }
  if (g.createConicGradient) { g.globalCompositeOperation = 'source-atop'; const q = g.createConicGradient(t * .55, n / 2, n / 2); for (const o of [0, .5]) { q.addColorStop(o, 'rgba(255,246,214,0)'); q.addColorStop(o + .07, 'rgba(255,246,214,.55)'); q.addColorStop(o + .15, 'rgba(255,246,214,0)'); } q.addColorStop(1, 'rgba(255,246,214,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); } return c;
}
/* shloka first, then its meaning, then the welcome: one frame, on its own clock */
const inv = $('#invoke'), iText = $('.i-text'); let ip = 0, ie = 0, iAt = 0; $$('.mean,.words', iText).forEach((p, j) => { let n = 0; p.innerHTML = p.textContent.trim().split(' ').map(w => `<span style="--i:${n++}">${w}</span>`).join(' '); });
function invokePlay() { if (iAt) return; iAt = 1; const a = $('.shloka'), r = a.getBoundingClientRect(), o = iText.getBoundingClientRect(); a.style.setProperty('--y', (o.top + o.height / 2 - r.top - r.height / 2) + 'px'); iText.classList.add('s1'); setTimeout(() => iText.classList.add('s2'), calm ? 0 : 4600); setTimeout(() => iText.classList.add('s3'), calm ? 0 : 8600); }
scene(inv, $('#invoke canvas'), (s, t, dt) => {
  const { g, W, H } = s; let q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * .6); q.addColorStop(0, '#0f4a5c'); q.addColorStop(.5, '#0a2950'); q.addColorStop(1, '#071634'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  s.st ||= Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random() * 1.3 + .3, Math.random() * 6]); g.fillStyle = '#ffeec2'; for (const [x, y, r, p] of s.st) { g.globalAlpha = .15 + .5 * Math.sin(t * .9 + p) ** 2; g.beginPath(); g.arc(x * W, y * H, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
  s.k = clamp((s.k || 0) + (iAt ? dt / 3.4 : 0)); const zm = calm ? 1 : ss(0, 1, s.k), open = calm ? 1 : ss(.15, .95, ie), D = Math.min(W * 1.02, H * .90) * lerp(1, W > H ? 1.9 : 2.1, zm), R = D * .5;
  q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R); q.addColorStop(0, `rgba(255,206,130,${.34 * open * (1 - .6 * zm)})`); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const c = mandala(s, t * 1.25, D, 0, 5, open * 1.05, zm * 1.6 + ip * 1.2); g.globalAlpha = lerp(1, .66, zm); g.drawImage(c, W / 2 - R, H / 2 - R, D, D); g.globalAlpha = 1;
  if (zm) { q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W * .62, H * .52)); q.addColorStop(0, `rgba(7,24,56,${.72 * zm})`); q.addColorStop(.6, `rgba(7,24,56,${.52 * zm})`); q.addColorStop(1, 'rgba(7,24,56,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
}, 0, 1.8); pic('pond.webp');

/* ---------- gulal: real flowing powder (a small fluid simulation on the GPU) ---------- */
const Fluid = cv => {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  let dead = false; cv.addEventListener('webglcontextlost', () => dead = true); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const sh = (y, x) => { const o = gl.createShader(y); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; }, VS = sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 A;out vec2 v;void main(){v=A*.5+.5;gl_Position=vec4(A,0.,1.);}');
  const P = body => { const q = gl.createProgram(); gl.attachShader(q, VS); gl.attachShader(q, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;precision highp sampler2D;in vec2 v;out vec4 o;uniform sampler2D a,b;uniform vec2 e;uniform float as,dt,k,r,m,t,ha;uniform vec2 p,hs;uniform vec4 c;
float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float f(vec2 q){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(q);q=mat2(1.6,1.2,-1.2,1.6)*q+3.1;w*=.5;}return s;}
void main(){${body}}`)); gl.bindAttribLocation(q, 0, 'A'); gl.linkProgram(q); const u = {}; return { q, u: x => u[x] ??= gl.getUniformLocation(q, x) }; };
  const adv = P('vec2 u=v-dt*texture(a,v).xy/vec2(as,1.);o=texture(b,u)/(1.+k*dt);'), spl = P('vec2 d=(v-p)*vec2(as,1.);float g=exp(-dot(d,d)/(r*r));vec4 s=texture(a,v);o=m>.5?s+vec4(normalize(d+1e-5)*c.x*g*smoothstep(0.,r*.5,length(d)),0.,0.):s+c*g;'),
    crl = P('float L=texture(a,v-vec2(e.x,0)).y,R=texture(a,v+vec2(e.x,0)).y,B=texture(a,v-vec2(0,e.y)).x,T=texture(a,v+vec2(0,e.y)).x;o=vec4(.5*(R-L-T+B),0,0,1);'), vor = P('float L=abs(texture(b,v-vec2(e.x,0)).x),R=abs(texture(b,v+vec2(e.x,0)).x),B=abs(texture(b,v-vec2(0,e.y)).x),T=abs(texture(b,v+vec2(0,e.y)).x),C=texture(b,v).x;vec2 F=vec2(T-B,L-R);F/=length(F)+1e-4;vec2 w=vec2(n(v*vec2(as,1.)*3.+t*.21)-.5,n(v*vec2(as,1.)*3.+vec2(9.,-t*.17))-.5);o=vec4(clamp(texture(a,v).xy+F*C*k*dt+w*.10*dt,-3.,3.),0,1);'),
    dvg = P('float L=texture(a,v-vec2(e.x,0)).x,R=texture(a,v+vec2(e.x,0)).x,B=texture(a,v-vec2(0,e.y)).y,T=texture(a,v+vec2(0,e.y)).y;vec2 C=texture(a,v).xy;if(v.x<e.x)L=-C.x;if(v.x>1.-e.x)R=-C.x;if(v.y<e.y)B=-C.y;if(v.y>1.-e.y)T=-C.y;o=vec4(.5*(R-L+T-B),0,0,1);'),
    prs = P('o=vec4((texture(a,v-vec2(e.x,0)).x+texture(a,v+vec2(e.x,0)).x+texture(a,v-vec2(0,e.y)).x+texture(a,v+vec2(0,e.y)).x-texture(b,v).x)*.25,0,0,1);'), grd = P('o=vec4(texture(a,v).xy-.5*vec2(texture(b,v+vec2(e.x,0)).x-texture(b,v-vec2(e.x,0)).x,texture(b,v+vec2(0,e.y)).x-texture(b,v-vec2(0,e.y)).x),0,1);'),
    shw = P(`vec2 A=v*vec2(as,1.);vec2 w=vec2(f(A*5.+t*.05),f(A*5.+vec2(7.,-t*.04)))-.5;vec2 u=v+w*.040/vec2(as,1.);vec4 d=texture(a,u);float b1=f(A*8.+w*3.+t*.03);float T=d.a*(.45+1.1*b1);float g=h(floor(gl_FragCoord.xy));
float x1=texture(a,u+vec2(.012/as,0)).a-texture(a,u-vec2(.012/as,0)).a,y1=texture(a,u+vec2(0,.012)).a-texture(a,u-vec2(0,.012)).a;float b2=f((A+vec2(-.012,.014))*8.+w*3.+t*.03);float cv=1.-exp(-T*1.9);cv=clamp(cv+(g-.5)*1.7*cv*(1.-cv),0.,1.);
vec3 C=d.rgb/max(d.a,1e-3);float Y=dot(C,vec3(.3,.59,.11));C=max(mix(vec3(Y),C,1.55),0.);C/=pow(max(max(C.r,max(C.g,C.b)),.2),.75);float lt=clamp(.5+(x1*.55-y1*.75)*.55/(1.+d.a)+(b1-b2)*2.1,0.,1.);C=mix(C*mix(vec3(.72),C,.5),min(C*1.04+.07,vec3(1.)),lt);C+=vec3(1.,.96,.9)*pow(lt,5.)*.22;vec2 z=v-.5;vec3 pp=mix(vec3(1.,.982,.945),vec3(.985,.905,.80),clamp(dot(z,z)*1.7,0.,1.))*(.985+.03*n(gl_FragCoord.xy*.35));
vec3 K=mix(pp,C,cv);K*=.965+.07*g;vec2 q=(v-p)/hs;float H=ha*smoothstep(1.25,.45,length(q)+(b1-.5)*.7);K=mix(K,vec3(1.,.975,.935),H*.86);o=vec4(K,1.);`);
  const tx = (w, hh) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [q, y] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, y); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, hh, 0, gl.RGBA, gl.HALF_FLOAT, null); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { x, b, w, h: hh }; };
  { const q = tx(4, 4); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null; gl.deleteTexture(q.x); gl.deleteFramebuffer(q.b); }
  let V, D, C, Q, R, asp = 1; const dbl = (w, hh) => ({ a: tx(w, hh), b: tx(w, hh), swap() { [this.a, this.b] = [this.b, this.a]; } }), free = o => o && (o.a ? [o.a, o.b] : [o]).forEach(z => { gl.deleteTexture(z.x); gl.deleteFramebuffer(z.b); });
  const go = (pr, dst, A, B, U = {}) => { gl.useProgram(pr.q); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.b : null); gl.viewport(0, 0, dst ? dst.w : cv.width, dst ? dst.h : cv.height); [A, B].forEach((z, i) => { if (!z) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, z.x); gl.uniform1i(pr.u('ab'[i]), i); }); if (A) gl.uniform2f(pr.u('e'), 1 / A.w, 1 / A.h); gl.uniform1f(pr.u('as'), asp); for (const i in U) { const x = U[i]; Array.isArray(x) ? gl['uniform' + x.length + 'f'](pr.u(i), ...x) : gl.uniform1f(pr.u(i), x); } gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return {
    fit(W, H) { asp = W / H; const q = Math.min(1.25, (slow ? 760 : 1250) / Math.max(W, H)); cv.width = W * q | 0; cv.height = H * q | 0; [V, D, C, Q, R].forEach(free); const s = slow ? 80 : 128, y = slow ? 300 : 560, dim = n => asp > 1 ? [n * asp | 0, n] : [n, n / asp | 0]; V = dbl(...dim(s)); Q = dbl(...dim(s)); C = tx(...dim(s)); R = tx(...dim(s)); D = dbl(...dim(asp > 1 ? y : y * .8 | 0)); },
    vel(x, y, vx, vy, r) { go(spl, V.b, V.a, 0, { p: [x, 1 - y], r, m: 0, c: [vx, -vy, 0, 0] }); V.swap(); }, blow(x, y, f, r) { go(spl, V.b, V.a, 0, { p: [x, 1 - y], r, m: 1, c: [f, 0, 0, 0] }); V.swap(); },
    dye(x, y, [R1, G1, B1], amt, r) { go(spl, D.b, D.a, 0, { p: [x, 1 - y], r, m: 0, c: [R1 * amt, G1 * amt, B1 * amt, amt] }); D.swap(); },
    step(dt, t, fade) { go(crl, C, V.a); go(vor, V.b, V.a, C, { k: 26, dt, t }); V.swap(); go(dvg, R, V.a); for (let i = 0; i < (slow ? 8 : 16); i++) { go(prs, Q.b, Q.a, R); Q.swap(); } go(grd, V.b, V.a, Q.a); V.swap(); go(adv, V.b, V.a, V.a, { dt, k: .55 }); V.swap(); go(adv, D.b, V.a, D.a, { dt, k: fade }); D.swap(); },
    draw(t, ha, p, hs) { go(shw, null, D.a, 0, { t, ha, p: [p[0], 1 - p[1]], hs }); }, get ok() { return !dead; } };
};

/* ---------- the Holi story: plays by itself when it comes into view ---------- */
const stick = $('.stick'); let cp = 0;
const story = (() => {
  const RGB = { pink: [.97, .16, .50], rose: [.98, .42, .62], saff: [1, .53, .10], yell: [1, .80, .14], teal: [.05, .66, .68], blue: [.20, .52, .96], sky: [.36, .74, .98], leaf: [.36, .76, .30], viol: [.60, .36, .88], crim: [.88, .07, .25] }, hex = c => `rgb(${RGB[c].map(v => v * 255 | 0)})`;
  const B = [0, 3.6, 9.6, 15.6, 21.2], END = 21.2; // opening line, Yash, Sapna, together, the reveal
  const jets = [], grains = [], puffs = []; let T = -1, seen = false, n = 0, beat = -1, F = null, tried = false, pts = [], halo = 0, clear = 0, pinned = false, boom = false; const big = $('.bigdate'), glc = $('.gl'), btn = $('.skip');
  // a handful of colour: thrown from (x0,y0), bursting at (x1,y1); all in fractions of the screen
  const J = (at, x0, y0, x1, y1, c, amt = 1, r = .13) => ({ at, x0, y0, x1, y1, c, amt, r });
  const wide = () => innerWidth / innerHeight > 1.1;
  const cues = () => { const w = wide(), y = B[1], s = B[2], u = B[3], e = B[4]; return [
    J(.15, -.05, .95, .20, .74, 'pink', 1.1, .16), J(.45, 1.05, .95, .80, .72, 'yell', 1.1, .16), J(1.0, -.05, .05, .20, .22, 'teal', .9, .14), J(1.35, 1.05, .05, .80, .22, 'saff', 1, .15),
    J(y, -.05, .62, .30, .34, 'saff', 1.2, .17), J(y + .15, 1.05, .20, .72, .28, 'yell', 1.2, .16), J(y + .5, -.05, .15, .22, .18, 'crim', .8, .11),
    J(y + 2.3, 1.05, .90, .70, .72, 'blue', 1.3, .18), J(y + 2.45, -.05, .92, .28, .74, 'teal', 1.3, .18), J(y + 2.9, .5, 1.08, .5, .88, 'yell', 1, .13), J(y + 3.4, 1.05, .45, .90, .52, 'sky', .9, .12),
    J(s, 1.05, .62, .70, .32, 'viol', 1.0, .16), J(s + .15, -.05, .20, .28, .26, 'sky', 1.1, .16), J(s + .5, 1.05, .12, .80, .16, 'rose', 1, .13),
    J(s + 2.3, -.05, .90, .30, .72, 'pink', 1.4, .19), J(s + 2.45, 1.05, .92, .72, .74, 'crim', 1.1, .16), J(s + 2.9, .5, 1.08, .5, .88, 'yell', 1, .13), J(s + 3.4, -.05, .45, .10, .52, 'saff', .9, .12),
    J(u, -.05, .5, w ? .30 : .26, .5, 'blue', 1.5, .20), J(u, 1.05, .5, w ? .70 : .74, .5, 'pink', 1.5, .20), J(u + .7, -.05, .85, .36, .78, 'yell', 1.1, .15), J(u + .7, 1.05, .15, .64, .20, 'saff', 1.1, .15), J(u + 1.5, .1, 1.08, .3, .86, 'teal', 1, .14), J(u + 1.5, .9, -.08, .7, .12, 'viol', 1, .14),
    ...[['pink', .04, .10], ['yell', .5, .02], ['teal', .96, .10], ['saff', 1, .5], ['viol', .94, .92], ['pink', .5, .99], ['blue', .05, .92], ['leaf', 0, .5]].map(([c, x, z], i) => J(e - .35 + i * .07, .5, .5, x, z, c, 1.5, w ? .20 : .17)), J(e + 1.5, -.05, .3, .04, .3, 'saff', 1.1, .13), J(e + 1.7, 1.05, .7, .97, .72, 'crim', 1.0, .13), J(e + 2.6, 1.05, .28, .97, .28, 'sky', 1, .13), J(e + 2.8, -.05, .74, .03, .72, 'yell', 1.1, .13)].sort((a, b) => a.at - b.at); };
  let list = cues(), li = 0; const SP = [[.5, .5]];
  const spawn = (j, k = 1) => { for (let i = 0; i < 46 * k; i++) { if (grains.length > 900) grains.shift(); const dx = j.x1 - j.x0, dy = j.y1 - j.y0, a = Math.random() * TAU, v = Math.random() ** 1.6 * .55; grains.push({ x: lerp(j.x0, j.x1, .55 + .4 * Math.random()), y: lerp(j.y0, j.y1, .55 + .4 * Math.random()), vx: dx * .5 + Math.cos(a) * v, vy: dy * .5 + Math.sin(a) * v, c: hex(j.c), z: .7 + Math.random() ** 4 * 3.8, l: 1 + Math.random() * 1.2, b: 0 }); } };
  const setBeat = b => { if (b === beat) return; beat = b; stick.dataset.b = b; clear = b === 4 ? .9 : b > 0 ? 1.0 : 0; boom = b === 4; btn.textContent = b === 4 ? 'Play again' : 'Skip to the date'; };
  const S = scene(stick, $('.dust'), (s, t, dt0) => {
    const { g, W, H } = s, now = performance.now(), dt = Math.min(1, (now - (s.last || now)) / 1000); s.last = now; if (!tried) { tried = true; F = calm ? null : Fluid(glc); if (F) F.fit(W, H); else glc.style.display = 'none'; } const f = F && F.ok;
    if (T >= 0) T += dt; let b = -1; if (T >= 0) { b = 0; for (let i = 1; i < 5; i++) if (T >= B[i]) b = i; } if (b >= 0) setBeat(b);
    while (T >= 0 && li < list.length && list[li].at <= T) { const j = list[li++]; if (T - j.at < 1.5) { jets.push({ ...j, b: now }); if (!calm) spawn(j); } }
    // after the reveal the colours keep drifting around the edge
    if (T > END + 4 && !calm && now - (s.amb || 0) > 2300) { s.amb = now; const k = Object.keys(RGB), sd = Math.random() < .5, x = sd ? (Math.random() < .5 ? 0 : 1) : Math.random(), y = sd ? Math.random() : (Math.random() < .5 ? 0 : 1); jets.push({ x0: lerp(.5, x, 1.15), y0: lerp(.5, y, 1.15), x1: lerp(.5, x, .94), y1: lerp(.5, y, .94), c: k[Math.random() * k.length | 0], amt: .8, r: .12, b: now }); }
    clear = Math.max(0, clear - dt); const n1 = Math.min(3, Math.max(1, Math.round(dt / .016))), sd = Math.min(.022, dt / n1);
    if (f) { if (boom) { boom = false; F.blow(.5, .5, 2.6, .34); } for (let q = 0; q < n1; q++) { for (let i = jets.length - 1; i >= 0; i--) { const j = jets[i], u = (now - j.b) / 620; if (u > 1) { F.blow(j.x1, j.y1, 1.0, j.r * 1.3); F.dye(j.x1, j.y1, RGB[j.c], j.amt * .75, j.r); jets.splice(i, 1); continue; } const e1 = 1 - (1 - u) ** 2, x = lerp(j.x0, j.x1, e1), y = lerp(j.y0, j.y1, e1), as = W / H, k = sd * 60; F.vel(x, y, (j.x1 - j.x0) * as * 1.1 * k * (1 - u), (j.y1 - j.y0) * 1.1 * k * (1 - u), j.r * .8); F.dye(x + (Math.random() - .5) * .05, y + (Math.random() - .5) * .05, RGB[j.c], j.amt * .055 * k, j.r * (.45 + .6 * u)); }
        if (T > B[3] + .8 && T < END - .3) { F.vel(.5 - .22, .5, 0, .030, .16); F.vel(.5 + .22, .5, 0, -.030, .16); } F.step(sd, t, clear ? 2.4 : T > END ? .05 : .14); }
      const L = b === 4 ? .97 : b < 0 ? 0 : .80; halo += (L - halo) * Math.min(1, dt * (b === 4 ? 1.1 : 1.6)); F.draw(t, halo, [.5, b === 4 ? .49 : .47], wide() ? (b === 4 ? [.42, .52] : [.34, .42]) : (b === 4 ? [.60, .50] : [.60, .34])); g.clearRect(0, 0, W, H);
    } else { const q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * .6); PAPER.forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; g.fillRect(0, 0, W, H); for (const j of jets.splice(0)) puffs.push({ x: j.x1, y: j.y1, c: hex(j.c), r: j.r * 2.3, b: now, a: j.at || 1 }); for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i], u = (now - p.b) / 9000, P = puff(p.c); if (u >= 1) { puffs.splice(i, 1); continue; } if (!P) continue; const r = p.r * Math.max(W, H) * (.5 + .5 * (1 - (1 - Math.min(1, u * 7)) ** 3) + u * .2); g.save(); g.globalAlpha = Math.min(1, u * 40) * (1 - u) * .85; g.translate(p.x * W, p.y * H); g.rotate(p.a + (calm ? 0 : u * .4)); g.drawImage(P, -r, -r, r * 2, r * 2); g.restore(); } const h = g.createRadialGradient(W / 2, H * .48, 0, W / 2, H * .48, Math.max(W * .55, H * .36)); h.addColorStop(0, 'rgba(255,249,238,.9)'); h.addColorStop(.6, 'rgba(255,249,238,.6)'); h.addColorStop(1, 'rgba(255,249,238,0)'); if (b >= 0) { g.fillStyle = h; g.fillRect(0, 0, W, H); } }
    for (let i = grains.length - 1; i >= 0; i--) { const p = grains[i]; p.b += dt; if (p.b > p.l) { grains.splice(i, 1); continue; } const k = Math.exp(-2.4 * dt); p.vx *= k; p.vy = p.vy * k + .16 * dt; p.x += p.vx * dt * (H / W > 1 ? 1.5 : 1); p.y += p.vy * dt; g.globalAlpha = Math.min(1, (1 - p.b / p.l) * 2); g.fillStyle = p.c; g.beginPath(); g.arc(p.x * W, p.y * H, p.z, 0, TAU); g.fill(); } g.globalAlpha = 1;
    // the date gathers out of flying grains
    const d0 = END + 2.6, q = clamp((T - d0) / 2.4), out = ss(d0 + 2.3, d0 + 3, T); big.style.opacity = calm ? 1 : out; if (q <= 0 || out >= 1 || calm) return;
    for (const p of pts) { const u = clamp((q - p.d * .3) / .7), e = u * u * (3 - 2 * u), sw = (1 - e) * (1 - e), a = p.a + (1 - e) * 4, R = Math.hypot(W, H) * (.30 + p.r * .3), sx = W / 2 + Math.cos(p.a) * R, sy = H / 2 + Math.sin(p.a) * R; g.globalAlpha = clamp(q * 5 - p.d) * (1 - out); g.fillStyle = p.c; const z = p.z * (1 + sw); g.fillRect(lerp(sx, p.x, e) + Math.cos(a) * 200 * sw * e, lerp(sy, p.y, e) + Math.sin(a) * 200 * sw * e, z, z); } g.globalAlpha = 1;
  }, s => { F && F.fit(s.W, s.H); document.fonts.load('80px Gilda', '10 February 2027').then(() => {
    const c = layer(s.W, s.H), g = c.getContext('2d', { willReadFrequently: true }), o = stick.getBoundingClientRect(); g.textAlign = 'center';
    for (const el of $$('b,em', big)) { const r = el.getBoundingClientRect(), z = parseFloat(getComputedStyle(el).fontSize); g.font = `${z}px Gilda`; const m = g.measureText(el.textContent); g.fillText(el.textContent, r.left - o.left + r.width / 2, r.top - o.top + r.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
    const D = g.getImageData(0, 0, c.width, c.height).data, all = []; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (D[(y * c.width + x) * 4 + 3] > 120) all.push([x, y]); const N = Math.min(3400, all.length), k = all.length / N;
    pts = Array.from({ length: N }, (_, i) => { const [x, y] = all[i * k | 0]; return { x, y, d: Math.random(), a: Math.random() * TAU, r: Math.random(), z: 1.4 + Math.random() * 1.3, c: ['#d3135f', '#e8741a', '#0f8f93', '#7a35b8', '#1c63c9', '#c01436'][i % 6] }; });
  }); }, 1.6);
  const start = at => { T = at; li = 0; list = cues(); if (at) while (li < list.length && list[li].at < at - .4) li++; };
  btn.addEventListener('click', e => { e.stopPropagation(); if (beat === 4) { pinned = true; stick.dataset.b = beat = -1; start(0); } else start(END - .35); });
  stick.addEventListener('click', e => { if (calm) return; const r = stick.getBoundingClientRect(), k = Object.keys(RGB), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, j = { x0: x, y0: y + .08, x1: x, y1: y, c: k[n++ % k.length], amt: 1.2, r: .12, b: performance.now() }; jets.push(j); spawn(j, 1.4); });
  return { see(on, p) { if (on && T < 0) start(0); if (p > .6 && T >= 0 && T < END - .4 && !pinned) start(END - .35); } };
})();
const cEl = Object.fromEntries($$('[data-c]').map(e => [e.dataset.c, e])), DAY = Date.parse('2027-02-10T11:00:00+05:30');
const tick = () => { let s = Math.max(0, (DAY - Date.now()) / 1000 | 0); if (!s) { $('.save').textContent = Date.now() - DAY < 5e7 ? 'The wedding is today' : 'Yash and Sapna were married on'; $('.count').style.display = 'none'; return; } for (const [k, v] of [['d', s / 86400 | 0], ['h', (s / 3600 | 0) % 24], ['m', (s / 60 | 0) % 60], ['s', s % 60]]) { const x = k === 'd' ? v : String(v).padStart(2, '0'); if (cEl[k].textContent != x) cEl[k].textContent = x; } }; tick(); setInterval(tick, 1000);
/* ---------- two days ---------- */
/* light of the hour, laid over the lotus pond: [top, bottom] */
const SKY = { dawn: ['#7a4236b8', '#1d1a1ab0'], morn: ['#1f4b42a8', '#08211cb8'], noon: ['#6b4d18b8', '#1f1c0cb8'], haldi: ['#a3620ad0', '#5a3006d8'], gold: ['#8a431cc4', '#2a1410c4'], dusk: ['#3d1c4acc', '#3a1220d0'], night: ['#071534d8', '#06121ed0'], safa: ['#8c2a2cc4', '#3a1412cc'], red: ['#5c0f22d0', '#2a0812d8'], mid: ['#04091cea', '#0c1230e0'] };
const EV = [
  ['Day 1', 'Tuesday, 9 February', [
    ['8 AM', 'Welcome and high tea', 'dawn', 8, 'meal'], ['9 AM', 'Breakfast', 'dawn', 9, 'meal'],
    ['10:30 AM', 'Ganesh Pujan (Buki)', 'morn', 10.5, 'kalash', 'Every good beginning is offered to Shri Ganesh first.'],
    ['11 AM', 'Pallav', 'morn', 11, ''], ['12 PM', 'Jasraj', 'morn', 12, ''],
    ['1 PM', 'Ghadi Puja', 'noon', 13, 'chakki', 'Wheat is ground by hand, with a wish for a home that is always full.'],
    ['1:30 PM', 'Lunch', 'noon', 13.5, 'meal'], ['3 PM', 'Haldi', 'haldi', 15, 'haldi', 'Turmeric for the couple, and for anyone standing close by.'],
    ['4 PM', 'High tea', 'gold', 16, 'meal'], ['6:30 PM', 'Baherana Saheb', 'dusk', 18.5, 'diya', 'The light is lit and both families sing and pray to Jhulelal.'],
    ['8 PM', 'Engagement', 'night', 20, 'rings', 'Yash and Sapna exchange rings.'], ['9 PM', 'Dinner', 'night', 21, 'meal'], ['10 PM', 'Dhikh', 'night', 22, 'thal']]],
  ['Day 2', 'Wednesday, 10 February', [
    ['9 AM', 'Breakfast', 'dawn', 9, 'meal'], ['9:30 AM', 'Baraat', 'safa', 9.5, 'dhol', 'The groom arrives with his family, music and dancing. Come ready to join in.'],
    ['11 AM', 'Wedding ceremony', 'red', 11, 'BIG'], ['1:30 PM', 'Lunch', 'noon', 13.5, 'meal'], ['4 PM', 'High tea', 'gold', 16, 'meal'],
    ['8 PM', 'Dinner', 'night', 20, 'meal'], ['12 AM', 'Bidaai', 'mid', 24, '', 'At midnight, Sapna leaves for her new home with everyone’s blessings.']]]];
const list = $('.list'); let side = 0, ml = 0;
list.innerHTML = EV.map(([h, sub, evs]) => `<header class="dayh" data-sky="${evs[0][2]}" data-h="${evs[0][3]}"><h2>${h}</h2><p>${sub}</p></header>` + evs.map(([tm, n, sk, hr, k, tx]) => {
  if (k === 'BIG') return `<article class="big" data-sky="${sk}" data-h="${hr}"><canvas aria-hidden="true"></canvas><div class="txt"><time>${tm}</time><h3>${n}</h3><p>of Yash and Sapna</p></div></article>`;
  side++; const m = k === 'meal'; return `<article class="ev ${m ? 'meal' : ''} ${k && !m ? 'has' : ''} ${side % 2 ? 'l' : ''}" style="--dx:${side % 2 ? -1 : 1}" data-sky="${sk}" data-h="${hr}"><div class="node" aria-hidden="true">${m ? `<img src="art/marigold${ml++ % 2 ? 2 : ''}.webp" alt="">` : `<div class="lotus"></div>${k ? `<img class="thing" src="art/${k}.webp" alt="">` : ''}`}</div><div class="txt"><time>${tm}</time><h3>${n}</h3>${tx ? `<p>${tx}</p>` : ''}</div></article>`; }).join('')).join('');
// lotus sprite: sixteen frames of a real flower opening, replayed each time it comes into view
const bloom = (el, open) => { const from = el._f || 0, t0 = performance.now(), to = open ? 15 : 0, dur = calm ? 1 : open ? 1700 : 500; cancelAnimationFrame(el._r); (function f(ms) { const u = clamp((ms - t0) / dur), i = Math.round(lerp(from, to, u)); if (i !== el._f) { el._f = i; el.style.backgroundPosition = `${(i % 4) / 3 * 100}% ${(i >> 2) / 3 * 100}%`; } if (u < 1) el._r = requestAnimationFrame(f); })(t0); };
const io = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('on', e.isIntersecting); const l = $('.lotus', e.target); l && bloom(l, e.isIntersecting); }), { rootMargin: '-12% 0px -12% 0px' }); $$('.ev,.big').forEach(e => io.observe(e));
const bigEl = $('.big'); let bp = 0;
scene(bigEl, $('.big canvas'), (s, t) => {
  const { g, W, H } = s, D = Math.min(W * .97, H * .97), R = D / 2, o = calm ? 1 : ss(.10, .46, bp), r = R * .505; g.clearRect(0, 0, W, H); let q = g.createRadialGradient(W / 2, H / 2, r * .6, W / 2, H / 2, R * 1.05); q.addColorStop(0, `rgba(255,205,130,${.55 * o})`); q.addColorStop(1, 'rgba(255,170,100,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.drawImage(mandala(s, t, D, 0, 2, o * 1.45, bp * 1.6), W / 2 - R, H / 2 - R, D, D); g.save(); g.translate(W / 2, H / 2); const e = ss(.3, .9, o); g.scale(e, e); g.shadowColor = 'rgba(40,0,20,.6)'; g.shadowBlur = 30; q = g.createRadialGradient(0, -r * .2, 0, 0, 0, r); q.addColorStop(0, '#fffaf0'); q.addColorStop(.75, '#fdeed2'); q.addColorStop(1, '#f3d49a'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.shadowBlur = 0; g.strokeStyle = '#c98f38'; g.lineWidth = 2.5; g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * .93, 0, TAU); g.stroke(); g.rotate(t * .06); g.fillStyle = '#c98f38'; for (let i = 0; i < 48; i++) { g.rotate(TAU / 48); g.beginPath(); g.arc(0, -r * .965, 1.7, 0, TAU); g.fill(); } g.restore();
}, 0, 1.8);
const flow = $('.flow'), days = $('#days'), orb = $('.orb'), tp = $$('.thread path'), boat = $('.boat'), stops = $$('[data-sky]'); let tab = [], len = 0, curSky = '';
function layoutThread() {
  const o = flow.getBoundingClientRect(), wide = innerWidth >= 860, A = wide ? 40 : 4, P = []; $$('.ev').forEach(e => e.style.setProperty('--dx', (parseFloat(e.style.getPropertyValue('--dx')) > 0 ? A : -A) + 'px'));
  $$('.node,.big', list).forEach(n => { const r = n.getBoundingClientRect(); if (n.matches('.big')) P.push([o.width / 2, r.top - o.top], [o.width / 2, r.bottom - o.top]); else P.push([r.left - o.left + r.width / 2, r.top - o.top + r.height * .8]); }); P.unshift([P[0][0], -60]); P.push([P[P.length - 1][0], o.height - innerHeight * .16]);
  let d = `M${P[0]}`; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], m = (b + y) / 2, w = (i % 2 ? 1 : -1) * Math.min(26, (y - b) * .14); d += `C${a + w} ${m} ${x + w} ${m} ${x} ${y}`; } tp.forEach(p => p.setAttribute('d', d)); len = tp[1].getTotalLength(); tp[1].style.strokeDasharray = `${len} ${len}`; tab = []; for (let i = 0; i <= 260; i++) { const p = tp[1].getPointAtLength(len * i / 260); tab.push([p.y, p.x, len * i / 260]); }
}
scene(days, $('.sky canvas'), (s, t, dt) => {
  const { g, W, H } = s; g.clearRect(0, 0, W, H); if (calm) return; const m = ['night', 'mid', 'dusk'].includes(curSky) ? 1 : 0; s.ps ||= Array.from({ length: Math.min(26, 11 + W / 70 | 0) }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 9, z: Math.random() })); s.a = clamp((s.a || 0) + (s.m === m ? dt * 1.2 : -dt * 2)); if (!s.a) s.m = m;
  for (const p of s.ps) { p.y += (s.m ? -.012 : .03 + p.z * .035) * dt; if (p.y > 1.06) p.y = -.06; if (p.y < -.06) p.y = 1.06; const x = p.x * W + Math.sin(t * .7 + p.p) * 28, y = p.y * H; if (!s.m) petal(g, x, y, 9 + p.z * 15, p.p + t * .5, t * 1.1 + p.p, s.a * .75); else { g.globalAlpha = s.a * Math.max(0, Math.sin(t * 1.2 + p.p)); const r = 9 + p.z * 7, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#fffbd6'); q.addColorStop(.2, 'rgba(255,222,120,.6)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; } }
});

/* ---------- venue: a peacock opens its whole train before the rising moon ---------- */
let vp = 0;
scene($('#venue canvas'), $('#venue canvas'), (s, t, dt) => {
  const { g, W, H } = s, F = pic('fan.webp'), P = pic('mayur.webp'), M = pic('moon.webp'), S = pic('clouds.webp'); s.o = calm ? 1 : clamp((s.o || 0) + (vp > .34 ? dt / 2.8 : vp < .12 ? -dt : 0)); const o = ss(0, 1, s.o), k = Math.min(W * .985 / 1960, H * .60 / 1354), gy = H * .80, X = W / 2 - 1000 * k, Y = gy - 1346 * k, my = Y + 700 * k, mr = Math.max(1080 * k, Math.min(W * .30, H * .34));
  let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#04110f'); q.addColorStop(.16, '#0c1a42'); q.addColorStop(.5, '#2b2a63'); q.addColorStop(.78, '#5b3f6f'); q.addColorStop(.82, '#0a1c22'); q.addColorStop(1, '#04110f'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  s.st ||= Array.from({ length: 70 }, () => [Math.random(), Math.random() * .55 + .03, Math.random() * 1.2 + .3, Math.random() * 6]); g.fillStyle = '#ffeec2'; for (const [a, b, r, p] of s.st) { g.globalAlpha = .12 + .5 * Math.sin(t * .9 + p) ** 2; g.beginPath(); g.arc(a * W, b * H, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
  g.save(); g.beginPath(); g.rect(0, 0, W, gy + 2); g.clip(); g.globalCompositeOperation = 'screen'; q = g.createRadialGradient(W / 2, my, mr * .8, W / 2, my, mr * 1.9); q.addColorStop(0, 'rgba(255,214,170,.55)'); q.addColorStop(.35, 'rgba(230,150,170,.22)'); q.addColorStop(1, 'rgba(120,110,210,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; if (ok(M)) g.drawImage(M, W / 2 - mr, my - mr, mr * 2, mr * 2);
  if (ok(S)) { const K = Math.max(W / S.naturalWidth, (gy + 8) / S.naturalHeight) * 1.04, dx = Math.sin(t * .05) * W * .03; g.globalAlpha = .62; g.drawImage(S, (W - S.naturalWidth * K) / 2 + dx, gy - S.naturalHeight * K, S.naturalWidth * K, S.naturalHeight * K); g.globalAlpha = 1; } q = g.createLinearGradient(0, gy - H * .10, 0, gy); q.addColorStop(0, 'rgba(10,28,34,0)'); q.addColorStop(1, 'rgba(10,28,34,.75)'); g.fillStyle = q; g.fillRect(0, gy - H * .10, W, H * .1 + 2); g.restore();
  const grass = (n, y, h, c, lean) => { g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = Math.sin(i * 91.7) * .5 + .5, b = Math.sin(i * 47.3 + y) * .5 + .5, x = (i + a) / n * W, l = h * (.45 + .55 * b), w = Math.sin(t * .9 + x * .012 + b) * l * .12 + (a - .5) * l * lean; g.strokeStyle = c[i % c.length]; g.lineWidth = 1 + 1.6 * a; g.beginPath(); g.moveTo(x, y + h * .2); g.quadraticCurveTo(x + w * .2, y - l * .5, x + w, y - l); g.stroke(); } }, nb = Math.min(260, W * .42 | 0); grass(nb, gy, H * .040, ['#0e2c2b', '#12383a', '#0b2424', '#1d4a45'], .8);
  if (ok(F) && ok(P)) { if (!put(g, 'fan', X, Y, 2000 * k, 1420 * k, 1500, { t, o, am: calm ? 0 : 1 }, F)) g.drawImage(F, X, Y, 2000 * k, 1420 * k); g.save(); g.translate(X + 1000 * k, Y + 1354 * k); g.rotate(calm ? 0 : Math.sin(t * .7) * .010); g.drawImage(P, -275 * k, -865 * k, 552 * k, 865 * k); g.restore(); }
  q = g.createLinearGradient(0, gy - H * .01, 0, H); q.addColorStop(0, 'rgba(6,22,22,0)'); q.addColorStop(.22, '#06171a'); q.addColorStop(1, '#04110f'); g.fillStyle = q; g.fillRect(0, gy - H * .01, W, H); grass(nb * .8 | 0, gy + H * .035, H * .042, ['#0a2624', '#103432', '#164440', '#0a2020'], 1); grass(nb * .6 | 0, gy + H * .075, H * .05, ['#071b1b', '#0a2624', '#0d2f2c'], 1);
  for (let i = 0, n = Math.min(26, 9 + W / 70 | 0); i < n; i++) { const a = Math.sin(i * 77.7) * .5 + .5, x = (i + a) / n * W + Math.sin(t * .8 + i) * 2, y = gy + H * (.015 + .055 * (Math.sin(i * 31.1) * .5 + .5)), r = 1.6 + 2.2 * a; g.fillStyle = ['#f2a7bf', '#ffd98a', '#e9e4ff'][i % 3]; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * TAU / 5 + a * 5) * r, y + Math.sin(j * TAU / 5 + a * 5) * r * .8, r * .72, 0, TAU); g.fill(); } g.fillStyle = '#b8671c'; g.beginPath(); g.arc(x, y, r * .55, 0, TAU); g.fill(); }
  s.fl ||= Array.from({ length: 20 }, () => [Math.random(), .45 + Math.random() * .45, Math.random() * 9, .3 + Math.random() * .5]); g.globalCompositeOperation = 'lighter'; for (const [a, b, p, v] of s.fl) { const x = a * W + Math.sin(t * v + p) * 30, y = b * H + Math.cos(t * v * .8 + p) * 18; g.globalAlpha = Math.max(0, Math.sin(t * v * 2.4 + p)); q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, '#fffbd6'); q.addColorStop(.22, 'rgba(255,226,130,.6)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}, 0, 1.8);

/* ---------- floating diyas ---------- */
{
  const ds = []; let mine = 0; const add = (x, z, m) => ds.push({ x, z, p: Math.random() * 9, m, b: 0 }); for (let i = 0; i < 4; i++) add([.18, .80, .40, .60][i], [.30, .48, .66, .92][i], 0); const HZ = .50;
  const S = scene($('#close'), $('#close canvas'), (s, t, dt) => {
    const { g, W, H } = s, hz = H * HZ, I = pic('dona.webp'), L = pic('flame.webp'); { const r = Math.min(W * .17, H * .092), m = { x: W / 2, y: H * .035 + r, r }; if (!(s.bg ||= nightSky(s, hz, m, .62))) { g.fillStyle = '#071634'; g.fillRect(0, 0, W, H); return; } g.drawImage(s.bg, 0, 0, W, hz); water(s, t, hz, m, .6); const q = g.createLinearGradient(0, H * .78, 0, H); q.addColorStop(0, 'rgba(12,8,40,0)'); q.addColorStop(1, 'rgba(12,8,40,.86)'); g.fillStyle = q; g.fillRect(0, H * .78, W, H * .22 + 1); } if (!ok(I)) return; const ar = I.naturalHeight / I.naturalWidth;
    ds.sort((a, b) => a.z - b.z); for (let i = ds.length - 1; i >= 0; i--) { const D = ds[i]; D.z -= dt * .03 * (.25 + D.z); D.b = Math.min(1, D.b + dt * 1.4); if (D.z < .04) { if (D.m || ds.length > 24) { ds.splice(i, 1); continue; } D.z = 1.05; D.x = Math.random(); D.b = 0; } }
    const gw = Math.min(1, 5 / ds.length); for (const D of ds) { const k = D.z ** 1.25, w = (22 + Math.min(118, H * .14) * k) * (D.m ? 1.15 : 1), x = lerp(W / 2, D.x * W, .35 + .65 * D.z) + Math.sin(t * .4 + D.p) * 16 * k, y = hz + D.z ** 1.6 * (H - hz) * (H < 740 ? .36 : .54) + Math.sin(t * 1.2 + D.p) * 2.5 * k, fl = .9 + .1 * Math.sin(t * 10 + D.p) * Math.sin(t * 6.3 + D.p), a = clamp((D.z - .04) * 12) * D.b, r = w * 2.1 * fl, fx = x + w * .278, fy = y - w * ar * .72 + w * ar * .478;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * gw; let q = g.createRadialGradient(fx, fy, 0, fx, fy, r); q.addColorStop(0, 'rgba(255,186,84,.62)'); q.addColorStop(.35, 'rgba(255,140,40,.2)'); q.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = q; g.fillRect(fx - r, fy - r, r * 2, r * 2);
      g.globalAlpha = a * .33 * gw; for (let j = 0; j < 7; j++) { const rw = w * (.34 - j * .025), ry = y + w * (.42 + j * .2), rx = fx + Math.sin(t * 2.6 + j * 1.7 + D.p) * w * .07 * (1 + j * .3); q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,190,90,.95)'); q.addColorStop(1, 'rgba(255,140,40,0)'); g.save(); g.translate(rx, ry); g.scale(rw, w * .075); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.save(); g.translate(x, y); g.rotate(Math.sin(t * .9 + D.p) * .035); g.drawImage(I, -w / 2, -w * ar * .72, w, w * ar); if (ok(L)) { const h = w * .36 * (.94 + .10 * Math.sin(t * 11 + D.p) * Math.sin(t * 7.1 + D.p * 2)), b = h * .46; g.translate(w * .278, -w * ar * .235); g.transform(1, 0, Math.sin(t * 2.3 + D.p) * .10, 1, 0, 0); g.drawImage(L, -b / 2, -h, b, h); } g.restore(); } g.globalAlpha = 1;
  }, s => { s.bg = 0; });
  const send = (x, z) => { mine++; add(x, z, 1); $('#dmsg').textContent = mine === 1 ? 'Your diya is on the river. Thank you for your blessing.' : `${mine} of your diyas on the river`; $('#dmsg').classList.toggle('n', mine > 1); };
  $('#diya').addEventListener('click', () => send(.10 + .80 * ((mine * .618 + .35) % 1), .62 + .36 * ((mine * .37 + .4) % 1))); $('#close canvas').addEventListener('click', e => { const r = S.cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; if (y > .5) { const z = clamp((y - HZ) / (1 - HZ) / (innerHeight < 740 ? .36 : .54), .1, 1) ** (1 / 1.6); send(clamp(.5 + ((e.clientX - r.left) / r.width - .5) / (.35 + .65 * z)), z); } });
}

/* ---------- scroll ---------- */
const cpl = $('#couple'), vcv = $('#venue canvas');
const stages = [[$('#invoke .pin'), inv], [stick, cpl], [$('.sky'), $('#days')], [$('#close'), $('#close')]].map(([el, sec]) => ({ el, sec, m: -1 }));
function onScroll() {
  const vh = innerHeight; for (const s of stages) { const m = clamp(s.sec.getBoundingClientRect().top / (vh * .62)), v = Math.round(m * 200) / 200; if (v !== s.m) { s.m = v; const k = v ? `linear-gradient(180deg,rgba(0,0,0,0) ${(v * 4).toFixed(1)}%,rgba(0,0,0,.5) ${(v * 30).toFixed(1)}%,#000 ${(v * 62).toFixed(1)}%)` : 'none'; s.el.style.webkitMaskImage = s.el.style.maskImage = k; } }
  const run = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - 2 * vh)); };
  ip = run(inv); ie = clamp(1 - inv.getBoundingClientRect().top / vh); if (goAt && ie > .72) invokePlay();
  cp = run(cpl); if (goAt) story.see(stick.getBoundingClientRect().top < vh * .30, cp);
  const fr = flow.getBoundingClientRect(); if (fr.top < vh && fr.bottom > 0 && tab.length) {
    const yy = vh * .56 - fr.top; let i = 1; while (i < tab.length - 1 && tab[i][0] < yy) i++; const [A, B] = [tab[i - 1], tab[i]], u = clamp((yy - A[0]) / ((B[0] - A[0]) || 1)); tp[1].style.strokeDashoffset = len - lerp(A[2], B[2], u); boat.style.transform = `translate(${lerp(A[1], B[1], u)}px,${lerp(A[0], B[0], u)}px) rotate(${clamp((B[1] - A[1]) * .5, -9, 9)}deg)`;
    { const a = bigEl.getBoundingClientRect(); boat.style.opacity = vh * .56 > a.top && vh * .56 < a.bottom ? 0 : 1; } let cur = stops[0]; for (const e of stops) if (e.getBoundingClientRect().top < vh * .5) cur = e; const sk = cur.dataset.sky, h = +cur.dataset.h; if (sk !== curSky) { curSky = sk; days.style.setProperty('--s1', SKY[sk][0]); days.style.setProperty('--s2', SKY[sk][1]); } const nt = h >= 18.5, f = nt ? (h - 17.5) / 7 : (h - 6.5) / 11.5; orb.classList.toggle('moon', nt); orb.style.left = 8 + 84 * f + '%'; orb.style.top = 40 - 28 * Math.sin(f * Math.PI) + '%';
  }
  vp = pass(vcv); bp = pass(bigEl);
}
layoutThread(); document.fonts.ready.then(() => { layoutThread(); scrolled = true; }); new ResizeObserver(() => { layoutThread(); scrolled = true; }).observe(list); requestAnimationFrame(loop);
})();
