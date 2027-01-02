// 花店：货架上挑瓶子和花，到窗边插。花、瓶子、丝带都是一张张小图，颜色在手机里染（不存好多张）；画的脚本在 prototype/flower
import { h, clamp } from '../../core/util.js';
import { page, navBtn, toast, waiting, actionSheet, sheet, dialog, segmented, slider, colorWheel } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { state, commit } from '../../core/store.js';
import { log } from '../../core/log.js';

// 位置都按 1260 × 2800 的画面算，花瓶底正中在 (VX, VY)
const BASE = 'assets/flower/', VX = 630, VY = 2130, VK = 1.28, TRAY = 2200;
// 名字、花语、宽、高、本来多亮（染色用）、有没有自己的杆（杆在左起第几像素，0 是没有）
const F = {
  0: ["玫瑰", "热烈地爱你", 274, 268, 0.867, 0],
  1: ["郁金香", "爱的告白", 173, 166, 0.754, 80],
  2: ["雏菊", "藏在心里的喜欢", 161, 153, 0.986, 0],
  3: ["向日葵", "眼里只有你", 292, 277, 0.863, 0],
  4: ["绣球", "团团圆圆", 221, 220, 0.761, 0],
  5: ["康乃馨", "温柔的感谢", 253, 250, 0.823, 0],
  6: ["百合", "百年好合", 234, 203, 0.97, 0],
  7: ["薰衣草", "等一场爱情", 115, 458, 0.732, 55],
  8: ["满天星", "甘愿做配角", 355, 376, 0.945, 187],
  9: ["波斯菊", "珍惜眼前人", 214, 203, 0.791, 0],
  10: ["芍药", "舍不得你走", 339, 311, 0.932, 0],
  11: ["尤加利", "好运和祝福", 179, 490, 0.878, 86],
  12: ["洋牡丹", "你很有魅力", 272, 255, 0.878, 0],
  13: ["铁线莲", "心思很美", 177, 158, 0.75, 0],
  14: ["梅花", "不怕冷", 338, 595, 0.794, 172],
  15: ["樱花枝", "一起看春天", 350, 556, 0.954, 163],
  16: ["蕨叶", "安安静静陪着", 307, 549, 0.824, 119],
  17: ["飞燕草", "想自由地飞", 201, 601, 0.794, 101],
  18: ["雪果", "甜甜的小心愿", 387, 547, 0.859, 175],
  19: ["蝴蝶兰", "幸福飞来了", 271, 559, 0.987, 50],
  21: ["兰叶", "君子一样", 383, 662, 0.775, 177],
  22: ["铃兰", "幸福回来了", 272, 408, 0.987, 108],
  23: ["多头玫瑰", "好多好多喜欢", 338, 451, 0.841, 163],
};
// 名字、宽、高、正中、瓶颈（高度、能放花杆的半宽）、瓶底（同前）、系丝带的地方（高度、半宽）。宽高是图里的，画的时候放大 VK 倍
const V = [
  ["波点圆瓶", 303, 340, 152, 43, 68, 306, 56, 43, 79],
  ["细颈瓶", 208, 475, 105, 48, 13, 428, 63, 48, 24],
  ["竹节瓶", 210, 394, 105, 54, 49, 355, 72, 54, 60],
  ["双耳南瓜瓶", 365, 367, 183, 136, 88, 330, 113, 136, 99],
  ["荷叶口高脚瓶", 306, 447, 153, 55, 70, 304, 26, 222, 61],
  ["圆肚高脚瓶", 260, 423, 130, 79, 42, 241, 99, 79, 53],
  ["螺旋瓶", 259, 409, 130, 54, 38, 368, 56, 54, 49],
  ["长颈球瓶", 336, 383, 168, 92, 60, 345, 65, 92, 71],
  ["卷边瓶", 322, 404, 161, 94, 62, 364, 76, 94, 73],
  ["肩瓶", 217, 403, 108, 27, 62, 363, 53, 27, 73],
  ["叠叠方瓶", 277, 496, 136, 175, 83, 461, 68, 175, 94],
];
const VC = ['#f7b9cb', '#bfe0f2', '#b9d98a', ['#c9f0d8', '#8fd3b4'], ['#ffd9e4', '#f29cb6'], ['#f6b6c8', '#c9a8ec'], '#d8ccf6', ['#a9d4f6', '#7fb0ea'], ['#ffc4d4', '#f2849f'], ['#dff3ea', '#f9cfd9'], '#d3ecf0'];
// 货架三页：[第几个, 中间 x]，一排一排的
const X4 = [240, 500, 760, 1020], X3 = [285, 630, 975], ROW = [1016, 1453, 1880], rows = l => l.map((k, n) => [k, n < 8 ? X4[n % 4] : (l.length === 12 ? X4 : X3)[n % 4], ROW[n >> 2]]);
const SHELF = [['花瓶', rows([0, 1, 9, 3, 4, 5, 2, 7, 6, 8, 10])], ['鲜花', rows([0, 6, 2, 1, 4, 5, 3, 7, 8, 9, 10, 11])], ['枝叶', rows([14, 15, 18, 19, 16, 17, 22, 23, 12, 13, 21])]];
const PAL = ['#fffaf5', '#f9c0cf', '#ef8fa8', '#f7b58c', '#ffe08a', '#bfe3b4', '#a9cdf2', '#c3b1f0'];
const GR = [['#ffe3ea', '#f0799b'], ['#fff3d6', '#f7a07a'], ['#fff0f6', '#b79af0'], ['#e9fbe8', '#8fd0a8'], ['#eaf6ff', '#86b4f0'], ['#ffd3de', '#bfa6f5'], ['#fff1b8', '#f58fa8']];
// 每种花自带的那截杆：多粗、中间的颜色、边上的颜色、往哪边歪几度。下面的杆照着它接；没写的用 ROD
const ROD = [11, '#8cd888', '#6a935e', 0], RODS = { 7: [14, '#8cda87', '#6c935e', 0], 8: [11, '#84c47c', '#59724e', 0], 11: [13, '#b5c49b', '#717460', 1], 14: [13, '#c18d79', '#9e7266', 4.8], 15: [12, '#d1a58f', '#9d7c6c', 0], 16: [9, '#a9c787', '#96b277', -3], 17: [15, '#8ddb8a', '#6c9560', 0], 18: [10, '#bf9987', '#a68171', -3], 19: [13, '#8cd287', '#6d9361', -6.3], 21: [20, '#9cd592', '#88b17d', 0], 22: [12, '#91d88a', '#87b578', 0], 23: [11, '#8dd988', '#668c5c', 0] };
const LAP = 28;   // 接的地方重叠多长：花自带的杆在这一段里慢慢淡掉
const RIB = { 1: [340, 265], 2: [340, 480] };

