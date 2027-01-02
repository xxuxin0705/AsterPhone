// 花店：货架上挑瓶子和花，到窗边插。花、瓶子、丝带都是一张张小图，颜色在手机里染（不存好多张）；画的脚本在 prototype/flower
import { h, clamp } from '../../core/util.js';
import { page, navBtn, toast, waiting, icon, actionSheet, sheet, dialog, segmented, slider, colorWheel } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { state, commit } from '../../core/store.js';
import { log } from '../../core/log.js';

// 位置都按 1260 × 2800 的画面算，花瓶底正中在 (VX, VY)
const BASE = 'assets/flower/', VX = 630, VY = 2130, VK = 1.28, TRAY = 2200;
// 名字、花语、宽、高、本来多亮（染色用）、有没有自己的杆（杆在左起第几像素，0 是没有）。宽高是图里的像素，图比画面大 Q 倍，放大了也清楚
const Q = 1.5, F = {
  0: ["玫瑰", "热烈地爱你", 411, 402, 0.867, 0],
  1: ["郁金香", "爱的告白", 260, 249, 0.755, 120],
  2: ["雏菊", "藏在心里的喜欢", 242, 230, 0.986, 0],
  3: ["向日葵", "眼里只有你", 437, 415, 0.863, 0],
  4: ["绣球", "团团圆圆", 330, 330, 0.784, 0],
  5: ["康乃馨", "温柔的感谢", 379, 374, 0.824, 0],
  6: ["百合", "百年好合", 352, 305, 0.97, 0],
  7: ["薰衣草", "等一场爱情", 172, 687, 0.745, 82],
  8: ["满天星", "甘愿做配角", 534, 565, 0.975, 280],
  9: ["波斯菊", "珍惜眼前人", 322, 305, 0.797, 0],
  10: ["芍药", "舍不得你走", 509, 466, 0.933, 0],
  11: ["尤加利", "好运和祝福", 268, 735, 0.878, 128],
  12: ["洋牡丹", "你很有魅力", 408, 383, 0.88, 0],
  13: ["铁线莲", "心思很美", 266, 236, 0.751, 0],
  14: ["梅花", "不怕冷", 508, 893, 0.806, 258],
  15: ["樱花枝", "一起看春天", 526, 833, 0.956, 244],
  16: ["蕨叶", "安安静静陪着", 461, 823, 0.841, 178],
  17: ["飞燕草", "想自由地飞", 302, 900, 0.801, 152],
  18: ["雪果", "甜甜的小心愿", 582, 820, 0.871, 262],
  19: ["蝴蝶兰", "幸福飞来了", 407, 839, 0.987, 74],
  21: ["兰叶", "君子一样", 575, 994, 0.775, 264],
  22: ["铃兰", "幸福回来了", 409, 613, 0.987, 162],
  23: ["多头玫瑰", "好多好多喜欢", 508, 675, 0.842, 244],
};
// 名字、宽、高、正中、瓶颈（高度、能放花杆的半宽）、瓶底（同前）、系丝带的地方（高度、半宽）。宽高是图里的，画的时候放大 VK 倍
const V = [
  ["波点圆瓶", 303, 340, 152, 43, 68, 325, 60, 43, 79],
  ["细颈瓶", 208, 475, 105, 48, 13, 452, 45, 48, 24],
  ["竹节瓶", 210, 394, 105, 54, 49, 376, 75, 54, 60],
  ["双耳南瓜瓶", 365, 367, 183, 136, 88, 349, 80, 136, 99],
  ["荷叶口高脚瓶", 306, 447, 153, 55, 70, 330, 24, 222, 61],
  ["圆肚高脚瓶", 260, 423, 130, 79, 42, 301, 20, 79, 53],
  ["螺旋瓶", 259, 409, 130, 54, 38, 390, 45, 54, 49],
  ["长颈球瓶", 336, 383, 168, 92, 60, 366, 60, 92, 71],
  ["卷边瓶", 322, 404, 161, 94, 62, 386, 76, 94, 73],
  ["肩瓶", 217, 403, 108, 27, 62, 385, 53, 27, 73],
  ["叠叠方瓶", 277, 496, 136, 175, 83, 469, 66, 175, 94],
];
const VC = ['#f7b9cb', '#bfe0f2', '#b9d98a', ['#c9f0d8', '#8fd3b4'], ['#ffd9e4', '#f29cb6'], ['#f6b6c8', '#c9a8ec'], '#d8ccf6', ['#a9d4f6', '#7fb0ea'], ['#ffc4d4', '#f2849f'], ['#dff3ea', '#f9cfd9'], '#d3ecf0'];
// 货架三页：[第几个, 中间 x]，一排一排的
const X4 = [240, 500, 760, 1020], X3 = [285, 630, 975], ROW = [1016, 1453, 1880], rows = l => l.map((k, n) => [k, n < 8 ? X4[n % 4] : (l.length === 12 ? X4 : X3)[n % 4], ROW[n >> 2]]);
const SHELF = [['花瓶', rows([0, 1, 9, 3, 4, 5, 2, 7, 6, 8, 10])], ['鲜花', rows([0, 6, 2, 1, 4, 5, 3, 7, 8, 9, 10, 11])], ['枝叶', rows([14, 15, 18, 19, 16, 17, 22, 23, 12, 13, 21])]];
const PAL = ['#fffaf5', '#f9c0cf', '#ef8fa8', '#f7b58c', '#ffe08a', '#bfe3b4', '#a9cdf2', '#c3b1f0'];
const GR = [['#ffe3ea', '#f0799b'], ['#fff3d6', '#f7a07a'], ['#fff0f6', '#b79af0'], ['#e9fbe8', '#8fd0a8'], ['#eaf6ff', '#86b4f0'], ['#ffd3de', '#bfa6f5'], ['#fff1b8', '#f58fa8']];
// 每种花自带的那截杆：多粗、中间的颜色、边上的颜色、往哪边歪几度、光秃秃的那段多长。下面的杆照着它接；没写的用 ROD（prototype/flower/flhead.py 量的）
const ROD = [11, '#8cd888', '#6a935e', 0, 0], RODS = { 7: [13.3, '#8dd988', '#73a66a', 0, 119], 8: [11.3, '#8cd887', '#719e67', 0, 103], 11: [12, '#c0d6a5', '#929b78', 0, 31], 14: [13.3, '#c18d7b', '#a77a6c', 4.4, 189], 15: [12, '#d1a58e', '#a88472', -1.3, 165], 16: [9.3, '#acd488', '#889f69', -3.8, 163], 17: [14.7, '#8dd988', '#7eba76', 0, 113], 18: [9.3, '#cfa48c', '#b7907c', -3.8, 65], 19: [13.3, '#8cd887', '#79b170', -6.3, 237], 21: [21.3, '#9ed793', '#84b47b', 0, 31], 22: [12, '#8cd887', '#75b571', 0, 29], 23: [12, '#8dd987', '#7fbd77', 0, 119] };
const LAP = 28;   // 接的地方重叠多长：花自带的杆在这一段里慢慢淡掉
// 丝带：宽、高、结在图里的哪（x、y）、系在瓶颈哪边（0 中间、1 右、-1 左）
const RIB = { 1: [340, 265, 170, 102, 0], 2: [340, 480, 170, 102, 0], 3: [216, 483, 29, 84, 1], 4: [216, 483, 187, 84, -1] };

