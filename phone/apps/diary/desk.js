// 日记的开屏：窗边书桌（水彩画的样子）。先搭一个真的 3D 场景，影子跟着光算；再把整张画面揉成一块块颜料、压上纸纹。
import * as THREE from '../../lib/three.min.js';

// 手帐上那几句示意的字，只抠了用到的字；改字要重新抠（见 docs/credits.md）
export const ready = new FontFace('AsterDeskHand', `url(${new URL('../../assets/fonts/diary-hand.woff2', import.meta.url).href})`).load().then(f => document.fonts.add(f)).catch(() => {});

/** 先等 ready。canvas 要已经在页面里；active 返回 false 时停着不画（被别的页面盖住、手机收起来） */
export function mountDesk(canvas, active) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  let seed = 7; const R = (a = 1, b) => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
  const pick = a => a[R(a.length) | 0];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe9f4');
  const uT = {value: 0};

  /* ── 颜料：每种颜色里都有深浅不匀的水痕 ── */
  const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const wash = (m, k = 1, sway = '', soft = 1) => { m.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 q = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix*q;\n#endif\n vWP=(modelMatrix*q).xyz; ${sway}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float a=n3(vWP*.55), b=n3(vWP*1.7+9.), c=n3(vWP*5.+3.); float w=(a*.5+b*.35+c*.15-.5)*${k.toFixed(2)};
          diffuseColor.rgb *= 1.+w*.5; diffuseColor.rgb += vec3(-.02,.0,.03)*w*2.; }`);
    if (soft < 1) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.a=${soft.toFixed(2)};`);   // 糊几分，画笔那一步读
  }; m.customProgramCacheKey = () => k + sway + soft; return m; };
  const mats = {}; const mat = (c, k = 1, o) => { const key = c + k + JSON.stringify(o || ''); return mats[key] ||= wash(new THREE.MeshLambertMaterial({color: c, ...o}), k); };
  const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const lathe = (pts, m, x, y, z, p, seg = 28) => add(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), seg), m, x, y, z, p);
  const tube = (pts, r, m, p) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 6), m, 0, 0, 0, p);
  const group = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  /* 一笔一笔的颜料点 */
  const dab = (x, px, py, rx, ry, rot, col, a = 1) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 12; i++){ const t = i / 12 * 2 * PI, k = R(.78, 1.12), ex = Math.cos(t) * rx * k, ey = Math.sin(t) * ry * k; x.lineTo(px + ex * Math.cos(rot) - ey * Math.sin(rot), py + ex * Math.sin(rot) + ey * Math.cos(rot)); } x.fill(); x.globalAlpha = 1; };

  /* ── 窗外：一整张画（低头看出去：海、浪、沙滩、窗下的花） ── */
  const view = tex(1024, 1450, (x, w, h) => {
    let g = x.createLinearGradient(0, h * .1, 0, h * .47); g.addColorStop(0, '#2f86c6'); g.addColorStop(.5, '#4fabd9'); g.addColorStop(1, '#a6e0e4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++){ const t = R(); dab(x, R(w), h * (.08 + t * .37), R(24, 90) * (.5 + t), 3 + t * 5, R(-.04, .04), pick(['#2b7dbf', '#6fc0e2', '#ffffff', '#49a3d3', '#8fd4e6']), .42); }
    const shore = (px, k) => h * k + Math.sin(px * .006) * 16 + Math.sin(px * .017 + 2) * 7;
    x.fillStyle = '#e6d0ad'; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 16) x.lineTo(px, shore(px, .468)); x.lineTo(w, h); x.fill();
    x.fillStyle = '#f7e6c9'; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 16) x.lineTo(px, shore(px, .5)); x.lineTo(w, h); x.fill();
    for (const [k, n, a] of [[.40, 60, .55], [.435, 90, .75], [.465, 170, .95]]) for (let i = 0; i < n; i++){ const px = R(w); dab(x, px, shore(px, k) + R(-7, 7), R(18, 52), R(4, 9), 0, '#ffffff', a); }
    for (let i = 0; i < 170; i++) dab(x, R(w), h * R(.52, .68), R(20, 90), R(4, 11), R(-.1, .1), pick(['#edd3ab', '#fcf0dc', '#f1dcbb', '#e7c99e']), .45);
    const top = px => h * .655 + 34 * Math.sin(px * .011) + 20 * Math.sin(px * .029);
    for (let i = 0; i < 2300; i++){ const px = R(w), py = top(px) + R() ** 1.3 * h * .3; dab(x, px, py, R(8, 30), R(5, 13), R(3), pick(['#6da85a', '#8fc168', '#4d8c5a', '#b4d67c', '#5e9e78', '#a2cf77']), .8); }
    for (let i = 0; i < 330; i++){ const px = R(w), py = top(px) - 8 + R(h * .22); const c = pick(['#f58f6c', '#ffc552', '#ffffff', '#f2a7b8', '#a7a3e6', '#ffffff']); for (let k = 0; k < 4; k++) dab(x, px + R(-9, 9), py + R(-9, 9), R(5, 10), R(5, 10), 0, c, .95); }
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), new THREE.MeshBasicMaterial({map: view})); sea.position.set(.5, 4, -22); scene.add(sea);

  /* 镜头是低头看的，竖线会往里斜；左窗框按镜头反着收一点，看上去才是直的 */
  const far = (y, z) => (22.2 - y) * Math.sin(.6) + (16.7 - z) * Math.cos(.6);
  const upright = o => { const p = o.geometry.attributes.position, q = o.position; for (let i = 0; i < p.count; i++){ const y = p.getY(i) + q.y, z = p.getZ(i) + q.z; p.setX(i, (p.getX(i) + q.x) * far(y, z) / far(W.y0, z) - q.x); } };

  /* ── 屋子 ── */
  const W = {x0: -4.1, x1: 5.2, y0: 10.2, y1: 22.6};
  { const s = new THREE.Shape([[-16, -1], [16, -1], [16, 40], [-16, 40]].map(a => new THREE.Vector2(...a))); s.holes.push(new THREE.Path([[W.x0, W.y0], [W.x0 * far(W.y1, 0) / far(W.y0, 0), W.y1], [W.x1, W.y1], [W.x1, W.y0]].map(a => new THREE.Vector2(...a))));
    add(new THREE.ShapeGeometry(s), mat('#e9f0f7', .5)).castShadow = false; }
  /* 窗 */
  const FR = mat('#f4f8fd', .4), wx = (W.x0 + W.x1) / 2, ww = W.x1 - W.x0, wh = W.y1 - W.y0;
  for (const [w, h, d, x, y, z] of [
    [ww + 1.5, .8, .5, wx, W.y1 + .35, .2], [.75, wh + .4, .5, W.x0 - .35, W.y0 + wh / 2, .2], [.75, wh + .4, .5, W.x1 + .35, W.y0 + wh / 2, .2],
    [ww + 2.2, .42, 2, wx, W.y0 - .15, .6], [ww + 1.4, .7, .3, wx, W.y0 - .7, .15],
    [ww, .4, .4, wx, W.y0 + .2, -.4], [.4, wh, .4, W.x0 + .15, W.y0 + wh / 2, -.4], [.4, wh, .4, W.x1 - .15, W.y0 + wh / 2, -.4], [ww, .3, .4, wx, W.y1 - .1, -.4]]) { const o = box(w, h, d, FR, x, y, z); o.castShadow = false; if (x < -3 && h > 5) upright(o); }

  /* ── 阳光：挡光的是一层看不见的窗框和叶子 ── */
  const sun = new THREE.DirectionalLight('#fff0d2', 3.1); const SD = V(.25, -1, .55); sun.position.copy(SD).multiplyScalar(-32).add(V(0, 8, 4)); sun.target.position.set(0, 8, 4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -10, right: 10, top: 11, bottom: -10, near: 1, far: 60}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 2;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#edf3ff', '#d3def2', 2.95));
  const fill = new THREE.DirectionalLight('#fff0e4', .55); fill.position.set(-8, 14, 30); scene.add(fill);
  const ghost = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: THREE.DoubleSide});
  { const s = new THREE.Shape([[-40, -2], [40, -2], [40, 60], [-40, 60]].map(a => new THREE.Vector2(...a))), T = 32;
    const xs = [-8.6, -4.4, -.2, 4.6], ys = [W.y0 - .4, 15.4, 21, T]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s.holes.push(new THREE.Path([[xs[i] + .22, ys[j] + .22], [xs[i] + .22, ys[j + 1] - .22], [xs[i + 1] - .22, ys[j + 1] - .22], [xs[i + 1] - .22, ys[j] + .22]].map(a => new THREE.Vector2(...a))));
    const m = add(new THREE.ShapeGeometry(s), ghost, 0, 0, -.6); m.receiveShadow = false; }

  /* ── 叶子和花瓣：都是成批的小片 ── */
  const leafG = (() => { const g = new THREE.PlaneGeometry(1, 1, 4, 6), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++){ const u = p.getX(i) * 2, v = p.getY(i) + .5, w = Math.sin(PI * Math.min(1, v * .94 + .03) ** .8) * .5; p.setXYZ(i, u * w, v, -.28 * v * v + Math.abs(u) * w * .35); n.setXYZ(i, u * .2, .75, .6); } return g; })();
  const petalG = new THREE.SphereGeometry(.5, 8, 6);
  const batch = {leaf: [], petal: [], vine: []};
  const put = (kind, p, dir, roll, sx, sy, col) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll)); batch[kind].push([new THREE.Matrix4().compose(p, q, V(sx, sy, kind === 'petal' ? sx * .35 : sy)), col]); };
  const G1 = ['#9ccb6c', '#7fb765', '#bddd84', '#6aa468', '#a9d274'], G2 = ['#6fae7c', '#5b9c74', '#93c583', '#acd598'];
  const flower = (p, dir, s, col, heart = '#f7c64a') => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()), n = 6; for (let k = 0; k < n; k++){ const a = k / n * 2 * PI + R(.3), d = V(Math.cos(a), Math.sin(a), .3).applyQuaternion(q); put('petal', p.clone().addScaledVector(d, s * .42), d, R(3), s * .62, s * .8, pick(col)); } put('petal', p.clone().addScaledVector(dir, s * .2), dir, 0, s * .4, s * .4, heart); };
  const rose = (p, s, col) => { for (let k = 0; k < 15; k++){ const a = R(2 * PI), e = R(-.2, 1), d = V(Math.cos(a), e, Math.sin(a) + .3).normalize(); put('petal', p.clone().addScaledVector(d, s * .32), d, R(3), s * R(.45, .7), s * R(.4, .6), pick(col)); } };
  const vine = (p, len, dx, s, kind = 'leaf') => { let q = p.clone(); const n = len / .34 | 0; for (let i = 0; i < n; i++){ q = q.clone().add(V(dx * .1 + R(-.13, .13), -.34, R(-.05, .06))); for (let k = 0; k < 2; k++) put(kind, q, V(R(-1, 1), -R(.2, .9), R(.1, .8)), R(-.6, .6), s * R(.7, 1.1), s * R(.8, 1.15), pick(G1)); } };
  const blades = (p, n, len, w, cols, up = 1.2) => { for (let i = 0; i < n; i++){ const a = i / n * 2 * PI + R(.5), d = V(Math.cos(a), up * R(.6, 1.7), Math.sin(a)).normalize(); const L = len * R(.7, 1.1); put('leaf', p, d, Math.atan2(d.x, d.z) + R(-.3, .3), w * R(.8, 1.2), L, pick(cols)); } };

  /* ── 纱帘 ── */
  const lace = tex(512, 1024, (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.66)'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let i = 0; i < 260; i++){ const px = R(w), py = R(h), r = R(3, 8); for (let k = 0; k < 5; k++){ x.beginPath(); x.arc(px + Math.cos(k * 1.256) * r, py + Math.sin(k * 1.256) * r, r * .6, 0, 7); x.fill(); } } x.fillRect(0, h - 60, w, 60); for (let i = 0; i < 22; i++){ x.beginPath(); x.arc(i * 24, h - 60, 13, 0, 7); x.fill(); } });
  const curtain = (side, x0, w, open) => { const nx = 60, ny = 40, g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const u = p.getX(i) + .5, v = .5 - p.getY(i), sq = 1 - open * Math.sin(PI * Math.min(1, v * 1.02)) ** 1.4 * .62; p.setXYZ(i, side * u * w * sq, -v * 15.2, .9 + Math.sin(u * 34 + Math.sin(v * 3) * .8) * .2 * (.6 + v * .5)); } g.computeVertexNormals();
    const m = wash(new THREE.MeshLambertMaterial({map: lace, color: '#fbfdff', emissive: '#8fa6c8', emissiveIntensity: .35, transparent: true, side: THREE.DoubleSide, depthWrite: false}), .5, `float kv=-position.y/15.2; float ku=abs(position.x)/${w.toFixed(1)}; transformed.x+=sin(uT*.8+kv*3.)*kv*kv*.28; transformed.z+=(sin(uT*1.1+kv*4.+ku*3.)*.5+.5)*kv*kv*(.4+ku)*1.3;`);
    const o = add(g, m, x0, 23.9, .1); o.castShadow = false; o.receiveShadow = false; o.renderOrder = 3; if (side > 0) upright(o); };
  curtain(1, -5.9, 4.2, 1); curtain(-1, 7.4, 3.6, 1);
  /* ── 书桌 ── */
  const TOP = 7.6;
  box(18, .5, 9.6, mat('#a3c3d0', .9), 0, TOP - .25, 4.8);
  /* 蕾丝边的桌布 */
  const cloth = tex(1024, 820, (x, w, h) => { const m = 46; x.fillStyle = '#fbf8f2'; for (let i = 0; i < 26; i++) for (const y of [m, h - m]){ x.beginPath(); x.arc(m + i * (w - 2 * m) / 25, y, 24, 0, 7); x.fill(); } for (let i = 0; i < 20; i++) for (const y of [m, w - m]){ x.beginPath(); x.arc(y, m + i * (h - 2 * m) / 19, 24, 0, 7); x.fill(); } x.fillRect(m, m, w - 2 * m, h - 2 * m);
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 52; i++) for (const y of [m + 14, h - m - 14]){ x.beginPath(); x.arc(m + 8 + i * (w - 2 * m - 16) / 51, y, 5, 0, 7); x.fill(); } for (let i = 0; i < 40; i++) for (const y of [m + 14, w - m - 14]){ x.beginPath(); x.arc(y, m + 8 + i * (h - 2 * m - 16) / 39, 5, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#c5d6e8'; x.lineWidth = 5; x.strokeRect(m + 40, m + 40, w - 2 * m - 80, h - 2 * m - 80); });
  { const m = add(new THREE.PlaneGeometry(6.6, 5.2), wash(new THREE.MeshLambertMaterial({map: cloth, color: '#d9d6d4', alphaTest: .4}), .5), -.1, TOP + .02, 5.5); m.rotation.set(-PI / 2, 0, -.05); }

  /* ── 手帐：画面的主角 ── */
  const pageT = s => tex(1024, 1450, (x, W2) => { const w = 768, h = 1088; x.scale(W2 / w, W2 / w); x.fillStyle = '#fffbf2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) dab(x, R(w), R(h), R(60, 160), R(40, 120), R(3), '#fdf1e0', .2);
    x.fillStyle = '#d5dfec'; for (let a = 32; a < w; a += 32) for (let b = 32; b < h; b += 32) x.fillRect(a - 1.5, b - 1.5, 3, 3);
    const g = x.createLinearGradient(s < 0 ? w : 0, 0, s < 0 ? w - 120 : 120, 0); g.addColorStop(0, 'rgba(140,150,190,.5)'); g.addColorStop(1, 'rgba(140,150,190,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const say = (t, px, py, size, c = '#3a4c76', a = 0) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = x.strokeStyle = c; x.font = `${size}px AsterDeskHand,"Kaiti SC",KaiTi,serif`; x.lineWidth = size * .045; x.fillText(t, 0, 0); x.strokeText(t, 0, 0); x.restore(); };
    const photo = (px, py, a, pw, ph, f) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = 'rgba(110,130,180,.35)'; x.fillRect(-pw / 2 + 8, -ph / 2 + 10, pw, ph); x.fillStyle = '#fff'; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.beginPath(); x.rect(-pw / 2 + 16, -ph / 2 + 16, pw - 32, ph - 66); x.clip(); f(pw, ph); x.restore(); };
    const tape = (px, py, a, l, c, k) => { x.save(); x.translate(px, py); x.rotate(a); x.globalAlpha = .82; x.beginPath(); x.rect(-l / 2, -22, l, 44); x.clip(); x.fillStyle = c; x.fillRect(-l / 2, -22, l, 44); x.fillStyle = '#fff'; for (let i = -l / 2; i < l / 2 + 40; i += 28) if (k){ x.beginPath(); x.arc(i, -9, 6, 0, 7); x.arc(i + 14, 11, 6, 0, 7); x.fill(); } else { x.beginPath(); x.moveTo(i, 22); x.lineTo(i + 12, 22); x.lineTo(i - 8, -22); x.lineTo(i - 20, -22); x.fill(); } x.restore(); };
    const bloom = (px, py, r, c) => { for (let k = 0; k < 6; k++) dab(x, px + Math.cos(k * 1.047) * r, py + Math.sin(k * 1.047) * r, r * .72, r * .58, k * 1.047, c, .92); dab(x, px, py, r * .42, r * .42, 0, '#f7c64a'); };
    const stem = (pts, r) => { x.strokeStyle = '#7fae72'; x.lineWidth = 6; x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.stroke(); pts.slice(1).forEach(([a, b], i) => dab(x, a + (i % 2 ? 24 : -24), b, r, r * .42, i % 2 ? -.6 : .6, pick(G1), .95)); };
    if (s < 0){ tape(215, 128, -.02, 330, '#ffd98a', 1); say('今天的海', 60, 128, 122, '#dd6f50'); say('晴', 610, 122, 84, '#6f86b4');
      ['早上被海浪叫醒，', '窗帘鼓成一只帆，', '看了一上午的海。'].forEach((t, i) => say(t, 60, 252 + i * 98, 88));
      photo(258, 762, -.05, 400, 400, (a, b) => x.drawImage(view.image, 150, 330, 640, 600, -a / 2, -b / 2, a, b - 20)); tape(262, 566, .07, 190, '#a9d6d2', 0); say('抬头就看见', 126, 944, 62, '#6f86b4', -.05);
      stem([[600, 1000], [592, 900], [604, 800], [596, 700]], 34); bloom(596, 650, 44, '#f3a184'); bloom(668, 762, 26, '#c6b8ea'); bloom(528, 1010, 22, '#ffd98a'); }
    else { photo(566, 246, .05, 320, 350, (a, b) => { x.fillStyle = '#e6f0d2'; x.fillRect(-a, -b, a * 2, b * 2); for (let i = 0; i < 160; i++) dab(x, R(-170, 170), R(-120, 150), R(10, 26), R(6, 13), R(3), pick(G1), .75); for (let i = 0; i < 17; i++) bloom(R(-150, 150), R(-140, 110), R(11, 20), pick(['#f58f6c', '#ffffff', '#ffc552', '#f2a7b8', '#c6b8ea'])); }); tape(566, 80, -.06, 170, '#f6b7a8', 1);
      say('小事', 78, 150, 104, '#4f8bc8'); ['换水', '贴照片', '捡贝壳'].forEach((t, i) => { const y = 262 + i * 86; x.strokeStyle = '#7f93b8'; x.lineWidth = 4; x.strokeRect(78, y - 34, 30, 30); if (i < 2){ x.strokeStyle = '#e98f70'; x.lineWidth = 7; x.beginPath(); x.moveTo(80, y - 22); x.lineTo(92, y - 8); x.lineTo(116, y - 44); x.stroke(); } say(t, 128, y, 74); });
      tape(384, 524, .01, 620, '#b9cdf0', 1); ['把喜欢的颜色留下', '冬天再翻开看。'].forEach((t, i) => say(t, 62, 652 + i * 98, 82));
      x.save(); x.translate(580, 900); x.rotate(.08); x.fillStyle = 'rgba(110,130,180,.3)'; x.fillRect(-82, -92, 176, 206); x.fillStyle = '#fff'; x.fillRect(-90, -104, 180, 208); for (let i = 0; i < 9; i++) for (const e of [-104, 104]){ x.beginPath(); x.arc(-80 + i * 20, e, 6, 0, 7); x.fillStyle = '#e4e8ef'; x.fill(); } x.fillStyle = '#8fc7e6'; x.fillRect(-70, -84, 140, 168); dab(x, 28, -34, 26, 26, 0, '#ffe3a3'); x.fillStyle = '#4b97cc'; x.fillRect(-70, 26, 140, 58); for (let i = 0; i < 12; i++) dab(x, R(-60, 60), R(34, 78), 20, 3, 0, '#fff', .6); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-14, -44); x.lineTo(-14, 26); x.lineTo(-54, 26); x.fill(); x.fillStyle = '#f3a184'; x.beginPath(); x.moveTo(-6, -30); x.lineTo(-6, 26); x.lineTo(24, 26); x.fill(); x.restore();
      stem([[150, 1010], [230, 965], [310, 945], [390, 900]], 30); bloom(420, 868, 34, '#c6b8ea'); bloom(330, 1000, 24, '#ffd98a'); bloom(120, 900, 24, '#f2a7b8'); }
  });
  const JP = V(-.3, TOP + .02, 5.35), J = group(JP.x, JP.y, JP.z, .09); J.scale.setScalar(1.18);
  { const w = 1.62, d = 2.3; box(w * 2 + .16, .07, d + .14, mat('#c9785e'), 0, .035, 0, J);
    for (const s of [-1, 1]){ const g = new THREE.PlaneGeometry(1, 1, 16, 1), p = g.attributes.position, prof = u => .1 + .2 * Math.sin(PI * Math.min(1, u ** .55)) + .03; for (let i = 0; i < p.count; i++){ const u = s < 0 ? .5 - p.getX(i) : p.getX(i) + .5, y = p.getY(i); p.setXYZ(i, s * u * w, prof(u), -y * d); } g.computeVertexNormals();
      const m = add(g, wash(new THREE.MeshLambertMaterial({map: pageT(s), color: '#d3d3d3', side: THREE.DoubleSide}), .15, '', .1), 0, 0, 0, J); m.castShadow = false;
      const sh = new THREE.Shape(); sh.moveTo(0, .07); for (let i = 0; i <= 12; i++) sh.lineTo(s * i / 12 * w, prof(i / 12) - .008); sh.lineTo(s * w, .07); add(new THREE.ExtrudeGeometry(sh, {depth: d, bevelEnabled: false}), mat('#e9e0d2', .4, {side: THREE.DoubleSide}), 0, 0, -d / 2, J); }
    tube([V(0, .16, .9), V(.02, .16, 1.2), V(.06, -.0, 1.32), V(.1, -.5, 1.42), V(.02, -1, 1.42)], .035, '#ec7f62', J); }

  seed = 1708686037;   // 手帐上画了多少笔都不影响后面花草的随机摆法
  /* ── 桌上的小东西 ── */
  const tapeT = (c, f) => { const t = tex(256, 64, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; f(x, w, h); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; };
  const dots = (x, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++){ x.beginPath(); x.arc(i * 32 + j * 16, 16 + j * 32, 7, 0, 7); x.fill(); } }, bars = (x, w, h) => { for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 13, h); }, grid = (x, w, h) => { x.globalAlpha = .6; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 11, h); x.fillRect(0, 10, w, 11); x.fillRect(0, 42, w, 11); };
  const roll = (x, y, z, c, f, up) => { const g = group(x, y, z), r = .44, h = .34, T = tapeT(c, f); add(new THREE.CylinderGeometry(r, r, h, 28, 1, true), wash(new THREE.MeshLambertMaterial({map: T}), .4), 0, h / 2, 0, g); const ring = new THREE.RingGeometry(.27, r, 28); add(ring, mat(c, .5), 0, h, 0, g).rotation.x = -PI / 2; add(new THREE.CylinderGeometry(.27, .27, h, 24, 1, true), mat('#d9b98c', .5, {side: THREE.DoubleSide}), 0, h / 2, 0, g); if (up){ g.rotation.set(PI / 2, 0, -.5); g.position.y += r; } return T; };
  roll(2.75, TOP, 3.9, '#f6a58f', dots); roll(2.79, TOP + .34, 3.88, '#ffd27a', bars); roll(2.72, TOP + .68, 3.92, '#8fcfc9', grid); roll(2.85, TOP + .02, 5.3, '#a9b9ee', dots);
  { const T = tapeT('#a9b9ee', dots); T.repeat.set(1, 1); const s = add(new THREE.PlaneGeometry(1.25, .34), wash(new THREE.MeshLambertMaterial({map: T}), .3), 2.6, TOP + .05, 5.8); s.rotation.set(-PI / 2, 0, .12); }
  const pen = (x, z, a, c, cap) => { const g = group(x, TOP + .09, z, a); add(new THREE.CylinderGeometry(.075, .075, 1.5, 10), c, 0, 0, 0, g).rotation.z = PI / 2; add(new THREE.ConeGeometry(.075, .26, 10), cap, .87, 0, 0, g).rotation.z = -PI / 2; add(new THREE.CylinderGeometry(.09, .09, .5, 10), cap, -.6, 0, 0, g).rotation.z = PI / 2; };
  pen(-3.15, 4.6, 1.15, '#f2b84e', '#e08a4a'); pen(-2.85, 5.0, 1.3, '#6fa6d8', '#3f74ae');
  /* 台灯 */
  { const g = group(-2.75, TOP, 1.8); g.scale.setScalar(.86); lathe([[0, 0], [.72, 0], [.7, .12], [.3, .24], [.12, .4], [.1, 1.2], [.17, 1.35], [.09, 1.5], [.08, 3]], '#b98f52', 0, 0, 0, g);
    const s = new THREE.CylinderGeometry(.72, 1.36, 1.55, 72, 1, true), p = s.attributes.position; for (let i = 0; i < p.count; i++){ const k = 1 + (i % 2 ? .035 : -.03); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } s.computeVertexNormals(); add(s, wash(new THREE.MeshLambertMaterial({color: '#7fb9dc', side: THREE.DoubleSide, emissive: '#3f78a8', emissiveIntensity: .25})), 0, 3.2, 0, g); }
  /* 玻璃：很淡的一层加两道白边 */
  const glass = mat('#d5ebf2', .6, {transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false});
  { const x = 2.55, z = 1.9, g = group(x, TOP, z); const v = lathe([[0, 0], [.6, 0], [.72, .3], [.78, 1], [.62, 1.7], [.55, 2], [.68, 2.25]], glass, 0, 0, 0, g); v.castShadow = false; lathe([[0, .08], [.62, .08], [.72, .9], [0, .9]], mat('#a5d3da', .6, {transparent: true, opacity: .6}), 0, 0, 0, g).castShadow = false; add(new THREE.TorusGeometry(.68, .05, 6, 28), '#f7fdff', 0, 2.25, 0, g).rotation.x = PI / 2;
    const C = [['#f6a184', '#f9b89a', '#ee8468'], ['#ffd9c0', '#fff0e0', '#fbc4a8'], ['#ffce6b', '#ffe09a', '#f7b64e'], ['#f7f4ff', '#ffffff', '#dfe6fb']];
    const hs = [[-.95, 3.5, .3], [.05, 4.15, .2], [1.0, 3.55, .3], [-.45, 2.95, .75], [.55, 2.9, .8], [-.5, 4.5, -.2], [.75, 4.6, -.2], [1.5, 2.95, 0], [-1.5, 2.8, .1]];
    hs.forEach(([a, b, c], i) => { tube([V(x + a * .1, TOP + .3, z), V(x + a * .3, TOP + 1.9, z), V(x + a, TOP + b, z + c)], .04, '#6b9c5c'); (i % 3 === 2 ? (p => flower(p, V(a * .3, .35, 1), .95, C[2], '#e8894a')) : (p => rose(p, i < 5 ? 1.15 : .9, C[i % 4])))(V(x + a, TOP + b, z + c)); });
    for (let i = 0; i < 34; i++){ const a = R(2 * PI), r = R(.4, 1.5); put('leaf', V(x + Math.cos(a) * r * .5, TOP + R(2.1, 3.4), z + Math.sin(a) * .4), V(Math.cos(a), R(-.1, .9), Math.sin(a) + .3), R(3), R(.35, .6), R(.7, 1.1), pick(G1)); } }
  /* 水杯（牛奶） */
  { const g = group(.75, TOP, 2.5); lathe([[0, .06], [.36, .06], [.4, .8], [0, .8]], mat('#fffaf0', .3), 0, 0, 0, g); lathe([[0, 0], [.4, 0], [.47, 1.25]], glass, 0, 0, 0, g).castShadow = false; add(new THREE.TorusGeometry(.47, .03, 6, 24), '#ffffff', 0, 1.25, 0, g).rotation.x = PI / 2; add(new THREE.TorusGeometry(.28, .05, 6, 20, PI), glass, .43, .62, 0, g).rotation.z = -PI / 2; }
  /* 窗台的盆栽 */
  const pot = (x, y, z, s, c = '#d98f68') => { lathe([[0, 0], [.5 * s, 0], [.66 * s, 1.0 * s], [.76 * s, 1.0 * s], [.76 * s, 1.25 * s], [.62 * s, 1.25 * s], [.6 * s, 1.1 * s], [0, 1.1 * s]], mat(c), x, y, z); return V(x, y + 1.1 * s, z); };
  { let p = pot(-1.1, W.y0 + .06, .8, .66); blades(p, 14, 1.5, .5, G2, 1.4); for (let i = 0; i < 6; i++){ const q = p.clone().add(V(R(-.8, .8), R(1.2, 2.1), R(-.1, .5))); tube([p, q], .025, '#6b9c5c'); flower(q, V(R(-.4, .4), .3, 1), .62, ['#fff', '#fdf3ff', '#e9e2fb']); }
    p = pot(.75, W.y0 + .06, .8, .52, '#e6e9f2'); blades(p, 20, 1.15, .3, G1, 1.6); }
  /* 窗顶垂下来的藤 */
  for (let i = 0; i < 14; i++){ const u = i / 13, x = W.x0 + .3 + u * (ww - .6), e = Math.abs(u * 2 - 1); vine(V(x, 20.6, -1.1), .6 + e ** 2.2 * 5.6 + R(1.2), 0, .46, 'vine'); }

  for (const [k, g] of [['leaf', leafG], ['petal', petalG], ['vine', leafG]]){ const B = batch[k], m = new THREE.InstancedMesh(g, wash(new THREE.MeshLambertMaterial({color: k === 'vine' ? '#a9bfae' : '#ffffff', side: THREE.DoubleSide, emissive: k === 'petal' ? '#5a3a34' : '#1e3a18', emissiveIntensity: .5}), .8, k !== 'petal' ? 'transformed.x += sin(uT*1.3+instanceMatrix[3].x*2.+instanceMatrix[3].y)*.05*position.y;' : ''), B.length); B.forEach(([M, c], i) => { m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = m.receiveShadow = k !== 'vine'; m.frustumCulled = false; scene.add(m); }
  /* 只投影、不出现的叶子：桌上的树影 */
  const dapple = new THREE.Group(); { const m = new THREE.InstancedMesh(leafG, ghost, 44), o = new THREE.Object3D(); for (let i = 0; i < 44; i++){ const c = pick([[-5, 14], [-3.6, 20], [3, 19.6], [2.6, 13.2], [-1.6, 22.4]]); o.position.set(c[0] + R(-1.5, 1.5), c[1] + R(-1.6, 1.6), -1.6 + R(-.5, .5)); o.rotation.set(R(6), R(6), R(6)); o.scale.setScalar(R(.45, .95)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.castShadow = true; m.frustumCulled = false; dapple.add(m); scene.add(dapple); }

  /* ── 画笔：把画面揉成一块块颜料，再压上纸纹 ── */
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (u, f) => new THREE.ShaderMaterial({uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float s;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}\n` + f});
  const mk = o => new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, ...o}), rt0 = mk({samples: 4}), rt1 = mk({});
  const paint = pass({t: {value: rt0.texture}, px: {value: new THREE.Vector2()}, s: {value: 1}, rad: {value: 1}}, `uniform float rad;
    vec3 g(vec2 p){vec3 c=texture2D(t,p).rgb; c=c/(1.+max(vec3(0.),c-.72)*.55); return pow(clamp(c,0.,1.),vec3(1./2.2));}
    void main(){ float K=rad*texture2D(t,v).a; vec2 c=v/px/s; vec2 w=vec2(n(c*.09),n(c*.09+40.))-.5; w+=(vec2(n(c*.33+7.),n(c*.33+90.))-.5)*.5; vec2 p=v+w*px*s*1.7*K;
      float a=n(c*.035+3.)*6.28; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); float best=1e9; vec3 o=vec3(0.);
      for(int q=0;q<4;q++){ vec2 d=vec2(q==0||q==2?1.:-1., q<2?1.:-1.); vec3 A=vec3(0.),B=vec3(0.);
        for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec3 k=g(p+m*(d*vec2(float(i),float(j)))*px*s*K); A+=k;B+=k*k; } A/=16.;B=abs(B/16.-A*A); float e=B.r+B.g+B.b; if(e<best){best=e;o=A;} }
      gl_FragColor=vec4(o,1.); }`);
  const paper = pass({t: {value: rt1.texture}, px: {value: new THREE.Vector2()}, s: {value: 1}}, `
    void main(){ vec3 c=texture2D(t,v).rgb; vec2 e=px*s*1.3; vec3 b=vec3(0.),hi=vec3(0.);
      for(int i=0;i<8;i++){float a=float(i)*.785; vec2 d=vec2(cos(a),sin(a)); b+=texture2D(t,v+d*e).rgb; vec3 k=texture2D(t,v+d*px*s*11.).rgb; hi+=smoothstep(.86,1.,k)*k;} b/=8.;hi/=8.;
      float ed=dot(b-c,vec3(.333)); c-=max(ed,0.)*vec3(.95,.8,.6); c+=min(ed,0.)*-.15; c+=hi*.075;
      vec2 q=v/px/s; float gr=n(q*.85)*.5+n(q*1.9)*.5; c+=(gr-.5)*.05*(1.25-dot(c,vec3(.333)));
      float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); gl_FragColor=vec4(c,1.); }`);

  /* ── 镜头：坐在桌前，低头是手帐，抬眼是海 ── */
  const cam = new THREE.PerspectiveCamera(45, 1, 1, 90); let zoom = 0, goal = 0, W0 = 0, H0 = 0;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W0 && h === H0) return;
    W0 = w; H0 = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const pw = canvas.width, ph = canvas.height;
    for (const r of [rt0, rt1]) r.setSize(pw, ph);
    for (const m of [paint, paper]){ m.uniforms.px.value.set(1 / pw, 1 / ph); m.uniforms.s.value = dpr; }
  };
  const pose = () => { const e = zoom * zoom * (3 - 2 * zoom), a = W0 / H0, zd = Math.max(4.7 / a, 9) / .728;
    cam.position.set(0, 22.2, 16.7).lerp(V(JP.x, TOP + zd * .866, JP.z + zd * .5), e); cam.rotation.x = -.6 - .445 * e; cam.fov = 360 / PI * Math.atan(Math.max(.466, .212 / a)) * (1 - e) + 40 * e; cam.aspect = a; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); paint.uniforms.rad.value = 1 - .25 * e; };
  const draw = () => {
    size(); pose(); dapple.position.x = Math.sin(uT.value * .5) * .16; dapple.rotation.z = Math.sin(uT.value * .37) * .006;
    for (const [to, sc, c, m] of [[rt0, scene, cam], [rt1, qs, qc, paint], [null, qs, qc, paper]]){ if (m) quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, c); }
  };
  const onBook = (x, y) => {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / W0 * 2 - 1, 1 - y / H0 * 2), cam);
    const { origin: o, direction: d } = ray.ray, k = (TOP - o.y) / d.y;
    return Math.abs(o.x + d.x * k - JP.x) < 2.6 && Math.abs(o.z + d.z * k - JP.z) < 2.6;
  };
  let raf = 0, last = 0, slow = 0, seen = 0, arrived = null;
  const loop = t => {
    raf = requestAnimationFrame(loop);
    if (t - last < 30 || !active() || !canvas.clientWidth) return;
    const gap = t - last, dt = Math.min(.1, gap / 1000); last = t;
    // 手机带不动就把画面调粗一档：连着 30 帧平均超过 45 毫秒
    if (dpr > 1 && gap < 500 && ++seen){ slow += gap; if (seen === 30){ if (slow > 1350){ dpr = Math.max(1, dpr - .3); W0 = 0; } seen = slow = 0; } }
    if (!still) uT.value += dt;
    if (zoom !== goal){ zoom += Math.sign(goal - zoom) * Math.min(Math.abs(goal - zoom), dt / .9); if (zoom === 1 && arrived) arrived(); }
    draw();
  };
  draw();
  // 有的手机画不出来也不报错，只是一片黑：看一眼正中间那个点
  const gl = renderer.getContext(), dot = new Uint8Array(4); gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
  if (!(dot[0] + dot[1] + dot[2])) throw new Error('这台手机画不出 3D');
  raf = requestAnimationFrame(loop);
  return {
    onBook,
    zoomIn: fn => { goal = 1; arrived = fn; },
    zoomOut: () => { goal = 0; arrived = null; },
    stop: () => { cancelAnimationFrame(raf); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
