(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const pics = {}, pic = n => pics[n] ||= Object.assign(new Image(), { src: 'art/' + n });
['hero.webp', 'hero-map.png', 'petal.webp', 'lotus.webp'].forEach(pic);
const ok = i => i.complete && i.naturalWidth;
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
    /* a painting that breathes: depth, leaves and water each move by their own map */
    paint: `uniform vec2 m,z,o;uniform float w;void main(){vec2 u=o+v*z;vec3 k=texture2D(b,u).rgb;vec2 d=m*(k.r-.45);u+=d;k=texture2D(b,u).rgb;
u.x+=k.g*(.0042*sin(t*1.1+u.y*9.+u.x*5.)+.0022*sin(t*2.3+u.x*31.));u.y+=k.g*.0026*sin(t*1.5+u.x*17.);
float wv=sin(u.y*230.-t*2.1+3.*n(vec2(u.x*9.,t*.3)))*k.b;u.x+=wv*.0032;vec3 c=texture2D(a,u).rgb;c+=k.b*vec3(1.,.82,.5)*pow(max(0.,n(vec2(u.x*46.,u.y*190.-t*1.4))-.62),1.5)*1.5*w;
float ray=n(vec2(u.x*5.-u.y*2.6,t*.07))*smoothstep(.75,0.,u.y);c+=vec3(1.,.8,.45)*ray*.10*w;gl_FragColor=vec4(c,1.);}`,
    /* petals of a photographed lotus fan out from the base */
    lotus: `uniform float p;uniform vec2 c;void main(){vec2 q=(v-c)*r;float e=1.-pow(1.-p,2.2),k=.16+.84*e,rr=length(q),an=atan(q.x,-q.y);an+=(.012*sin(t*.9+an*3.)+.006*sin(t*1.7+an*7.))*rr/r.y;float a2=an/k;if(abs(a2)>3.14159)discard;rr/=.64+.36*e;vec2 u=vec2(sin(a2),-cos(a2))*rr/r+c;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)discard;vec4 g=texture2D(a,u);float s=smoothstep(.9,.0,rr/r.y);g.rgb*=.62+.38*e+.16*s*e;gl_FragColor=g;}`,
    /* the train opens by angle about the bird's back; the body stays still */
    mor: `uniform float p;uniform vec2 z,o,c;void main(){vec2 u=o+v*z,as=vec2(1.5015,1.);vec2 q=(u-c)*as;float rr=length(q),an=atan(q.x,-q.y),k=mix(.10,1.,p);
an+=p*(.0035*sin(t*17.)*sin(an*23.+rr*30.)+.011*sin(t*.8+an*2.))*rr;float a2=an/k;vec2 w=c+vec2(sin(a2),-cos(a2))*rr/as;float edge=n(vec2(a2*30.,rr*5.))*.09+n(vec2(a2*140.,rr*30.))*.025,R=mix(.84,.98,p);
float al=smoothstep(0.,.05,R-edge-rr)*smoothstep(1.95,1.72,abs(a2))*step(0.,w.x)*step(w.x,1.);al*=smoothstep(0.,.07,w.x)*smoothstep(1.,.93,w.x)*smoothstep(-.01,.05,w.y);
vec3 g=texture2D(a,clamp(w,.002,.998)).rgb;float mx=max(g.r,max(g.g,g.b)),mn=min(g.r,min(g.g,g.b)),sat=(mx-mn)/(mx+.02);float sh=.5+.5*sin(a2*9.-t*1.3+rr*14.);g=mix(g,g*vec3(.95,1.28,1.22),sh*sat);g*=.8+.75*sat*(.55+.6*sh);g*=.35+.65*smoothstep(.0,.35,p);
vec2 bu=u+vec2(.0018*sin(t*.9)*(1.-u.y)*2.,0.);float bm=texture2D(b,bu).r*step(0.,u.x)*step(u.x,1.)*step(u.y,1.);vec3 bc=texture2D(a,clamp(bu,0.,1.)).rgb;bc*=1.08+.22*sin(u.y*24.-t*.9);
vec4 res=vec4(g*al,al);res=vec4(mix(res.rgb,bc,bm),max(res.a,bm));res*=smoothstep(1.,.9,u.y);gl_FragColor=res;}`,
    gulal: `uniform float p,w;void main(){vec2 u=vec2(v.x,1.-v.y),g0=u*r,q=g0/min(r.x,r.y)*2.2;float a=mix(1.-u.y,u.x,w);
vec2 k=vec2(f(q+vec2(0,t*.06)),f(q+vec2(5.2,-t*.05)));float m=f(q+2.4*k+vec2(t*.04,p*2.)),e=((m-.5)*.95+(k.x-.5)*.35)*mix(1.,.5,smoothstep(.3,.5,p));
float g=h(g0)*.5+.5;vec3 c=vec3(.016,.066,.05);float br=mix(-.75,.5,smoothstep(0.,.2,p)),yr=mix(1.75,.49,smoothstep(.3,.5,p)),b=smoothstep(.09,-.06,a+e-br),y=smoothstep(-.06,.09,a+e-yr);
vec3 B=mix(vec3(.02,.07,.24),vec3(.10,.30,.62),m*m*2.6),Y=mix(vec3(.80,.42,.05),vec3(.99,.80,.36),m*1.35);c=mix(c,B*(.86+.2*g),b);c=mix(c,Y*(.91+.12*g),y);
float gr=smoothstep(.56,.8,p)*1.5,d=smoothstep(gr,gr-.2,abs(a-.5)+(m-.5)*.7+.03)*step(.561,p);vec3 G=mix(vec3(.01,.12,.10),vec3(.03,.38,.30),m*m*2.4);c=mix(c,G*(.9+.14*g),d);gl_FragColor=vec4(c,1.);}`,
    river: `uniform float p;void main(){float y=v.y;float d=.05/(y-.36+.012);vec3 sky=mix(vec3(.012,.035,.07),vec3(.05,.12,.19),smoothstep(0.,.38,y));vec3 c=sky;
if(y>.365){vec2 q=vec2((v.x-.5)*r.x/r.y*d*24.,d*22.+t*.35);float a=f(q*vec2(1.,2.6)+t*.12),b2=f(q*vec2(1.,2.6)+vec2(.18,.05)+t*.12);float s=(a-b2)*5.;c=mix(vec3(.055,.13,.19),vec3(.008,.03,.06),smoothstep(.36,1.,y));c+=vec3(.35,.55,.72)*max(0.,s)*.2*smoothstep(.36,.46,y);float mo=exp(-pow((v.x-.5)*r.x/r.y*(3.4-1.7*y),2.));c+=vec3(1.,.92,.72)*pow(max(0.,s+.12),2.)*mo*.8;}
float mist=f(vec2(v.x*3.+t*.03,y*9.))*exp(-pow((y-.365)*15.,2.));c+=vec3(.16,.24,.30)*mist;vec2 mq=(v-vec2(.5,.072))*vec2(r.x/r.y,1.);float ml=length(mq);c+=vec3(1.,.95,.82)*(smoothstep(.040,.038,ml)*(.72+.3*f(mq*34.))+.10*exp(-ml*9.));gl_FragColor=vec4(c*smoothstep(0.,.03,y),1.);}` };
  const prog = k => progs[k] ||= (() => { const s = (y, x) => { const o = gl.createShader(y); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(o)); return o; }, q = gl.createProgram(); gl.attachShader(q, s(gl.VERTEX_SHADER, 'attribute vec2 A;varying vec2 v;void main(){v=vec2(A.x*.5+.5,.5-A.y*.5);gl_Position=vec4(A,0.,1.);}')); gl.attachShader(q, s(gl.FRAGMENT_SHADER, head + src[k])); gl.bindAttribLocation(q, 0, 'A'); gl.linkProgram(q); q.u = {}; return q; })();
  const texOf = i => { let x = tex.get(i); if (!x) { x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); let I = i; if (Math.max(i.naturalWidth, i.naturalHeight) > maxT) { const q = maxT / Math.max(i.naturalWidth, i.naturalHeight); I = document.createElement('canvas'); I.width = i.naturalWidth * q; I.height = i.naturalHeight * q; I.getContext('2d').drawImage(i, 0, 0, I.width, I.height); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, I); for (const [p, y] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, y); tex.set(i, x); } return x; };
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
const prog = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); }, pass = el => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight + r.height)); };