/** 花店的东西：挑好没插的花 picks、插着的 stems（x、y 从瓶口正中算）、瓶子 v / 颜色 vc / 不透明多少 o、丝带 rb / rc */
const S = () => (state.apps.street ||= {}).flower ||= { v: 7, vc: VC[7], o: .1, rb: 0, rc: ['#fff2f5', '#f7a9c0'], picks: [], stems: [], at: 'mid' };
const save = () => commit('street');

/* ---------- 图和染色 ---------- */
const got = {}, wait = {};
const load = n => wait[n] ||= new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(got[n] = im); im.onerror = () => { delete wait[n]; no(new Error('图没下载下来')); }; im.src = BASE + n + '.webp?2'; });   // ?2：花的图换过一次大小，别拿到手机里留着的旧图
const need = f => Promise.all([...new Set([...f.picks, ...f.stems].map(s => 'f' + s.i)), 'v' + f.v, 'band', 'r1', 'r2', 'r3', 'r4'].map(load));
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
  if (dyed.size > 36) dyed.clear();
  dyed.set(key, cv); return cv;
}
function bloom(s) {
  const [, , w, H, ref, ax] = F[s.i], c = dye('f' + s.i, 0, w, H, s.c, ref, !ax, true);
  if (RODS[s.i] && !c._cut) { c._cut = true; const x = c.getContext('2d'), g = x.createLinearGradient(0, H - LAP * Q, 0, H - 4); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, H - LAP * Q, w, LAP * Q); x.globalCompositeOperation = 'source-over'; }
  return c;
}
const glass = (f, k) => dye('v' + f.v, k, V[f.v][1], V[f.v][2], f.vc, .8);
const bow = f => dye('r' + f.rb, 0, RIB[f.rb][0], RIB[f.rb][1], f.rc, .985), knotAt = (f, w) => VX + RIB[f.rb][4] * w * .7 - RIB[f.rb][2], band = f => dye('band', 0, 208, 60, Array.isArray(f.rc) ? f.rc[0] : f.rc, .985);

/* ---------- 摆在哪 ---------- */
const top = f => VY - V[f.v][2] * VK, rim = f => top(f) + V[f.v][2] * VK * .05;
const rod = i => RODS[i] || ROD, size = s => s.k || 1, dim = i => [F[i][2] / Q, F[i][3] / Q, F[i][5] / Q], sin = Math.sin, cos = Math.cos;
/** 图里的两个点：foot 接杆的地方，mid 花头正中（手指拖的是它） */
const foot = i => { const [w, H, ax] = dim(i); return RODS[i] ? [ax + Math.tan(rod(i)[3] / 57.3) * LAP, H - LAP] : ax ? [ax, H * .96] : [w / 2, H / 2]; };
const mid = i => { const [w, H, ax] = dim(i); return ax ? [ax, H * (RODS[i] ? .36 : .5)] : [w / 2, H / 2]; };
const mouth = f => Math.min(V[f.v][4], V[f.v][2] * .08), neck = f => top(f) + mouth(f) * VK,   // 杆从瓶口往外斜；再往里的瓶颈只管别戳出去
  LEAN = i => (F[i][5] ? 42 : 54) / 57.3;
