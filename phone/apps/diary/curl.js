// 日记翻页：把要翻的两页先各拍成一张图，再交给显卡沿着一根圆筒卷过去。
// 不直接转网页元素：手机浏览器分给网页的贴图显存有限，纸一转就会整块丢掉，看着一闪一闪（2026-12-27 真机录到过两次）。
import { h, debounce } from '../../core/util.js';
import { log } from '../../core/log.js';

const FRAG = `precision highp float;
uniform sampler2D uTop,uLow;uniform vec2 uS,uO,uC,uN;uniform float uA,uR,uK,uH,uF,uDim;
float box(vec2 p){float r=p.x<uS.x*.5?4.:10.;vec2 q=abs(p-uS*.5)-uS*.5+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float on(float d){return clamp(.5-d*uK,0.,1.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uH-gl_FragCoord.y)/uK-uO;
  float s=dot(p-uC,uN)+uA,x=clamp(s/uR,0.,1.),a=asin(x),side=on(s-uR),e=max(s-uR,0.);
  vec3 c=texture2D(uLow,p/uS).rgb*(1.-uF*(.32*exp(-e/13.)+.14*exp(-e/55.)));
  vec4 o=vec4(c,1.)*on(box(p));
  vec2 f=s>0.?p+uN*(uR*a-s):p,b=s>0.?p+uN*(uR*(3.14159-a)-s):p+uN*(3.14159*uR-2.*s);
  float d=box(b);
  o=mix(o,vec4(texture2D(uTop,f/uS).rgb*(1.-.45*x*x)*(1.-uF*(.3*exp(-max(d,0.)/9.)+.1*exp(-max(d,0.)/34.))),1.),on(box(f))*side);
  vec3 k=mix(vec3(.965,.953,.933),texture2D(uTop,b/uS).rgb,.13)*(.955+.085*exp(-s*s/(uR*uR*1.6))-.3*x*x*x*x);
  o=mix(o,vec4(k,1.),on(d)*side);
  gl_FragColor=vec4(o.rgb*uDim,o.a);
}`;