/** 花店的东西：挑好没插的花 picks、插着的 stems（x、y 从瓶口正中算）、瓶子 v / 颜色 vc / 不透明多少 o、丝带 rb / rc */
const S = () => (state.apps.street ||= {}).flower ||= { v: 7, vc: VC[7], o: .1, rb: 0, rc: ['#fff2f5', '#f7a9c0'], picks: [], stems: [] };
const save = () => commit('street');

/* ---------- 图和染色 ---------- */
const got = {}, wait = {};
const load = n => wait[n] ||= new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(got[n] = im); im.onerror = () => { delete wait[n]; no(new Error('图没下载下来')); }; im.src = BASE + n + '.webp'; });
const need = f => Promise.all([...new Set([...f.picks, ...f.stems].map(s => 'f' + s.i)), 'v' + f.v, 'band', 'r1', 'r2'].map(load));
const canvas = (w, H) => { const c = h('canvas', { width: w, height: H }); return [c, c.getContext('2d', { willReadFrequently: true })]; };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const dyed = new Map();
/** 图 n 的第 k 层（一张图里从上到下叠着几层）染成 c：一个颜色，或者 [里 / 上, 外 / 下] 渐变。越暗的地方颜色越深，比 ref 亮的地方往白里走 */
function dye(n, k, w, H, c, ref, round, mask) {
  const key = [n, k, c].join(); let out = dyed.get(key); if (out) return out;
  const [cv, x] = canvas(w, H); x.drawImage(got[n], 0, -k * H);
  if (c) {
    const im = x.getImageData(0, 0, w, H), d = im.data, two = Array.isArray(c), a = rgb(two ? c[0] : c), b = two ? rgb(c[1]) : a;
    let m = null; if (mask) { const [, y] = canvas(w, H); y.drawImage(got[n], 0, -H); m = y.getImageData(0, 0, w, H).data; }
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const on = m ? m[i + 3] / 255 : 1; if (!d[i + 3] || !on) continue;
      const r = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 / ref, px = p % w, py = p / w | 0;
      let g = two ? clamp(((round ? Math.hypot(px / w * 2 - 1, py / H * 2 - 1) : py / H) - .12) / .76, 0, 1) : 0; g = g * g * (3 - 2 * g);
      if (two && round) g += (1 - g) * clamp((1 - r) * 2.2, 0, .85);
      for (let j = 0; j < 3; j++) { const t = a[j] + (b[j] - a[j]) * g, o = r <= 1 ? t * r : t + (255 - t) * Math.min(1, (r - 1) / (1 / ref - 1)); d[i + j] += (o - d[i + j]) * on; }
    }
    x.putImageData(im, 0, 0);
  }
  if (dyed.size > 90) dyed.clear();
  dyed.set(key, cv); return cv;
}
function bloom(s) {
  const [, , w, H, ref, ax] = F[s.i], c = dye('f' + s.i, 0, w, H, s.c, ref, !ax, true);
  if (RODS[s.i] && !c._cut) { c._cut = true; const x = c.getContext('2d'), g = x.createLinearGradient(0, H - LAP, 0, H - 4); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, H - LAP, w, LAP); x.globalCompositeOperation = 'source-over'; }
  return c;
}
const glass = (f, k) => dye('v' + f.v, k, V[f.v][1], V[f.v][2], f.vc, .8);
const bow = f => dye('r' + f.rb, 0, ...RIB[f.rb], f.rc, .985), band = f => dye('band', 0, 208, 60, Array.isArray(f.rc) ? f.rc[0] : f.rc, .985);

