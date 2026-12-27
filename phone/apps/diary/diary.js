// 日记：书桌上摆着每个角色的本子，点开左右翻，一页一篇（方案见 docs/pages-diary.md）。
// 一页：年月日、天气贴纸、蕾丝、拍立得里的配图（没图时写着画面和生图提示词，点一下生图 / 上传）、手写体正文；胶带、蕾丝小物、季节贴纸、多放的照片是能拖的贴纸。
// 胶带、蕾丝、邮票框、便签按这一篇的主题色换成淡色（AI 写的时候按剧情挑，自己能改）。
// 写日记、配图在 core/diary.js 里跑，退出这页也接着跑；同一个人同一时间只写一篇，回来按钮还是「取消」。
import { h, fileToDataURL, debounce } from '../../core/util.js';
import { state, contact, commit, subscribe, friends } from '../../core/store.js';
import { page, navBtn, sheet, actionSheet, dialog, toast, btn, segmented, textarea, input, field, group, item, toggleItem, icon, empty, pickImage, colorWheel, wheelField, colorFor } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { shell } from '../../core/shell.js';
import * as Dy from '../../core/diary.js';
import * as M from '../../core/memory.js';
import { nameOf, avatarOf } from '../chat/engine.js';
import { userFonts, hanFonts } from '../../core/fonts.js';
import { log } from '../../core/log.js';
import { flat } from '../../core/api.js';

const BASE = 'assets/diary/';
const COVERS = ['navy', 'sky', 'linen', 'frost-blue', 'frost-pink', 'lace-blue', 'lace-pink', 'traveler'];
const n_ = (k, n, skip = []) => [...Array(n).keys()].filter(i => !skip.includes(i)).map(i => k + i);
const TAPES = [...n_('tape', 8), ...n_('tape-pink', 8)], LACES = [...n_('lace', 12), ...n_('wlace', 8)], STICKERS = n_('wl', 30);
const PAPERS_ST = n_('paper', 17, [1, 9, 10, 14]);   // 纸片小物（拍立得框、回形针、干花不当贴纸）
const WEATHER = [[/台风/, 'typhoon'], [/雷/, 'thunder'], [/雪/, 'snow'], [/雾|霾/, 'fog'], [/太阳雨/, 'sun-rain'], [/夜.*雨/, 'night-rain'], [/小雨|毛毛|阵雨/, 'drizzle'], [/雨/, 'rain'],
  [/彩虹/, 'rainbow'], [/风/, 'wind'], [/夜.*[云阴]/, 'night-cloud'], [/夜|月|星/, 'moon'], [/晴.*云|云.*晴/, 'sunny-cloud'], [/云|阴/, 'cloudy'], [/晴|阳/, 'sun']];
const PAPERS = [['lined', '横线'], ['dots', '点点'], ['plain', '白纸']];
// 三种排版（参考手帐的「贴 + 便」）：0 拍立得在上、字在下；1 邮票贴在右边、字绕着走；2 小拍立得在左上、字写在一块便签上
const MODES = [['every', '跟着剧情'], ['hand', '只手动写']];
// 内置手写字体（中文网字计划，jsDelivr 按需下载，只在选中时才下）；字体库里导入的也能选（'u:id'）
const CDN = 'https://cdn.jsdelivr.net/npm/';
const FONTS = [['xiaolai', '小赖', '@chinese-fonts/xiaolai@3.0.0/dist/Xiaolai/result.css', 'Xiaolai SC'],
  ['yozai', '悠哉', '@chinese-fonts/yozai@3.0.0/dist/Yozai-Medium/result.css', 'Yozai Medium'],
  ['mkzyt', '猫啃珠圆', '@chinese-fonts/mkzyt@3.0.0/dist/%E7%8C%AB%E5%95%83%E7%8F%A0%E5%9C%86%E4%BD%93/result.css', 'MaokenZhuyuanTi'],
  ['qtbf', '千图笔锋手写', '@chinese-fonts/qtbfsxt@3.0.0/dist/%E5%8D%83%E5%9B%BE%E7%AC%94%E9%94%8B%E6%89%8B%E5%86%99%E4%BD%93/result.css', 'qiantubifengshouxieti'],
  ['wenkai', '霞鹜文楷', '@chinese-fonts/lxgwwenkai@3.0.0/dist/LXGWWenKai-Regular/result.css', 'LXGW WenKai']];
function fontOf(k = 'xiaolai') {
  const u = k.startsWith('u:') && userFonts().find(f => f.id === k.slice(2));
  if (u) return [u.name, `"AsterUser-${u.id}"`];
  const f = FONTS.find(x => x[0] === k) || FONTS[0];
  if (!document.querySelector(`link[data-aster-font="${f[2]}"]`)) document.head.append(h('link', { rel: 'stylesheet', href: CDN + f[2], dataset: { asterFont: f[2] } }));
  return [f[1], `"${f[3]}"`];
}
const useFont = (el, k) => { el.style.fontFamily = fontOf(k)[1] + ', "Kaiti SC", STKaiti, serif'; };
const WEEK = '日一二三四五六';
const cover = k => BASE + 'cover-' + k + '.webp';
const books = () => state.diary.books;
const free = () => friends().filter(c => !Dy.bookOf(c.id));
const hash = s => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const ymd = at => at ? at.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日') : '';
const jobs = new Map(), drawing = new Map();   // 正在写的（按人）、正在配图的（按篇）：退出再进来还能取消
// 能换色的（胶带、蕾丝、邮票框）：图先变灰，再按自己的形状叠一层主题色的淡色（--c0～--c2 由这一页的 --t 算出来，换主题色只改 --t）
// 遮罩的地址写成完整的：写在 style 里的相对地址会按 diary.css 所在的文件夹去找。按 document.baseURI 算（手机页是 srcdoc 时 location.href 是 about:srcdoc，拿它拼会出错）
const tint = (src, cls, slot, style = '') => h('span.as-dy-tint' + cls, { style: `--m:url(${new URL(src, document.baseURI).href});--c:var(--c${slot});${style}` }, h('img', { src, alt: '' }));
const pickPhotos = () => new Promise(res => { const i = h('input', { type: 'file', accept: 'image/*', multiple: true }); i.onchange = () => res([...i.files].slice(0, 4)); i.click(); })
  .then(fs => Promise.all(fs.map(f => fileToDataURL(f, 1024)))).catch(() => { toast('有照片读不出来'); return []; });
