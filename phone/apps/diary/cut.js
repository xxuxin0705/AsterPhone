// 把一张照片拆成贴纸：全在手机上算，不找 AI、不花钱。认东西的模型和运行库第一次点「拆」才去下（约 6 MB），下过就留着。
import { h } from '../../core/util.js';
import { sheet, btn, segmented, toast, waiting } from '../../core/ui.js';
import { loadImg } from '../../core/deco.js';

const CDN = 'https://cdn.jsdelivr.net/npm/', LIB = CDN + 'onnxruntime-web@1.17.3/dist/', FILES = [[LIB + 'ort-wasm-simd.wasm', 10551547], [CDN + '@rmbg/model-u2netp@0.0.1/u2netp.onnx', 4574861]];
const box = async () => { try { return await caches.open('asterphone-cut'); } catch { return null; } };   // 有的地方（不是 https 的局域网）没有这个，就每次靠浏览器自己的缓存
/** 下过没有 */
export const has = async () => { const c = await box(); return !!c && (await Promise.all(FILES.map(f => c.match(f[0])))).every(Boolean); };

let pct = 0;
const bad = '拆图工具下不来，看看网络';
async function grab([url, size], stop, add) {
  const c = await box(), old = c && await c.match(url); if (old) { add(size); return old.arrayBuffer(); }
  const r = await fetch(url, { signal: stop }).catch(e => { throw stop.aborted ? e : new Error(bad); }); if (!r.ok) throw new Error(`拆图工具下不来（${r.status}）`);
  const got = [], rd = r.body.getReader(); 
  for (let x; !(x = await rd.read().catch(e => { throw stop.aborted ? e : new Error(bad); })).done;) { got.push(x.value); add(x.value.length); }
  const b = new Blob(got); if (b.size !== size) throw new Error('拆图工具没下完整，再点一次');
  await c?.put(url, new Response(b)).catch(() => {}); return b.arrayBuffer();
}
let tool = null;
const ask = (w, ...m) => new Promise((ok, no) => { const id = ++w.n; w.back.set(id, (v, e) => e ? no(new Error('拆图出错：' + e)) : ok(v)); w.postMessage([id, ...m]); });
async function start(stop) {
  let sum = 0; pct = 0; const ac = new AbortController(), all = FILES.reduce((a, f) => a + f[1], 0); stop.addEventListener('abort', () => ac.abort());
  const files = await Promise.all(FILES.map(f => grab(f, ac.signal, n => { if (!ac.signal.aborted) pct = Math.min(100, Math.round((sum += n) / all * 100)); }))).catch(e => { ac.abort(); throw e; });   // 一个下不来，另一个也别接着下了
  const w = new Worker(new URL('./cut-worker.js', import.meta.url), { type: 'module' }); w.n = 0; w.back = new Map();
  w.onmessage = ({ data: [id, v, e] }) => { w.back.get(id)?.(v, e); w.back.delete(id); };
  w.onerror = e => { w.back.forEach(f => f(null, e.message || '开不了')); w.back.clear(); };
  try { await ask(w, LIB + 'esm/ort.wasm.min.js', ...files); } catch (e) { w.terminate(); throw e; }
  return w;
}
let bye = 0;   // 一分钟不用就收掉，把内存还回去
const canvas = (w, H) => { const c = document.createElement('canvas'); c.width = w; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return [c, x]; };