/* ---------- 摆在哪 ---------- */
const top = f => VY - V[f.v][2] * VK, rim = f => top(f) + V[f.v][2] * VK * .05;
/** 一枝的杆怎么弯：瓶底 → 穿过瓶颈 → 花；a 是花歪多少度 */
function bend(s, f) {
  const [, , , , ny, nw, by, bw] = V[f.v], t = top(f), u = clamp(s.x / 420, -1, 1);
  const x0 = VX - u * bw * VK * .75, y0 = t + (by - 8 * Math.abs(u)) * VK, x1 = VX + u * nw * VK, y1 = t + ny * VK, x = VX + s.x, y = rim(f) + s.y, l = Math.hypot(x - x1, y - y1) / 2 / Math.hypot(x1 - x0, y1 - y0), mx = x1 + (x1 - x0) * l, my = y1 + (y1 - y0) * l;
  return { x, y, d: `M${x0} ${y0}L${x1} ${y1}Q${mx} ${my} ${x} ${y}`, a: F[s.i][5] ? Math.atan2(x - mx, my - y) * 57.3 - rod(s.i)[3] : s.r + s.x * .03 };
}
const rod = i => RODS[i] || ROD, size = s => s.k || 1;
/** 接杆的那一点（图里的位置） */
const foot = i => { const [, , w, H, , ax] = F[i]; return RODS[i] ? [ax + Math.tan(rod(i)[3] / 57.3) * LAP, H - LAP] : ax ? [ax, H * .96] : [w / 2, H / 2]; };
/** 谁在前：带长杆的都在圆的花后面，不然上半截在前、下半截在后，像断成两段 */
const order = f => [...f.stems.filter(s => RODS[s.i]), ...f.stems.filter(s => !RODS[s.i])];
function drawBloom(x, s, px, py, a) { const c = bloom(s), [fx, fy] = foot(s.i); x.save(); x.translate(px, py); x.rotate(a / 57.3); x.scale(size(s), size(s)); x.drawImage(c, -fx, -fy); x.restore(); }
function drawStem(x, s, d) { const [w, c, e] = rod(s.i), p = new Path2D(d); for (const [q, k] of [[e, w], [c, w - 5]]) { x.strokeStyle = q; x.lineWidth = k * size(s); x.stroke(p); } }
function drawVase(x, f, k, o) { const [, w, H, cx] = V[f.v]; x.globalAlpha = o; x.drawImage(glass(f, k), VX - cx * VK, top(f), w * VK, H * VK); x.globalAlpha = 1; }
function drawAll(x, f) {
  drawVase(x, f, 2, f.o);
  const all = order(f), g = all.map(s => bend(s, f)); all.forEach((s, n) => drawStem(x, s, g[n].d));
  drawVase(x, f, 0, 1 - f.o * .85); drawVase(x, f, 1, f.o);
  all.forEach((s, n) => drawBloom(x, s, g[n].x, g[n].y, g[n].a));
  if (f.rb) { const y = top(f) + V[f.v][8] * VK, w = V[f.v][9] * VK + 4; x.drawImage(band(f), VX - w * 1.04, y - 28, w * 2.08, 60); x.drawImage(bow(f), VX - 170, y - 102); }
}
/** 剪掉四周空的，最长边缩到 max */
function trim(cv, max) {
  const w = cv.width, H = cv.height, a = cv.getContext('2d').getImageData(0, 0, w, H).data; let l = w, t = H, r = 0, b = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const k = Math.min(1, max / Math.max(r - l + 1, b - t + 1)), [o, x] = canvas(Math.round((r - l + 1) * k), Math.round((b - t + 1) * k));
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height); return o;
}
/** 整瓶画成一张图；有调大的花就多留点边，不然会被切平 */
const picture = (f, max) => { const big = f.stems.some(s => size(s) > 1), [c, x] = big ? canvas(2900, 3500) : canvas(1660, 2300); x.translate(...(big ? [820, 1240] : [200, 40])); drawAll(x, f); return trim(c, max); };
let fresh = () => {};   // 现在开着的那页怎么按最新的花重画（清空后点「撤销」时用）

/* ---------- 两页都用的 ---------- */
const at = (x, y) => `translate(calc(var(--u) * ${x.toFixed(1)}), calc(var(--u) * ${y.toFixed(1)}))`;
const img = (n, cls) => h('img' + cls, { src: BASE + n + '.webp', alt: '', draggable: 'false' });
const copy = (el, src) => { el.width = src.width; el.height = src.height; el.getContext('2d').drawImage(src, 0, 0); return el; };
const ready = n => img(n, '').decode(), early = n => ready(n).catch(() => {});
/** 等图：半秒还没好才挂「正在开门」，能取消；没下载下来说一声。回 true 是好了 */
async function fetchAll(list) {
  const all = Promise.all(list); all.catch(() => {}); let fast = await Promise.race([all.then(() => true, () => true), new Promise(ok => setTimeout(ok, 500))]);
  try { if (fast) await all; else { fast = await waiting('图在下载…', () => all); if (!fast) return false; toast('好了'); } return true; } catch (e) { toast('花店的图没下载下来，再点一次'); log('warn', '花店', e.message, e); return false; }
}
function room(id, title, bg, night, right) {
  const p = page({ app: 'street', id, title, large: true, back: true, cls: 'as-flower' + (night ? '.is-night' : ''), right }), art = h('div.fl-art', img(bg + (night ? '-n' : ''), '.fl-bg'));
  p.body.remove(); p.el.prepend(h('div.fl-stage', { dataset: { noSwipe: '' } }, art)); return [p, art];
}