/** 花能去的地方：杆是从瓶口斜着伸出来的，最多斜这么多；往下是插深一点，到花头碰着瓶口、或者杆碰着瓶底为止 */
function fit(s, f) {
  const my = neck(f), gap = my - rim(f), k = size(s), [, H, ax] = dim(s.i), m = mid(s.i)[1], max = LEAN(s.i), len = ax ? (foot(s.i)[1] - m) * k : 0;
  const lo = ax ? Math.max(gap + (H - rod(s.i)[4] - m) * k, len - (V[f.v][6] - mouth(f)) * VK + 12) : gap + 40, y = Math.max(lo, my - rim(f) - s.y), b = clamp(Math.atan2(s.x, y), -max, max), d0 = clamp(s.x * sin(b) + y * cos(b), lo, 1250), d = Math.max(lo, Math.min(d0, 560 / Math.abs(sin(b) || 1e-6)));
  const stick = Math.atan((V[f.v][5] * .85 + V[f.v][7]) / (V[f.v][6] - mouth(f))) + .2, free = clamp((d - len) / 260, 0, 1), most = ax && stick < max ? stick + (max - stick) * free : max, tip = ax && len > d ? Math.asin(Math.min(1, V[f.v][5] * VK / (len - d))) : max, a = clamp(b, -Math.min(most, tip), Math.min(most, tip));   // 插在瓶子里的那段是硬的：最多从瓶底这边靠到瓶口那边（接头也不能碰壁），露在外面多了才能更斜
  s.x = sin(a) * d; s.y = my - cos(a) * d - rim(f);
}
/** 花头在哪（x、y）、歪几度（a）、杆怎么走（d）：瓶底 → 瓶口 → 花，只带一点弧，刚出瓶口直一点、越往上越斜 */
function bend(s, f) {
  const [, , , , ny, nw, by, bw] = V[f.v], my = neck(f), x = VX + s.x, y = rim(f) + s.y, k = size(s), ax = F[s.i][5], nx = VX + clamp(s.x / 300, -1, 1) * nw * VK * .7, lean = Math.atan2(x - nx, Math.max(1, my - y));
  const [fx, fy] = foot(s.i), [mx, m] = mid(s.i), ux = (fx - mx) * k, uy = (fy - m) * k, len = ax ? Math.hypot(ux, uy) : 0, out = clamp((Math.hypot(x - nx, my - y) - len) / 200, 0, 1);   // out：接头离瓶口多远，插进去了就不弯
  const more = (Math.atan(1.3 * Math.tan(lean)) - lean) * out, turn = ax ? lean + Math.atan2(ux, uy) + more : s.r / 57.3 + lean * .25, a = ax ? turn + rod(s.i)[3] / 57.3 : lean + more;
  const bx = ax ? x + ux * cos(turn) - uy * sin(turn) : x, b = ax ? y + ux * sin(turn) + uy * cos(turn) : y, y0 = Math.max(top(f) + by * VK, b + 2), deep = top(f) + ny * VK;
  // 瓶底那头：在瓶底里面，而且从瓶口连过去经过瓶颈时不碰壁
  const side = (v, px, py) => { const t = (deep - py) / (y0 - py), w = nw * VK * .85; if (t > .05) v = clamp(v, px + (VX - w - px) / t, px + (VX + w - px) / t); return clamp(v, VX - bw * VK * .8, VX + bw * VK * .8); };
  // 整根一条顺的弧线：到花那头的方向和花自带的杆一样，过瓶口时取上下两段中间的方向，哪里都没有折角
  const down = Math.tan(a), x1 = bx - down * (y0 - b) * .8; let d;
  if (b > my - 6) { const w = (b < deep ? nw : Math.max(nw, bw)) * VK * .9, e = Math.min((y0 - b) * .5, Math.max(12, w + Math.sign(down) * (bx - VX)) / Math.abs(down || 1e-6)); d = `M${side(x1, bx, b)} ${y0}Q${bx - down * e} ${b + e} ${bx} ${b}`; }   // 接头在瓶子里：插得深；弧线最多鼓到瓶壁
  else {
    const g = clamp((my - 6 - b) / 140, 0, 1), px = clamp(bx - down * (my - b), VX - nw * VK * .85, VX + nw * VK * .85) * (1 - g) + nx * g, cy = (my + b) / 2, cx = bx - down * (cy - b), x0 = side(x1 * (1 - g) + (px - (cx - px) / (my - cy) * (y0 - my)) * g, px, my), l1 = Math.hypot(px - x0, y0 - my), l2 = Math.hypot(cx - px, my - cy), far = Math.hypot(bx - px, my - b), e1 = Math.min(l1, 260) / 3;   // 快插进去时慢慢换成插在瓶里的走法，拖着过瓶口不跳
    const vx = (px - x0) / l1 + (cx - px) / l2, vy = (my - y0) / l1 + (cy - my) / l2, l = Math.hypot(vx, vy), tx = vx / l, ty = vy / l;
    d = `M${x0} ${y0}C${x0 + (px - x0) / 3} ${y0 + (my - y0) / 3} ${px - tx * e1} ${my - ty * e1} ${px} ${my}C${px + tx * far / 3} ${my + ty * far / 3} ${bx - sin(a) * far / 3} ${b + cos(a) * far / 3} ${bx} ${b}`;
  }
  return { x, y, d, a: turn * 57.3 };
}
/** 谁在前：带长杆的平时都在圆的花后面；挪到圆的花前面的记着 u */
const order = f => [...f.stems.filter(s => RODS[s.i] && !s.u), ...f.stems.filter(s => !RODS[s.i] || s.u)];
/** 按这个先后重新排：排在圆的花后面的长枝记上 u */
function stack(f, list) { let seen = false; list.forEach(s => { if (!RODS[s.i]) seen = true; else if (seen) s.u = 1; else delete s.u; }); f.stems = list; }
function drawBloom(x, s, px, py, a, im = bloom(s)) { const [mx, my] = mid(s.i), [w, H] = dim(s.i); x.save(); x.translate(px, py); x.rotate(a / 57.3); x.scale(size(s), size(s)); x.globalAlpha = s.a ?? 1; x.drawImage(im, -mx, -my, w, H); x.restore(); }
function drawStem(x, s, d) { x.globalAlpha = s.a ?? 1; const [w, c, e] = rod(s.i), p = new Path2D(d); for (const [q, k] of [[e, w], [c, w - 5]]) { x.strokeStyle = q; x.lineWidth = k * size(s); x.stroke(p); } x.globalAlpha = 1; }
/** 挪到前面的长枝：瓶口以上的杆和花另画一张，盖在圆的花上；快到瓶口时淡掉，接着底下瓶子里那张（整枝放前面会跑到玻璃外面）。返回这张图放在哪 */
function upper(s, f, b, c, halo, im) {
  const [mx, my] = mid(s.i), [w, H] = dim(s.i), k = size(s), a = b.a / 57.3, P = [[-mx, -my], [w - mx, -my], [-mx, H - my], [w - mx, H - my]].map(([x, y]) => [b.x + (x * cos(a) - y * sin(a)) * k, b.y + (x * sin(a) + y * cos(a)) * k]), end = top(f);
  const X = P.map(q => q[0]), nw = V[f.v][5] * VK, x0 = Math.floor(Math.min(...X, VX - nw)) - 16, x1 = Math.max(...X, VX + nw) + 16, y0 = Math.floor(Math.min(end - 1, ...P.map(q => q[1]))) - 16, x = c.getContext('2d');
  c.width = Math.ceil(x1 - x0); c.height = end - y0; x.translate(-x0, -y0);
  if (halo) { edge(x, s, b); drawRing(x, s, b, halo); }
  drawStem(x, s, b.d); drawBloom(x, s, b.x, b.y, b.a, im);
  const g = x.createLinearGradient(0, end - 90, 0, end); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(x0, end - 90, x1 - x0, 90);
  return [x0, y0];
}
/** 选中的白边：杆底下垫一条粗一点的白线，花后面垫描好的那圈 */
const edge = (x, s, b) => { x.strokeStyle = '#fff'; x.lineWidth = (rod(s.i)[0] + 9) * size(s); x.stroke(new Path2D(b.d)); };
const drawRing = (x, s, b, c) => { const [mx, my] = mid(s.i); x.save(); x.translate(b.x, b.y); x.rotate(b.a / 57.3); x.scale(size(s), size(s)); x.drawImage(c, -mx - RING, -my - RING, c.width / Q, c.height / Q); x.restore(); };
function drawVase(x, f, k, o) { const [, w, H, cx] = V[f.v]; x.globalAlpha = o; x.drawImage(glass(f, k), VX - cx * VK, top(f), w * VK, H * VK); x.globalAlpha = 1; }
/** 整瓶怎么画，一步一步按先后列出来：[哪枝（瓶子丝带没有）, 怎么画]。sel / halo：选中的那枝和它的白边；out：拖到面板上那枝，只画花不画杆；face：花的图从哪拿 */
let scratch;
function steps(f, { sel, halo, out, face = bloom } = {}) {
  const all = order(f), memo = new Map(), at = s => { if (!memo.has(s)) memo.set(s, s === out ? { x: VX + s.x, y: rim(f) + s.y, a: 0, d: '' } : bend(s, f)); return memo.get(s); };
  const stem = s => [s, x => { if (s === sel) edge(x, s, at(s)); drawStem(x, s, at(s).d); }], head = s => [s, x => { const b = at(s); if (s === sel) drawRing(x, s, b, halo); drawBloom(x, s, b.x, b.y, b.a, face(s)); }];
  const lift = s => [s, x => { if (s === out) return; const q = upper(s, f, at(s), scratch ||= canvas(1, 1)[0], s === sel && halo, face(s)); x.drawImage(scratch, ...q); }];
  return [[null, x => drawVase(x, f, 2, f.o)], ...all.map(stem), ...all.filter(s => RODS[s.i]).map(head),
    [null, x => { drawVase(x, f, 0, 1 - f.o * .85); drawVase(x, f, 1, f.o); }],   // 带长杆的插在瓶子里，玻璃要盖在它前面
    ...all.filter(s => !RODS[s.i] || s.u).map(s => (RODS[s.i] ? lift(s) : head(s))),
    [null, x => { if (!f.rb) return; const y = top(f) + V[f.v][8] * VK, w = V[f.v][9] * VK + 4; x.drawImage(band(f), VX - w * 1.04, y - 28, w * 2.08, 60); x.drawImage(bow(f), knotAt(f, w), y - RIB[f.rb][3]); }]];
}
const drawAll = (x, f, o) => steps(f, o).forEach(([, go]) => go(x));
/** 剪掉四周空的，最长边缩到 max */
function trim(cv, max) {
  const w = cv.width, H = cv.height, a = cv.getContext('2d').getImageData(0, 0, w, H).data; let l = w, t = H, r = 0, b = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const k = Math.min(1, max / Math.max(r - l + 1, b - t + 1)), [o, x] = canvas(Math.round((r - l + 1) * k), Math.round((b - t + 1) * k));
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height); return o;
}
/** 整瓶画成一张图；有调大的花就多留点边，不然会被切平 */
const picture = (f, max) => { const big = f.stems.some(s => size(s) > 1 || Math.abs(s.x) > 400), [c, x] = big ? canvas(2900, 3500) : canvas(1660, 2300); x.translate(...(big ? [820, 1240] : [200, 40])); drawAll(x, f); return trim(c, max); };
let fresh = () => {};   // 现在开着的那页怎么按最新的花重画（清空后点「撤销」时用）

