// 映像的「雨天玻璃」样子：整面是这个人的图，蒙着雾、挂着雨；五类是写在玻璃上的五个玻璃字，点了盖上一整页透明玻璃。
// 画法：一张「水图」（哪里有水、水面朝哪边鼓）交给着色器，有水的地方把后面的图折射出来，没水的地方是起雾的糊图；
// 字也画成同样的一张图，所以字和雨滴一样会折射；手指划过的地方雾被擦开，过一会儿再蒙回去。
import { h } from '../../core/util.js';
import { state } from '../../core/store.js';
import { shell } from '../../core/shell.js';

const W = 393, H = 852, NS = 'http://www.w3.org/2000/svg';
// 五个词摆在哪（占画布的百分比，靠左或靠右）、多大、落水点在词的哪里；c 是每个字 [放大, 上下挪, 粗细]，照顺序轮着用
const WORDS = [
  { en: 'Profile', right: 7.6, top: 13.2, fs: 28, ex: -68, dx: 34, c: [[1.18, -5, 500], [.86, 7, 300]] },
  { en: 'Voice', left: 5.6, top: 37.6, fs: 21, ex: -40, ey: -66, dx: 22, c: [[1.3, -3, 500], [1.02, 6, 300], [.66, -9, 500], [1.12, 4, 300], [.9, -4, 500]] },
  { en: 'Image', right: 6.6, top: 53.5, fs: 27, ex: -70, dx: 66, c: [[.9, -6, 300], [1.18, 4, 500]] },
  { en: 'Figure', left: 10.2, top: 70.8, fs: 27, ex: -36, dx: 30, c: [[1.18, 3, 500], [.92, -7, 300]] },
  { en: 'World', right: 8.6, top: 84.8, fs: 24, ex: -60, dx: 58, c: [[.9, -5, 300], [1.18, 3, 500], [.96, -3, 300]] },
];
const RAIN = [[1, .5, 1.1], [2, .18, .5], [3, .08, .24]];   // 小 / 中 / 大：每帧攒几颗小水珠、隔多久（秒）落一滴大的
const mk = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh });
const R = (a, b) => a + Math.random() * (b - a);
const hsl = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 510; return [!d ? 0 : (mx === r ? (g - b) / d + 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360, d ? d / 255 / (1 - Math.abs(2 * l - 1)) : 0]; };
const rgb = (hh, s, l) => [0, 8, 4].map(n => { const k = (n + hh / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });

// 一滴水的小图：红、绿两个通道记水面往左右、上下鼓多少，蓝记厚度
const SP = 64; let sprite;
function drop() {
  if (sprite) return sprite;
  sprite = mk(SP, SP); const c = sprite.getContext('2d'), im = c.createImageData(SP, SP);
  for (let y = 0; y < SP; y++) for (let x = 0; x < SP; x++) {
    const dx = (x + .5) / SP * 2 - 1, dy = (y + .5) / SP * 2 - 1, d = Math.hypot(dx, dy), i = (y * SP + x) * 4;
    im.data[i] = (dx * .5 + .5) * 255; im.data[i + 1] = (dy * .5 + .5) * 255; im.data[i + 2] = Math.sqrt(Math.max(0, 1 - d * d)) * 255;
    im.data[i + 3] = Math.max(0, Math.min(1, (1 - d) / .14)) * 255;
  }
  c.putImageData(im, 0, 0); return sprite;
}
const FRAG = `precision mediump float;varying vec2 v;uniform sampler2D uBg,uBlur,uMap,uText,uWipe,uInk;uniform float uM,uF;
void main(){
  vec4 m=texture2D(uMap,v);vec2 n=m.rg*2.-1.;float a=smoothstep(.22,.8,m.a);
  if(uF>.5){float r=smoothstep(.55,1.,length(n)),sp=pow(clamp(dot(normalize(vec3(n,.55)),normalize(vec3(-.5,-.62,.6))),0.,1.),18.),w=sp*.9+smoothstep(.55,.95,n.y)*(1.-r)*.25+.08,d=r*.35;
    gl_FragColor=vec4((vec3(w)+vec3(.04,.09,.18)*d)/(w+d),a*min(1.,w+d));return;}   // 盖着面板时只画水珠的亮边、高光和影子，透明地挂在面板前面
  float w=smoothstep(.06,.7,texture2D(uWipe,v).a);
  vec3 col=mix(texture2D(uBlur,v).rgb,texture2D(uBg,v).rgb,w*.94);
  vec3 d=texture2D(uBg,v-vec2(n.x,-n.y)*vec2(.07,.042)*(.35+m.b)*a).rgb*1.1+.05;
  float rim=smoothstep(.55,1.,length(n));d*=1.-rim*.34*a;
  d+=pow(clamp(dot(normalize(vec3(n,.55)),normalize(vec3(-.5,-.62,.6))),0.,1.),18.)*.75;
  d+=smoothstep(.55,.95,n.y)*(1.-rim)*.18;
  col=mix(col,d,a);
  vec4 t=texture2D(uText,v);vec2 tn=t.rg*2.-1.;vec3 r=texture2D(uBg,v+vec2(tn.x,-tn.y)*.03).rgb;
  vec3 ik=texture2D(uInk,v).rgb;float L=step(t.a*.5,t.b);
  vec3 bd=uM>.5?mix(r*ik*1.3+ik*.08,ik,.35):mix(mix(r*.4,ik,.7),mix(r*1.12+.09,ik,uM),L);   // 自己挑的颜色：像有色玻璃，后面的图透过来被染成这个色
  col=mix(col,bd,t.a*(uM>.5?.9:.97-L*.12));   // ik：每个字自己的颜色
  gl_FragColor=vec4(col,1.);}`;

/** 在 stage 里搭好雨天玻璃。names(i) 给第 i 个词现在叫什么，onTap(i) 是点了它。返回 { tags, name, image, look } */
export function rainStage(stage, names, onTap) {
  const cfg = state.apps.mirror || {}, [tiny, gapA, gapB] = RAIN[cfg.rain ?? 1], fog = cfg.fog !== false, canRub = fog && cfg.wipe !== false;   // 不起雾就没有雾可擦
  const cv = h('canvas.mz-rain'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  // 玻璃字的边：亮边、左上高光、右下一道影子，外面垫一圈很淡的暗影托住；字身留给着色器去折射
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'mz-rain__defs');
  const glass = (id, halo, k, edge, spec, so, hb = 5) => `<filter id="${id}" x="-30%" y="-50%" width="160%" height="200%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation=".9" result="b"/>
    <feSpecularLighting in="b" surfaceScale="3.2" specularConstant="${spec}" specularExponent="26" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="46"/></feSpecularLighting>
    <feComposite in="sp" in2="SourceAlpha" operator="in" result="hi"/>
    <feFlood flood-color="#fff" flood-opacity=".05"/><feComposite in2="SourceAlpha" operator="in" result="body"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="${hb}"/><feComponentTransfer><feFuncA type="linear" slope="${k}"/></feComponentTransfer><feComposite in2="SourceAlpha" operator="out" result="h0"/><feFlood flood-color="${halo}"/><feComposite in2="h0" operator="in" result="halo"/>
    <feMorphology in="SourceAlpha" operator="erode" radius=".55" result="er"/><feComposite in="SourceAlpha" in2="er" operator="out" result="rim"/>
    <feFlood flood-color="#fff" flood-opacity="${edge}"/><feComposite in2="rim" operator="in" result="edge"/>
    <feOffset in="SourceAlpha" dx="1.6" dy="1.8"/><feGaussianBlur stdDeviation=".9" result="so"/>
    <feFlood flood-color="#061a44" flood-opacity="${so}"/><feComposite in2="so" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="sh"/>
    <feMerge><feMergeNode in="halo"/><feMergeNode in="sh"/><feMergeNode in="body"/><feMergeNode in="edge"/><feMergeNode in="hi"/></feMerge></filter>`;
  svg.innerHTML = glass('mz-glass', '#051230', .42, .55, 1.25, .5) + glass('mz-glass-dk', '#fff', .6, .22, .5, .12)
    + glass('mz-glass-ink', '#051230', 0, .5, .8, .25) + glass('mz-glass-ink-dk', '#fff', 0, .45, .7, .15);   // 自己挑的颜色：不要外面那圈光晕（像在发光）；靠一圈清楚的玻璃亮边把字勾出来   // 深色字外面垫一圈亮的，白边和高光收一点，不然字身看着还是白的；错开的影子也淡掉，不然像叠了个重影
  const chars = (w, text) => [...text].map((ch, k) => { const [s, y, wt] = w.c[k % w.c.length]; return h('i', { style: `--s:${s};--y:${y};--wt:${wt}` }, ch); });
  const tags = WORDS.map((w, i) => h('button.mz-w', { type: 'button', onclick: e => { e.stopPropagation(); onTap(i); },
    style: `${w.left != null ? `left:${w.left}%` : `right:${w.right}%`};top:${w.top}%;--fs:${w.fs};--ex:${w.ex}%;--ey:${w.ey ?? -46}%;--dx:${w.dx}%;--d:${(i * 1.7) % 3.4}s` },
    h('span.mz-w__en', w.en), h('span.mz-w__zh', chars(w, names(i))), h('span.mz-w__line'), h('span.mz-w__drop'), h('span.mz-w__rip', h('b'), h('b'), h('b')),
    h('span.mz-w__ref', chars(w, names(i))), h('span.mz-w__dot'), h('span.mz-w__star'), h('span.mz-w__star.is-b')));
  stage.append(cv, h('img.mz-glare', { src: 'assets/mirror/glare.webp', alt: '', draggable: false }), svg, ...tags);

  // 词改名（换到「我」时第 5 个是装扮）：没有 WebGL 时也要改
  const rename = (i, t) => { const w = WORDS[i], el = tags[i], zh = el.querySelector('.mz-w__zh'); if (zh.textContent === t) return false; zh.replaceChildren(...chars(w, t)); el.querySelector('.mz-w__ref').replaceChildren(...chars(w, t)); return true; };
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: false });
  if (!gl) return { tags, name: rename, image() {}, look() {} };   // 没有 WebGL：只剩字，照样能点
  const blank = mk(2, 2); let pr, U = [0, 0];   // 浅色字往自己的颜色混多少，水珠是不是挂在面板前面
  const uni = () => { gl.uniform1f(gl.getUniformLocation(pr, 'uM'), U[0]); gl.uniform1f(gl.getUniformLocation(pr, 'uF'), U[1]); };
  function setup() {
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }; pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.viewport(0, 0, cv.width, cv.height);
    ['uBg', 'uBlur', 'uMap', 'uText', 'uWipe', 'uInk'].forEach((name, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank); gl.uniform1i(gl.getUniformLocation(pr, name), i); });
    uni();
  }
  setup();
  const up = (i, src) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };

  // 水：stat 是攒着不动的小水珠，drops 是往下滑的大水滴，合在 map 上
  const sp = drop(), map = mk(W, H), mc = map.getContext('2d'), stat = mk(W, H), sc = stat.getContext('2d'), wipe = mk(W >> 1, H >> 1), wc = wipe.getContext('2d');
  const put = (c, x, y, r, sy = 1.12) => c.drawImage(sp, x - r * .92, y - r * sy, r * 1.84, r * sy * 2);
  const fade = (c, a, w, hh) => { c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, w, hh); c.globalCompositeOperation = 'source-over'; };
  let drops = [], next = 0, tick = 0;
  function step(dt) {
    tick++;
    sc.globalAlpha = .62; for (let i = 0; i < tiny; i++) put(sc, R(0, W), R(0, H), .8 + Math.random() ** 3 * 3.2, 1); sc.globalAlpha = 1;   // 小的画淡一点，更透
    if (tick % 30 === 0) fade(sc, .05, W, H);
    if ((next -= dt) < 0) { next = R(gapA, gapB); drops.push({ x: R(0, W), y: R(-20, H * .7), r: R(4.5, 8.5), v: 0, wait: R(.2, 1.6), tr: 0 }); }
    for (const d of drops) {
      if (d.wait > 0) { d.wait -= dt; continue; }
      d.v = Math.min(d.v + 900 * dt * (d.r / 7), 520); const dy = d.v * dt; d.y += dy; d.x += R(-.35, .35);
      sc.globalCompositeOperation = 'destination-out'; sc.beginPath(); sc.arc(d.x, d.y, d.r * 1.25, 0, 7); sc.fill(); sc.globalCompositeOperation = 'source-over';   // 滑过的地方把小水珠带走
      if ((d.tr += dy) > d.r * 2.2) { d.tr = 0; put(sc, d.x + R(-1.5, 1.5), d.y - d.r * 1.4, d.r * R(.22, .36), 1.3); d.r *= .985; }
      if (Math.random() < .012) { d.v = 0; d.wait = R(.15, 1); }   // 走走停停
    }
    for (const a of drops) for (const b of drops) if (a !== b && !a.gone && !b.gone && a.r >= b.r && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r * .5) { a.r = Math.min(13, Math.hypot(a.r, b.r) * .96); a.wait = 0; a.v += 60; b.gone = 1; }   // 碰上了并成一滴
    drops = drops.filter(d => !d.gone && d.y < H + 20 && (d.r > 3 || (put(sc, d.x, d.y, d.r, 1), 0)));
    mc.clearRect(0, 0, W, H); mc.drawImage(stat, 0, 0); for (const d of drops) put(mc, d.x, d.y, d.r, 1.12 + Math.min(.5, d.v / 700));
    if (tick % 5 === 0) fade(wc, .035, wipe.width, wipe.height);   // 雾慢慢蒙回去
  }
  // 擦雾：预览里拖是挪图，那时不擦
  const page0 = () => stage.closest('.as-page'); let last = null;
  const rub = e => { if (!canRub || page0()?.classList.contains('is-pre')) return;
    const b = stage.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * wipe.width, y = (e.clientY - b.top) / b.height * wipe.height, o = last || { x, y }, n = Math.max(1, Math.hypot(x - o.x, y - o.y) / 4 | 0);
    for (let i = 1; i <= n; i++) { const px = o.x + (x - o.x) * i / n, py = o.y + (y - o.y) * i / n, g = wc.createRadialGradient(px, py, 0, px, py, 17);
      g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); wc.fillStyle = g; wc.fillRect(px - 17, py - 17, 34, 34); }
    last = { x, y }; };
  stage.addEventListener('pointerdown', e => { last = null; rub(e); });
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) rub(e); });
  stage.addEventListener('pointerup', () => { last = null; }); stage.addEventListener('pointercancel', () => { last = null; });

  // 字的那张图：照每个字排版时的位置、字体画一遍（量的是排版位置，不是屏幕上的：页面从图标放大出来的那一会儿是缩着的），再从糊过的字形算出「往哪边鼓」
  function text() {
    const u = W / stage.offsetWidth; if (!stage.offsetWidth) return;
    const X = Math.round(W * dpr), Y = Math.round(H * dpr), D = Math.round(dpr) || 1, a = mk(X, Y), ac = a.getContext('2d', { willReadFrequently: true }), b = mk(X, Y), bc = b.getContext('2d', { willReadFrequently: true });   // 按屏幕的清晰度画，不然深色字会糊
    const k = mk(X, Y), kc = k.getContext('2d');   // 另一张：每个字涂上自己的颜色（描粗一圈，边上不混进黑）
    for (const c of [ac, kc]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; }
    // 后面的英文也是一样的玻璃，只是淡一半；先画它，前面的中文盖在上面
    for (const e of stage.querySelectorAll('.mz-w__en')) { const s = getComputedStyle(e), w = e.parentNode, fs = parseFloat(s.fontSize) * u, tx = parseFloat(w.style.getPropertyValue('--ex')) / 100, ty = parseFloat(w.style.getPropertyValue('--ey')) / 100;
      const x = (w.offsetLeft + e.offsetLeft + e.offsetWidth * (tx + .5)) * u, y = (w.offsetTop + e.offsetTop + e.offsetHeight * (ty + .5)) * u + fs * .04;
      ac.font = kc.font = `${s.fontStyle} ${s.fontWeight} ${fs}px ${s.fontFamily}`; ac.letterSpacing = kc.letterSpacing = (parseFloat(s.letterSpacing) || 0) * u + 'px';
      ac.globalAlpha = .35; ac.fillStyle = w.classList.contains('is-dk') ? '#000' : '#fff'; ac.fillText(e.textContent, x, y); ac.globalAlpha = 1;
      kc.fillStyle = kc.strokeStyle = w.style.color || '#fff'; kc.strokeText(e.textContent, x, y); kc.fillText(e.textContent, x, y); }
    ac.letterSpacing = kc.letterSpacing = '0px';
    for (const i of stage.querySelectorAll('.mz-w__zh i')) { const s = getComputedStyle(i), fs = parseFloat(s.fontSize) * u, zh = i.parentNode, w = zh.parentNode;
      const x = (w.offsetLeft + zh.offsetLeft + i.offsetLeft + i.offsetWidth / 2) * u, y = (w.offsetTop + zh.offsetTop + i.offsetTop + i.offsetHeight / 2) * u + +i.style.getPropertyValue('--y') + fs * .035;
      ac.font = kc.font = `${s.fontWeight} ${fs}px ${s.fontFamily}`; ac.fillStyle = w.classList.contains('is-dk') ? '#000' : '#fff'; ac.fillText(i.textContent, x, y);
      kc.fillStyle = kc.strokeStyle = w.style.color || '#fff'; kc.strokeText(i.textContent, x, y); kc.fillText(i.textContent, x, y); }
    bc.globalAlpha = .2; for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) bc.drawImage(a, x * D, y * D);   // 上下左右各错一点叠起来，当作糊一下
    const A = ac.getImageData(0, 0, X, Y), B = bc.getImageData(0, 0, X, Y).data, out = ac.createImageData(X, Y), al = (x, y) => B[(y * X + x) * 4 + 3];
    for (let y = D; y < Y - D; y++) for (let x = D; x < X - D; x++) { const i = (y * X + x) * 4; if (!A.data[i + 3]) continue;
      out.data[i] = 128 - (al(x + D, y) - al(x - D, y)) * .9; out.data[i + 1] = 128 - (al(x, y + D) - al(x, y - D)) * .9; out.data[i + 2] = A.data[i]; out.data[i + 3] = A.data[i + 3]; }   // 蓝记这个字是浅色还是深色
    ac.putImageData(out, 0, 0); up(3, a); up(5, k);
  }
  // 后面那张图：清楚的一张、糊开蒙上雾的一张（缩小了再错开叠几遍，就糊了）。拖着挪图时一帧只画一次
  const bg = mk(W * 2, H * 2), bc = bg.getContext('2d'), sm = mk(W >> 2, H >> 2), smc = sm.getContext('2d'), bl = mk(W, H), lc = bl.getContext('2d');
  const BLUR = [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4], [3, 0], [-3, 0], [0, 3], [0, -3]]; smc.imageSmoothingQuality = lc.imageSmoothingQuality = 'high';   // 不用画布滤镜（有的浏览器没有）：缩小的图错开叠几遍
  const pic = Object.assign(new Image(), { crossOrigin: 'anonymous' }), NONE = 'assets/mirror/stars.webp';   // 外链的图要对方允许才能拿来画，不允许就当没有图
  let want = null, shown = '', loading = '', busy = false, lo, hp, tt;
  // 点开一个词时：雨的画布挪到面板前面只画水珠，面板后面换成这张不动的图
  stage._pick = stage.querySelector('.mz-glare')._pick = (x, y) => { const r = stage.getBoundingClientRect(), [c, cx] = fog ? [bl, lc] : [bg, bc], d = cx.getImageData((x - r.left) / r.width * c.width | 0, (y - r.top) / r.height * c.height | 0, 1, 1).data;   // 吸管吸的是后面那张图（光斑那层是叠上去的，不算）
    return '#' + [...d.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join(''); };
  const under = h('canvas.mz-under', { width: W * dpr, height: H * dpr }), uc = under.getContext('2d'), tmp = mk(W * dpr, H * dpr), tc = tmp.getContext('2d');
  const fill = () => { uc.drawImage(fog ? bl : bg, 0, 0, under.width, under.height); if (!canRub) return;   // 擦开的地方照样是清楚的
    tc.globalCompositeOperation = 'copy'; tc.drawImage(wipe, 0, 0, tmp.width, tmp.height); tc.globalCompositeOperation = 'source-in'; tc.drawImage(bg, 0, 0, tmp.width, tmp.height); uc.drawImage(tmp, 0, 0); };
  function paint() {
    busy = false; if (!want || lost) return; const [, x, y, w, hh] = want;
    bc.fillStyle = '#141a24'; bc.fillRect(0, 0, bg.width, bg.height);
    if (pic.naturalWidth) { const k = Math.max(w / pic.naturalWidth, hh / pic.naturalHeight) * 2, iw = pic.naturalWidth * k, ih = pic.naturalHeight * k, at = [x * 2 + (w * 2 - iw) / 2, y * 2 + (hh * 2 - ih) / 2, iw, ih], br = L.pos?.br ?? 1;
      bc.drawImage(pic, ...at);
      if (br < 1) { bc.fillStyle = `rgba(0,0,0,${1 - br})`; bc.fillRect(0, 0, bg.width, bg.height); }   // 亮度：暗就盖一层黑，亮就把图再叠一遍
      else if (br > 1) { bc.globalCompositeOperation = 'lighter'; bc.globalAlpha = br - 1; bc.drawImage(pic, ...at); bc.globalCompositeOperation = 'source-over'; bc.globalAlpha = 1; }
      const cl = L.pos?.cl || 0;   // 清晰度：往左是叠一层糊的；往右是把「原图减糊图」剩下的细节叠回去
      if (cl) { lo ||= mk(W >> 1, H >> 1); const lx = lo.getContext('2d'); lx.imageSmoothingQuality = 'high'; lx.drawImage(bg, 0, 0, lo.width, lo.height);
        if (cl < 0) { bc.globalAlpha = -cl * .85; bc.drawImage(lo, 0, 0, bg.width, bg.height); }
        else { hp ||= mk(bg.width, bg.height); const hx = hp.getContext('2d'); hx.globalAlpha = 1; hx.globalCompositeOperation = 'copy'; hx.drawImage(lo, 0, 0, hp.width, hp.height);
          hx.globalCompositeOperation = 'difference'; hx.fillStyle = '#fff'; hx.fillRect(0, 0, hp.width, hp.height); hx.globalCompositeOperation = 'source-over'; hx.globalAlpha = .5; hx.drawImage(bg, 0, 0);
          bc.globalCompositeOperation = 'overlay'; bc.globalAlpha = cl; bc.drawImage(hp, 0, 0); bc.drawImage(hp, 0, 0); bc.globalCompositeOperation = 'source-over'; }
        bc.globalAlpha = 1; } }
    smc.drawImage(bg, 0, 0, sm.width, sm.height); if (tone()) { if (page0()?.classList.contains('is-pre')) { clearTimeout(tt); tt = setTimeout(text, 150); } else text(); }   // 调位置时拖着、拉着，字的深浅翻了也等手停一下再重画字形（那一步重）
    if (!fog) { up(0, bg); up(1, bg); fill(); return; }   // 不起雾：玻璃是清楚的，只挂着雨
    BLUR.forEach(([dx, dy], k) => { lc.globalAlpha = 1 / (k + 1); lc.drawImage(sm, dx - 6, dy - 6, W + 12, H + 12); }); lc.globalAlpha = 1; lc.fillStyle = 'rgba(20,26,36,.1)'; lc.fillRect(0, 0, W, H); lc.fillStyle = 'rgba(214,226,236,.2)'; lc.fillRect(0, 0, W, H);
    up(0, bg); up(1, bl); fill();
  }
  // 字的颜色（调位置里选，每个人各一份）：深色＝深色字配浅色玻璃，浅色＝浅色字配深色玻璃；自动看图：主色定色调，每个字看自己背后亮不亮；自己挑就照挑的那个颜色
  // 顶栏跟着整张图的亮暗走；点开后的面板也是，除非选了浅色 / 深色
  let dk = [], L = {};
  function tone() {
    const m = { ink: L.ink ?? cfg.ink, inks: L.inks, inkc: L.inkc ?? cfg.inkc }, host = stage.parentNode, D = smc.getImageData(0, 0, sm.width, sm.height).data, sw = sm.width;
    const lit = (x0, y0, x1, y1) => { let s = 0, n = 0; for (let y = Math.max(0, y0 | 0); y < Math.min(sm.height, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(sw, x1); x++, n++) { const i = (y * sw + x) * 4; s += (D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11) / 255; }
      return n ? (fog ? s / n * .72 + .18 : s / n) : .3; };   // 起雾时看到的是蒙了一层白的
    const all = lit(0, 0, sw, sm.height), q = sw / stage.offsetWidth;
    let r = 0, g = 0, b = 0; for (let i = 0; i < D.length; i += 4) { r += D[i]; g += D[i + 1]; b += D[i + 2]; }   // 整张的平均色当主色
    const k = 4 / D.length, [h0, sa] = hsl(r * k, g * k, b * k), hu = sa < .08 ? 215 : h0, s = sa < .08 ? .25 : Math.min(.7, .3 + sa);   // 灰图没有主色，用冷蓝
    const lt = rgb(hu, s, .93), dark = rgb(hu, s * .8, .22), page = m.ink === 'dark' || (m.ink !== 'light' && all > .55);
    // 每个字的颜色：深色、浅色是定好的两种；自己挑是五个字各挑各的（没挑的用以前挑的那一个）；自动是看字背后亮不亮
    const of = (el, i) => {
      if (m.ink === 'dark') return [true, [.12, .17, .27]];
      if (m.ink === 'light') return [false, [1, 1, 1]];
      if (m.ink === 'pick') { const n = parseInt((m.inks?.[i] || m.inkc || '#a8d8ff').slice(1, 7), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255); return [c[0] * .3 + c[1] * .59 + c[2] * .11 < .5, c]; }
      const d = !isFinite(q) ? page : lit((el.offsetLeft - 10) * q, (el.offsetTop - 6) * q, (el.offsetLeft + el.offsetWidth + 10) * q, (el.offsetTop + el.offsetHeight + 6) * q) > .6; return [d, d ? dark : lt]; };
    const css = c => `rgb(${c.map(v => Math.round(v * 255))})`;
    let changed = false;
    tags.forEach((el, i) => { const [d, c] = of(el, i), col = css(c); if (d !== dk[i] || col !== el.style.color.replace(/ /g, '')) { dk[i] = d; changed = true; el.classList.toggle('is-dk', d); el.style.color = col; } el.classList.toggle('is-ink', m.ink === 'pick'); });
    host?.classList.toggle('is-lt', page); host?.style.setProperty('--mz-ink', css(page ? dark : lt));
    const pl = L.panel ? L.panel === 'light' : all > .55;   // 面板：浅色玻璃配深字，或深色玻璃配浅字；底下垫的那层是图的主色
    host?.classList.toggle('is-plt', pl); host?.style.setProperty('--mz-pink', css(pl ? dark : lt));
    host?.style.setProperty('--mz-tint', (pl ? lt : rgb(hu, s * .8, .12)).map(v => Math.round(v * 255)).join());
    U[0] = m.ink === 'light' ? 0 : m.ink === 'pick' ? 1 : .3; uni();   // 浅色字就是原来的样子；1 表示自己挑的颜色，走有色玻璃那套
    return changed && ready && !pre;   // 有字换了深浅，折射的字形要重画
  }
  function image(src, x, y, w, hh) {
    want = [src || NONE, x, y, w, hh]; const s = want[0];
    if (s === shown) { if (!busy) { busy = true; requestAnimationFrame(paint); } return; }
    if (s === loading) return;
    loading = s; shown = '';   // 正在读的那张记着：读到一半又换人，不会把这张当成别人的
    pic.onload = () => { loading = ''; shown = s; paint(); };
    pic.onerror = () => { loading = ''; if (s !== NONE && want[0] === s) image('', ...want.slice(1)); };
    pic.src = s;
  }
  // 手机切到后台回来，画布的东西可能被系统收走：回来了重搭一遍
  let lost = false;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  cv.addEventListener('webglcontextrestored', () => { lost = false; setup(); paint(); if (ready) text(); });

  // 只在看得见的时候画：手机收起来、被别的页面盖住时都停；页面关了就不再画（点开一个词盖的是透明玻璃，底下的雨照样看得见，不停）
  let t0 = 0, seen = false, ready = false, pre = false, front = false;
  (function frame(t) {
    if (cv.isConnected) seen = true; else if (seen) return gl.getExtension('WEBGL_lose_context')?.loseContext();   // 页面关了就把画布还回去：开多了浏览器会收走旧的
    const pg = page0(), off = !seen || lost || !shell.visible || pg.classList.contains('is-behind');
    if (!off) {
      if (!ready) { ready = true; document.fonts.load('500 20px "MZ Rain"', '资').then(() => document.fonts.load('300 20px "MZ Rain"', '资')).then(text, text); }
      const fo = pg.classList.contains('is-focus');
      if (fo !== front) { front = fo; if (fo) { fill(); if (!under.isConnected) stage.before(under); } U[1] = +fo; uni(); }
      if (pre !== fo) { pre = fo; if (pre) up(3, blank); else { tone(); text(); } }   // 盖着玻璃时词藏起来了，折射的字形也收掉（调位置时词留着：要看着换字的颜色）
      step(Math.min(.05, (t - t0) / 1000 || 0)); up(2, map); up(4, wipe); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    t0 = t; requestAnimationFrame(frame);
  })(0);
  return { tags, image, name(i, t) { if (rename(i, t) && ready && !pre) requestAnimationFrame(text); }, look(M) { L = M; } };   // 这个人的亮度、清晰度、字和面板的颜色；接着 image() 重画
}