/* ---------- 货架 ---------- */
let opening = false;
export async function openFlower(night) {
  if (opening) return; opening = true; const from = nav.top(), f = S(), n = night ? '-n' : '';
  const ok = await fetchAll([need(f), ready('shop' + n), ready('shelf0')]); opening = false; if (!ok || nav.top() !== from) return;
  let tab = f.stems.length || f.picks.length ? 1 : 0, last = '';
  const tabs = h('div.fl-tabs', { role: 'tablist' }, SHELF.map(([name], k) => h('button', { role: 'tab', onclick: () => show(k) }, name)));
  const [p, art] = room('flower-shop', '花店', 'shop', night, tabs);
  const shelves = SHELF.map(([, list], k) => h('div.fl-shelf', { style: { backgroundImage: `url("${BASE}shelf${k}.webp")` } }, list.map(([i, x, y]) => h('button.fl-pot', { 'aria-label': (k ? F : V)[i][0], style: { transform: at(x - 130, y - 330) }, onclick: e => (k ? pick(i, x, y, e.currentTarget) : vase(i)) }, h('span', (k ? F : V)[i][0])))));
  const paper = h('div.fl-paper'), mini = h('canvas.fl-mini'), knot = h('i.fl-knot'), line = h('p.fl-line'), go = h('button.fl-btn.is-main.fl-go'), wipe = h('button.fl-btn.fl-more', { onclick: clear }, '清空'), list = h('button.fl-btn.fl-more.is-list', { onclick: chosen }, '已选');
  art.append(...shelves, paper, knot, mini, line, go, wipe, list); const laid = new Map();
  function show(k) {
    tab = k; [...tabs.children].forEach((b, n2) => { b.classList.toggle('is-on', n2 === k); b.setAttribute('aria-selected', n2 === k); }); shelves.forEach((s, n2) => s.classList.toggle('is-on', n2 === k));
    art.classList.toggle('is-vase', !k); last = ''; tell();
  }
  function tell() {
    line.textContent = tab ? (f.picks.length ? `选了 ${f.picks.length} 枝` : '点一下，拿一枝') + (last && ` · ${F[last][0]}：${F[last][1]}`) : V[f.v][0];
    go.textContent = tab ? (f.picks.length || !f.stems.length ? '去插花' : '去看那瓶花') : '去选花'; go.disabled = !!tab && !f.picks.length && !f.stems.length; wipe.hidden = list.hidden = !tab || !f.picks.length;
  }
  const stand = () => { const c = trim(picture({ ...f, stems: [], rb: 0 }, 640), 640), k = .5; copy(mini, c); mini.style.width = `calc(var(--u) * ${c.width * k})`; mini.style.transform = `${at(620, 2250)} translate(-50%, -100%)`; };
  let want = 0;
  async function vase(i) { const me = ++want; await load('v' + i).catch(() => {}); if (me !== want || nav.top()?.el !== p.el) return; if (!got['v' + i]) return toast('图没下载下来，再点一次'); if (i !== f.v) Object.assign(f, { v: i, vc: VC[i] }); save(); stand(); tell(); }
  /** 纸上的花排一排，杆都收到右边打结的地方 */
  function lay() {
    const n = f.picks.length, gap = Math.min(92, 420 / Math.max(1, n - 1)), x1 = 905, y1 = 2226; knot.classList.toggle('is-on', !!n);
    f.picks.forEach((s, j) => {
      const el = laid.get(s), [fx, fy] = foot(s.i), x = 340 + j * gap, y = 2208 + [-26, 24, -2][j % 3], a = Math.atan2(y1 - y, x1 - x), k = F[s.i][5] ? .5 : .62;
      el.firstChild.style.transform = `${at(x1 - 600, y1 - rod(s.i)[0] / 2)} rotate(${a}rad) scaleX(${Math.hypot(x1 - x, y1 - y) / 600})`; el.style.zIndex = j;
      el.lastChild.style.transform = `${at(x - fx, y - fy)} rotate(${F[s.i][5] ? Math.atan2(x - x1, y1 - y) * 57.3 - rod(s.i)[3] : s.r}deg) scale(${k})`;
    });
  }
  function put(s) {
    const c = copy(h('canvas'), bloom(s)), [fx, fy] = foot(s.i), el = h('div.fl-laid', h('i', { style: { '--c': rod(s.i)[1], '--e': rod(s.i)[2], '--w': rod(s.i)[0] * (F[s.i][5] ? .5 : .8) } }), c);
    c.style.width = `calc(var(--u) * ${c.width})`; c.style.transformOrigin = `${fx / c.width * 100}% ${fy / c.height * 100}%`; laid.set(s, el); paper.append(el);
    c.onclick = () => take(s); return [el, c];
  }
  function take(s) { const el = laid.get(s); if (!el) return; f.picks.splice(f.picks.indexOf(s), 1); laid.delete(s); el.classList.add('is-out'); setTimeout(() => el.remove(), 200); last = ''; lay(); tell(); save(); }
  function clear() { const old = [...f.picks]; old.forEach(take); toast('清空了', { label: '撤销', fn: () => { f.picks.unshift(...old); save(); fresh(); } }); }
  /** 拿了哪些：一种一行，能加能减 */
  function chosen() {
    const row = i => {
      const n = () => f.picks.filter(s => s.i === i).length, out = h('output', String(n())), el = h('div', copy(h('canvas'), bloom({ i })), h('b', F[i][0]),
        h('button', { 'aria-label': '少一枝', onclick: () => { const s = f.picks.findLast(q => q.i === i); if (s) take(s); out.textContent = n(); if (!n()) el.remove(); if (!f.picks.length) s2.close(); } }, '−'), out,
        h('button', { 'aria-label': '多一枝', onclick: () => { const s = { i, r: Math.round(Math.random() * 40 - 20) }; f.picks.push(s); put(s); lay(); tell(); save(); out.textContent = n(); } }, '+'));
      return el;
    };
    const s2 = sheet({ title: '拿了这些', content: h('div.fl-list', [...new Set(f.picks.map(s => s.i))].map(row)) });
  }
  async function pick(i, x, y, btn) {
    await load('f' + i).catch(() => {}); if (nav.top()?.el !== p.el) return; if (!got['f' + i]) return toast('图没下载下来，再点一次');
    const s = { i, r: Math.round(Math.random() * 40 - 20) }; f.picks.push(s); last = i; const [el, c] = put(s), [fx, fy] = foot(i);
    el.classList.add('is-new'); c.style.transform = `${at(x - fx, y - 240 - fy)} scale(.5)`; c.getBoundingClientRect(); el.classList.remove('is-new'); lay(); tell(); save();
    btn.classList.remove('is-pick'); btn.getBoundingClientRect(); btn.classList.add('is-pick');
  }
  go.onclick = () => (tab ? openDesk(night, f) : show(1));
  const refill = () => { paper.replaceChildren(); laid.clear(); f.picks.forEach(put); lay(); stand(); tell(); };
  refill(); show(tab); fresh = refill; p.el._onShow = () => { fresh = refill; refill(); }; nav.push(p.el); ['desk' + n, 'shelf1', 'shelf2'].forEach(early);
  p.el._onLeave = () => dyed.clear();   // 染好的画布不留着占内存
}