/* ---------- 两页都用的 ---------- */
const at = (x, y) => `translate(calc(var(--u) * ${x.toFixed(1)}), calc(var(--u) * ${y.toFixed(1)}))`;
const img = (n, cls) => h('img' + cls, { src: BASE + n + '.webp?2', alt: '', draggable: 'false' });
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
  if (opening) return; opening = true; const from = nav.top(), f = S(); if (f.at !== 'mid') { f.stems.forEach(s => { if (F[s.i][5]) s.y -= (foot(s.i)[1] - mid(s.i)[1]) * size(s); }); f.at = 'mid'; }   // 以前长枝记的是接头的位置，现在记花头
  if (!f.picks.length || f.old === undefined) f.old = true;   // 瓶子里的是上次那瓶：再拿花去插就从空瓶开始；手上还有没插完的花，说明上次没插完，接着插
  const n = night ? '-n' : '';
  const ok = await fetchAll([need(f), ready('shop' + n), ready('shelf0')]); opening = false; if (!ok || nav.top() !== from) return;
  let tab = f.stems.length || f.picks.length ? 1 : 0, last = '';
  const tabs = h('div.fl-tabs', { role: 'tablist' }, SHELF.map(([name], k) => h('button', { role: 'tab', onclick: () => show(k) }, name)));
  const [p, art] = room('flower-shop', '花店', 'shop', night, tabs);
  const shelves = SHELF.map(([, list], k) => h('div.fl-shelf', { style: { backgroundImage: `url("${BASE}shelf${k}.webp?2")` } }, list.map(([i, x, y]) => h('button.fl-pot', { 'aria-label': (k ? F : V)[i][0], style: { transform: at(x - 130, y - 330) }, onclick: e => (k ? pick(i, x, y, e.currentTarget) : vase(i)) }, h('span', (k ? F : V)[i][0])))));
  const paper = h('div.fl-paper'), mini = h('canvas.fl-mini'), knot = h('i.fl-knot'), line = h('p.fl-line'), go = h('button.fl-btn.is-main.fl-go'), wipe = h('button.fl-btn.fl-more', { onclick: clear }, '清空'), list = h('button.fl-btn.fl-more.is-list', { onclick: chosen }, '已选');
  art.append(...shelves, paper, knot, mini, line, go, wipe, list); p.el.querySelector('.as-navbar__title').after(h('button.fl-words', { onclick: book }, '花语')); const laid = new Map();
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
    c.style.width = `calc(var(--u) * ${c.width / Q})`; c.style.transformOrigin = `${fx * Q / c.width * 100}% ${fy * Q / c.height * 100}%`; laid.set(s, el); paper.append(el);
    c.onclick = () => take(s); return [el, c];
  }
  function take(s) { const el = laid.get(s); if (!el) return; f.picks.splice(f.picks.indexOf(s), 1); laid.delete(s); el.classList.add('is-out'); setTimeout(() => el.remove(), 200); last = ''; lay(); tell(); save(); }
  function clear() { const old = [...f.picks]; old.forEach(take); toast('清空了', { label: '撤销', fn: () => { f.picks.unshift(...old); save(); fresh(); } }); }
  /** 每种花的花语，按货架上的顺序 */
  function book() { sheet({ title: '花语', content: h('div.fl-book', SHELF.slice(1).flatMap(([, l]) => l).map(([i]) => h('div', h('img', { src: BASE + 'f' + i + '.webp?2', alt: '', style: { aspectRatio: F[i][2] / F[i][3] } }), h('b', F[i][0]), h('small', F[i][1])))) }); }
  /** 拿了哪些：一种一行，能加能减 */
  function chosen() {
    const row = i => {
      const n = () => f.picks.filter(s => s.i === i).length, out = h('output', String(n())), el = h('div', copy(h('canvas'), bloom({ i })), h('b', F[i][0], h('small', F[i][1])),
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
const RING = 10, LOW = 2300;   // 白边多粗；画布画到多低（再往下是面板）
async function openDesk(night, f) {
  const from = nav.top();
  if (opening) return; opening = true; const ok = await fetchAll([need(f), ready('desk' + (night ? '-n' : ''))]); opening = false; if (!ok || nav.top() !== from) return;
  if (f.picks.length) {
    const last = f.stems; if (f.old && last.length) { f.stems = []; toast('上次那瓶清空了', { label: '撤销', fn: () => { f.stems.unshift(...last); save(); fresh(); } }); }
    f.old = false; save();
  }
  const [p, art] = room('flower-desk', '插花', 'desk', night, navBtn('undo', '都拿下来', () => { if (!f.stems.length || drag || pinch) return; f.stems.forEach(s => delete s.u); f.picks.push(...f.stems); f.stems = []; choose(null); save(); }));
  const hint = h('p.fl-hint', '把花拖进瓶子里'), panel = h('div.fl-panel');
  let tab = f.stems.length || f.picks.length ? 0 : 1, sel = null, drag = null;
  // 整瓶花只有这一张画布，变了就整张重画。一枝一张画布叠起来的话，动一枝旁边的在手机上会空一帧
  const pic = h('canvas.fl-pic'), x = pic.getContext('2d'), fly = h('canvas.fl-fly'), view = h('div.fl-view', art.firstChild, pic), over = h('div.fl-view', fly), whole = h('button.fl-btn.fl-whole', { hidden: true, onclick: () => { look(1, 0, 0); sharp(); } }, '还原');
  art.append(view, hint, whole, panel, over,
    h('button.fl-btn.is-left', { onclick: () => auto() }, '帮我插'), h('button.fl-btn.is-main.is-right', { onclick: () => done(f).catch(e => { toast('没弄成：' + e.message); log('error', '花店', e.message, e); }) }, '插好了'));

  /* 花的图染好、缩到屏幕上那么大，留着用 */
  const kept = new Map(), face = s => {
    const q = Math.min(Q, R * Math.ceil(size(s) * 2) / 2), k = [s.i, s.c, q].join('|'); if (kept.has(k)) return kept.get(k);
    if (kept.size > f.stems.length + 12) kept.clear(); const b = bloom(s), [w, H] = dim(s.i); kept.set(k, q > Q * .9 ? b : small(b, Math.round(Math.max(w, H) * q))); return kept.get(k);
  };
  const trip = new Map(); let R = 0, M = 0, due = 0, halo = null, hold = null;   // M：宽屏上两边多画出去多少
  /** 正在飞过去的：现在飞到哪了 */
  const shown = s => { const o = trip.get(s); if (!o) return s; const e = (performance.now() - o.t) / 300, q = 1 - (1 - e) ** 3, mix = (a, b) => a + (b - a) * q; if (e >= 1) { trip.delete(s); return s; } return { ...s, x: mix(o.x, s.x), y: mix(o.y, s.y), r: mix(o.r || 0, s.r || 0), k: mix(size(o), size(s)), a: mix(o.a ?? 1, 1) }; };
  function paint() {
    due = 0; if (sel && halo?.i !== sel.i) halo = { i: sel.i, c: ring(sel) };
    const now = trip.size ? { ...f, stems: f.stems.map(shown) } : f; if (trip.size) later();
    const s = !trip.size && (pinch ? pinch.s : drag?.moved && drag.s), list = steps(now, { sel, halo: halo?.c, out: drag?.out && drag.s, face }); x.setTransform(R, 0, 0, R, M * R, 0);
    if (!s) { hold = null; x.clearRect(-M, 0, 1260 + M * 2, LOW + 1); return list.forEach(([, go]) => go(x)); }
    // 手里正拿着一枝：别的花拍成几张底图（它前面的、后面的），只重画它和它扫过的那块
    if (hold?.s !== s) {
      hold = { s, back: [], box: [-M, 0, 1260 + M, LOW] }; let y = null;
      for (const [q, go] of list) { if (q === s) { y = null; continue; } if (!y) { const c = h('canvas', { width: pic.width, height: pic.height }); y = c.getContext('2d'); y.setTransform(R, 0, 0, R, M * R, 0); hold.back.push(c); } go(y); }
    }
    const [w, H] = dim(s.i), far = Math.hypot(w, H) * size(s) + 30, X = VX + s.x, Y = rim(f) + s.y, box = [Math.min(X - far, VX - 200), Y - far, Math.max(X + far, VX + 200), LOW], old = hold.box; hold.box = box;
    const l = Math.max(0, Math.floor((Math.min(box[0], old[0]) + M) * R)), u = Math.max(0, Math.floor(Math.min(box[1], old[1]) * R)), ri = Math.ceil((Math.max(box[2], old[2]) + M) * R); let k = 0, mine = false;   // 对齐到整个像素，不然边上会留细线
    const raw = go => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); go(); x.restore(); };
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(l, u, ri - l, pic.height - u); x.clip(); x.clearRect(l, u, ri - l, pic.height - u); x.setTransform(R, 0, 0, R, M * R, 0);
    for (const [q, go] of list) { if (q === s) { go(x); mine = false; } else if (!mine) { mine = true; raw(() => x.drawImage(hold.back[k++], 0, 0)); } }
    x.restore();
  }
  const later = () => { due ||= requestAnimationFrame(paint); };
  /** 画布多细：跟屏幕一样细，放大了再细一点 */
  function sharp() {
    const { clientWidth: W, clientHeight: H } = from.el, w = Math.max(.45 * H, Math.min(W, .57 * H)) || 420, k = Math.min(1.5, clamp(w * devicePixelRatio / 1260, .5, 1.5) * now.k);   // w：.fl-art 的宽，和样式里一样算
    if (k !== R) { R = k; M = clamp((W / w - 1) * 630, 0, 400); pic.width = Math.round((1260 + M * 2) * R); pic.height = Math.round(LOW * R); pic.style.cssText = `left: calc(var(--u) * ${-M}); width: calc(var(--u) * ${1260 + M * 2})`; } paint();
  }
  pic.addEventListener('contextrestored', later);
  const settle = () => { f.stems.forEach(s => fit(s, f)); later(); };   // 换了瓶子：每枝重新靠好
  /** 选中的白边：照花的样子往外描一圈（中间挖空），杆底下垫一条粗一点的白线 */
  function ring(s) {
    const [, , w, H] = F[s.i], r = 4 * Q, pad = RING * Q, shape = canvas(w, H), [c, x] = canvas(w + pad * 2, H + pad * 2); shape[1].drawImage(got['f' + s.i], 0, 0);
    for (let n = 0; n < 16; n++) x.drawImage(shape[0], pad + cos(n / 8 * Math.PI) * r, pad + sin(n / 8 * Math.PI) * r);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-out'; x.drawImage(shape[0], pad, pad); if (RODS[s.i]) x.clearRect(0, pad + H - 3 * Q, c.width, c.height);   // 杆底不封口，不然接头处横着一道白
    return c;
  }
  function drop(s) { delete s.u; f.stems.splice(f.stems.indexOf(s), 1); later(); }
  const tell = () => { hint.hidden = !!f.stems.length || !f.picks.length; };

  /* 点中了哪枝：从最上面那枝往下找，按那一点透不透明算；手指粗，旁边一圈也算 */
  function hit(x, y) {
    const all = order(f);
    for (const [dx, dy] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [26, 26], [-26, 26], [26, -26], [-26, -26]])
      for (let n = all.length - 1; n >= 0; n--) {
        const s = all[n], k = size(s), b = bend(s, f), [fx, fy] = mid(s.i), c = face(s), a = -b.a / 57.3, ux = (x + dx - b.x) / k, uy = (y + dy - b.y) / k, Z = c.width / dim(s.i)[0], px = (ux * cos(a) - uy * sin(a) + fx) * Z, py = (ux * sin(a) + uy * cos(a) + fy) * Z;
        if (px >= 0 && py >= 0 && px < c.width && py < c.height && c.getContext('2d').getImageData(px, py, 1, 1).data[3] > 60) return s;
      }
    return null;
  }
  const where = (e, box = view) => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1260, (e.clientY - r.top) / r.width * 1260]; };
  /* 两根手指：选中了一枝就调它的大小，没选就放大整个画面；放大后一根手指按空的地方能挪 */
  const fingers = new Map(), now = { k: 1, x: 0, y: 0 }; let pinch = null;
  function look(k, x, y) { k = clamp(k, 1, 3); Object.assign(now, { k, x: clamp(x, 1260 * (1 - k), 0), y: clamp(y, 2800 * (1 - k), 0) }); view.style.transform = over.style.transform = `${at(now.x, now.y)} scale(${k})`; whole.hidden = k < 1.02; }
  const span = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  function press(e) {   // 第二根手指按下：不再是拖
    fingers.set(e.pointerId, where(e, art)); if (fingers.size !== 2) return fingers.size > 2;
    if (drag?.s && drag.out) return true; if (drag?.moved || (drag?.s && drag.i != null)) change(); drag = null; const [d, x, y] = span(); pinch = sel ? { d, s: sel, k: size(sel), x: sel.x, y: sel.y } : { d, k: now.k, x: (x - now.x) / now.k, y: (y - now.y) / now.k }; art.setPointerCapture(e.pointerId); return true;
  }
  function spread() { const [d, x, y] = span(), k = pinch.k * d / pinch.d; if (pinch.s) { Object.assign(pinch.s, { k: clamp(k, .4, 2.2), x: pinch.x, y: pinch.y }); fit(pinch.s, f); later(); } else { const z = clamp(k, 1, 3); look(z, x - pinch.x * z, y - pinch.y * z); } }
  /** 上移 / 下移一层：挪到画面真的会变的那一层；没叠着的、叠着的地方被上面的花挡住的都跳过，不然点了看不出来 */
  function shift(s, up) {
    const list = order(f), at = list.indexOf(s), [, y] = canvas(210, 467), tiny = new Map(); y.scale(1 / 6, 1 / 6);
    const mini = q => { const k = q.i + '|' + (q.c || ''); if (!tiny.has(k)) tiny.set(k, small(face(q), 110)); return tiny.get(k); };
    const look = L => { const now = { ...f, rb: 0 }; stack(now, L.map(q => ({ ...q }))); y.clearRect(0, 0, 1260, 2800); drawAll(y, now, { face: mini }); return y.getImageData(0, 0, 210, 467).data; };   // 挪之前、挪之后各画一张小图，比一比变没变
    const move = n => { const L = list.filter(q => q !== s); L.splice(n, 0, s); return L; }, was = look(list);
    const seen = n => { const a = look(move(n)); let k = 0; for (let i = 0; i < a.length; i += 4) k += Math.abs(a[i] - was[i]) + Math.abs(a[i + 1] - was[i + 1]) + Math.abs(a[i + 2] - was[i + 2]) > 60; return k > 7; };
    let n = at; do n += up ? 1 : -1; while (list[n] && !seen(n)); if (!list[n]) return toast(up ? '已经在最上面了' : '已经在最下面了');
    stack(f, move(n)); later(); save();
  }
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
      drag.s = f.picks.splice(n, 1)[0]; drag.dx = 0; drag.dy = -30; drag.s.x = x - VX; drag.s.y = y + drag.dy - rim(f); f.stems.push(drag.s); art.setPointerCapture(e.pointerId); tell();
    }
    if (!drag.moved && Math.hypot(mx, my) < 8) return;
    drag.moved = true;
    const s = drag.s, out = low[1] > TRAY - 30; s.x = x + drag.dx - VX; s.y = y + drag.dy - rim(f); if (!out) fit(s, f);
    if (out && !drag.out) { copy(fly, face(s)); fly.style.width = `calc(var(--u) * ${F[s.i][2] / Q})`; fly.style.transformOrigin = mid(s.i).map((v, n) => v / dim(s.i)[n] * 100 + '%').join(' '); }
    drag.out = out; over.classList.toggle('is-on', out); if (out) fly.style.transform = `${at(VX + s.x - mid(s.i)[0], rim(f) + s.y - mid(s.i)[1])} scale(${size(s)})`; later();   // 拖到面板那块：另有一张浮在面板上面
  });
  const end = e => {
    fingers.delete(e.pointerId); if (pinch) { const s = pinch.s; pinch = null; s ? later() : sharp(); if (drag?.id === e.pointerId) drag = null; if (s) save(); return; }
    if (drag?.id !== e.pointerId) return; const { s, i, moved, out } = drag; drag = null; over.classList.remove('is-on'); later();
    if (!s) { if (e.type !== 'pointerup') return; if (i != null) { const n = f.picks.findLastIndex(q => q.i === i); if (n >= 0) { const q = f.picks.splice(n, 1)[0], k = f.stems.length; spot(q, k); f.stems.push(q); glide([[q, { ...q, k: size(q) * .6, a: 0 }]]); change(); } } else if (sel && !moved && !e.target.closest('.fl-panel')) choose(null); return; }
    if (out) { drop(s); f.picks.push(s); if (sel === s) sel = null; change(); } else if (moved) { if (i != null) change(); else { save(); tell(); } } else if (e.type === 'pointerup') choose(s);
  };
  art.addEventListener('pointerup', end); art.addEventListener('pointercancel', end);
  const glide = L => { const t = performance.now(); L.forEach(([s, o]) => trip.set(s, { ...o, t })); later(); };   // 从这些地方飞到现在的位置
  const change = () => { save(); tell(); if (tab === 0) draw(); };

  /* 点一下就插的、「帮我插」的位置：长枝在后面散开，圆的花绕着正中一圈圈往外 */
  const lean = (s, a, d) => { const w = Math.asin(Math.min(1, 380 / d)); a = clamp(a, -w, w); s.x = sin(a) * d; s.y = neck(f) - cos(a) * d - rim(f); fit(s, f); return s; };
  function spot(s, k) { const a = k * 2.4, q = Math.min(3.8, Math.sqrt(k)); if (F[s.i][5]) return lean(s, sin(k * 1.9) * .45, 520 + (k % 3) * 70); s.x = cos(a) * q * 105; s.y = -210 + sin(a) * q * 78; fit(s, f); return s; }
  async function auto() {
    if (!f.picks.length && !f.stems.length) return toast('先去拿几枝花');
    await Promise.all([...new Set(f.picks.map(s => s.i))].map(i => load('f' + i)));
    if (drag || pinch || nav.top()?.el !== p.el) return; mark(null);
    const was = [...f.stems.map(s => [s, { ...shown(s) }]), ...f.picks.map(s => [s, { a: 0 }])], all = [...f.stems, ...f.picks], tall = all.filter(s => F[s.i][5]).sort(() => Math.random() - .5), big = all.filter(s => !F[s.i][5]).sort((a, b) => F[b.i][2] - F[a.i][2] + Math.random() * 60 - 30), turn = Math.random() * 6, side = Math.random() < .5 ? -1 : 1, n = tall.length, wide = Math.min(1, .62 + big.length * .05, 420 / 118 / Math.sqrt(big.length || 1));
    tall.forEach((s, k) => { const u = n > 1 ? k / (n - 1) * 2 - 1 : .25 * side, tip = 700 + Math.min(12, big.length) * 14 + (1 - Math.abs(u)) * 190 + Math.random() * 70; lean(s, (u * Math.min(36, 8 + n * 5) + Math.random() * 6 - 3) / 57.3, tip - mid(s.i)[1] * size(s)); });
    big.forEach((s, k) => { const q = Math.sqrt(k + (big.length > 1 ? .4 : 0)), a = turn + k * 2.4; s.x = Math.cos(a) * q * 118 * wide; s.y = -215 - big.length * 6 + Math.sin(a) * q * 92 * wide; s.r = Math.round(Math.random() * 40 - 20); fit(s, f); });
    f.picks = []; stack(f, [...tall, ...big.reverse()].sort((a, b) => !RODS[a.i] - !RODS[b.i]));
    glide(was.map(([s, o]) => [s, o.a === 0 ? { ...s, k: size(s) * .6, a: 0 } : o])); change(); choose(null);
  }

  /* ---------- 下面那块 ---------- */
  const tabs = h('div.fl-sub', { role: 'tablist' }, ['花', '花瓶', '丝带'].map((n, k) => h('button', { role: 'tab', onclick: () => { tab = k; if (sel) { mark(null); } draw(); } }, n))), rest = h('div.fl-rest'), empty = h('p.fl-empty', '点一枝花可以换颜色、调大小'),
    tray = h('div.fl-tray', h('button.fl-thumb.is-add', { onclick: e => { e.currentTarget.disabled = true; f.old = false; save(); nav.back(); } }, icon('plus', 22, 2), h('span', '加花')), empty); panel.append(tabs, h('div.fl-pane', tray, rest));
  /** 手上还没插的：多了少了只动那一格，不整排重来 */
  function refill() {
    const kinds = [...new Set(f.picks.map(s => s.i))]; tray.querySelectorAll('[data-i]').forEach(b => kinds.includes(+b.dataset.i) || b.remove());
    for (const i of kinds) {
      const l = f.picks.filter(s => s.i === i), s = l[l.length - 1], c = String(s.c || ''); let b = tray.querySelector(`[data-i="${i}"]`);
      if (!b) { b = h('button.fl-thumb', { dataset: { i }, 'aria-label': F[i][0] }, h('canvas'), h('em')); empty.before(b); }
      if (b._c !== c) { b._c = c; copy(b.firstChild, small(bloom(s), 200)); } b.lastChild.textContent = '×' + l.length; b.lastChild.hidden = l.length < 2;
    }
    empty.hidden = !!kinds.length || !f.stems.length;
  }
  function mark(s) { sel = s; later(); }
  function choose(s) { mark(s); if (s) tab = 0; if (tab === 0) draw(); tell(); }
  function recolor(s, c) { s.c = c; later(); }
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
  function small(k, max) { const c = canvas(Math.round(k.width * max / Math.max(k.width, k.height)), Math.round(k.height * max / Math.max(k.width, k.height))); c[1].imageSmoothingQuality = 'high'; c[1].drawImage(k, 0, 0, c[0].width, c[0].height); return c[0]; }
  async function draw() {
    tray.classList.toggle('is-off', tab !== 0 || !!sel);
    [...tabs.children].forEach((b, k) => { b.classList.toggle('is-on', k === tab); b.setAttribute('aria-selected', k === tab); });
    if (tab === 0 && !sel) { rest.replaceChildren(); return refill(); }
    if (tab === 0) {
      const s = sel; rest.replaceChildren(h('div.fl-bar', h('button.fl-link.fl-ret', { onclick: () => choose(null) }, icon('back', 16, 2.2), '返回'), h('b.fl-name', F[s.i][0], h('small', F[s.i][1])), h('div.fl-lift', h('button.fl-link', { onclick: () => shift(s, true) }, '上移'), h('button.fl-link', { onclick: () => shift(s, false) }, '下移'))), ...colors(s.c || null, c => { recolor(s, c); save(); }, null, F[s.i][5] ? ['上面', '下面'] : ['花心', '花边'],
        h('button.fl-link', { onclick: () => { f.stems.forEach(q => q.i === s.i && recolor(q, s.c)); save(); } }, '同种一起换')));
    } else if (tab === 1) {
      if (V.some((_, i) => !got['v' + i])) { rest.replaceChildren(); const r = await Promise.allSettled(V.map((_, i) => load('v' + i))); if (tab !== 1) return; if (r.some(x => x.status === 'rejected')) toast('有的瓶子没下载下来，再点一次「花瓶」'); }
      const shape = h('div.fl-row', V.map((v, i) => got['v' + i] && thumb(small(faceOf(i), 200), { 'aria-label': v[0], class: 'fl-thumb' + (i === f.v ? ' is-on' : ''), onclick: e => { f.v = i; [...shape.children].forEach(b => b.classList.toggle('is-on', b === e.currentTarget)); settle(); save(); } })));
      const [bar, row] = colors(f.vc, c => { f.vc = c; later(); save(); }, undefined, ['上面', '下面']);
      rest.replaceChildren(shape, h('div.fl-both', bar, row), h('label.fl-slide', h('span', '透明'), slider({ min: 0, max: 1, step: .01, value: f.o, onInput: v => { f.o = v; later(); save(); } }), h('span', '不透明')));
      shape.querySelector('.is-on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    } else {
      const tint = h('div.fl-both', { hidden: !f.rb }, ...colors(f.rc, c => { f.rc = c; later(); save(); }, undefined, ['上面', '下面']));
      const kinds = h('div.fl-row', [0, 1, 2, 3, 4].map(k => h('button.fl-thumb' + (k === f.rb ? '.is-on' : ''), { 'aria-label': ['不要丝带', '小蝴蝶结', '长飘带', '右边单飘带', '左边单飘带'][k], onclick: () => { f.rb = k; [...kinds.children].forEach((b, n) => b.classList.toggle('is-on', n === k)); tint.hidden = !k; later(); save(); } }, k ? copy(h('canvas'), small(dye('r' + k, 0, RIB[k][0], RIB[k][1], '#ffdbe4', .985), 200)) : h('span', '不要'))));
      rest.replaceChildren(kinds, tint);
    }
  }
  fresh = () => { settle(); tell(); draw(); }; f.stems.forEach(s => fit(s, f)); sharp(); draw(); tell(); nav.push(p.el);
  p.el._onLeave = () => { if (drag?.s && drag.out) { drop(drag.s); f.picks.push(drag.s); save(); } drag = null; };   // 正往下拖着就被返回了：算拿下来
}
/** 瓶子那排的小图：半透明的样子，颜色用货架上那个 */
function faceOf(i) { const f = { v: i, vc: VC[i], o: .5 }, [, w, H] = V[i], [c, x] = canvas(w, H); for (const [k, o] of [[2, .5], [0, .6], [1, .5]]) { x.globalAlpha = o; x.drawImage(glass(f, k), 0, 0); } return c; }