// 图都解码好了再换上去，不闪
const swap = (old, n) => Promise.all([...n.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => old.replaceWith(n));

/* ---------- 贴纸：能拖、两根手指缩放旋转（电脑上滚轮缩放，按住 Shift 滚轮旋转） ----------
   一张贴纸 { k 图, a 锚点('t' 从这一页顶上算 / 'e' 从正文后面那块空地算), x 横着的百分比, y 离锚点几 px, w 宽, r 转几度, s 放大几倍, t 换色用哪个颜色, src 照片 }
   没动过的一页按这一篇算出默认的几张（不存）；一动就整页存下来 */
function defaults(x, r) {
  const m = +x.at.slice(5, 7), season = /雪/.test(x.weather) || [12, 1, 2].includes(m) ? 'snow' : [3, 4, 5].includes(m) ? 'petal' : [9, 10, 11].includes(m) ? 'leaf' : '';
  return [
    { k: TAPES[r % TAPES.length], a: 't', x: 50, y: 8, w: 120, r: r % 9 - 4, s: 1, t: 0 },
    { k: STICKERS[(r >>> 4) % STICKERS.length], a: 'e', x: 76, y: 70, w: 104, r: (r >>> 8) % 31 - 15, s: 1, t: 1 },
    ...(season ? [0, 1].map(i => ({ k: season + (r + i) % 4, a: 'e', x: 16 + i * 20, y: 40 + i * 60, w: 56 - i * 14, r: (r >>> (i * 3)) % 61 - 30, s: 1 })) : []),
    ...(x.more || []).map((src, i) => ({ k: 'photo', src, a: 'e', x: 34 + i * 20, y: 120 + (i % 2) * 24, w: 96, r: (r >>> i) % 11 - 5, s: 1 })),
  ];
}
const paint = el => { const o = el._o; el.style.cssText = `left:${o.x}%;top:${o.y}px;width:${o.w}px;transform:translate(-50%,-50%) rotate(${o.r}deg) scale(${o.s})`; };
function stick(o, done, tap) {
  const el = h('div.as-dy-st' + (o.k === 'photo' ? '.is-photo' : ''), ...(o.k === 'photo'
    ? [tint(BASE + 'stamp' + hash(o.src.slice(-60)) % 4 + '.webp', '', 0), h('img.as-dy-st__pic', { src: o.src, alt: '照片' })]
    : [o.t != null ? tint(BASE + o.k + '.webp', '', o.t) : h('img', { src: BASE + o.k + '.webp', alt: '' })]));
  el._o = o; paint(el);
  const pts = new Map(); let g = null, moved = false;
  const pt = () => [...pts.values()], mid = p => ({ x: (p[0].x + (p[1] || p[0]).x) / 2, y: (p[0].y + (p[1] || p[0]).y) / 2 });
  const span = p => p[1] ? Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) : 1, ang = p => p[1] ? Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) * 180 / Math.PI : 0;
  const begin = () => { const p = pt(); g = { o: { ...o }, c: mid(p), d: span(p), a: ang(p), W: el.offsetParent.clientWidth }; };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pt(), c = mid(p);
    if (!moved && p.length < 2 && Math.hypot(c.x - g.c.x, c.y - g.c.y) < 5) return;
    moved = true;
    o.x = Math.min(100, Math.max(0, g.o.x + (c.x - g.c.x) / g.W * 100)); o.y = g.o.y + c.y - g.c.y;   // 横着不出这一页
    if (p.length > 1) { o.s = Math.min(3, Math.max(.3, g.o.s * span(p) / g.d)); o.r = g.o.r + ang(p) - g.a; }
    paint(el);
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { begin(); return; } if (moved) done(); else tap(el); moved = false; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  const later = debounce(done, 400);
  el.addEventListener('wheel', e => { e.preventDefault(); if (e.shiftKey) o.r += e.deltaY > 0 ? 6 : -6; else o.s = Math.min(3, Math.max(.3, o.s * (e.deltaY > 0 ? .92 : 1.08))); paint(el); later(); }, { passive: false });
  return el;
}