/* ---------- 插花 ---------- */
const NS = 'http://www.w3.org/2000/svg', svg = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
async function openDesk(night, f) {
  const from = nav.top();
  if (opening) return; opening = true; const ok = await fetchAll([need(f), ready('desk' + (night ? '-n' : ''))]); opening = false; if (!ok || nav.top() !== from) return;
  const [p, art] = room('flower-desk', '插花', 'desk', night, navBtn('undo', '都拿下来', () => { if (!f.stems.length || drag || pinch) return; f.picks.push(...f.stems); f.stems = []; heads.replaceChildren(); lines.replaceChildren(); dom.clear(); choose(null); save(); }));
  const layer = k => h('canvas.fl-glass', { dataset: { k } }), back = layer(2), clear = layer(0), solid = layer(1), heads = h('div.fl-heads'), lines = svg('svg', { class: 'fl-lines', viewBox: '0 0 1260 2800' });
  const sash = h('canvas.fl-sash'), knot = h('canvas.fl-sash'), hint = h('p.fl-hint', '把花拖进瓶子里'), panel = h('div.fl-panel'), dom = new Map();
  let tab = f.stems.length || f.picks.length ? 0 : 1, sel = null, drag = null;
  const view = h('div.fl-view', art.firstChild, back, lines, clear, solid, heads, sash, knot), whole = h('button.fl-btn.fl-whole', { hidden: true, onclick: () => look(1, 0, 0) }, '还原');
  art.append(view, hint, whole, panel,
    h('button.fl-btn.is-left', { onclick: () => auto() }, '帮我插'), h('button.fl-btn.is-main.is-right', { onclick: () => done(f).catch(e => { toast('没弄成：' + e.message); log('error', '花店', e.message, e); }) }, '插好了'));

  const fade = () => { back.style.opacity = solid.style.opacity = f.o; clear.style.opacity = 1 - f.o * .85; };
  const box = (el, x, y, w) => { el.style.width = `calc(var(--u) * ${w})`; el.style.transform = at(x, y); };
  function vase() { const [, w, , cx] = V[f.v]; for (const c of [back, clear, solid]) { copy(c, glass(f, +c.dataset.k)); box(c, VX - cx * VK, top(f), w * VK); } fade(); ribbon(); f.stems.forEach(place); }
  function ribbon() {
    sash.hidden = knot.hidden = !f.rb; if (!f.rb) return;
    const y = top(f) + V[f.v][8] * VK, w = V[f.v][9] * VK + 4; copy(sash, band(f)); copy(knot, bow(f)); box(sash, VX - w * 1.04, y - 28, w * 2.08); sash.style.height = 'calc(var(--u) * 60)'; box(knot, VX - 170, y - 102, RIB[f.rb][0]);
  }
  function place(s) {
    const { el, g } = dom.get(s), b = bend(s, f), [fx, fy] = foot(s.i);
    el.style.transform = `${at(b.x - fx, b.y - fy)} rotate(${b.a.toFixed(1)}deg) scale(${size(s)})`; [...g.children].forEach((q, n) => { q.setAttribute('d', b.d); q.setAttribute('stroke-width', (rod(s.i)[0] - n * 5) * size(s)); });
  }
  function add(s) {
    const c = copy(canvas(1, 1)[0], bloom(s)), [fx, fy] = foot(s.i), [, q, e] = rod(s.i), g = svg('g', {}); c.style.zIndex = RODS[s.i] ? 0 : 1;
    c.style.width = `calc(var(--u) * ${c.width})`; c.style.transformOrigin = `${fx / c.width * 100}% ${fy / c.height * 100}%`;
    g.append(svg('path', { stroke: e }), svg('path', { stroke: q })); dom.set(s, { el: c, g }); heads.append(c); lines.append(g); place(s);
  }
  function drop(s) { const d = dom.get(s); d.el.remove(); d.g.remove(); dom.delete(s); f.stems.splice(f.stems.indexOf(s), 1); }
  const tell = () => { hint.hidden = !!f.stems.length || !f.picks.length; };

  /* 点中了哪枝：从最上面那枝往下找，按那一点透不透明算；手指粗，旁边一圈也算 */
  function hit(x, y) {
    const all = order(f);
    for (const [dx, dy] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [26, 26], [-26, 26], [26, -26], [-26, -26]])
      for (let n = all.length - 1; n >= 0; n--) {
        const s = all[n], k = size(s), b = bend(s, f), [fx, fy] = foot(s.i), c = dom.get(s).el, a = -b.a / 57.3, ux = (x + dx - b.x) / k, uy = (y + dy - b.y) / k, px = ux * Math.cos(a) - uy * Math.sin(a) + fx, py = ux * Math.sin(a) + uy * Math.cos(a) + fy;
        if (px >= 0 && py >= 0 && px < c.width && py < c.height && c.getContext('2d').getImageData(px, py, 1, 1).data[3] > 60) return s;
      }
    return null;
  }
  const where = (e, box = view) => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1260, (e.clientY - r.top) / r.width * 1260]; };
  /* 两根手指：选中了一枝就调它的大小，没选就放大整个画面；放大后一根手指按空的地方能挪 */
  const fingers = new Map(), now = { k: 1, x: 0, y: 0 }; let pinch = null;
  function look(k, x, y) { k = clamp(k, 1, 3); Object.assign(now, { k, x: clamp(x, 1260 * (1 - k), 0), y: clamp(y, 2800 * (1 - k), 0) }); view.style.transform = `${at(now.x, now.y)} scale(${k})`; whole.hidden = k < 1.02; }
  const span = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  function press(e) {   // 第二根手指按下：不再是拖
    fingers.set(e.pointerId, where(e, art)); if (fingers.size !== 2) return fingers.size > 2;
    if (drag?.s && drag.out) return true; if (drag?.moved || (drag?.s && drag.i != null)) change(); drag = null; const [d, x, y] = span(); pinch = sel ? { d, s: sel, k: size(sel) } : { d, k: now.k, x: (x - now.x) / now.k, y: (y - now.y) / now.k }; art.setPointerCapture(e.pointerId); return true;
  }
  function spread() { const [d, x, y] = span(), k = pinch.k * d / pinch.d; if (pinch.s) { pinch.s.k = clamp(k, .4, 2.2); place(pinch.s); } else { const z = clamp(k, 1, 3); look(z, x - pinch.x * z, y - pinch.y * z); } }
  const front = s => { f.stems.splice(f.stems.indexOf(s), 1); f.stems.push(s); heads.append(dom.get(s).el); lines.append(dom.get(s).g); };
  art.addEventListener('pointerdown', e => {
    if (e.target.closest('.fl-btn')) return; const other = drag && drag.id !== e.pointerId; const [x, y] = where(e), t = e.target.closest('.fl-thumb[data-i]');
    if (t) { if (other || pinch) return; drag = { id: e.pointerId, i: +t.dataset.i, x, y }; return; }
    if (e.target.closest('.fl-panel')) return; if (press(e) || other) return;
    const s = hit(x, y); drag = { id: e.pointerId, s, x, y, dx: s ? VX + s.x - x : 0, dy: s ? rim(f) + s.y - y : 0, from: where(e, art), at: [now.x, now.y] }; art.setPointerCapture(e.pointerId);
  });
  art.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, where(e, art)); if (pinch) return spread();
    if (drag?.id !== e.pointerId) return; const [x, y] = where(e), low = where(e, art), mx = x - drag.x, my = y - drag.y;
    if (!drag.s && drag.i == null) { if (now.k > 1) { const dx = low[0] - drag.from[0], dy = low[1] - drag.from[1]; if (Math.hypot(dx, dy) > 12) drag.moved = true; look(now.k, drag.at[0] + dx, drag.at[1] + dy); } return; }   // 放大了：挪画面
    if (!drag.s) {   // 从下面那排往上拖出来
      if (my > -14 || Math.abs(mx) > -my * 1.6) return;
      const n = f.picks.findLastIndex(s => s.i === drag.i); if (n < 0) return;
      drag.s = f.picks.splice(n, 1)[0]; drag.dx = 0; drag.dy = F[drag.i][5] ? 60 : -30; drag.s.x = x - VX; drag.s.y = y + drag.dy - rim(f); f.stems.push(drag.s); add(drag.s); art.setPointerCapture(e.pointerId); tell();
    }
    if (!drag.moved && Math.hypot(mx, my) < 8) return;
    if (!drag.moved) { drag.moved = true; front(drag.s); }
    const s = drag.s, out = low[1] > TRAY - 30, { el, g } = dom.get(s); s.x = clamp(x + drag.dx - VX, -560, 560); s.y = y + drag.dy - rim(f); if (!out) s.y = clamp(s.y, -1060, F[s.i][5] ? -20 : 90);
    drag.out = out; el.classList.toggle('is-out', out); g.style.display = out ? 'none' : ''; place(s);
  });
  const end = e => {
    fingers.delete(e.pointerId); if (pinch) { const s = pinch.s; pinch = null; if (drag?.id === e.pointerId) drag = null; if (s) save(); return; }
    if (drag?.id !== e.pointerId) return; const { s, i, moved, out } = drag; drag = null;
    if (!s) { if (e.type !== 'pointerup') return; if (i != null) { const n = f.picks.findLastIndex(q => q.i === i); if (n >= 0) { const q = f.picks.splice(n, 1)[0], k = f.stems.length; Object.assign(q, spot(q.i, k)); f.stems.push(q); add(q); pop(q); change(); } } else if (sel && !moved && !e.target.closest('.fl-panel')) choose(null); return; }
    if (out) { drop(s); f.picks.push(s); if (sel === s) sel = null; change(); } else if (moved) { if (i != null) change(); else { save(); tell(); } } else if (e.type === 'pointerup') choose(s);
  };
  art.addEventListener('pointerup', end); art.addEventListener('pointercancel', end);
  const pop = s => dom.get(s).el.animate([{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1.2)' });
  const change = () => { save(); tell(); if (tab === 0) draw(); };

  /* 点一下就插的、「帮我插」的位置：长枝在后面散开，圆的花绕着正中一圈圈往外 */
  function spot(i, k) { const a = k * 2.4, q = Math.min(3.8, Math.sqrt(k)); return F[i][5] ? { x: Math.sin(k * 1.9) * 210, y: -250 - (k % 3) * 60 } : { x: Math.cos(a) * q * 105, y: -210 + Math.sin(a) * q * 78 }; }
  async function auto() {
    if (!f.picks.length && !f.stems.length) return toast('先去拿几枝花');
    await Promise.all([...new Set(f.picks.map(s => s.i))].map(i => load('f' + i)));
    if (drag || pinch || nav.top()?.el !== p.el) return; mark(null);
    const all = [...f.stems, ...f.picks], tall = all.filter(s => F[s.i][5]).sort(() => Math.random() - .5), big = all.filter(s => !F[s.i][5]).sort((a, b) => F[b.i][2] - F[a.i][2] + Math.random() * 60 - 30), turn = Math.random() * 6, side = Math.random() < .5 ? -1 : 1, n = tall.length, wide = Math.min(1, .62 + big.length * .05, 420 / 118 / Math.sqrt(big.length || 1));
    tall.forEach((s, k) => { const u = n > 1 ? k / (n - 1) * 2 - 1 : .25 * side, full = 560 + big.length * 16 + (1 - Math.abs(u)) * 190 + Math.random() * 70; s.x = u * Math.min(270, 130 + n * 14) + Math.random() * 30 - 15; s.y = -clamp(full - F[s.i][3], big.length > 2 ? 150 : 70, 560); });
    big.forEach((s, k) => { const q = Math.sqrt(k + (big.length > 1 ? .4 : 0)), a = turn + k * 2.4; s.x = Math.cos(a) * q * 118 * wide; s.y = -215 - big.length * 6 + Math.sin(a) * q * 92 * wide; s.r = Math.round(Math.random() * 40 - 20); });
    f.picks = []; f.stems = [...tall, ...big.reverse()];
    heads.classList.add('is-moving'); f.stems.forEach(s => { if (dom.has(s)) { heads.append(dom.get(s).el); lines.append(dom.get(s).g); place(s); } else { add(s); pop(s); } }); setTimeout(() => heads.classList.remove('is-moving'), 340); change(); choose(null);
  }

  /* ---------- 下面那块 ---------- */
  const tabs = h('div.fl-sub', { role: 'tablist' }, ['花', '花瓶', '丝带'].map((n, k) => h('button', { role: 'tab', onclick: () => { tab = k; if (sel) { mark(null); } draw(); } }, n))), pane = h('div.fl-pane'); panel.append(tabs, pane);
  function mark(s) { sel && dom.get(sel)?.el.classList.remove('is-sel'); sel = s; s && dom.get(s).el.classList.add('is-sel'); }
  function choose(s) { mark(s); if (s) tab = 0; if (tab === 0) draw(); tell(); }
  function recolor(s, c) { s.c = c; copy(dom.get(s).el, bloom(s)); }
  /** 一排颜色：纯色 / 渐变，最后一个自己调；选了只动那个圈 */
  function colors(cur, set, first, ends, extra) {
    const row = h('div.fl-dots'), same = (a, b) => String(a) === String(b), face = c => Array.isArray(c) ? `linear-gradient(${c})` : c;
    const own = h('button.fl-dot.is-wheel', { 'aria-label': '自己调', onclick: () => {
      let end = 0; const two = mode === 1, now = two ? [...(Array.isArray(cur) ? cur : GR[0])] : (Array.isArray(cur) ? cur[0] : cur) || PAL[1], host = h('div.as-mu-color'), fill = () => host.replaceChildren(colorWheel(two ? now[end] : now, v => { v = v.slice(0, 7); if (two) now[end] = v; go(two ? [...now] : v); }));
      fill(); sheet({ title: '颜色', content: h('div.as-stack-gap', two && segmented([[0, ends[0]], [1, ends[1]]], 0, v => { end = v; fill(); }), host) });
    } });
    let mode = Array.isArray(cur) ? 1 : 0; const go = c => { cur = c; set(c); ring(); };
    const ring = () => { let hitOne = false; [...row.children].forEach(b => { if (b === own) return; const on = same(b._c, cur); hitOne ||= on; b.classList.toggle('is-on', on); }); own.classList.toggle('is-on', !hitOne && Array.isArray(cur) === !!mode); };
    const fill = () => { const list = mode ? GR : first === undefined ? PAL : [first, ...PAL]; row.replaceChildren(...list.map(c => Object.assign(h('button.fl-dot' + (c ? '' : '.is-raw'), { 'aria-label': c ? '颜色' : '原色', style: { background: c ? face(c) : '' }, onclick: () => go(c) }, c ? null : '原'), { _c: c })), own); ring(); };
    fill(); return [h('div.fl-bar', segmented([[0, '纯色'], [1, '渐变']], mode, v => { mode = v; fill(); }), extra), row];
  }
  function thumb(c, attrs, n) { const k = copy(h('canvas'), c); return h('button.fl-thumb', attrs, k, n > 1 && h('em', '×' + n)); }
  const small = (k, max) => { const c = canvas(Math.round(k.width * max / Math.max(k.width, k.height)), Math.round(k.height * max / Math.max(k.width, k.height))); c[1].drawImage(k, 0, 0, c[0].width, c[0].height); return c[0]; };
  async function draw() {
    [...tabs.children].forEach((b, k) => { b.classList.toggle('is-on', k === tab); b.setAttribute('aria-selected', k === tab); });
    if (tab === 0 && sel) {
      const s = sel; pane.replaceChildren(h('b.fl-name', F[s.i][0], h('small', '双指调大小')), ...colors(s.c || null, c => { recolor(s, c); save(); }, null, F[s.i][5] ? ['上面', '下面'] : ['花心', '花边'],
        h('button.fl-link', { onclick: () => { f.stems.forEach(q => q.i === s.i && recolor(q, s.c)); save(); } }, '同种一起换')));
    } else if (tab === 0) {
      const kinds = [...new Set(f.picks.map(s => s.i))], old = pane.querySelector('.fl-tray')?.scrollLeft || 0;
      const tray = h('div.fl-tray', kinds.map(i => { const l = f.picks.filter(s => s.i === i); return thumb(small(bloom(l[l.length - 1]), 200), { dataset: { i }, 'aria-label': F[i][0] }, l.length); }));
      pane.replaceChildren(kinds.length ? tray : h('p.fl-empty', f.stems.length ? '都插上了，点一枝可以换颜色' : '还没拿花，回货架挑几枝')); tray.scrollLeft = old;
    } else if (tab === 1) {
      if (V.some((_, i) => !got['v' + i])) { pane.replaceChildren(); const r = await Promise.allSettled(V.map((_, i) => load('v' + i))); if (tab !== 1) return; if (r.some(x => x.status === 'rejected')) toast('有的瓶子没下载下来，再点一次「花瓶」'); }
      const shape = h('div.fl-row', V.map((v, i) => got['v' + i] && thumb(small(faceOf(i), 200), { 'aria-label': v[0], class: 'fl-thumb' + (i === f.v ? ' is-on' : ''), onclick: e => { f.v = i; [...shape.children].forEach(b => b.classList.toggle('is-on', b === e.currentTarget)); vase(); save(); } })));
      const [bar, row] = colors(f.vc, c => { f.vc = c; vase(); save(); }, undefined, ['上面', '下面']);
      pane.replaceChildren(shape, h('div.fl-both', bar, row), h('label.fl-slide', h('span', '透明'), slider({ min: 0, max: 1, step: .01, value: f.o, onInput: v => { f.o = v; fade(); save(); } }), h('span', '不透明')));
      shape.querySelector('.is-on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    } else {
      const kinds = h('div.fl-row', [0, 1, 2].map(k => h('button.fl-thumb' + (k === f.rb ? '.is-on' : ''), { 'aria-label': ['不要丝带', '小蝴蝶结', '长飘带'][k], onclick: () => { if (f.rb === k) return; f.rb = k; ribbon(); save(); draw(); } }, k ? copy(h('canvas'), small(dye('r' + k, 0, ...RIB[k], '#ffdbe4', .985), 200)) : h('span', '不要'))));
      pane.replaceChildren(kinds, ...(f.rb ? [h('div.fl-both', ...colors(f.rc, c => { f.rc = c; ribbon(); save(); }, undefined, ['上面', '下面']))] : []));
    }
  }
  fresh = () => { tell(); draw(); }; f.stems.forEach(add); vase(); draw(); tell(); nav.push(p.el);
  p.el._onLeave = () => { if (drag?.s && drag.out) { drop(drag.s); f.picks.push(drag.s); save(); } drag = null; };   // 正往下拖着就被返回了：算拿下来
}
/** 瓶子那排的小图：半透明的样子，颜色用货架上那个 */
function faceOf(i) { const f = { v: i, vc: VC[i], o: .5 }, [, w, H] = V[i], [c, x] = canvas(w, H); for (const [k, o] of [[2, .5], [0, .6], [1, .5]]) { x.globalAlpha = o; x.drawImage(glass(f, k), 0, 0); } return c; }

/* ---------- 插好了 ---------- */
const toData = c => c.toDataURL('image/webp', .9);
async function done(f) {
  if (!f.stems.length) return toast('瓶子里还没有花');
  const placed = !!state.apps.street.desk;
  const v = await actionSheet('这瓶花', [{ value: 'whole', label: '做成贴纸', icon: 'image' }, { value: 'send', label: '送给 TA', icon: 'heart' },
    { value: 'desk', label: placed ? '手帐桌上换成这瓶' : '摆到手帐桌上', icon: 'check' }, ...(placed ? [{ value: 'undo', label: '手帐桌上换回原来的花', icon: 'undo' }] : [])]);
  if (v === 'whole') {
    const { sticker } = await import('../diary/cut.js'), pic = picture(f, 1100), cut = sticker(pic, pic, 640);
    const s = sheet({ title: '贴出来是这样', content: h('div.as-stack-gap', h('div.fl-try', h('img', { src: cut.src, alt: '贴纸' })), h('div.as-crop__bar', h('button.as-btn.as-btn--secondary', { onclick: () => s.close() }, '取消'),
      h('button.as-btn.as-btn--primary', { onclick: async e => { e.currentTarget.disabled = true; s.close(); try { await (await import('../diary/diary.js')).addCuts([cut]); toast('放进日记贴纸的「我的」了'); } catch (e) { toast('没放进去：' + e.message); log('error', '花店', e.message, e); } } }, '放进贴纸'))) });
  } else if (v === 'send') {
    const [{ pickContact }, E, { chatForContact }] = await Promise.all([import('../chat/people.js'), import('../chat/engine.js'), import('../../core/store.js')]);
    const c = await pickContact('送给谁'); if (!c) return;
    const t = await dialog({ title: '想说的话', input: { placeholder: '不写也可以' }, confirm: '送出' }); if (typeof t !== 'string') return;
    const chat = chatForContact(c.id, true); await E.sendSpecial(chat, { type: 'flower', src: toData(picture(f, 640)), name: [...new Set(f.stems.map(s => F[s.i][0]))].join('、'), text: t.trim(), noInject: true }); E.cutOf(chat) || toast(`送给${E.nameOf(c)}了`);
  } else if (v === 'desk') {
    await (await import('../diary/diary.js')).setDeskVase(toData(picture({ ...f, o: Math.max(f.o, .35) }, 900))); toast('摆到手帐桌上了');
  } else if (v === 'undo') { await (await import('../diary/diary.js')).setDeskVase(); toast('换回原来的花了'); }
}