const urls = new Map();   // 图片地址 → data:（照片里的页面不能再去联网，图都得塞进去）
const dataUrl = async u => u.startsWith('data:') ? u : urls.get(u) || urls.set(u, fetch(u).then(r => r.blob()).then(b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); })).catch(e => { urls.delete(u); throw e; })).get(u);
const inline = async (s, base) => { const m = [...new Set([...s.matchAll(/url\((["']?)(?!data:)([^"')]+)\1\)/g)].map(x => x[2]))], got = await Promise.all(m.map(u => dataUrl(new URL(u, base).href)));
  return s.replace(/url\((["']?)(?!data:)([^"')]+)\1\)/g, (_, q, u) => `url("${got[m.indexOf(u)]}")`); };
let css;
const sheetCss = () => css ||= (async () => { const href = document.querySelector('link[href*="diary/diary.css"]').href, t = await (await fetch(href)).text();
  // 桌面、弹窗那些图用不上，不带
  return '.as-spin{display:inline-block;box-sizing:border-box;width:14px;height:14px;border:2px solid;border-right-color:transparent;border-radius:50%}' + await inline(t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((?![^)]*\/paper)[^)]*\)/g, 'none'), href); })().catch(e => { css = null; throw e; });

/* 字不跟着页面一起拍（照片里用不了网上下的手写字体），量好每一行在哪，用画布描上去 */
const seg = Intl.Segmenter && new Intl.Segmenter('zh', { granularity: 'grapheme' });   // 组合表情算一个字
function lines(leaf, el, node, W) {
  const L = leaf.getBoundingClientRect(), f = W / L.width, cs = getComputedStyle(el), out = [], rg = document.createRange(), right = el.scrollWidth > el.clientWidth && cs.overflowX === 'hidden' ? (el.getBoundingClientRect().right - L.left) * f - parseFloat(cs.fontSize) : 1e9;
  let rot = 0, i = 0, cur; for (let p = el; p !== leaf; p = p.parentElement) rot += parseFloat(getComputedStyle(p).rotate) || 0;
  rot *= Math.PI / 180; const c = Math.cos(rot), s = Math.sin(rot);
  for (const ch of seg ? Array.from(seg.segment(node.data), g => g.segment) : node.data) {
    rg.setStart(node, i); rg.setEnd(node, i += ch.length); if (ch === '\n') { cur = null; continue; }
    const r = rg.getBoundingClientRect(); if (!r.width) { if (cur) cur.t += ch; continue; }
    const x = ((r.left + r.right) / 2 - L.left) * f, y = ((r.top + r.bottom) / 2 - L.top) * f; if ((r.right - L.left) * f > right) { if (cur) cur.t += '…'; break; }
    if (cur && Math.abs((y - cur.py) * c - (x - cur.px) * s) < 6 && (x - cur.px) * c + (y - cur.py) * s > 0) { cur.t += ch; cur.px = x; cur.py = y; } else out.push(cur = { t: ch, x, y, px: x, py: y, rot, ch });
  }
  return { out, font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, color: cs.color, gap: cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing };
}

// 这个字体的基线离字框正中多远：画布报的数和网页排出来的差零点几像素，直接在网页里量
const bases = new Map();
function base(font) {
  if (bases.has(font)) return bases.get(font);
  const i = h('i', { style: 'display:inline-block' }), t = document.createTextNode('国'), d = h('div', { style: 'position:absolute;visibility:hidden;white-space:nowrap' }, t, i), rg = document.createRange();
  d.style.font = font; document.body.append(d); rg.selectNode(t); const q = rg.getBoundingClientRect(), v = i.getBoundingClientRect().bottom - (q.top + q.bottom) / 2; d.remove();
  bases.set(font, v); return v;
}

/** 拍一页现在看得到的样子 */
async function shoot(leaf, cls, W, H, k) {
  const el = leaf.cloneNode(true), a = [leaf, ...leaf.querySelectorAll('*')], b = [el, ...el.querySelectorAll('*')], texts = [], cs = getComputedStyle(leaf);
  a.forEach((o, i) => { const ns = [...o.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (!ns.length) return;
    const z = getComputedStyle(o); b[i].style.width = z.width; b[i].style.height = z.height;
    ns.forEach(n => texts.push(lines(leaf, o, n, W))); [...b[i].childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); }); });
  // 字抽走以后，夹在字里的贴纸没了依靠，按量好的位置钉住（明信片里的照片是被贴纸顶下去的，一样）
  a.forEach((o, i) => { const own = o.matches('.is-l9 .is-own'); if (!own && !o.classList.contains('as-dy-nook')) return; const box = own ? o.parentElement : o.parentElement.parentElement; if (box !== leaf) b[a.indexOf(box)].style.height = getComputedStyle(box).height;
    Object.assign(b[i].style, { position: 'absolute', float: 'none', margin: 0, left: o.offsetLeft + 'px', top: o.offsetTop + 'px' }); });
  Object.assign(el.style, { height: leaf.scrollHeight + 'px', overflow: 'hidden', marginTop: -leaf.scrollTop + 'px', fontSize: cs.fontSize, lineHeight: cs.lineHeight, filter: 'none' });
  const src = a.map((o, i) => o.tagName === 'IMG' ? [b[i], o.currentSrc || o.src] : null).filter(Boolean), st = b.filter(o => o.getAttribute('style')?.includes('url('));
  const [text] = await Promise.all([sheetCss(), ...src.map(async ([o, u]) => { o.removeAttribute('alt'); const d = await dataUrl(u).catch(() => ''); d ? o.setAttribute('src', d) : o.style.visibility = 'hidden'; }), ...st.map(async o => o.setAttribute('style', await inline(o.getAttribute('style'), document.baseURI)))]);
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) }), g = cv.getContext('2d');
  const body = new XMLSerializer().serializeToString(el);
  const put = async extra => { const im = new Image(), w = document.createElement('style'); w.textContent = text + extra;
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cv.width}" height="${cv.height}" viewBox="0 0 ${W} ${H}"><foreignObject width="${W}" height="${H}">${new XMLSerializer().serializeToString(w)}<div xmlns="http://www.w3.org/1999/xhtml" class="${cls}" style="position:relative;inset:0;width:${W}px;height:${H}px;overflow:hidden;border-radius:0;box-shadow:none">${body}</div></foreignObject></svg>`);
    await im.decode(); g.drawImage(im, 0, 0, cv.width, cv.height); };
  await put('.as-dy-st:not(.is-under){visibility:hidden}');
  g.save(); g.scale(k, k);
  texts.forEach(({ out, font, color, gap }) => { g.font = font; g.fillStyle = color; g.letterSpacing = gap;
    out.forEach(l => { if (l.y < -40 || l.y > H + 40) return; const m = g.measureText(l.ch); g.save(); g.translate(l.x, l.y); g.rotate(l.rot); g.fillText(l.t, -m.width / 2, base(font)); g.restore(); }); });
  g.restore();
  // 贴纸在字上面，另拍一层盖上去（放到字下面的跟着底图拍了）
  if (leaf.querySelector('.as-dy-st:not(.is-under)')) await put('.as-dy-leaf{visibility:hidden}.as-dy-st:not(.is-under){visibility:visible}');
  return cv;
}

/** 卷纸。el 是盖在手帐上的画布，平时藏着 */
export function peel(pages) {
  const el = h('canvas.as-dy-curl'), shots = new Map(), ver = new Map();   // shots：页 → { key, tex, wait }
  let gl, U, dead = false, lost = false, all = 0, turn = 0, busy = false, raf = 0, st = null, want = [];
  // 手机整体缩放了多少按外面那整页量：手帐自己刚打开时还在推近（缩着），按它量的话提前拍的全作废
  const size = () => { const o = pages.closest('.as-stack__page') || pages; return { W: pages.clientWidth, H: pages.clientHeight, k: Math.min(3.5, devicePixelRatio * o.getBoundingClientRect().width / o.offsetWidth) }; };
  const start = () => {
    gl = el.getContext('webgl', { antialias: false, depth: false }); if (!gl) throw new Error('没有 WebGL');
    const pr = gl.createProgram(); [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); });
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('着色器：' + gl.getProgramInfoLog(pr));
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['uTop', 'uLow', 'uS', 'uO', 'uC', 'uN', 'uA', 'uR', 'uK', 'uH', 'uF', 'uDim'].map(n => [n, gl.getUniformLocation(pr, n)]));
  };
  const fail = e => { dead = true; log('warn', '日记', '翻页动画用不了，直接换页：' + e.message, e.stack); };
  const keyOf = leaf => { const { W, H, k } = size(); return [leaf.scrollTop, ver.get(leaf) || 0, all, pages.className, W, H, k].join(); };
  const drop = leaf => { const s = shots.get(leaf); if (s?.tex) gl.deleteTexture(s.tex); shots.delete(leaf); };
  // 拍好的一直留着，页面变了（滚过、换了图、加了贴纸…）才重拍
  function get(leaf) {
    const key = keyOf(leaf), old = shots.get(leaf); if (old?.key === key) return old.wait;
    const s = { key, tex: null }; if (old?.tex) gl.deleteTexture(old.tex); shots.set(leaf, s);
    const { W, H, k } = size();
    return s.wait = shoot(leaf, pages.className, W, H, k).then(cv => {
      if (shots.get(leaf) !== s || dead) return;
      if (lost) { shots.delete(leaf); return; }
      if (!gl) start();
      s.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(a => gl.texParameteri(gl.TEXTURE_2D, ...a));
    });
  }
  const warm = debounce(async () => {
    if (dead || lost || busy || !el.isConnected || document.hidden) return;
    try { for (const l of want) { if (busy || !l.isConnected) return; await get(l); } } catch (e) { fail(e); }
  }, 260);
  const touch = leaf => { if (!leaf) return; ver.set(leaf, (ver.get(leaf) || 0) + 1); warm(); };
  const ob = new MutationObserver(ms => new Set(ms.map(m => (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('.as-dy-leaf'))).forEach(touch));
  ob.observe(pages, { subtree: true, childList: true, attributes: true, characterData: true });
  const fonts = () => { all++; bases.clear(); warm(); };
  pages.addEventListener('load', e => touch(e.target.closest('.as-dy-leaf')), true); pages.addEventListener('scroll', warm, true); document.fonts.addEventListener('loadingdone', fonts);
  // 切到后台时显卡可能把东西收走，回来重建
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; shots.clear(); if (st) { st.top = null; st.ready = true; } el.style.visibility = ''; });
  el.addEventListener('webglcontextrestored', () => { lost = false; shots.clear(); try { start(); warm(); } catch (e) { fail(e); } });

  function draw() {
    raf = 0; if (!st?.top || !gl) return;
    const { W, H, k } = st, { t, dy, low } = st, cy = low ? H : 0, arc = Math.sin(Math.PI * t);
    let px = W - 2 * W * t, py = (low ? -1 : 1) * H * .07 * arc + dy * .8 * Math.min(1, arc * 1.4);
    // 纸钉在书脊上：角离书脊的上下两头都不能比原来远
    [[cy, W], [H - cy, Math.hypot(W, H)]].forEach(([y, max]) => { const v = cy + py - y, far = Math.hypot(px, v); if (far > max) { px *= max / far; py = y + v * max / far - cy; } });
    const L = Math.hypot(W - px, py), n = L < 1 ? [1, 0] : [(W - px) / L, -py / L], R = Math.max(.01, Math.min(W * .09, L / 4));
    gl.viewport(0, 0, el.width, el.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.top.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st.bot.tex); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.uTop, 0); gl.uniform1i(U.uLow, 1); gl.uniform2f(U.uS, W, H); gl.uniform2f(U.uO, Math.round(pages.offsetLeft * k) / k, Math.round(pages.offsetTop * k) / k); gl.uniform2f(U.uC, W, cy); gl.uniform2f(U.uN, ...n);
    gl.uniform1f(U.uA, (L + Math.PI * R) / 2); gl.uniform1f(U.uR, R); gl.uniform1f(U.uK, k); gl.uniform1f(U.uH, el.height); gl.uniform1f(U.uF, Math.min(1, L / 40, (1 - t) * 6)); gl.uniform1f(U.uDim, st.night ? .92 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3); el.style.visibility = 'visible';
  }
  return {
    el,
    /** 眼前和前后各一页，先拍好等着 */
    warm: leaves => { want = leaves; [...shots.keys()].forEach(l => { if (!leaves.includes(l) && !busy) drop(l); }); warm(); },
    /** 开始翻：top 是上面那页，bottom 是从下面的角掀。照片没好就先等着，好了接上手指现在的位置 */
    open(top, bot, bottom) {
      const id = ++turn, s = st = { ...size(), low: bottom, t: 0, dy: 0, ready: dead || lost, night: !!pages.closest('[data-mode="night"]') }; busy = true; if (dead || lost) return;
      Promise.all([get(top), get(bot)]).then(() => { if (id !== turn || lost) return;
        const a = shots.get(top), b = shots.get(bot); s.ready = true; if (!a?.tex || !b?.tex) return;   // 等的时候页面又变了：这一下不卷，直接换
        const w = Math.round(el.offsetWidth * s.k), hh = Math.round(el.offsetHeight * s.k); if (el.width !== w || el.height !== hh) { el.width = w; el.height = hh; }
        s.top = a; s.bot = b; draw(); }).catch(e => { s.ready = true; if (id === turn) fail(e); });
    },
    ready: () => !st || st.ready,
    dead: () => dead || lost,
    at(t, dy) { Object.assign(st, { t, dy }); raf ||= requestAnimationFrame(draw); },
    /** 停下：最后一帧先挡着，等底下的网页画好再撤 */
    off() {
      const id = ++turn; cancelAnimationFrame(raf); draw(); st = null; busy = false; let n = 6;
      const wait = () => { if (id !== turn) return; if (n--) requestAnimationFrame(wait); else el.style.visibility = ''; }; wait();
    },
    end() { turn++; busy = true; if (st) st.ready = true; cancelAnimationFrame(raf); ob.disconnect(); document.fonts.removeEventListener('loadingdone', fonts); dead = true; gl?.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