/* ---------- 书桌：每本日记躺在桌上；点一本，它立起来、封面翻开，一页一篇，左右拖着翻页 ---------- */
// 第几本放在桌上哪：离正中横着、竖着几 %（按桌子的宽高），转几度
const SPOTS = [[0, 12, -5], [-22, -16, 8], [22, -20, -9], [-20, -44, 4], [20, -46, -3]];
/* 开屏：窗边书桌。点相框换谁的本子，点手帐推近、进到 TA 的本子；3D 开不起来就直接是日记本 */
// 摊开的手帐露出来的那圈封面、书签、页上小花胶带的颜色：跟着这本选的封面走（比封面图淡一档，和桌子配）
const DESK = { navy: ['#8ea9d8', '#5f7fbb'], sky: ['#9fd0ee', '#5fa9d6'], linen: ['#e6d3b3', '#c9a878'], 'frost-blue': ['#b5d3ea', '#7fabd0'], 'frost-pink': ['#f8a8b8', '#e78aa2'], 'lace-blue': ['#a9c3ea', '#7596cc'], 'lace-pink': ['#f6b6c6', '#e391a8'], traveler: ['#cfa583', '#a87750'] };
const DECO = [['#c6b8ea', '#f3a184', '#ffd98a', '#a9d6d2'], ['#f2a7b8', '#8fb2e2', '#ffd98a', '#f6b7a8'], ['#a9d6d2', '#f0b3a2', '#c6b8ea', '#ffd98a']];
const newest = id => { const x = Dy.pagesOf(id).at(-1); return x ? x.ts : 0; };
const mine = () => books().filter(b => contact(b.who));
// 最多等 1.5 秒，先用名字顶着；后来才加载好的交给 late 换上
const loadPic = (url, late) => new Promise(res => { if (!url) { res(null); return; } let over = false; const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => (over ? late(i) : res(i)); i.onerror = () => res(null); i.src = url; setTimeout(() => { over = true; res(null); }, 1500); });
async function lookOfBook(b, late) {
  const [cv, ribbon] = DESK[b ? b.cover : 'frost-pink'] || DESK['frost-pink'], c = b && contact(b.who), name = c ? nameOf(c) : '';
  const img = c && await loadPic(avatarOf(c), late);
  return { cover: cv, ribbon, deco: DECO[b ? hash(b.who) % DECO.length : 0], img: img && await createImageBitmap(img).catch(() => null), name, col: colorFor(name) };
}
// 搭一次要一两秒，所以退出后先留着，再进来接着用；放着不管就拆掉，把内存还回去
const KEEP = 180e3;
let table3d = null, bin = 0;   // 正在搭的 / 搭好的：Promise<{ canvas, desk }>
const isNight = () => shell.phone.dataset.mode === 'night';
const drop = () => { const x = table3d?.ready; if (x && !x.canvas.isConnected) { table3d = null; x.desk.stop(); } };
let alone = false;   // 这台手机开不了单独的线
/* 3D 放在单独一条线（worker）上搭、上画，界面不用等它；开不了就在页面这边搭 */
function raise(el, look, was) {
  const canvas = h('canvas.as-dy-win__live'), x = { canvas, cur: null, lost: false }, asks = [], size = () => [el.clientWidth, el.clientHeight];
  let send, end, arrived = null, gate = 0, going = false, again = false;
  const box = { w: was[0], h: was[1], dpr: devicePixelRatio, still: matchMedia('(prefers-reduced-motion: reduce)').matches };
  const ready = new Promise((ok, no) => {
    const hear = (what, v) => {
      if (what === 'ready') ok(x); else if (what === 'fail') no(new Error(v)); else if (what === 'tap') asks.shift()(v); else if (what === 'arrived') arrived?.();
      // 再进来时等它把现在的样子画好才露出来，不然会闪一下上次的画面
      else if (what === 'shown') { canvas.style.transition = again ? 'none' : ''; again = true; if (!x.lost) canvas.classList.add('is-on'); }
      // 切到后台久了，手机会收走 3D 画面：先露出垫着的图，还回来画好了再盖上
      else if (what === 'lost') { x.lost = true; canvas.classList.remove('is-on'); }
      else if (what === 'back') { x.lost = false; setTimeout(() => x.lost || canvas.classList.add('is-on'), 300); }
    };
    if (alone) { end = () => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); import('./desk.js').then(async m => { const d = await m.mountDesk(canvas, look, isNight(), box, hear); send = (f, ...a) => (f === 'tap' ? hear('tap', d.tap(...a)) : d[f](...a)); end = d.stop; ok(x); }).catch(no); }
    else {
      const w = new Worker(new URL('./desk-worker.js', import.meta.url), { type: 'module' }); end = () => w.terminate();
      const off = canvas.transferControlToOffscreen();
      const quiet = setTimeout(no, 6000, new Error('没有回音'));
      send = (...m) => w.postMessage(m);
      w.onerror = e => no(new Error(e.message || '开不了')); w.onmessage = ({ data }) => { clearTimeout(quiet); hear(...data); };
      w.postMessage(['mount', off, look, isNight(), box], [off]);
    }
  });
  const run = on => { if (on !== going) send('run', going = on); };
  x.desk = {
    ...Object.fromEntries(['setBook', 'setNight', 'wag'].map(f => [f, (...a) => send(f, ...a)])),
    tap: (a, b) => new Promise(r => { asks.push(r); send('tap', a, b); }),
    zoomOut: () => { arrived = null; send('zoomOut'); },
    zoomIn: fn => { arrived = fn; send('zoomIn'); },
    /** 开始动；go 返回 false 时停着不画（被别的页面盖住、手机收起来） */
    play: (page, go) => { el = page; arrived = null; clearInterval(gate); canvas.classList.remove('is-on'); send('play'); const look = () => { const s = size(); if (s[0] && String(s) !== String(was)) send('fit', ...was = s); run(!!s[0] && go()); }; look(); gate = setInterval(look, 100); },
    pause: () => { arrived = null; clearInterval(gate); run(false); },
    stop: () => { clearInterval(gate); end(); },
  };
  return ready.catch(e => { end?.(); throw e; });
}
function build(el, look) {
  const box = [el.clientWidth, el.clientHeight];   // 先量好：搭到一半人走了，页面就量不到了
  const p = table3d = (alone ? new Promise(r => setTimeout(r, 620)) : Promise.resolve()).then(() => raise(el, look, box)).catch(e => { if (alone) throw e; alone = true; return raise(el, look, box); });   // 在页面这边搭的，等打开的动画放完
  p.catch(() => { if (table3d === p) table3d = null; alone = false; });
  return p;
}
export function open() {
  const el = h('section.as-page.as-dy-win', { dataset: { asApp: 'diary', asPage: 'diary-window' } }, h('img', { src: BASE + 'window.webp', alt: '' }), h('img.is-night', { src: BASE + 'window-night.webp', alt: '' }));
  let it = null, canvas = null, desk = null, left = false, going = false, asking = false;
  const now = () => mine().find(b => b.who === state.diary.desk) || mine()[0] || null;
  const sign = b => b ? b.who + b.cover + avatarOf(contact(b.who)).slice(-48) : '';
  async function show(b, fast) { const k = sign(b); if (k === it.cur) return; it.cur = k; const l = await lookOfBook(b, i => late(k, b, i)); if (it.cur === k) desk.setBook(l, fast); }
  const late = (k, b, img) => setTimeout(async () => { const x = await table3d?.catch(() => {}); const pic = await createImageBitmap(img).catch(() => null); if (pic && x && x.cur === k) x.desk.setBook({ ...await lookOfBook(b, () => {}), img: pic }, true); }, 1200);   // 等翻书那一下翻完再换照片
  const choose = who => { state.diary.desk = who; commit('diary'); show(now()); };
  const mode = new MutationObserver(() => desk && desk.setNight(isNight()));
  mode.observe(shell.phone, { attributeFilter: ['data-mode'] });
  clearTimeout(bin);
  function start(x) {
    it = x; ({ canvas, desk } = x); canvas.onclick = tap; el.append(canvas);
    desk.setNight(isNight(), true);
    desk.play(el, () => shell.visible && !document.hidden && nav.top()?.el === el && !el.closest('.is-locked') && !el.classList.contains('is-zooming'));
    if (!state.diary.framed) setTimeout(() => desk.wag(), 900);   // 还没点过相框的，晃一下提醒能点
  }
  (async () => {
    await null;   // 等外面把这个 App 单独设的日 / 夜换好，再看现在是哪个
    if (table3d?.ready?.lost) { table3d.ready.desk.stop(); table3d = null; }   // 留着的时候被手机收走了：重新搭
    if (table3d?.ready) { start(table3d.ready); await Dy.load(); if (!left) show(now(), true); return; }
    // 第一次要搭，这之前先放同一个画面的图
    await Dy.load();
    let fresh = 0; books().forEach(b => { if (b.seen == null) { b.seen = newest(b.who); fresh++; } }); if (fresh) commit('diary');   // 以前就有的都算看过，从现在起写的才有红点
    if (left) return;
    let p = table3d;
    if (!p) { const b = now(), look = await lookOfBook(b, i => late(sign(b), b, i)); if (left) return; p = build(el, look); p.then(x => { x.cur = sign(b); p.ready = x; if (left) bin = setTimeout(drop, KEEP); }, () => {}); }
    const x = await p; if (left) return;
    start(x); show(now(), true);
  })().catch(async e => {
    if (left) return;
    log('warn', '日记', '书桌开不起来：' + e.message, e);
    const s = shelf(); await Promise.all([...s.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    if (!left) nav.swap(el, s);
  });
  async function tap(e) {
    if (going || asking || !desk) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * canvas.clientWidth / r.width, y = (e.clientY - r.top) * canvas.clientHeight / r.height;
    asking = true; const hit = await desk.tap(x, y); asking = false; if (left) return;
    if (hit === 'frame') { if (!state.diary.framed) { state.diary.framed = true; commit('diary'); } photos(el, x, y, now(), choose); return; }
    if (hit !== 'book') return;
    const b = now(); if (!b) { addBook(choose); return; }
    going = true; desk.zoomIn(() => { if (!left && nav.top()?.el === el) nav.push(shelf(b.who)); });
  }
  el._onShow = () => { going = false; if (!desk) return; desk.zoomOut(); show(now(), true); };
  el._onLeave = () => { left = true; mode.disconnect(); if (desk && canvas.parentNode === el) { desk.pause(); bin = setTimeout(drop, KEEP); } };
  return el;
}
/* 照片摊在桌上：一人一张，点一张就换成 TA 的本子；最后一张空白的是加一本 */
function photos(el, x, y, on, choose) {
  if (!mine().length) { addBook(choose); return; }
  const born = Date.now(), early = () => Date.now() - born < 350;   // 双击相框时，第二下不算
  const shut = who => { box.classList.remove('is-out'); setTimeout(() => box.remove(), 260); if (who) choose(who); };
  const card = (i, inner, label, fn, cls = '') => h('button.as-dy-ph' + cls, { style: `--r:${(i * 37) % 11 - 5}deg;--d:${Math.min(i, 9) * 22}ms`, 'aria-label': label, onclick: e => { e.stopPropagation(); if (!early()) fn(); } }, h('span.as-dy-ph__pic', inner), h('span.as-dy-ph__name', label));
  const list = mine(), cards = list.map((b, i) => { const c = contact(b.who), u = avatarOf(c), n = nameOf(c);
    const k = card(i, u ? h('img', { src: u, alt: '' }) : h('i', { style: `background:${colorFor(n)}` }, [...n].at(-1)), n, () => shut(b !== on && b.who), b === on ? '.is-on' : '');
    if (newest(b.who) > b.seen) k.append(h('em', { 'aria-label': '有新的' })); return k; });
  if (free().length) cards.push(card(cards.length, icon('plus', 26), '加一本', () => { shut(); addBook(choose); }, '.is-add'));
  const box = h('div.as-dy-photos', { style: `--x:${x}px;--y:${y}px`, dataset: { noSwipe: '' }, onclick: () => early() || shut() }, h('div.as-dy-photos__in', cards));
  el.append(box); box.offsetWidth; box.classList.add('is-out');
}
const addBook = done => !free().length ? toast('还没有联系人') : actionSheet('给谁一本日记', free().map(c => ({ value: c.id, label: nameOf(c) }))).then(id => id && bookSheet(null, id, x => { x.seen = 0; done(id); }));

/* 日记本那一页：不带 only 是大家的本子都躺在桌上（3D 开不起来时用）；带 only 是从书桌点进来，直接翻开这个人的，返回就回书桌 */
function shelf(only) {
  const add = navBtn('plus', '加一本', () => { if (!free().length) { toast('每个人都有一本了'); return; } addBook(draw); });
  const p = page({ app: 'diary', id: 'diary-desk', title: '日记', large: true, back: true, cls: 'as-dy-desk' + (only ? '.is-one' : ''), right: only ? [] : [add], onBack: () => (reading && !only ? reading.close() : nav.pop()) });
  // 白天 / 夜里的桌子跟着手机的深色模式走（只靠 CSS，不用再判断）
  p.el.prepend(h('div.as-dy-bg', only ? [h('img', { src: BASE + 'window.webp', alt: '' }), h('img.is-night', { src: BASE + 'window-night.webp', alt: '' })] : [h('img', { src: BASE + 'desk-day.webp', alt: '' }), h('img.is-night', { src: BASE + 'desk-night.webp', alt: '' })]));
  const table = h('div.as-dy-table'), vols = new Map(), none = empty('还没有日记本');
  // 书的大小、躺在桌上的位置按桌子的宽高算成 px（不用容器单位：有些手机的浏览器不认）
  new ResizeObserver(() => { const W = table.clientWidth, H = table.clientHeight; table.style.setProperty('--w', Math.min(W - 28, (H - 24) * .734) + 'px'); table.style.setProperty('--W', W + 'px'); table.style.setProperty('--H', H + 'px'); }).observe(table);
  let reading = null;
  const volOf = b => {
    const c = contact(b.who), img = h('img', { src: cover(b.cover), alt: '' }), plate = h('span.as-dy-plate', nameOf(c));
    const v = { b, img, plate, cover: h('div.as-dy-sheet.is-cover', h('div.as-dy-face', img, plate), h('div.as-dy-face.is-back')) };
    v.el = h('div.as-dy-vol', { role: 'button', 'aria-label': nameOf(c) + '的日记', onclick: () => { if (!reading && !only) reading = openBook(c, v, p, table, () => { reading = null; draw(); }); } }, v.cover);
    return v;
  };
  function draw() {
    if (reading) return;
    const list = only ? books().filter(b => b.who === only) : mine();
    vols.forEach((v, who) => { if (!list.some(b => b.who === who)) { v.el.remove(); vols.delete(who); } });
    list.forEach((b, i) => {
      const v = vols.get(b.who) || vols.set(b.who, volOf(b)).get(b.who), [dx, dy, rz] = SPOTS[i % SPOTS.length];
      v.b = b; v.plate.textContent = nameOf(contact(b.who));
      if (v.img.getAttribute('src') !== cover(b.cover)) { const im = new Image(); im.src = cover(b.cover); im.decode().catch(() => {}).then(() => { v.img.src = im.src; }); }
      v.el.style.cssText = `--dx:${dx};--dy:${dy};--rz:${rz}deg;z-index:${10 - i}`;
      if (!v.el.isConnected) table.append(v.el);
    });
    none.hidden = !!list.length;
  }
  p.body.append(table, none);
  draw(); p.el._onShow = draw;
  if (only) {
    const v = vols.get(only), b = v.b, timer = setTimeout(() => { reading = openBook(contact(only), v, p, table, () => nav.top()?.el === p.el && nav.pop()); }, 300);   // 等这页滑进来再翻开
    p.el._onLeave = () => { clearTimeout(timer); if (reading) reading.off(); b.seen = newest(only); commit('diary'); };
  }
  return p.el;
}

/** 新的一本 / 改一本：封面、什么时候写；改的时候能删 */
function bookSheet(b, who, done) {
  const x = b ? { ...b, mode: b.mode === 'hand' ? 'hand' : 'every' } : { who, cover: COVERS[books().length % COVERS.length], mode: 'every', n: 3 };
  const every = field('每几楼写一篇', wheelField(Array.from({ length: 50 }, (_, i) => [i + 1, `${i + 1} 楼`]), x.n || 1, v => { x.n = v; }, '每几楼写一篇'));
  every.hidden = x.mode === 'hand';
  const fontRow = item({ title: '字体', value: fontOf(x.font)[0], chevron: true, onClick: async () => {
    const v = await actionSheet('字体', [...FONTS.map(f => ({ value: f[0], label: f[1], active: (x.font || 'xiaolai') === f[0] })),
      ...hanFonts().map(f => ({ value: 'u:' + f.id, label: f.name, active: x.font === 'u:' + f.id }))]);
    if (v) { x.font = v; fontRow.querySelector('.as-list-item__value').textContent = fontOf(v)[0]; }
  } });
  const covers = h('div.as-dy-covers', COVERS.map(k => h('button.as-dy-cover' + (k === x.cover ? '.is-on' : ''), { 'aria-label': '封面', onclick: e => {
    covers.querySelector('.is-on').classList.remove('is-on'); e.currentTarget.classList.add('is-on'); x.cover = k; } }, h('img', { src: cover(k), alt: '' }))));
  const s = sheet({ title: `${nameOf(contact(x.who))}的日记`, content: [covers,
    h('div.as-field', h('span.as-field__label', '纸'), segmented(PAPERS, x.paper || 'lined', v => { x.paper = v; })), fontRow,
    h('div.as-field', h('span.as-field__label', '什么时候写'), segmented(MODES, x.mode, v => { x.mode = v; every.hidden = v === 'hand'; })), every,
    b ? h('div.as-dy-acts', btn('删除', 'danger', async () => {
      const d = await Dy.load(), n = Dy.pagesOf(b.who).length;
      if (!(await dialog({ title: '删除这本日记？', text: n ? `里面的 ${n} 篇也会删掉` : '', confirm: '删除', danger: true }))) return;
      books().splice(books().indexOf(b), 1); d.pages = d.pages.filter(p => p.who !== b.who); await Dy.save(); s.close(); done('gone');
    })) : null,
    h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('保存', 'primary', () => {
      if (b) Object.assign(b, x); else books().push(x);
      commit('diary'); s.close(); done(x);
    })),
  ].filter(Boolean) });
}

/* ---------- 翻开一本：立起来 → 封面翻开 → 翻到最新一篇；往左拖翻下一页，往右拖翻回去 ---------- */
function openBook(c, v, p, table, gone) {
  const right = p.nav.querySelector('.as-navbar__right'), idle = [...right.childNodes];
  const wr = navBtn('edit', '写一篇', () => writeSheet(c));
  wr.dataset.dyWrite = c.id; wr._idle = [...wr.childNodes];
  right.replaceChildren(wr, navBtn('gear', '设置', () => bookSheet(Dy.bookOf(c.id), c.id, how => {
    if (how === 'gone') { close(); return; }
    pages.className = 'as-dy-pages is-' + (how.paper || 'lined'); useFont(pages, how.font);   // 换纸、换字体只改这两样
    v.img.src = cover(how.cover);
  })));
  p.setTitle(nameOf(c));
  // 在页上横着拖是翻页，不是返回（no-swipe）
  const b0 = Dy.bookOf(c.id), pages = h('div.as-dy-pages.is-' + (b0.paper || 'lined'), { dataset: { noSwipe: '' } }), els = new Map(), shs = new Map();
  const sheetOf = el => h('div.as-dy-sheet', h('div.as-dy-face', el), h('div.as-dy-face.is-back'));
  const blank = sheetOf(h('article.as-dy-leaf.is-blank', h('p', '还没写过'), btn('写一篇', 'secondary', () => writeSheet(c))));
  useFont(pages, b0.font);
  v.el.prepend(pages);
  table.classList.add('is-reading'); v.el.classList.add('is-open');
  let seen = -1, idx = 0;
  // 翻到第 idx 页：前面的都翻过去了；只留眼前这页和前后各一页，别的先不画。书立起来、合上的时候，翻过去的那页先藏起来（不然会从书边露出来）
  const layout = (tuck = false) => [...pages.children].forEach((s, i) => { if (s.classList.contains('is-turned') !== i < idx) s.classList.add('is-flip'); s.classList.toggle('is-turned', i < idx); s.style.zIndex = i < idx ? i : 500 - i; s.hidden = i < idx ? tuck || i < idx - 1 : i > idx + 1; });
  async function draw() {
    ping(c.id);
    await Dy.load(); if (Dy.ver === seen) return;
    const first = seen === -1, atEnd = idx >= pages.children.length - 1; seen = Dy.ver;
    const list = Dy.pagesOf(c.id), want = list.length ? list.map(x => shs.get(x) || shs.set(x, sheetOf(els.set(x, leaf(x)).get(x))).get(x)) : [blank];
    list.forEach(x => { const ph = els.get(x).querySelector('.as-dy-photo'); if (ph._k !== key(x)) fill(x, ph); });   // 配好图、在配图：只换拍立得里面
    [...pages.children].forEach(el => { if (!want.includes(el)) el.remove(); });
    want.forEach((el, i) => { if (pages.children[i] !== el) pages.insertBefore(el, pages.children[i] || null); });
    if (first) { pages.classList.add('is-still'); idx = want.length - 1; layout(true); pages.offsetWidth; pages.classList.remove('is-still'); setTimeout(layout, 1300); }
    else { if (atEnd) idx = want.length - 1; idx = Math.min(idx, want.length - 1); layout(); }   // 正看着最后一页时来了新的一篇：翻过去
  }
  // 拖着翻页：横着拖才翻（竖着拖是滚这一页的字）；过了一小半就翻过去，不然弹回来
  let drag = null, dragged = 0;
  pages.addEventListener('pointerdown', e => { if (!e.target.closest('button, .as-dy-st, .as-dy-photo')) drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  pages.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.s) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 12) return;
      drag.back = dx > 0; drag.s = pages.children[drag.back ? idx - 1 : idx < pages.children.length - 1 ? idx : -1];
      if (!drag.s) { drag = null; return; }
      pages.setPointerCapture(e.pointerId); drag.W = pages.clientWidth; drag.s.classList.add('is-flip'); drag.s.style.transition = 'none'; drag.s.style.zIndex = 999;
    }
    drag.a = drag.back ? Math.min(0, -180 + dx / drag.W * 180) : Math.max(-180, Math.min(0, dx / drag.W * 180));
    drag.s.style.transform = `rotateY(${drag.a}deg)`;
  });
  const up = () => {
    if (drag?.s) {
      if (drag.back ? drag.a > -150 : drag.a < -30) idx += drag.back ? -1 : 1;
      drag.s.style.transition = ''; drag.s.style.transform = ''; layout(); dragged = Date.now();
    }
    drag = null;
  };
  pages.addEventListener('pointerup', up); pages.addEventListener('pointercancel', up);
  pages.addEventListener('transitionend', e => e.target.parentNode === pages && e.target.classList.remove('is-flip'));
  pages.addEventListener('click', e => { if (Date.now() - dragged < 300) e.stopPropagation(); }, true);   // 刚翻完页别当成点了按钮
  // 合上：封面翻回来盖住 → 躺回桌上 → 把页拿掉，顶栏换回来
  function close() {
    off(); layout(true); v.cover.classList.remove('is-turned');
    setTimeout(() => { v.el.classList.remove('is-open'); table.classList.remove('is-reading'); }, 450);
    setTimeout(() => { pages.remove(); right.replaceChildren(...idle); p.setTitle('日记'); gone(); }, 1400);
  }
  // 一篇：改了就把这一页换掉
  const redo = x => { const o = els.get(x), nw = leaf(x); els.set(x, nw); swap(o, nw); };
  function leaf(x) {
    const r = hash(x.id), lay = x.lay ?? r % 3, wx = (WEATHER.find(([re]) => re.test(x.weather)) || [])[1], d = new Date(x.at.replace(/-/g, '/'));
    const ph = h('div.as-dy-photo' + (lay === 1 ? '.is-stamp' : ''), { style: `--r:${r % 9 - 4}deg`, onclick: () => picMenu(x, ph) }, photo(x),
      lay === 1 ? tint(BASE + 'stamp' + (r >>> 3) % 4 + '.webp', '.as-dy-photo__frame', 0) : h('img.as-dy-photo__frame', { src: BASE + 'paper1.webp', alt: '' }));
    ph._k = key(x);
    const zone = h('div.as-dy-zone'), el = h('article.as-dy-leaf.is-l' + lay, { style: `--t:${Dy.themeOf(x)}` },
      h('header.as-dy-leaf__head', h('b', ymd(x.at)), h('span', `星期${WEEK[d.getDay()] || ''} ${x.hm}`),
        wx ? h('img.as-dy-leaf__wx', { src: BASE + 'weather-' + wx + '.webp', alt: x.weather }) : null,
        h('button.as-dy-leaf__more', { 'aria-label': '更多', onclick: () => leafMenu(x) }, icon('more', 18, 3.2))),
      tint(BASE + LACES[(r >>> 10) % LACES.length] + '.webp', '.as-dy-lace', 1),
      ph, h('div.as-dy-leaf__text', lay === 2 ? tint(BASE + TAPES[(r >>> 6) % TAPES.length] + '.webp', '.as-dy-tape', 2) : null, x.text), zone);
    el._st = x.st || defaults(x, r);
    el._st.forEach(o => (o.a === 'e' ? zone : el).append(stickOf(x, el, o)));
    return el;
  }
  const keep = (x, el) => { x.st = el._st; Dy.save(); };
  const stickOf = (x, el, o) => stick(o, () => keep(x, el), async s => {
    const v = await actionSheet('贴纸', [o.k === 'photo' ? { value: 'up', label: '换一张' } : null, { value: 'del', label: '删除', danger: true }].filter(Boolean));
    if (v === 'del') { el._st.splice(el._st.indexOf(o), 1); s.remove(); keep(x, el); }
    if (v === 'up') { const [src] = await pickPhotos(); if (!src) return; o.src = src; s.querySelector('.as-dy-st__pic').src = src; keep(x, el); }
  });
  // 加贴纸 / 照片：放在这一页现在看得到的正中间
  const put = (x, list) => { const el = els.get(x), y = el.scrollTop + el.clientHeight / 2;
    list.forEach((o, i) => { Object.assign(o, { a: 't', x: 50 + i * 8, y: y + i * 16, r: 0, s: 1 }); el._st.push(o); el.append(stickOf(x, el, o)); }); keep(x, el); };
  function addSheet(x) {
    const opt = (k, t) => h('button.as-dy-add-st', { onclick: () => { s.close(); put(x, [{ k, w: k.startsWith('tape') ? 120 : 90, t }]); } }, t != null ? tint(BASE + k + '.webp', '', t) : h('img', { src: BASE + k + '.webp', alt: '' }));
    const s = sheet({ title: '加贴纸', content: h('div.as-dy-addgrid', ...STICKERS.map(k => opt(k, 1)), ...TAPES.map(k => opt(k, 0)), ...['snow', 'leaf', 'petal'].flatMap(k => n_(k, 4)).map(k => opt(k)), ...PAPERS_ST.map(k => opt(k))) });
    s.el.style.setProperty('--t', Dy.themeOf(x));
  }
  // 拍立得里面：有图放图；在生图放转圈（点一下取消）；没图写画面和提示词
  const photo = x => drawing.has(x.id) ? h('div.as-dy-photo__none', h('span.as-spin'), h('small', '在生图，点一下取消'))
    : x.pic ? h('img.as-dy-photo__img', { src: x.pic, alt: flat(x.desc) || '配图' })
      : h('div.as-dy-photo__none', h('p', flat(x.desc) || '还没有配图'), x.prompt ? h('small', x.prompt) : null);
  const key = x => (drawing.has(x.id) ? '~' : '') + x.pic;
  const fill = (x, ph) => { ph._k = key(x); const nw = photo(x), im = nw.tagName === 'IMG' ? nw : null; (im ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ph.firstChild.replaceWith(nw)); };
  async function picMenu(x, ph) {
    if (drawing.has(x.id)) { drawing.get(x.id).abort(); return; }
    const v = await actionSheet('配图', [{ value: 'gen', label: x.pic ? '重新生图' : '生图' }, { value: 'up', label: x.pic ? '换一张' : '上传' },
      x.prompt ? { value: 'copy', label: '复制提示词' } : null, x.pic ? { value: 'del', label: '删除图片', danger: true } : null].filter(Boolean));
    if (v === 'copy') navigator.clipboard?.writeText(x.prompt).then(() => toast('已复制'), () => toast('复制失败'));
    if (v === 'del') { x.pic = ''; await Dy.save(); fill(x, ph); }
    if (v === 'up') { const src = await pickImage('配图', { ratio: 1, size: 900, has: !!x.pic }); if (src == null) return; x.pic = src; await Dy.save(); fill(x, ph); }
    if (v !== 'gen') return;
    const ac = new AbortController(); drawing.set(x.id, ac); fill(x, ph);
    try { await Dy.draw(x, ac.signal); toast('配好图了'); } catch (e) { toast(ac.signal.aborted ? '已取消' : '生图失败：' + e.message); }
    drawing.delete(x.id); if (ph.isConnected) fill(x, ph); else commit('diary');   // 途中合上再翻开过：拍立得是新的，叫开着的那本重画
  }
  async function leafMenu(x) {
    const v = await actionSheet(ymd(x.at), [{ value: 'edit', label: '改' }, { value: 'lay', label: '换排版' }, { value: 'pal', label: '换主题色' },
      { value: 'st', label: '加贴纸' }, { value: 'add', label: '多贴几张照片' }, { value: 'del', label: '删除', danger: true }]);
    if (v === 'lay') { x.lay = ((x.lay ?? hash(x.id) % 3) + 1) % 3; x.st = els.get(x)._st; await Dy.save(); redo(x); return; }
    if (v === 'pal') { themeSheet(x); return; }
    if (v === 'st') { addSheet(x); return; }
    if (v === 'add') { const got = await pickPhotos(); if (got.length) put(x, got.map(src => ({ k: 'photo', src, w: 96 }))); return; }
    if (v === 'del' && await dialog({ title: '删除这一篇？', confirm: '删除', danger: true })) { const d = await Dy.load(); d.pages.splice(d.pages.indexOf(x), 1); await Dy.save(); }
    if (v !== 'edit') return;
    const y = { weather: x.weather, text: x.text, desc: x.desc, prompt: x.prompt };
    const s = sheet({ title: '改这一篇', content: [
      field('天气', input({ value: y.weather, onInput: v => { y.weather = v.trim(); } })),
      field('正文', textarea({ value: y.text, rows: 8, onInput: v => { y.text = v.trim(); } })),
      field('画面', textarea({ value: y.desc, rows: 2, onInput: v => { y.desc = v.trim(); } })),
      field('生图提示词', textarea({ value: y.prompt, rows: 2, onInput: v => { y.prompt = v.trim(); } })),
      h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('保存', 'primary', async () => {
        if (!y.text) { toast('正文不能空着'); return; }
        Object.assign(x, y); x.st = els.get(x)._st; await Dy.save(); s.close(); redo(x);
      })),
    ] });
  }
  // 换主题色：点一个颜色（或者自己调），这一页的胶带、蕾丝、邮票、便签跟着换成它的淡色（只改这一页的 --t，不重画）
  function themeSheet(x) {
    const el = els.get(x), later = debounce(() => Dy.save(), 400);
    const set = v => { x.pal = v; el.style.setProperty('--t', Dy.themeOf(x)); later(); };
    const grid = h('div.as-dy-pals', Object.entries(Dy.THEMES).map(([k, c]) => h('button.as-dy-pal' + (Dy.themeOf(x) === c ? '.is-on' : ''), { onclick: e => {
      grid.querySelector('.is-on')?.classList.remove('is-on'); e.currentTarget.classList.add('is-on'); set(k);
    } }, h('i', { style: `background:${c}` }), h('span', k))));
    sheet({ title: '换主题色', content: [grid, field('自己调', colorWheel(Dy.themeOf(x), v => { grid.querySelector('.is-on')?.classList.remove('is-on'); set(v.slice(0, 7)); }))] });
  }
  const show = () => draw().catch(e => { toast('这本打不开，详情见日志'); log('error', '日记', '翻开失败：' + e.message, e.stack); });
  const off = subscribe(w => { if (w === 'diary') show(); });
  show();
  setTimeout(() => v.cover.classList.add('is-turned'), 260);   // 封面先翻开，不等里面的页
  return { close, off };
}