const N = 320;
/** 一块块分开：先往里缩，挨着的就断开了，再各自长回来。回每一块的 N×N 图 */
function pieces(m) {
  const on = m.map(v => v > .5 ? 1 : 0), deep = new Uint8Array(N * N), lab = new Uint8Array(N * N), near = p => [p % N ? p - 1 : -1, p % N < N - 1 ? p + 1 : -1, p - N, p + N < N * N ? p + N : -1].filter(q => q >= 0);
  let cur = Uint8Array.from(on);
  for (let k = 1; k <= 13; k++) { const nx = cur.slice(); for (let p = 0; p < N * N; p++) if (cur[p] && !(p % N && p % N < N - 1 && cur[p - 1] && cur[p + 1] && cur[p - N] && cur[p + N])) nx[p] = 0; cur = nx; for (let p = 0; p < N * N; p++) if (cur[p]) deep[p] = k; }
  let n = 0; const from = lim => { for (let i = 0; i < N * N && n < 20; i++) if (deep[i] >= lim && !lab[i]) { n++; const q = [i]; lab[i] = n; while (q.length) for (const e of near(q.pop())) if (deep[e] >= lim && !lab[e]) { lab[e] = n; q.push(e); } } };
  const grow = () => { let f = []; for (let p = 0; p < N * N; p++) if (lab[p]) f.push(p); while (f.length) { const g = []; for (const p of f) for (const e of near(p)) if (on[e] && !lab[e]) { lab[e] = lab[p]; g.push(e); } f = g; } };
  from(13); grow(); from(3); grow();   // 先找大块的，剩下单独的小东西再找一遍
  return Array.from({ length: n }, (_, k) => { let a = 0; const [c, x] = canvas(N, N), d = x.createImageData(N, N); for (let p = 0; p < N * N; p++) if (lab[p] === k + 1) { a++; d.data[p * 4 + 3] = 255; } x.putImageData(d, 0, 0); return a > N * N * .004 && c; }).filter(Boolean);
}
/** 小图放大成照片那么大的形状，边收成实的 */
function shape(c, w, H) {
  const [o, x] = canvas(w, H); x.filter = `blur(${Math.max(w, H) / N * .7}px)`; x.drawImage(c, 0, 0, w, H);
  const d = x.getImageData(0, 0, w, H); for (let i = 3; i < d.data.length; i += 4) d.data[i] = (d.data[i] - 110) * 7; x.filter = 'none'; x.putImageData(d, 0, 0); return o;
}
const inside = (im, m) => { const [c, x] = canvas(m.width, m.height); x.drawImage(im, 0, 0, m.width, m.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); return c; };
/** 剪下来，加一圈白边 */
function sticker(im, m) {
  const w = m.width, H = m.height, a = m.getContext('2d').getImageData(0, 0, w, H).data; let l = w, t = H, r = 0, b = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 128) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  if (r - l < 8 || b - t < 8) return null;
  const s = Math.min(1, 340 / Math.max(r - l, b - t)), B = 7, [o, x] = canvas(Math.ceil((r - l + 1) * s) + B * 2 + 2, Math.ceil((b - t + 1) * s) + B * 2 + 2), at = [B + 1 - l * s, B + 1 - t * s, w * s, H * s];
  const [wh, q] = canvas(o.width, o.height); q.drawImage(m, ...at); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, o.width, o.height);
  for (let k = 0; k < 32; k++) x.drawImage(wh, Math.cos(k / 16 * Math.PI) * B, Math.sin(k / 16 * Math.PI) * B);
  x.drawImage(inside(im, m), ...at);
  return { src: o.toDataURL('image/webp', .9), w: Math.round(110 * Math.min(1, o.width / o.height)) };
}
/** 一刀划过去：断成几块就回几块 */
function slice(m, pts) {
  const w = m.width, H = m.height, [c, x] = canvas(w, H); x.drawImage(m, 0, 0); x.globalCompositeOperation = 'destination-out'; x.lineWidth = Math.max(4, w / 160); x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.stroke();
  const a = x.getImageData(0, 0, w, H).data, lab = new Uint8Array(w * H), out = []; let n = 0;
  for (let i = 0; i < w * H && n < 250; i++) if (a[i * 4 + 3] > 128 && !lab[i]) {
    n++; const q = [i], all = []; lab[i] = n; while (q.length) { const p = q.pop(); all.push(p); for (const e of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (e >= 0 && e < w * H && a[e * 4 + 3] > 128 && !lab[e]) { lab[e] = n; q.push(e); } }
    if (all.length > w * H * .002) out.push(all);
  }
  return out.length < 2 ? null : out.map(all => { const [o, y] = canvas(w, H), d = y.createImageData(w, H); for (const p of all) d.data[p * 4 + 3] = a[p * 4 + 3]; y.putImageData(d, 0, 0); return o; });
}

let busy = false;
/** 拆一张：自动认出来的先勾好；没认全的手指圈一圈，粘在一起的划一刀。here：人还在不在那一页。
 *  回要贴的 [{ src, w }]；这一张不要了是 null；等的时候取消了、走开了是 undefined（后面的也不用拆了） */
export async function cutUp(src, here) {
  if (busy) { toast('上一张还在拆'); return; }
  busy = true; const ac = new AbortController(), off = () => ac.abort(); document.addEventListener('as-sheets-close', off);
  let got; try { got = await find(src, ac); } finally { busy = false; document.removeEventListener('as-sheets-close', off); }
  if (!got) return;
  if (!here()) { toast('已取消'); return; }
  return choose(...got);
}
async function find(src, ac) {
  const im = await loadImg(src), w = im.naturalWidth, H = im.naturalHeight, had = await has(); clearTimeout(bye);
  const m = await waiting(() => tool?.ok ? '在拆…' : had ? '在准备…' : `第一次要下拆图工具 ${pct}%…`, async stop => {
    if (!tool) { const t = tool = start(stop), drop = () => { if (tool === t) tool = null; }; stop.addEventListener('abort', () => t.ok || drop()); t.then(w => { t.ok = true; if (tool !== t) w.terminate(); }, drop); }
    const [, x] = canvas(N, N); x.drawImage(im, 0, 0, N, N); return ask(await tool, x.getImageData(0, 0, N, N).data);
  }, ac).finally(() => { clearTimeout(bye); bye = setTimeout(() => { tool?.then(t => t.terminate(), () => {}); tool = null; }, 60000); });
  return m && [im, m];
}
function choose(im, m) {
  const w = im.naturalWidth, H = im.naturalHeight;
  return new Promise(res => {
    let id = null, base = null, raf = 0, done = null, mode = 'ring', line = null;
    const cuts = []; const add = (mask, on = true) => { const st = sticker(im, mask); if (st) cuts.unshift({ mask, on, ...st }); return st; };
    pieces(m).reverse().forEach(c => add(shape(c, w, H)));
    const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = w; cv.height = H;
    const list = h('div.as-dy-cuts'), ok = btn('', 'primary', () => { done = cuts.filter(c => c.on).map(({ src, w }) => ({ src, w })); if (!done.length) { done = null; toast('还没勾'); return; } s.close(); });
    // 底下那张（照片 + 勾上的）变了才重画；划的时候只盖上它、再描线，不然跟不上手指
    const under = () => { const [c, x] = canvas(w, H); x.fillStyle = '#fff'; x.fillRect(0, 0, w, H); x.globalAlpha = .3; x.drawImage(im, 0, 0); x.globalAlpha = 1; x.shadowColor = '#2f6f9f'; x.shadowBlur = w / 90; cuts.forEach(c => { if (c.on) x.drawImage(c.cut ||= inside(im, c.mask), 0, 0); }); base = document.createElement('canvas'); base.width = w; base.height = H; base.getContext('2d').drawImage(c, 0, 0); };
    const draw = () => {
      raf = 0; x.drawImage(base, 0, 0);
      if (line) { x.beginPath(); line.forEach(p => x.lineTo(...p)); if (mode === 'ring') x.closePath(); x.lineWidth = w / 90; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.stroke(); x.lineWidth = w / 180; x.strokeStyle = '#e4577a'; x.stroke(); }
    };
    const show = () => { under(); draw(); ok.textContent = `贴上去 ${cuts.filter(c => c.on).length}`; list.replaceChildren(...cuts.map(c => h('button.as-dy-add-st' + (c.on ? '.is-on' : ''), { 'aria-pressed': c.on, onclick: () => { c.on = !c.on; show(); } }, h('img', { src: c.src, alt: '' })))); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * H / r.height]; };
    cv.className = 'as-dy-cutpic';
    cv.addEventListener('pointerdown', e => { if (line) return; id = e.pointerId; cv.setPointerCapture(id); line = [pos(e)]; });
    cv.addEventListener('pointermove', e => { if (!line || e.pointerId !== id) return; line.push(pos(e)); raf ||= requestAnimationFrame(draw); });
    const up = e => {
      if (!line || e.pointerId !== id) return; const l = line, xs = l.map(p => p[0]), ys = l.map(p => p[1]), big = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); line = null;
      if (e.type === 'pointercancel') { draw(); return; }
      if (big * cv.getBoundingClientRect().width / w < 12) { const c = cuts.find(c => c.mask.getContext('2d').getImageData(...l[0].map(Math.round), 1, 1).data[3] > 128); if (c) c.on = !c.on; }   // 只是点了一下：勾上 / 不要
      else if (mode === 'ring') { const [o, y] = canvas(w, H); y.beginPath(); l.forEach(p => y.lineTo(...p)); y.fill(); if (!add(o)) toast('圈大一点'); }
      else { const hit = cuts.filter(c => c.on).map(c => [c, slice(c.mask, l)]).filter(c => c[1]); if (!hit.length) toast('没划断，要从一头划到另一头'); hit.forEach(([c, ms]) => { cuts.splice(cuts.indexOf(c), 1); ms.forEach(o => add(o)); }); }
      show();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const s = sheet({ title: '拆成贴纸', cls: 'as-dy-cutter', onClose: () => res(done), content: [cv, segmented([['ring', '圈一圈抠'], ['line', '划一刀分开']], mode, v => { mode = v; }), list, h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), ok)] });
    show(); toast(cuts.length ? `拆出 ${cuts.length} 个` : '没认出来，自己圈一圈');
  });
}