/* ---------- 插好了 ---------- */
const toData = c => c.toDataURL('image/webp', .9);
async function done(f) {
  if (!f.stems.length) return toast('瓶子里还没有花');
  const placed = !!state.apps.street.desk, kept = () => { f.old = true; save(); };   // 做成东西了：这瓶算插完
  const v = await actionSheet('这瓶花', [{ value: 'whole', label: '做成贴纸', icon: 'image' }, { value: 'send', label: '送给 TA', icon: 'heart' },
    { value: 'desk', label: placed ? '手帐桌上换成这瓶' : '摆到手帐桌上', icon: 'check' }, ...(placed ? [{ value: 'undo', label: '手帐桌上换回原来的花', icon: 'undo' }] : [])]);
  if (v === 'whole') {
    const { sticker } = await import('../diary/cut.js'), pic = picture(f, 1100), cut = sticker(pic, pic, 640);
    const s = sheet({ title: '贴出来是这样', content: h('div.as-stack-gap', h('div.fl-try', h('img', { src: cut.src, alt: '贴纸' })), h('div.as-crop__bar', h('button.as-btn.as-btn--secondary', { onclick: () => s.close() }, '取消'),
      h('button.as-btn.as-btn--primary', { onclick: async e => { e.currentTarget.disabled = true; s.close(); try { await (await import('../diary/diary.js')).addCuts([cut]); kept(); toast('放进日记贴纸的「我的」了'); } catch (e) { toast('没放进去：' + e.message); log('error', '花店', e.message, e); } } }, '放进贴纸'))) });
  } else if (v === 'send') {
    const [{ pickContact }, E, { chatForContact }] = await Promise.all([import('../chat/people.js'), import('../chat/engine.js'), import('../../core/store.js')]);
    const c = await pickContact('送给谁'); if (!c) return;
    const t = await dialog({ title: '想说的话', input: { placeholder: '不写也可以' }, confirm: '送出' }); if (typeof t !== 'string') return;
    const chat = chatForContact(c.id, true); await E.sendSpecial(chat, { type: 'flower', src: toData(picture(f, 640)), name: [...new Set(f.stems.map(s => F[s.i][0]))].join('、'), text: t.trim(), noInject: true }); kept(); E.cutOf(chat) || toast(`送给${E.nameOf(c)}了`);
  } else if (v === 'desk') {
    await (await import('../diary/diary.js')).setDeskVase(toData(picture({ ...f, o: Math.max(f.o, .35) }, 900))); kept(); toast('摆到手帐桌上了');
  } else if (v === 'undo') { await (await import('../diary/diary.js')).setDeskVase(); toast('换回原来的花了'); }
}