/* ---------- 写一篇：最近的事 / 从岁岁砂挑几件事 / 选楼层；能先放几张自己的照片 ---------- */
function ping(id) {
  document.querySelectorAll(`[data-dy-write="${id}"]`).forEach(b => b.replaceChildren(...(jobs.has(id) ? [h('span.as-spin')] : b._idle)));
}
// 写什么：最近的（正文 + 手机聊天）/ 从岁岁砂挑几件事 / 挑几层正文；可以先放几张自己的照片（放了就不生图，照片贴进这一页）
let src = 'recent';
async function writeSheet(c) {
  if (jobs.has(c.id)) { jobs.get(c.id).abort(); return; }
  await M.load();
  const evs = M.evOf(c).filter(e => !e.off).slice(-40).reverse(), pick = new Set(), total = M.chatMsgs().length, fl = [Math.max(0, total - 5), Math.max(0, total - 1)];
  let photos = [];
  const box = {
    mem: evs.length ? group('', evs.map(e => toggleItem({ title: e.title, sub: ymd(e.at) }, false, on => { on ? pick.add(e) : pick.delete(e); }))) : empty('岁岁砂里还没有 TA 的事'),
    floor: total ? field(`从第几层到第几层（一共 ${total} 层，从 0 数）`, h('div.as-mem-range', ...fl.map((v, i) => wheelField(Array.from({ length: total }, (_, k) => [k, `第 ${k} 层`]), v, x => { fl[i] = x; }, i ? '到第几层' : '从第几层')).flatMap((b, i) => i ? [h('span', '到'), b] : [b]))) : empty('现在没有打开酒馆的聊天'),
  };
  const show = () => Object.entries(box).forEach(([k, el]) => { el.hidden = k !== src; });
  const ph = btn('放几张照片', 'secondary', async () => { const got = await pickPhotos(); if (!got.length) return; photos = got; ph.textContent = `放了 ${got.length} 张照片`; });
  const s = sheet({ title: '写一篇', content: [
    h('div.as-dy-src', segmented([['recent', '最近的事'], ['mem', '岁岁砂'], ['floor', '选楼层']], src, v => { src = v; show(); })), box.mem, box.floor,
    h('div.as-dy-acts', ph),
    h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('写', 'primary', () => {
      if (src === 'floor' && (!total || fl[1] < fl[0])) { toast('楼层没选对'); return; }
      s.close(); run(c, { events: src === 'mem' ? [...pick] : [], floors: src === 'floor' ? fl : null, photos });
    })),
  ] });
  show();
}
async function run(c, opts) {
  const ac = new AbortController(), stop = { label: '取消', fn: () => ac.abort(), wait: true };
  jobs.set(c.id, ac); ping(c.id);
  try {
    toast(`${nameOf(c)} 在写日记…`, stop);
    await Dy.write(c, opts, ac.signal);
    toast('写好了');   // 配图只写画面和提示词，点了「生图」才生
  } catch (e) { if (!ac.signal.aborted) toast(e.message); }
  finally {
    if (ac.signal.aborted) toast('已取消');
    jobs.delete(c.id); ping(c.id);
  }
}