/* ---------- gate: into the eye of a peacock feather ---------- */
const gate = $('#gate');
{
  const cv = $('canvas', gate), g = cv.getContext('2d'); let W, H, d, I, F, S0; const notes = [];
  const fit = () => { W = innerWidth; H = innerHeight; d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; const wide = W / H > .92; I = pic(wide ? 'feathers.webp' : 'feather-tall.webp'); F = wide ? [.4915, .338] : [.3585, .1845]; };
  fit(); const onrs = () => opened || fit(); addEventListener('resize', onrs);
  (function draw(ms) {
    if (opened) return; const t = calm ? 2 : ms / 1000, e = goAt ? (ms - goAt) / 1000 : 0; if (goAt && e > (calm ? .6 : 4.3)) { opened = true; gate.remove(); removeEventListener('resize', onrs); return; }
    const z = calm ? 0 : Math.pow(clamp((e - 1.7) / 2.6), 2.1), glow = ss(.4, 1.9, e); g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = calm && goAt ? clamp(1 - e / .6) : 1; if (calm) g.clearRect(0, 0, W, H); g.fillStyle = '#050b08'; g.fillRect(0, 0, W, H);
    if (ok(I)) {
      const iw = I.naturalWidth, ih = I.naturalHeight, wide = W / H > .92; S0 = Math.max(W / iw, H / ih) * 1.05; if (!wide) S0 = Math.max(S0, H * .36 / (F[1] * ih)); let fx = F[0] * iw * S0, fy = F[1] * ih * S0, ax = clamp(W / 2, W - (iw * S0 - fx) + 8, fx - 8), ay = clamp(H * .37, H - (ih * S0 - fy) + 8, fy - 8);
      const br = 1 + .012 * Math.sin(t * .6), S = S0 * br * Math.exp(z * Math.log(34)), cx = lerp(ax + Math.sin(t * .45) * 5 + px * -14, W / 2, z), cy = lerp(ay + Math.cos(t * .5) * 4 + py * -12, H / 2, z);
      g.save(); g.translate(cx, cy); g.rotate(Math.sin(t * .4) * .006 + z * .35); g.scale(S, S); g.imageSmoothingQuality = 'high'; g.drawImage(I, -F[0] * iw, -F[1] * ih); 
      g.globalCompositeOperation = 'overlay'; const a = t * .5, L = iw * .7, q = g.createLinearGradient(-L + Math.sin(a) * L * .8, -L, L + Math.sin(a) * L * .8, L); q.addColorStop(.3, 'rgba(255,240,170,0)'); q.addColorStop(.5, `rgba(190,255,225,${.34 + glow * .4})`); q.addColorStop(.7, 'rgba(255,240,170,0)'); g.fillStyle = q; g.fillRect(-F[0] * iw, -F[1] * ih, iw, ih); g.restore(); g.globalCompositeOperation = 'source-over';
      let v = g.createRadialGradient(cx, cy, Math.min(W, H) * .22, cx, cy, Math.hypot(W, H) * .72); v.addColorStop(0, 'rgba(3,10,8,0)'); v.addColorStop(1, `rgba(3,10,8,${.86 * (1 - z)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); v = g.createLinearGradient(0, H * .64, 0, H); v.addColorStop(0, 'rgba(3,9,7,0)'); v.addColorStop(1, `rgba(3,9,7,${.92 * (1 - z)})`); g.fillStyle = v; g.fillRect(0, H * .6, W, H * .4);
      if (glow) { g.globalCompositeOperation = 'lighter'; const R = Math.min(W, H) * .5; v = g.createRadialGradient(cx, cy, 0, cx, cy, R); v.addColorStop(0, `rgba(255,214,130,${.5 * glow * (1 - z)})`); v.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = v; g.fillRect(cx - R, cy - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'; }
      if (z > 0) { const hr = Math.hypot(W, H) * .95 * ss(.30, 1, z); if (hr > 1) { g.globalCompositeOperation = 'destination-out'; v = g.createRadialGradient(cx, cy, hr * .35, cx, cy, hr); v.addColorStop(0, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.beginPath(); g.arc(cx, cy, hr, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; } }
      if (goAt && !calm && e < 2.6) { for (let i = 0; i < 5; i++) if (e < 1.8) notes.push({ b: e, o: Math.random() * TAU, s: Math.random() }); const x0 = W / 2 - Math.min(W * .92, 520) * .32, y0 = H - Math.max(H * .06, 30) - 84; g.globalCompositeOperation = 'lighter';
        for (const n of notes) { const u = (e - n.b) / (1.1 + n.s * .4); if (u > 1) continue; const q = u * u * (3 - 2 * u), a = u * 8 + n.o * .2, w = Math.sin(u * Math.PI) * W * .26, x = lerp(x0, cx, q) + Math.cos(a) * w, y = lerp(y0, cy, q) + Math.sin(a) * w * .2, r = 5 + n.s * 9; g.globalAlpha = Math.sin(u * Math.PI) * .9; v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, '#fff8dc'); v.addColorStop(.18, 'rgba(255,214,120,.8)'); v.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
    requestAnimationFrame(draw);
  })(performance.now());
}
const song = $('#song'), snd = $('#sound'); let want = true;
const play = () => { song.volume = .85; song.play().then(() => snd.setAttribute('aria-pressed', 'true')).catch(() => snd.setAttribute('aria-pressed', 'false')); };
function openGate() { if (goAt) return; goAt = performance.now(); gate.classList.add('go'); play(); scrollTo(0, 0); ['lotus-bloom.webp', 'standing.webp', 'standing-map.png', 'peacock.webp', 'peacock-map.png', 'diya.webp', 'marigold.webp', 'marigold2.webp'].forEach(pic); setTimeout(() => { document.documentElement.classList.remove('locked'); document.body.classList.add('open'); snd.hidden = false; scrolled = true; if (!calm) shower(); }, calm ? 200 : 3300); }
$('#flute').addEventListener('click', openGate); $('canvas', gate).addEventListener('click', openGate);
snd.addEventListener('click', () => { want = song.paused; if (want) play(); else { song.pause(); snd.setAttribute('aria-pressed', 'false'); } });
document.addEventListener('visibilitychange', () => { if (goAt) document.hidden ? song.pause() : want && play(); });

/* ---------- real lotus petals ---------- */
const petal = (g, x, y, s, r, tilt, a) => { const i = pic('petal.webp'); if (!ok(i)) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(r); g.scale(Math.cos(tilt), 1); g.drawImage(i, -s / 2, -s / 2, s, s * i.naturalHeight / i.naturalWidth); g.restore(); };
function shower() {
  const c = $('#shower'), g = c.getContext('2d'), W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5); c.width = W * d; c.height = H * d; const t0 = performance.now(), ps = Array.from({ length: Math.min(54, W / 12 + 22 | 0) }, () => { const z = Math.random(); return { x: Math.random() * W, y: -40 - Math.random() * H, v: H * (.16 + z * .24), s: 10 + z * z * 26, p: Math.random() * 6 }; }).sort((a, b) => a.s - b.s);
  (function f(ms) { const t = Math.max(0, ms - t0) / 1000; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (t > 7) { c.width = c.height = 1; return; } for (const p of ps) petal(g, p.x + Math.sin(t * 1.1 + p.p) * 34, p.y + p.v * t, p.s, p.p + t * .7, t * 1.5 + p.p, .94 * (1 - ss(5, 6.9, t))); requestAnimationFrame(f); })(t0);
}

/* ---------- paintings ---------- */
function painting(s, t, name, x, y, W, H, fx, fy, warm) { // cover-fit around a focus point
  const A = pic(name + '.webp'), B = pic(name + '-map.png'); if (!ok(A)) return; const ar = A.naturalWidth / A.naturalHeight, zm = 1.06, zx = Math.min(1, W / H / ar) / zm, zy = Math.min(1, ar / (W / H)) / zm, ox = clamp(fx - zx / 2, .01, .99 - zx), oy = clamp(fy - zy / 2, .01, .99 - zy);
  const m = [Math.sin(t * .35) * .010 + px * -.026, Math.cos(t * .28) * .006 + py * -.018]; if (calm || !ok(B) || !put(s.g, 'paint', x, y, W, H, 1250, { t, m, z: [zx, zy], o: [ox, oy], w: warm }, A, B)) s.g.drawImage(A, ox * A.naturalWidth, oy * A.naturalHeight, zx * A.naturalWidth, zy * A.naturalHeight, x, y, W, H);
}
const fade = (g, x0, y0, x1, y1, col, box) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, col + '0)'); q.addColorStop(.5, col + '.72)'); q.addColorStop(1, col + '1)'); g.fillStyle = q; g.fillRect(...box); };
scene($('#hero'), $('#hero canvas'), (s, t) => {
  const { g, W, H } = s, k = clamp(scrollY / H), N = 'rgba(18,11,8,'; g.fillStyle = '#120b08'; g.fillRect(0, 0, W, H);
  if (W / H > 1.1) { const pw = Math.min(W * .64, H * .98), x = W - pw; painting(s, t, 'hero', x, -k * H * .06, pw, H * 1.07, .5, .46, 1); fade(g, x + pw * .42, 0, x - 2, 0, N, [x - 3, 0, pw * .45, H]); fade(g, 0, H * .86, 0, H, N, [0, H * .85, W, H * .16]); }
  else { const ph = H * .72; painting(s, t, 'hero', 0, -k * H * .05, W, ph, .45, .40, 1); fade(g, 0, ph * .66, 0, ph - 4, N, [0, ph * .65, W, ph * .36]); }
}, 0, 2);

/* ---------- the lotus opens with the scroll ---------- */
const wEl = $('.words'); wEl.innerHTML = wEl.textContent.trim().split(' ').map(w => `<span>${w}</span>`).join(' '); const wds = $$('span', wEl), inv = $('#invoke'); let ip = 0;
scene(inv, $('#invoke canvas'), (s, t) => {
  const { g, W, H } = s, L = pic('lotus.webp'), P = pic('pond.webp'); g.fillStyle = '#04110d'; g.fillRect(0, 0, W, H); if (ok(P)) { const q = Math.max(W / P.naturalWidth, H / P.naturalHeight) * 1.1; g.globalAlpha = .8 * ss(0, .16, ip); g.drawImage(P, (W - P.naturalWidth * q) / 2, (H - P.naturalHeight * q) / 2, P.naturalWidth * q, P.naturalHeight * q); g.globalAlpha = 1; }
  const o = ss(.04, .50, ip), w = Math.min(W * lerp(.95, 1.32, ss(.1, 1, ip)), H * lerp(.95, .82, ss(.45, .8, ip))), h = w * .629, x = W / 2 - w / 2, y = H * lerp(.60, W > H ? .84 : .78, ss(.45, .8, ip)) - h * .5 + Math.sin(t * .7) * 4;
  g.globalCompositeOperation = 'lighter'; const R = w * .8, q = g.createRadialGradient(W / 2, y + h * .5, 0, W / 2, y + h * .5, R); q.addColorStop(0, `rgba(255,196,150,${.34 * o})`); q.addColorStop(1, 'rgba(255,120,160,0)'); g.fillStyle = q; g.fillRect(0, y + h / 2 - R, W, R * 2); g.globalCompositeOperation = 'source-over';
  if (ok(L)) { const dr = (yy, al, flip) => { g.save(); g.globalAlpha = al; if (flip) { g.translate(0, 2 * (y + h * .93)); g.scale(1, -1); } if (!put(g, 'lotus', x, y, w, h, 900, { t, p: o, c: [.5, .801] }, L)) g.drawImage(L, x, y, w, h); g.restore(); }; dr(0, .17, 1); dr(0, 1); }
  s.f ||= Array.from({ length: 26 }, () => [Math.random(), Math.random(), Math.random()]); g.globalCompositeOperation = 'lighter'; for (const [a, b, c] of s.f) { const u = (b + t * (.02 + c * .03)) % 1, xx = W / 2 + (a - .5) * w * (.3 + u) + Math.sin(t + a * 9) * 12, yy = y + h * .6 - u * H * .62, r = 3 + c * 6; g.globalAlpha = Math.sin(u * Math.PI) * o; const v = g.createRadialGradient(xx, yy, 0, xx, yy, r); v.addColorStop(0, '#fff3c4'); v.addColorStop(.3, 'rgba(255,214,120,.55)'); v.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = v; g.fillRect(xx - r, yy - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}); pic('pond.webp');

/* ---------- blue meets yellow and becomes green ---------- */
const stick = $('.stick'); let cp = 0;
{
  $('.gl').remove(); let pts = []; const big = $('.bigdate');
  scene(stick, $('.dust'), (s, t) => {
    const { g, W, H } = s; if (!put(g, 'gulal', 0, 0, W, H, 640, { t, p: cp, w: W / H > 1.1 ? 1 : 0 })) { g.fillStyle = cp > .66 ? '#0b4a3c' : cp > .1 ? '#133a7c' : '#06120e'; g.fillRect(0, 0, W, H); if (cp > .38 && cp <= .66) { g.fillStyle = '#e9b04a'; W / H > 1.1 ? g.fillRect(W / 2, 0, W, H) : g.fillRect(0, H / 2, W, H); } }
    const q = ss(.6, .84, cp), out = ss(.84, .9, cp); big.style.opacity = out; if (q <= 0 || out >= 1 || calm) return;
    const wide = W / H > 1.1; for (const p of pts) { const u = clamp((q - p.d * .3) / .7), e = u * u * (3 - 2 * u), sw = (1 - e) * (1 - e), a = p.a + (1 - e) * 5, sx = p.s ? (wide ? W * (.8 + p.r * .3) : W * p.r2) : (wide ? W * (-.1 + p.r * .3) : W * p.r2), sy = wide ? H * p.r2 : p.s ? H * (.85 + p.r * .2) : H * (-.05 + p.r * .2); g.globalAlpha = clamp(q * 5 - p.d) * (1 - out); g.fillStyle = p.c; const z = p.z * (1 + sw); g.fillRect(lerp(sx, p.x, e) + Math.cos(a) * 390 * sw * e, lerp(sy, p.y, e) + Math.sin(a) * 390 * sw * e, z, z); } g.globalAlpha = 1;
  }, s => document.fonts.load('80px Gilda', '10 February 2027').then(() => {
    const c = Object.assign(document.createElement('canvas'), { width: s.W, height: s.H }), g = c.getContext('2d', { willReadFrequently: true }), o = stick.getBoundingClientRect(); g.textAlign = 'center';
    for (const el of [$('b', big), $('em', big)]) { const r = el.getBoundingClientRect(), z = parseFloat(getComputedStyle(el).fontSize); g.font = `${z}px Gilda`; const m = g.measureText(el.textContent); g.fillText(el.textContent, r.left - o.left + r.width / 2, r.top - o.top + r.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
    const D = g.getImageData(0, 0, c.width, c.height).data, all = []; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (D[(y * c.width + x) * 4 + 3] > 120) all.push([x, y]); const N = Math.min(3800, all.length), k = all.length / N;
    pts = Array.from({ length: N }, (_, i) => { const [x, y] = all[i * k | 0]; return { x, y, d: Math.random(), a: Math.random() * TAU, r: Math.random(), r2: Math.random(), s: i % 2, z: 1.5 + Math.random() * 1.4, c: ['#f7dc97', '#e0ae55', '#fff3cf'][i % 3] }; });
  }));
}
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
  if (k === 'BIG') return `<article class="big" data-sky="${sk}" data-h="${hr}"><canvas role="img" aria-label="Painting of Krishna playing the flute beside Radha, standing on lotuses"></canvas><div class="garland" aria-hidden="true"></div><div class="txt"><time>${tm}</time><h3>${n}</h3><p>of Yash and Sapna</p></div></article>`;
  side++; const m = k === 'meal'; return `<article class="ev ${m ? 'meal' : ''} ${k && !m ? 'has' : ''} ${side % 2 ? 'l' : ''}" style="--dx:${side % 2 ? -1 : 1}" data-sky="${sk}" data-h="${hr}"><div class="node" aria-hidden="true">${m ? `<img src="art/marigold${ml++ % 2 ? 2 : ''}.webp" alt="">` : `<div class="lotus"></div>${k ? `<img class="thing" src="art/${k}.webp" alt="">` : ''}`}</div><div class="txt"><time>${tm}</time><h3>${n}</h3>${tx ? `<p>${tx}</p>` : ''}</div></article>`; }).join('')).join('');
// lotus sprite: sixteen frames of a real flower opening, replayed each time it comes into view
const bloom = (el, open) => { const from = el._f || 0, t0 = performance.now(), to = open ? 15 : 0, dur = calm ? 1 : open ? 1700 : 500; cancelAnimationFrame(el._r); (function f(ms) { const u = clamp((ms - t0) / dur), i = Math.round(lerp(from, to, u)); if (i !== el._f) { el._f = i; el.style.backgroundPosition = `${(i % 4) / 3 * 100}% ${(i >> 2) / 3 * 100}%`; } if (u < 1) el._r = requestAnimationFrame(f); })(t0); };
const io = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('on', e.isIntersecting); const l = $('.lotus', e.target); l && bloom(l, e.isIntersecting); }), { rootMargin: '-12% 0px -12% 0px' }); $$('.ev,.big').forEach(e => io.observe(e));
/* marigold garland on a real catenary, swaying */
const bigEl = $('.big'), gar = $('.garland'); let beads = [];
function garland() { const W = gar.clientWidth, n = Math.max(2, Math.round(W / 210)), sp = W / n; beads = []; gar.innerHTML = ''; for (let k = 0; k < n; k++) for (let i = 0; i < 13; i++) { const im = new Image(); im.src = `art/marigold${(i + k) % 2 ? 2 : ''}.webp`; im.alt = ''; const z = Math.min(34, sp / 8.4); im.style.width = z + 'px'; gar.append(im); beads.push([im, k, i / 12, sp, z]); } }
scene(bigEl, $('.big canvas'), (s, t) => {
  const { g, W, H } = s, N = 'rgba(11,18,13,'; g.fillStyle = '#0b120d'; g.fillRect(0, 0, W, H); const pw = Math.min(W, H * 1.12), x = (W - pw) / 2; painting(s, t, 'standing', x, 0, pw, H, .5, .5, .45); if (x > 1) { fade(g, x + pw * .2, 0, x, 0, N, [x - 1, 0, pw * .2 + 1, H]); fade(g, x + pw * .8, 0, x + pw, 0, N, [x + pw * .8, 0, pw * .2 + 1, H]); }
  for (const [im, k, u, sp, z] of beads) { const c = 4 * u * (1 - u), sw = Math.sin(t * 1.1 + k * .8) * 9 * c; im.style.transform = `translate(${k * sp + u * sp - z / 2 + sw}px,${c * 92 + Math.sin(t * .9 + k) * 3 * c}px) rotate(${u * 300 + sw * 2}deg)`; }
}, garland, 2);
const flow = $('.flow'), days = $('#days'), orb = $('.orb'), tp = $$('.thread path'), boat = $('.boat'), stops = $$('[data-sky]'); let tab = [], len = 0, curSky = '';
function layoutThread() {
  const o = flow.getBoundingClientRect(), wide = innerWidth >= 860, A = wide ? 40 : 4, P = []; $$('.ev').forEach(e => e.style.setProperty('--dx', (parseFloat(e.style.getPropertyValue('--dx')) > 0 ? A : -A) + 'px'));
  $$('.node,.big', list).forEach(n => { const r = n.getBoundingClientRect(); if (n.className === 'big') P.push([wide ? o.width / 2 : r.left - o.left + 70, r.top - o.top], [wide ? o.width / 2 : r.left - o.left + 70, r.bottom - o.top]); else P.push([r.left - o.left + r.width / 2, r.top - o.top + r.height * .8]); }); P.unshift([P[0][0], -60]); P.push([P[P.length - 1][0], o.height + 60]);
  let d = `M${P[0]}`; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], m = (b + y) / 2, w = (i % 2 ? 1 : -1) * Math.min(26, (y - b) * .14); d += `C${a + w} ${m} ${x + w} ${m} ${x} ${y}`; } tp.forEach(p => p.setAttribute('d', d)); len = tp[1].getTotalLength(); tp[1].style.strokeDasharray = `${len} ${len}`; tab = []; for (let i = 0; i <= 260; i++) { const p = tp[1].getPointAtLength(len * i / 260); tab.push([p.y, p.x, len * i / 260]); }
}
scene(days, $('.sky canvas'), (s, t, dt) => {
  const { g, W, H } = s; g.clearRect(0, 0, W, H); if (calm) return; const m = ['night', 'mid', 'dusk'].includes(curSky) ? 1 : 0; s.ps ||= Array.from({ length: Math.min(26, 11 + W / 70 | 0) }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 9, z: Math.random() })); s.a = clamp((s.a || 0) + (s.m === m ? dt * 1.2 : -dt * 2)); if (!s.a) s.m = m;
  for (const p of s.ps) { p.y += (s.m ? -.012 : .03 + p.z * .035) * dt; if (p.y > 1.06) p.y = -.06; if (p.y < -.06) p.y = 1.06; const x = p.x * W + Math.sin(t * .7 + p.p) * 28, y = p.y * H; if (!s.m) petal(g, x, y, 9 + p.z * 15, p.p + t * .5, t * 1.1 + p.p, s.a * .75); else { g.globalAlpha = s.a * Math.max(0, Math.sin(t * 1.2 + p.p)); const r = 9 + p.z * 7, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#fffbd6'); q.addColorStop(.2, 'rgba(255,222,120,.6)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; } }
});

/* ---------- venue: a real peacock spreads its train ---------- */
let vp = 0, vq = 0;
scene($('#venue canvas'), $('#venue canvas'), (s, t, dt) => {
  const { g, W, H } = s, A = pic('peacock.webp'), B = pic('peacock-map.png'); vq += (vp - vq) * (calm ? 1 : Math.min(1, dt * 3.5)); g.fillStyle = '#03100c'; g.fillRect(0, 0, W, H); const o = ss(.14, .47, vq), cx = W / 2; let q = g.createRadialGradient(cx, H * .6, 0, cx, H * .6, Math.max(W, H) * .6); q.addColorStop(0, `rgba(40,110,92,${.25 + .5 * o})`); q.addColorStop(1, 'rgba(3,16,12,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); if (!ok(A)) return;
  const h = Math.min(H * .98, Math.max(W * .72, H * .86)), y = H * .90 - h, sc = lerp(1.05, 1, o), zy = 1 / sc, zx = zy * (W / h) / 1.5015, bx = .4735; if (!put(g, 'mor', 0, y, W, h, 1300, { t, p: calm ? 1 : o, z: [zx, zy], o: [bx - zx / 2, 1 - zy], c: [.478, .93] }, A, ok(B) ? B : A)) { const w = h * 1.5015; g.drawImage(A, W / 2 - w * bx, y, w, h); }
  fade(g, 0, H * .70, 0, H * .9, 'rgba(3,16,12,', [0, H * .69, W, H * .31]);
}, 0, 1.6);

/* ---------- floating diyas ---------- */
{
  const ds = []; let mine = 0; const add = (x, z, m) => ds.push({ x, z, p: Math.random() * 9, m, b: 0 }); for (let i = 0; i < 13; i++) add(Math.random(), .08 + Math.random() * .9, 0); const HZ = .365;
  const S = scene($('#close'), $('#close canvas'), (s, t, dt) => {
    const { g, W, H } = s, hz = H * HZ, I = pic('diya.webp'); if (!put(g, 'river', 0, 0, W, H, 760, { t })) { g.fillStyle = '#06121e'; g.fillRect(0, 0, W, H); } if (!ok(I)) return; const ar = I.naturalHeight / I.naturalWidth;
    ds.sort((a, b) => a.z - b.z); for (let i = ds.length - 1; i >= 0; i--) { const D = ds[i]; D.z -= dt * .03 * (.25 + D.z); D.b = Math.min(1, D.b + dt * 1.4); if (D.z < .04) { if (D.m || ds.length > 36) { ds.splice(i, 1); continue; } D.z = 1.05; D.x = Math.random(); D.b = 0; } }
    for (const D of ds) { const k = D.z ** 1.25, w = (9 + 74 * k) * (D.m ? 1.15 : 1), x = lerp(W / 2, D.x * W, .35 + .65 * D.z) + Math.sin(t * .4 + D.p) * 16 * k, y = hz + D.z ** 1.6 * (H - hz) * .97 + Math.sin(t * 1.2 + D.p) * 2.5 * k, fl = .9 + .1 * Math.sin(t * 10 + D.p) * Math.sin(t * 6.3 + D.p), a = clamp((D.z - .04) * 12) * D.b, r = w * 2.1 * fl, fx = x + w * .33, fy = y - w * .52;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; let q = g.createRadialGradient(fx, fy, 0, fx, fy, r); q.addColorStop(0, 'rgba(255,186,84,.62)'); q.addColorStop(.35, 'rgba(255,140,40,.2)'); q.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = q; g.fillRect(fx - r, fy - r, r * 2, r * 2);
      g.globalAlpha = a * .33; for (let j = 0; j < 7; j++) { const rw = w * (.34 - j * .025), ry = y + w * (.42 + j * .2), rx = fx + Math.sin(t * 2.6 + j * 1.7 + D.p) * w * .07 * (1 + j * .3); q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,190,90,.95)'); q.addColorStop(1, 'rgba(255,140,40,0)'); g.save(); g.translate(rx, ry); g.scale(rw, w * .075); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.save(); g.translate(x, y); g.rotate(Math.sin(t * .9 + D.p) * .035); g.drawImage(I, -w / 2, -w * ar * .72, w, w * ar); g.restore(); } g.globalAlpha = 1;
  });
  const send = (x, z) => { mine++; add(x, z, 1); $('#dmsg').textContent = mine === 1 ? 'Your diya is on the river. Thank you for your blessing.' : `${mine} of your diyas are on the river.`; };
  $('#diya').addEventListener('click', () => send(.3 + Math.random() * .4, .62)); $('#close canvas').addEventListener('click', e => { const r = S.cv.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; if (y > .42) { const z = clamp((y - HZ) / (1 - HZ), .1, 1) ** (1 / 1.6); send(clamp(.5 + ((e.clientX - r.left) / r.width - .5) / (.35 + .65 * z)), z); } });
}

/* ---------- scroll ---------- */
const yEl = $('.yash'), sEl = $('.sapna'), wEn = $('.when'), cpl = $('#couple'), shl = $('.shloka'), vcv = $('#venue canvas');
function onScroll() {
  const vh = innerHeight; ip = prog(inv); { const r = shl.getBoundingClientRect(), m = (r.top + r.height / 2) / vh; shl.style.opacity = ss(1, .72, m) * ss(-.02, .2, m); const k = clamp((vh * .8 - wEl.getBoundingClientRect().top) / (vh * .62)) * (wds.length + 4); wds.forEach((w, i) => w.style.setProperty('--v', calm ? 1 : clamp((k - i) / 3, .12, 1))); }
  cp = prog(cpl); const y = ss(.1, .2, cp), s = ss(.38, .5, cp), o = 1 - ss(.56, .64, cp), w = ss(.72, .82, cp); yEl.style.opacity = y * o; yEl.style.transform = `translateY(${(1 - y) * -30}px)`; sEl.style.opacity = s * o; sEl.style.transform = `translateY(${(1 - s) * 30}px)`; wEn.style.opacity = w; wEn.style.visibility = w ? 'visible' : 'hidden';
  const fr = flow.getBoundingClientRect(); if (fr.top < vh && fr.bottom > 0 && tab.length) {
    const yy = vh * .56 - fr.top; let i = 1; while (i < tab.length - 1 && tab[i][0] < yy) i++; const [A, B] = [tab[i - 1], tab[i]], u = clamp((yy - A[0]) / ((B[0] - A[0]) || 1)); tp[1].style.strokeDashoffset = len - lerp(A[2], B[2], u); boat.style.transform = `translate(${lerp(A[1], B[1], u)}px,${lerp(A[0], B[0], u)}px) rotate(${clamp((B[1] - A[1]) * .5, -9, 9)}deg)`;
    let cur = stops[0]; for (const e of stops) if (e.getBoundingClientRect().top < vh * .5) cur = e; const sk = cur.dataset.sky, h = +cur.dataset.h; if (sk !== curSky) { curSky = sk; days.style.setProperty('--s1', SKY[sk][0]); days.style.setProperty('--s2', SKY[sk][1]); } const nt = h >= 18.5, f = nt ? (h - 17.5) / 7 : (h - 6.5) / 11.5; orb.classList.toggle('moon', nt); orb.style.left = 8 + 84 * f + '%'; orb.style.top = 40 - 28 * Math.sin(f * Math.PI) + '%';
  }
  vp = pass(vcv);
}
layoutThread(); document.fonts.ready.then(() => { layoutThread(); scrolled = true; }); new ResizeObserver(() => { layoutThread(); scrolled = true; }).observe(list); requestAnimationFrame(loop);
})();
