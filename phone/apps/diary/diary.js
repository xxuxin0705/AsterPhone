// 日记：窗边书桌上一本手帐，大家轮流写；点手帐推近，左右翻，一页一篇（方案见 docs/pages-diary.md）。
// 一页：年月日、天气贴纸、蕾丝、拍立得里的配图（没图时写着画面和生图提示词，点一下生图 / 上传）、手写体正文；胶带、蕾丝小物、季节贴纸、多放的照片是能拖的贴纸。
// 胶带、蕾丝、邮票框、便签按这一篇的主题色换成淡色（AI 写的时候按剧情挑，自己能改）。
// 写日记、配图在 core/diary.js 里跑，退出这页也接着跑；同一时间只写一篇，回来按钮还是「取消」。
import { h, fileToDataURL, debounce } from '../../core/util.js';
import { state, win, contact, commit, subscribe, friends, kvGet, kvSet, kvDel } from '../../core/store.js';
import { page, navBtn, sheet, actionSheet, dialog, toast, waiting, btn, segmented, textarea, input, field, group, item, toggleItem, icon, empty, colorWheel, wheelField, colorFor } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { shell } from '../../core/shell.js';
import * as Dy from '../../core/diary.js';
import * as M from '../../core/memory.js';
import { nameOf } from '../chat/engine.js';
import { myName } from '../../core/promptstore.js';
import { userFonts, hanFonts } from '../../core/fonts.js';
import { log } from '../../core/log.js';
import { flat } from '../../core/api.js';
import { peel } from './curl.js';
import { cutUp, has as cutReady } from './cut.js';
import { LAYS, SKINS, fits, settle, shuffle, compose, parts } from './lays.js';

const BASE = 'assets/diary/';
const n_ = (k, n, skip = []) => [...Array(n).keys()].filter(i => !skip.includes(i)).map(i => k + i);
const LIGHT = [...n_('tape', 8), ...n_('tape-pink', 6, [2, 3])];   // 自动贴的只用浅的，深的压上颜色发黑
const TAPES = [...n_('tape', 8), ...n_('tape-pink', 8)], LACES = [...n_('lace', 12), ...n_('wlace', 8)], STICKERS = n_('wl', 30);
const PAPERS_ST = n_('paper', 17, [1, 9, 10, 14]);   // 纸片小物（拍立得框、回形针、干花不当贴纸）
const WEATHER = [[/台风/, 'typhoon'], [/雷/, 'thunder'], [/雪/, 'snow'], [/雾|霾/, 'fog'], [/太阳雨/, 'sun-rain'], [/夜.*雨/, 'night-rain'], [/小雨|毛毛|阵雨/, 'drizzle'], [/雨/, 'rain'],
  [/彩虹/, 'rainbow'], [/风/, 'wind'], [/夜.*[云阴]/, 'night-cloud'], [/夜|月|星/, 'moon'], [/晴.*云|云.*晴/, 'sunny-cloud'], [/云|阴/, 'cloudy'], [/晴|阳/, 'sun']];
const wxOf = x => (WEATHER.find(([re]) => re.test(x.weather)) || [])[1];
const PAPERS = [['lined', '横线'], ['dots', '点点'], ['plain', '白纸'], ['random', '随机']];
// 一篇用什么纸：亲手给这篇挑过的（sk）不动；设置是「随机」时其余每篇按自己的编号定一种，不会每次打开都变
const ANY = ['lined', 'dots', 'plain', ...SKINS.map(s => s[0]).filter(s => s && s !== 'plain')];
const wear = (el, x) => {
  let p = state.diary.paper, skin = x.skin || '', now = skin;
  if (p === 'random') { p = 'lined'; if (!x.sk) { now = ANY[hash(x.id + '纸') % ANY.length]; if (PAPERS.some(o => o[0] === now)) { p = now; skin = ''; } else skin = now; } }
  el.className = el.className.replace(/ is-(p-\w+|lined|dots|plain)\b/g, '') + ' is-' + p + (skin ? ' is-p-' + skin : ''); el._skin = now === 'lined' ? '' : skin || now;
};
const MODES = [['every', '跟着剧情'], ['hand', '只手动写']];
// 内置手写字体：常用字做成一个小文件放在 assets/diary/hand-xx.woff2（马上就有），生僻字再去中文网字计划（jsDelivr）一小块一小块下。
// 千图没有正式的授权文件，不能整份放进来，全靠下载，所以进日记时就先下好（readyHands）。字体库里导入的也能选（'u:id'）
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
  return [f[1], (f[0] === 'qtbf' ? '' : `"AsterHand-${f[0]}", `) + `"${f[3]}"`];
}
const useFont = (el, k) => { el.style.fontFamily = fontOf(k)[1] + ', "Kaiti SC", STKaiti, serif'; };
/** 这几个人的字先下好：最近几篇用到的字 */
const readyHands = async list => { await Dy.load(); await Promise.all((list || Dy.authors()).map(async a => {
  const k = handOf(a.key), f = FONTS.find(x => x[0] === k), own = f && k !== 'qtbf', fam = own ? `"AsterHand-${k}"` : fontOf(k)[1], l = !own && document.querySelector(`link[data-aster-font="${(f || [])[2]}"]`);
  if (l && !l.sheet) await new Promise(res => { l.addEventListener('load', res); l.addEventListener('error', res); });
  await document.fonts.load('16px ' + fam, a.name + '0123456789年月日周一二三四五六:' + Dy.list(a.key).slice(-4).map(x => [x.title, x.hl, x.desc, x.text].join('')).join(''));
})).catch(e => log('warn', '日记', '手写字体没下全：' + e.message)); };
// 字迹：每个人固定一种，第一次写的时候挑一个用得最少的
function handOf(key) {
  const H = state.diary.hands, used = Object.values(H), n = k => used.filter(x => x === k).length;
  if (!H[key]) { H[key] = FONTS.map(f => f[0]).sort((a, b) => n(a) - n(b))[0]; commit('hands'); }
  return H[key];
}
const WEEK = '日一二三四五六';
const hash = s => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const ymd = at => at ? at.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日') : '';
const drawing = new Map();   // 正在配图的（按篇）：退出再进来还能取消
let job = null;              // 正在写的那一篇，同上
let jump = null;             // 刚写好的那篇：打开手帐时直接翻到它
// 能换色的（胶带、蕾丝、邮票框）：图先变灰，再按自己的形状叠一层主题色的淡色（--c0～--c2 由这一页的 --t 算出来，换主题色只改 --t）
// 遮罩的地址写成完整的：写在 style 里的相对地址会按 diary.css 所在的文件夹去找。按 document.baseURI 算（手机页是 srcdoc 时 location.href 是 about:srcdoc，拿它拼会出错）
const tint = (src, cls, slot, style = '') => h('span.as-dy-tint' + cls, { style: `--m:url(${new URL(src, document.baseURI).href});--c:var(--c${slot});${style}` }, h('img', { src, alt: '' }));
/* 一页的颜色都从主题色来：浅中深（--p0～--p4）由 CSS 算；这里定点缀色（离主题色远一点的一个淡色） */
function setTone(el, t) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  const H = !d ? 0 : (M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360, pop = H > 25 && H < 75 ? '#a5c8e8' : H >= 75 && H < 185 ? '#f6b9c3' : '#f7da8b';
  for (const [k, v] of Object.entries({ '--t': t, '--pop': pop })) el.style.setProperty(k, v);
  return el;
}
const pickPhotos = () => new Promise(res => { const i = h('input', { type: 'file', accept: 'image/*', multiple: true }); i.onchange = () => res([...i.files].slice(0, 4)); i.click(); })
  .then(fs => Promise.all(fs.map(f => fileToDataURL(f, 1024)))).catch(() => { toast('有照片读不出来'); return []; });
// 自己拆出来的贴纸：存一份在「我的」，每篇都能用；贴到页上的带着图，这里删了不影响
let mine = null;
const loadMine = async () => mine ||= await kvGet('dy-cuts') || [];
/** 放进「我的」，新的在前 */
export const addCuts = async cuts => { await loadMine(); mine = [...cuts, ...mine]; keepMine(); };
const keepMine = () => kvSet('dy-cuts', mine).catch(e => { toast('「我的」没存进去，手机可能满了'); log('error', '日记', '存「我的」贴纸失败：' + e.message, e.stack); });   // 不等它：先贴到页上
/** 放照片：整张放还是拆成贴纸。here：人还在不在那一页。回 { whole: 照片 } 或 { cuts: 贴纸 }，取消是 null */
async function addPhotos(here, picked) {
  const got = await pickPhotos(); if (!got.length) return null;
  picked?.();
  const v = await actionSheet('照片怎么放', [{ value: 'whole', label: '整张放' }, { value: 'cut', label: await cutReady() ? '拆成贴纸' : '拆成贴纸（第一次要下 6 MB）' }]); if (!v) return null;
  if (v === 'whole') return { whole: got };
  const cuts = [];
  try { for (const src of got) { const l = await cutUp(src); if (l === undefined) break; cuts.push(...l || []); } } catch (e) { toast(e.message); log('warn', '日记', '拆照片：' + e.message, e.stack); }
  if (!cuts.length) return null;
  await addCuts(cuts);
  if (!here()) { toast('放进贴纸的「我的」了'); return null; }   // 等的时候那个抽屉关掉了：拆好的不能白拆
  return { cuts };
}
const asCuts = l => l.map(c => ({ k: 'cut', src: c.src, w: c.w }));

/* ---------- 贴纸：能拖、两根手指缩放旋转（电脑上滚轮缩放，按住 Shift 滚轮旋转） ----------
   一张贴纸 { k 图, a 锚点('t' 从这一页顶上算 / 'e' 从正文后面那块空地算), x 横着的百分比, y 离锚点几 px, w 宽, r 转几度, s 放大几倍, t 换色用哪个颜色, src 照片 }
   没动过的一页按这一篇算出默认的几张（不存）；一动就整页存下来。d：自动贴的，没动过；u：在字下面；q：贴在哪句话旁边，f 左还是右（这时 x、y 从那块空地算） */
// 正文里写到什么就先贴什么（图是我们有的那些），剩下的按这一篇的数随便挑
const HINTS = [[/信|寄|邮/, 'paper6', 'wl21'], [/票|电影|车站|列车/, 'paper2', 'paper4'], [/钥匙|锁/, 'wl18'], [/月|深夜|失眠/, 'wl20'], [/蝴蝶|飞/, 'wl11'], [/喜欢|爱|心动|交往|亲/, 'wl0', 'wl17', 'wl25'], [/花|樱/, 'wl22', 'wl23', 'petal1'], [/星/, 'wl9', 'wl2'], [/笔记|作业|报告|书/, 'paper5', 'paper13', 'paper7'], [/生日|礼物|蛋糕/, 'paper16', 'wl12']];
// 山雀的十二种心情：这篇里哪种写得最多就贴哪只，一篇最多自动贴一只
const MOODS = { happy: /(?<![不没])(开心|高兴|快乐)/g, laugh: /笑死|大笑|哈哈|笑出/g, cry: /哭|眼泪|泪水|流泪/g, angry: /生气|气死|气得|火大|烦死|讨厌/g, shy: /害羞|脸红|脸.{0,2}[烫红]|耳朵.{0,2}[烫红]|心跳/g, meh: /无语|懒得理|尴尬|莫名其妙/g, sleepy: /好困|犯困|困了|困得|哈欠|熬夜|失眠/g, shock: /吓|震惊|居然|竟然|愣住/g, pout: /委屈|难过|伤心|鼻子.{0,2}酸/g, miss: /想念|惦记|好想|很想|想见/g, proud: /得意|骄傲|赢了/g, flat: /[好很太]累|累死|累得|瘫|躺平/g };
// 贴纸栏的分类
const w_ = (...n) => n.map(i => 'wl' + i), p_ = (...n) => n.map(i => 'paper' + i);
const KINDS = { 山雀: Object.keys(MOODS).map(n => 'tit-' + n), 花草: [...w_(6, 19, 22, 23, 24, 29, 3, 28), ...n_('petal', 4), ...n_('leaf', 4)], 蕾丝: [...w_(0, 17, 25, 4, 1, 2, 13, 15, 12, 16, 26), ...p_(16, 15)], 小物件: [...w_(18, 20, 11, 27, 21, 7, 9, 10, 5, 8, 14), ...n_('snow', 4)], 底纸: n_('note', 12), 碎片: n_('bit', 16), 纸片: p_(2, 4, 3, 6, 5, 13, 0, 7, 8, 11, 12), 胶带: TAPES };
const PRINTS = [0, 1, 2, 3, 4, 5, 9], PLAINS = [6, 7, 10, 11], NOTE_H = [1.45, .99, .7, 1, 1.42, .75, .99, 1.42, 1.37, 1.01, 1.05, 1.15];   // 底纸：带花纹的（深色那张换了色显脏，只给自己挑）、素的；高是宽的几倍
// 几张怎么摆：[横着百分比, 离正文多远, 宽]，都落在正文下面那块空地里
const SPOTS = [[[76, 82, 104], [26, 62, 74]], [[24, 84, 108], [70, 58, 62], [80, 118, 48]], [[50, 78, 112]], [[18, 58, 66], [48, 100, 78], [82, 66, 72]], [[72, 96, 96], [30, 52, 54], [22, 112, 46]]];
const TALL = { paper0: 1.4, paper7: 2.11, paper8: 2.68, wl1: 1.68, wl5: 1.36, wl10: 1.62, wl13: 1.44, wl15: 1.62, wl20: 1.58 };   // 细高的图：高是宽的几倍，缩小、往下放，别顶到字
const tall = k => k === 'tit-flat' ? .43 : k.startsWith('tit-') ? .86 : TALL[k] || 1;
/* 写到什么就贴在那句话旁边（q：那句开头几个字，字绕着它走，见 seat）；剩下的摆在正文下面。x、y 是找不到那句时退回去摆的位置 */
function deco(x, r) {
  const m = +x.at.slice(5, 7), season = /雪/.test(x.weather) || [12, 1, 2].includes(m) ? 'snow' : [3, 4, 5].includes(m) ? 'petal' : [9, 10, 11].includes(m) ? 'leaf' : '';
  let k = r || 1; const next = n => { k = Math.imul(k ^ k >>> 15, 0x2c1b3c6d) + 0x297a2d39 >>> 0; return (k >>> 5) % n; };
  const rest = () => { const n = next(10); return season && n < 3 ? season + next(4) : n < 6 ? PAPERS_ST[next(PAPERS_ST.length)] : STICKERS[next(STICKERS.length)]; };
  const says = [...x.text.matchAll(/[^。！？!?…\n]+/g)].filter(s => s[0].trim().length > 3), had = [], by = [];
  const beside = (v, at) => { const s = says.findLast(s => s.index <= at); if (s && by.every(b => Math.abs(b.at - s.index) > 50)) { by.push({ k: v, at: s.index, q: s[0].replace(/^[”」』’）\s]+/, '').slice(0, 12), f: next(2) }); had.push(v); } };
  const mood = Object.entries(MOODS).map(([n, re]) => [n, [...x.text.matchAll(re)]]).sort((a, b) => b[1].length - a[1].length)[0], hint = HINTS.map(([re, ...l]) => [x.text.search(re), l]).filter(l => l[0] >= 0);
  if (mood[1].length && next(3)) beside('tit-' + mood[0], mood[1][next(mood[1].length)].index);
  if (hint.length && next(3)) { const [at, l] = hint[next(hint.length)]; beside(l[next(l.length)], at); }
  if (!by.length && says.length > 2) beside(rest(), says[next(says.length)].index);
  const pick = () => { let v = rest(); for (let n = 0; had.includes(v) && n < 9; n++) v = rest(); had.push(v); return v; };
  const spots = SPOTS[next(SPOTS.length)], one = ([px, y, w], v, b) => { const q = tall(v), W = Math.min(w, 130 / q | 0); return { k: v, a: 'e', x: px, y: Math.max(y, W * q / 2 + 10 | 0), w: W, r: next(37) - 18, s: 1, d: 2, ...(v.startsWith('wl') ? { t: 1 } : {}), ...b }; };
  return [{ k: LIGHT[next(LIGHT.length)], a: 't', x: [50, 34, 60][next(3)], y: 8, w: 120, r: next(9) - 4, s: 1, t: 0, d: 2 },
    ...by.map((b, i) => one((spots.length < by.length ? SPOTS[1] : spots)[i], b.k, { q: b.q, f: b.f, w: Math.min(92, 100 / tall(b.k) | 0), r: next(17) - 8 })), ...spots.slice(by.length).map(p => one(p, pick()))];
}
const defaults = (x, r) => [...(x.cuts?.length ? deco(x, r).slice(0, 1) : deco(x, r)), ...(x.more || []).map((src, i) => ({ k: 'photo', src, a: 'e', x: 34 + i * 20, y: 120 + (i % 2) * 24, w: 96, r: (r >>> i) % 11 - 5, s: 1 })),
  ...heaps(x, x.cuts || [], r)];
/* 照片拆出来的：分成几小堆，左一堆右一堆错开贴在正文里，字填在对面（照着真手帐的摆法：底下垫纸和胶带，上面一个最大的主角，旁边跟一两个小的）。
   g：第几堆、这堆占多大 [n, 宽, 高]，同一堆的挤在一块空地里（见 seat），x、y 在这块空地里算；b：拆出来时的宽（最长的那边是 110） */
// # 花纹纸（跟主题色）、% 素纸、@ 胶带；纸的大小说的是最长那边
const BEDS = [
  [['#', 40, 52, 100, -4], ['@', 42, 5, 52, 5]],
  [['paper15', 50, 50, 112, 0], ['paper16', 86, 14, 44, 14]],
  [['%', 56, 38, 90, 5], ['#', 32, 68, 80, -6]],
  [['#', 54, 52, 92, 4], ['paper3', 18, 30, 54, -8]],
  [['%', 44, 50, 108, -3], ['@', 84, 12, 54, 12], ['@', 18, 92, 58, -4]],
  [['#', 34, 36, 84, -5], ['#', 60, 66, 82, 4], ['@', 30, 2, 48, -7]],
];
const BITS = [[[95, 64, 15], [87, 80, 9], [97, 92, 7]], [[6, 90, 14], [19, 99, 8]], [[93, 8, 15], [99, 24, 8]], [[5, 8, 13], [4, 24, 7], [17, 2, 8]]];   // 撒在边上的小碎片：几个挨着，一个大的带小的
const SEATS = { 1: [[54, 54, 76, -3]], 2: [[44, 42, 72, -5], [78, 78, 50, 8]], 3: [[46, 36, 66, -4], [78, 74, 48, 8], [24, 80, 44, -10]] };   // 一堆里有几个，各放哪：横竖百分比、占这堆的百分之几、歪几度
function heaps(x, cuts, r) {
  if (!cuts.length) return [];
  let k = r >>> 4 || 1; const next = n => { k = Math.imul(k ^ k >>> 15, 0x2c1b3c6d) + 0x297a2d39 >>> 0; return (k >>> 5) % n; };
  const says = [...x.text.matchAll(/[^。！？!?…\n]+/g)].filter(s => s[0].trim().length > 3), L = x.text.length;
  const n = Math.min(cuts.length, Math.max(Math.ceil(cuts.length / 3), Math.min(4, says.length, Math.ceil(L / 70)))), side = next(2), bed = next(BEDS.length), out = [];
  let last = -1;
  for (let i = 0; i < n; i++) {
    const mine = cuts.filter((_, j) => j % n === i), want = L * (i + .08) / n, W = mine.length > 1 ? 168 : i ? 132 : 152, H = mine.length > 1 ? 172 : W, f = (side + i) % 2;
    const s = says.filter(s => s.index > last).sort((a, b) => Math.abs(a.index - want) - Math.abs(b.index - want))[0]; if (s) last = s.index;
    const at = { a: 'e', g: [i + 1, W, H], f, s: 1, d: 2, ...(s ? { q: s[0].replace(/^[”」』’）\s]+/, '').slice(0, 12) } : {}) }, tape = next(8);
    const put = (k, [px, py, w, a = 0], o) => out.push({ k, x: f ? px : 100 - px, y: H * py / 100 | 0, w: W * w / 100 / Math.max(1, NOTE_H[+k.slice(4)] && k.startsWith('note') ? NOTE_H[+k.slice(4)] : 1) | 0, r: f ? a : -a, ...o, ...at });
    BEDS[(bed + i) % BEDS.length].forEach(([p, ...to], j) => put(p === '@' ? 'tape' + (tape + j * 3) % 8 : p === '#' ? 'note' + PRINTS[(tape + i * 3 + j) % PRINTS.length] : p === '%' ? 'note' + PLAINS[(tape + i) % 4] : p, to, { z: 0, ...(p === '#' || /^paper(3|16)$/.test(p) ? { t: 1 } : p === '@' ? { t: j % 2 } : {}) }));
    const free = BITS.filter((_, j) => (j || mine.length < 2) && (j !== 2 || BEDS[(bed + i) % BEDS.length][1]?.[0] !== 'paper16'));   // 别掉在右下那张小的、蝴蝶结上
    free[(tape + i) % free.length].forEach((to, j) => { const b = next(16); put('bit' + b, [...to, next(50) - 25], { z: 5, ...([3, 9, 15].includes(b) ? {} : { t: j ? 0 : 1 }) }); });
    mine.forEach((c, j) => { const [px, py, w, a] = SEATS[mine.length][j], b = c.b || c.w; out.push({ k: 'cut', src: c.src, b, x: f ? px : 100 - px, y: H * py / 100 | 0, w: W * w / 100 * Math.min(1, b / 110) | 0, r: (f ? a : -a) + next(5) - 2, z: 1 + j, ...at }); });
  }
  return out;
}
// 自动贴的（d 是 2，没动过；1 是还不会贴到字旁边的那版）换一批，自己贴的、动过的不碰。0.8.833 以前自动贴的没有记号，按那时固定的几个位置认
// 0.8.842 以前拆出来的都堆在正文下面：没动过的也重新排
const pile = o => o.k === 'cut' && o.d == null && o.a === 'e' && o.s === 1 && [20, 50, 80].includes(o.x) && o.y % 100 === 10 && o.y > 200;
const auto = o => o.d || pile(o) || (o.d == null && o.s === 1 && [[50, 8], [76, 70], [16, 40], [36, 100]].some(([a, b]) => o.x === a && o.y === b));
const topTape = o => !o.g && auto(o) && o.y === 8;
const redeco = (x, st, r, tape = true) => { const mine = st.filter(o => !auto(o)).map(o => o.g && !String(o.g[0]).startsWith('m') ? { ...o, g: ['m' + o.g[0], o.g[1], o.g[2]] } : o),   // m：动过的自己占一块，不混进新排的那几堆
  bird = o => o.k.startsWith('tit-'), cuts = st.filter(o => o.k === 'cut' && auto(o)).map(o => ({ src: o.src, w: o.b || Math.round(o.w / .85) }));
  return [...(cuts.length ? [...(tape ? deco(x, r).slice(0, 1) : []), ...heaps(x, cuts, r)] : deco(x, r).filter(o => !bird(o) || !mine.some(bird))), ...mine]; };
// 旧日记换一次：以前删过的不长回来，剩几张换几张
const modern = (x, r) => { if (x.st.some(pile)) return redeco(x, x.st, r, x.st.some(topTape)); const old = x.st.filter(auto), [tape, ...rest] = deco(x, r), t = old.some(topTape); return [...(t ? [tape] : []), ...rest.slice(0, old.length - t), ...x.st.filter(o => !auto(o))]; };
const paint = el => { const o = el._o; el.classList.toggle('is-under', !!o.u); el.style.cssText = `left:${o.x}%;top:${o.y}px;width:${o.w}px;transform:translate(-50%,-50%) rotate(${o.r}deg) scale(${o.s});z-index:${2 + (o.z || 0)}`; };
// 一张贴纸的正中在整页的哪里
const onPage = (leaf, s) => { const L = leaf.getBoundingClientRect(), b = s.getBoundingClientRect(), f = leaf.offsetWidth / L.width; return { x: Math.min(100, Math.max(0, ((b.left + b.right) / 2 - L.left) * f / leaf.clientWidth * 100)), y: ((b.top + b.bottom) / 2 - L.top) * f + leaf.scrollTop }; };
// 贴纸的图。c：自己挑的颜色（#xxxxxx，或者跟着主题色的 var(--p2) 这种）；没挑过就看 t（自动贴的用主题色的哪一档），都没有是原色。
// 有花纹、有深浅的只换色相（--b 调到挑的那个颜色的明暗），蕾丝、胶带、雪花本来是白的，叠一层颜色
const light = c => { if (c[0] !== '#') return { 'var(--p1)': 1.25, 'var(--p2)': 1.12 }[c] || 1; const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.min(1.3, Math.max(.45, (r * .299 + g * .587 + b * .114) / 180)).toFixed(2); };
const hueOf = c => `--c:${c};--b:${light(c)}`;
function art(o) {
  const src = o.src || BASE + o.k + '.webp', c = o.c || (o.t != null && `var(--c${o.t})`);
  return c ? tint(src, /^(wl|tape|snow)/.test(o.k) ? '' : '.is-hue', 0, o.c ? hueOf(c) : `--c:${c}`) : h('img', { src, alt: '' });
}
function stick(o, done, tap) {
  const el = h('div.as-dy-st' + (o.k === 'photo' ? '.is-photo' : ''), ...(o.k === 'photo'
    ? [tint(BASE + 'stamp' + hash(o.src.slice(-60)) % 4 + '.webp', '', 0), h('img.as-dy-st__pic', { src: o.src, alt: '照片' })]
    : [art(o)]));
  el._o = o; paint(el);
  const pts = new Map(); let g = null, moved = false;
  const pt = () => [...pts.values()], mid = p => ({ x: (p[0].x + (p[1] || p[0]).x) / 2, y: (p[0].y + (p[1] || p[0]).y) / 2 });
  const span = p => p[1] ? Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) : 1, ang = p => p[1] ? Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) * 180 / Math.PI : 0;
  const begin = () => { const p = pt(); g = { o: { ...o }, c: mid(p), d: span(p), a: ang(p), W: (el._ghost || el).offsetParent.clientWidth }; };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pt(), c = mid(p);
    if (!moved && p.length < 2 && Math.hypot(c.x - g.c.x, c.y - g.c.y) < 5) return;
    moved = true; o.d = 0;
    // 在字旁边的：拖的是一个替身，不然会被那一段的框裁掉、挡住；松手才真的挪出来，字也才合回去
    if (el.closest('.as-dy-nook') && !el._ghost) { const leaf = el.closest('.as-dy-leaf'); Object.assign(g.o, onPage(leaf, el)); g.W = leaf.clientWidth; el._ghost = el.cloneNode(true); el._ghost._o = o; leaf.append(el._ghost); el.style.opacity = 0; }
    o.x = Math.min(100, Math.max(0, g.o.x + (c.x - g.c.x) / g.W * 100)); o.y = g.o.y + c.y - g.c.y;   // 横着不出这一页
    if (p.length > 1) { o.s = Math.min(3, Math.max(.3, g.o.s * span(p) / g.d)); o.r = g.o.r + ang(p) - g.a; }
    paint(el._ghost || el);
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { begin(); return; } if (moved) done(el); else tap(el); moved = false; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  const later = debounce(() => done(el), 400);
  el.addEventListener('wheel', e => { e.preventDefault(); o.d = 0; if (e.shiftKey) o.r += e.deltaY > 0 ? 6 : -6; else o.s = Math.min(3, Math.max(.3, o.s * (e.deltaY > 0 ? .92 : 1.08))); paint(el); later(); }, { passive: false });
  return el;
}

/* ---------- 窗边书桌：点相框挑只看谁写的，点笔换字迹，点手帐推近、翻开 ---------- */
// 最多等 1.5 秒，先用名字顶着；后来才加载好的交给 late 换上
const loadPic = (url, late) => new Promise(res => { if (!url) { res(null); return; } let over = false; const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => (over ? late(i) : res(i)); i.onerror = () => res(null); i.src = url; setTimeout(() => { over = true; res(null); }, 1500); });
/** 相框里是谁：只看谁写的就是谁；看全部时没有人，放蓝天那张（desk.js 的 picT） */
const inFrame = () => state.diary.only ? Dy.author(state.diary.only) : null;
async function lookOf(a, late) {
  const img = a && await loadPic(a.pic, late);
  return { cover: '#e6d3b3', deco: ['#c6b8ea', '#f3a184', '#ffd98a', '#a9d6d2'], img: img && await createImageBitmap(img).catch(() => null), name: a ? a.name : '', col: colorFor(a ? a.name : '') };
}
/** 花店里插好、摆到手帐桌上的那瓶（一张图的地址），没有是空的 */
let vase = '';
const vasePic = async () => vase && await createImageBitmap(await (await fetch(vase)).blob()).catch(() => null);
/** 3D 没搭好时垫着的那两张图（白天、夜里）也换成这瓶：拿空窗台盖掉原来的盆栽，再画上去。位置照 desk.js 里 setVase 摆出来的量的 */
let still = { of: '', urls: [] };
async function stills() {
  if (still.of === vase) return still.urls;
  const im = await vasePic(), k = Math.min(4.4 / im.height, 3.2 / im.width), w = im.width * k * 100, H = im.height * k * 92, of = vase;
  const urls = await Promise.all(['', '-night'].map(async n => {
    const [bg, sill] = await Promise.all(['window', 'sill'].map(async f => { const i = new Image(); i.src = BASE + f + n + '.webp'; await i.decode(); return i; }));
    const v = h('canvas', { width: im.width, height: im.height }), y = v.getContext('2d'); y.drawImage(im, 0, 0); if (n) { y.globalCompositeOperation = 'multiply'; y.fillStyle = '#dca98c'; y.fillRect(0, 0, v.width, v.height); y.globalCompositeOperation = 'destination-in'; y.drawImage(im, 0, 0); }
    const c = h('canvas', { width: bg.width, height: bg.height }), x = c.getContext('2d'); x.drawImage(bg, 0, 0); x.drawImage(sill, 262, 650); x.drawImage(v, 400 - w / 2, 950 - H, w, H);
    return URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/webp', .9)));
  }));
  still.urls.forEach(u => URL.revokeObjectURL(u)); still = { of, urls }; return urls;
}
/** 花店里插好的那瓶摆过来；不给就换回原来的。state 里记一笔有没有，日记一打开就知道垫哪张图 */
export async function setDeskVase(src) {
  await (src ? kvSet('fl-desk', src) : kvDel('fl-desk')); vase = src || ''; state.apps.street.desk = !!src; commit('street');
  if (src) await stills().catch(() => {});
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
    ...Object.fromEntries(['setBook', 'setNight', 'setVase', 'wag'].map(f => [f, (...a) => send(f, ...a)])),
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
  const wr = navBtn('edit', '写一篇', () => writeSheet()); wr.classList.add('as-dy-write'); wr._idle = [...wr.childNodes]; if (job) wr.replaceChildren(h('span.as-spin'));
  const p = page({ app: 'diary', id: 'diary-window', title: '日记', large: true, cls: 'as-dy-win', right: [wr, navBtn('gear', '设置', setSheet)] }), el = p.el;
  p.body.remove(); readyHands();
  // 摆了自己的花：垫着的图要等画好才放，先空着，不先露一下原来的盆栽
  const own = state.apps.street?.desk, under = u => el.querySelectorAll(':scope > img').forEach((i, n) => { i.hidden = false; i.src = u[n]; }), plain = [BASE + 'window.webp', BASE + 'window-night.webp'];
  el.prepend(h('img', { alt: '', hidden: true }), h('img.is-night', { alt: '', hidden: true })); if (!own) under(plain); else if (still.urls.length && still.of === vase) under(still.urls);
  let it = null, canvas = null, desk = null, left = false, going = false, asking = false;
  const sign = a => a ? a.key + a.name + a.pic.slice(-48) : '';
  async function show(fast) { const a = inFrame(), k = sign(a); if (!it || k === it.cur) return; it.cur = k; const l = await lookOf(a, i => late(k, a, i)); if (it.cur === k) desk.setBook(l, fast); }
  const late = (k, a, img) => setTimeout(async () => { const x = await table3d?.catch(() => {}); const pic = await createImageBitmap(img).catch(() => null); if (pic && x && x.cur === k) x.desk.setBook({ ...await lookOf(a, () => {}), img: pic }, true); }, 1200);   // 等翻书那一下翻完再换照片
  const choose = k => { state.diary.only = k; commit('diary'); };
  const mode = new MutationObserver(() => desk && desk.setNight(isNight()));
  mode.observe(shell.phone, { attributeFilter: ['data-mode'] });
  const off = subscribe(w => { if (w === 'diary' && nav.top()?.el === el) show(); });
  clearTimeout(bin);
  function start(x) {
    it = x; ({ canvas, desk } = x); canvas.onclick = tap; p.nav.before(canvas);
    desk.setNight(isNight(), true);
    desk.play(el, () => shell.visible && !document.hidden && nav.top()?.el === el && !el.closest('.is-locked') && !el.classList.contains('is-zooming'));
    if (!state.diary.framed) setTimeout(() => desk.wag(), 900);   // 还没点过相框的，晃一下提醒能点
  }
  (async () => {
    await null;   // 等外面把这个 App 单独设的日 / 夜换好，再看现在是哪个
    if (table3d?.ready?.lost) { table3d.ready.desk.stop(); table3d = null; }   // 留着的时候被手机收走了：重新搭
    vase = await kvGet('fl-desk').catch(() => '') || '';
    if (own) { if (vase) stills().then(under).catch(e => { under(plain); log('warn', '日记', '垫着的图没换上花：' + e.message, e); }); else under(plain); }
    const same = async x => { if (x.vase !== vase) { const im = await vasePic(); x.vase = vase; x.desk.setVase(im); } };
    if (table3d?.ready) { const x = table3d.ready; await same(x); if (left) return; start(x); await Dy.load(); if (!left) show(true); return; }
    // 第一次要搭，这之前先放同一个画面的图
    await Dy.load(); if (left) return;
    let t = table3d;
    if (!t) { const a = inFrame(), look = await lookOf(a, i => late(sign(a), a, i)); look.vase = await vasePic(); if (left) return; const v = vase; t = build(el, look); t.then(x => { x.cur = sign(a); x.vase = v; t.ready = x; if (left) bin = setTimeout(drop, KEEP); }, () => {}); }
    const x = await t; await same(x); if (left) return;
    start(x); show(true);
  })().catch(e => { if (!left) log('warn', '日记', '书桌动不起来，先放一张图：' + e.message, e); });
  // 3D 开不起来：垫着的那张图也能点，位置按图里的来（图是铺满的，左右可能裁掉一点）
  const flat = (x, y) => { const W = el.clientWidth, H = el.clientHeight, k = Math.max(W / 1014, H / 1688), u = (x - W / 2) / k + 507, v = (y - H / 2) / k + 844; return v > 1020 && v < 1230 && u > 420 && u < 620 ? 'frame' : v > 1260 && v < 1500 && u > 110 && u < 260 ? 'pen' : v > 1260 ? 'book' : ''; };
  async function tap(e) {
    if (going || asking) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) * el.clientWidth / r.width, y = (e.clientY - r.top) * el.clientHeight / r.height;
    let hit; if (desk) { asking = true; hit = await desk.tap(x, y); asking = false; } else { await Dy.load(); hit = flat(x, y); }
    if (left) return;
    if (hit === 'frame') { if (!state.diary.framed) { state.diary.framed = true; commit('diary'); } photos(el, x, y, choose); }
    if (hit === 'pen') { asking = true; setTimeout(() => { asking = false; if (!left) handSheet(); }, 380); }   // 看得到笔滚一下
    if (hit === 'book') enter();
  }
  const enter = x => {
    let done = false;
    const go = () => { if (done || left || nav.top()?.el !== el) return; done = true; if (shell.phone.querySelector('.as-sheet')) { going = false; desk?.zoomOut(); return; } jump = x || null; nav.push(journal()); };   // 推近的时候打开了别的弹窗：不翻了
    if (desk && shell.visible && !document.hidden) { going = true; desk.zoomIn(go); setTimeout(() => going && go(), 2000); } else go();
  };
  // 写好了：人还停在书桌上（没在弄别的弹窗）就自己翻开到那篇
  el._read = x => { if (left || going || asking || shell.phone.querySelector('.as-sheet')) return; el.querySelector('.as-dy-photos')?.remove(); enter(x); };
  el.querySelectorAll(':scope > img').forEach(i => { i.onclick = tap; });
  el._onShow = () => { going = false; if (!desk) return; desk.zoomOut(); show(true); };
  el._onLeave = () => { left = true; mode.disconnect(); off(); if (desk && canvas.parentNode === el) desk.pause(); if (table3d?.ready) bin = setTimeout(drop, KEEP); };
  return el;
}
/* 照片摊在桌上：第一张是全部，后面一人一张，点了就只看 TA 写的 */
function photos(el, x, y, choose) {
  const list = Dy.authors(), on = state.diary.only;
  if (!list.length) { toast('还没有人写过'); return; }
  const born = Date.now(), early = () => Date.now() - born < 350;   // 双击相框时，第二下不算
  const shut = k => { box.classList.remove('is-out'); setTimeout(() => box.remove(), 260); if (k != null && k !== on) choose(k); };
  const card = (i, inner, a) => h('button.as-dy-ph' + (a.key === on ? '.is-on' : ''), { style: `--r:${(i * 37) % 11 - 5}deg;--d:${Math.min(i, 9) * 22}ms`, 'aria-label': a.name, onclick: e => { e.stopPropagation(); if (!early()) shut(a.key); } },
    h('span.as-dy-ph__pic', inner), h('span.as-dy-ph__name', a.name), a.fresh ? h('em', { 'aria-label': '有新的' }) : null);
  const box = h('div.as-dy-photos', { style: `--x:${x}px`, dataset: { noSwipe: '' }, onclick: () => early() || shut() }, h('div.as-dy-photos__in',
    card(0, h('img', { src: BASE + 'frame-sky.webp', alt: '' }), { key: '', name: '全部' }), list.map((a, i) => card(i + 1, face(a), a))));
  el.append(box); box.offsetWidth; box.classList.add('is-out');
}
const face = a => a.pic ? h('img', { src: a.pic, alt: '' }) : h('i', { style: `background:${colorFor(a.name)}` }, [...a.name].at(-1));

/* 字迹：每个人一种，点一个人换 TA 的 */
async function handSheet() {
  await Dy.load();
  const list = Dy.authors();
  if (!list.length) { toast('还没有人写过'); return; }
  const say = (el, k) => { el.textContent = fontOf(k)[0]; useFont(el, k); return el; };
  sheet({ title: '字迹', content: group('', list.map(a => {
    const val = say(h('span.as-dy-hand'), handOf(a.key));
    return item({ title: a.name, value: val, chevron: true, onClick: () => {
      const now = handOf(a.key), s = sheet({ title: `${a.name}的字迹`, content: group('', [...FONTS.map(f => f[0]), ...hanFonts().map(f => 'u:' + f.id)].map(k => item({
        title: say(h('span.as-dy-hand'), k), right: k === now ? icon('check', 18, 2.2) : null, onClick: () => { state.diary.hands[a.key] = k; say(val, k); s.close(); commit('hands');
          const t = setTimeout(() => toast('字体在下载…', true), 300); Promise.race([readyHands([a]).then(() => '换好了'), new Promise(res => setTimeout(res, 15000, '网有点慢，下好会自己换上'))]).then(m => { clearTimeout(t); toast(m); }); } }))) });
    } });
  })) });
}

/** 日记的设置：纸、什么时候写、能不能挑中我、字迹 */
function setSheet() {
  const D = state.diary, x = { mode: D.mode, n: D.n, paper: D.paper, me: D.me };
  const every = field('每几楼写一篇', wheelField(Array.from({ length: 50 }, (_, i) => [i + 1, `${i + 1} 楼`]), x.n, v => { x.n = v; }, '每几楼写一篇'));
  every.hidden = x.mode === 'hand';
  const s = sheet({ title: '日记', content: [
    h('div.as-field', h('span.as-field__label', '什么时候写'), segmented(MODES, x.mode, v => { x.mode = v; every.hidden = v === 'hand'; })), every,
    h('div.as-field', h('span.as-field__label', '纸'), segmented(PAPERS, x.paper, v => { x.paper = v; })),
    group('', [toggleItem({ title: '可以挑中我来写' }, x.me, v => { x.me = v; }), item({ title: '字迹', chevron: true, onClick: handSheet })]),
    h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('保存', 'primary', () => { Object.assign(D, x); commit('hands'); commit('inject'); s.close(); })),
  ] });
}

/* ---------- 手帐：桌上那本推近了，纸直接浮上来，停在最新一篇；往左拖翻下一页，往右拖翻回去 ---------- */
function journal() {
  const p = page({ app: 'diary', id: 'diary-book', title: '日记', large: true, cls: 'as-dy-book', right: navBtn('list', '目录', () => tocSheet()) });
  // 在页上横着拖是翻页，不是返回（no-swipe）
  const pages = h('div.as-dy-pages', { dataset: { noSwipe: '' } }), els = new Map(), shs = new Map();
  const sheetOf = el => h('div.as-dy-sheet', el);
  const blank = sheetOf(h('article.as-dy-leaf.is-blank', h('p', '还没写过'), btn('写一篇', 'secondary', () => writeSheet())));
  // 换纸、换字迹只改这两样，不重画
  const dress = () => { const b = state.diary.paper; blank.firstChild.className = 'as-dy-leaf is-blank is-' + (b === 'random' ? 'lined' : b); els.forEach((el, x) => { wear(el, x); useFont(el, handOf(Dy.keyOf(x))); }); };
  const curl = peel(pages); p.body.append(pages, curl.el);
  let shown = [], read = false;
  let toc = null;   // 目录开着时：日记变了跟着更新
  let seen = -1, idx = 0, stay = false;   // stay：在目录里换了只看谁，别跳去没看过的那篇
  // 只看得见第 idx 页；前后各一页先备好（看不见），别的不画
  const layout = () => { [...pages.children].forEach((s, i) => { s.hidden = Math.abs(i - idx) > 1; s.classList.toggle('is-off', i !== idx); });
    curl.warm([idx, idx + 1, idx - 1].map(leafAt).filter(Boolean));
    if (shown[idx]?.fresh) { delete shown[idx].fresh; read = true; } };
  const leafAt = i => pages.children[i]?.firstChild;
  async function draw() {
    await Dy.load(); const v = Dy.ver + state.diary.only; if (v === seen) return;
    finish?.(); if (drag?.s) curl.off(); drag = null;   // 正翻着的时候来了变化：先放平
    const first = seen === -1, held = stay, atEnd = idx >= pages.children.length - 1; seen = v; stay = false;
    if (state.diary.only && !Dy.list(state.diary.only).length) state.diary.only = '';   // TA 写的都删了
    p.setTitle(state.diary.only ? Dy.author(state.diary.only).name + '写的' : '日记');
    const was = shown, now = shown[idx], list = shown = Dy.list(state.diary.only), nw = held ? -1 : list.findIndex(x => x.fresh && !was.includes(x) && (atEnd || x.src === 'hand')), want = list.length ? list.map(x => shs.get(x) || shs.set(x, sheetOf(els.set(x, leaf(x)).get(x))).get(x)) : [blank];
    list.forEach(x => { const el = els.get(x), ph = mainOf(x); if (el._own !== ownOf(x)) redo(x); else if (ph._k !== key(x)) fill(x, ph); });   // 配好图、在配图：只换拍立得里面
    [...pages.children].forEach(el => { if (!want.includes(el)) el.remove(); });
    want.forEach((el, i) => { if (pages.children[i] !== el) pages.insertBefore(el, pages.children[i] || null); });
    if (first) { idx = jump ? list.indexOf(jump) : -1; jump = null; if (idx < 0) idx = list.findLastIndex(x => x.fresh); if (idx < 0) idx = want.length - 1; layout(); }
    else if (nw >= 0 && list.includes(now)) { idx = list.indexOf(now); layout(); flip(nw); }
    else { idx = nw >= 0 ? nw : list.includes(now) ? list.indexOf(now) : held ? Math.max(0, list.findLastIndex(x => x.at + x.hm <= now.at + now.hm)) : Math.min(idx, want.length - 1); layout(); }   // 手动写好了一篇、正看着最后一页时来了新的：翻过去；不然停在原来那篇（目录里换了人、原来那篇不在了：停在日子最近的那篇）
  }
  // 拖着翻页：横着拖才翻（竖着拖是滚这一页的字）；过了一小半、或者甩得快就翻过去，不然落回来。
  // 往后翻是掀起眼前这页，往前翻是把上一页盖回来：都是上面那张在动，t 从 0（平放）到 1（翻过去了）
  let drag = null, dragged = 0, finish = null;   // finish：正在自己翻的，马上翻完
  const lift = (n, bottom) => { pages.children[n].hidden = false; pages.children[n].querySelectorAll('img').forEach(i => i.decode().catch(() => {})); curl.open(leafAt(Math.min(idx, n)), leafAt(Math.max(idx, n)), bottom); };
  const land = (t, to, y, n) => {
    let t0 = performance.now(), raf = 0; const ms = curl.dead() ? 0 : 200 + 340 * Math.abs(to - t);
    finish = () => { cancelAnimationFrame(raf); finish = null; curl.at(to, 0); curl.off(); idx = n; layout(); };
    const step = now => {
      raf = requestAnimationFrame(step); if (!curl.ready()) { t0 = now; return; }
      const k = Math.min(1, Math.max(0, now - t0) / (ms || 1)), e = 1 - (1 - k) ** 3;
      if (k === 1 || curl.dead()) finish(); else curl.at(t + (to - t) * e, y * (1 - e));
    };
    raf = requestAnimationFrame(step);
  };
  function flip(n) { if (n === idx) return; const back = n < idx; lift(n, true); curl.at(back ? 1 : 0, 0); land(back ? 1 : 0, back ? 0 : 1, 0, n); }
  pages.addEventListener('pointerdown', e => { finish?.(); if (!drag && !e.target.closest('button, .as-dy-st, .as-dy-photo')) drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  pages.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.s) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 12) return;
      const n = idx + (dx > 0 ? -1 : 1); if (!pages.children[n]) { drag = null; return; }
      const r = pages.getBoundingClientRect(); drag.k = pages.clientWidth / r.width; drag.back = dx > 0; drag.n = n; drag.x += Math.sign(dx) * 12;
      pages.setPointerCapture(e.pointerId); lift(n, drag.y > r.top + r.height * .35); drag.s = true; drag.last = [e.clientX, e.timeStamp];
    }
    const go = (e.clientX - drag.x) * drag.k / pages.clientWidth;
    drag.t = Math.max(0, Math.min(1, drag.back ? 1 - go : -go)); drag.dy = dy * drag.k;
    drag.v = (e.clientX - drag.last[0]) / Math.max(1, e.timeStamp - drag.last[1]); if (e.timeStamp - drag.last[1] > 40) drag.last = [e.clientX, e.timeStamp];
    curl.at(drag.t, drag.dy);
  });
  const up = e => {
    if (e.pointerId !== drag?.id) return;
    if (drag.s) {
      const { back, t, v } = drag, done = back ? v > .35 || (t < .75 && v > -.35) : v < -.35 || (t > .25 && v < .35);
      dragged = Date.now(); land(t, done === back ? 0 : 1, drag.dy, done ? drag.n : idx);
    }
    drag = null;
  };
  pages.addEventListener('pointerup', up); pages.addEventListener('pointercancel', up);
  pages.addEventListener('click', e => { if (Date.now() - dragged < 300) e.stopPropagation(); }, true);   // 刚翻完页别当成点了按钮
  /* 目录：上面挑只看谁写的（和书桌上的相框是同一个设置），下面一行一篇，点了直接翻过去 */
  function tocSheet() {
    const total = Dy.list().length; if (!total) { toast('还没有人写过'); return; }
    const whos = h('div.as-dy-toc__whos', { dataset: { noSwipe: '' } }), box = h('div.as-dy-toc__list'); let name, had, was;
    const rows = () => {
      const only = state.diary.only, now = shown[idx]; let ym = '', here;
      box.replaceChildren(...Dy.list(only).flatMap(x => {
        const [y, m, d] = x.at.split('-').map(Number), wx = wxOf(x), k = `${y}年${m}月`, cap = k === ym ? null : h('div.as-dy-toc__month', ym = k);
        const row = h('button.as-dy-toc__row' + (x === now ? '.is-on' : ''), { onclick: () => { s.close(); const n = shown.indexOf(x); if (n >= 0 && !drag) { finish?.(); flip(n); } } },
          h('span.as-dy-toc__day', h('b', String(d)), h('small', '周' + WEEK[new Date(y, m - 1, d).getDay()])),
          h('span.as-dy-toc__main', h('span', x.title || flat(x.text)), h('small', only ? x.hm : `${name.get(Dy.keyOf(x))} · ${x.hm}`)),
          x.fresh ? h('em', { 'aria-label': '没看过' }) : null, wx ? h('img', { src: BASE + 'weather-' + wx + '.webp', alt: x.weather, loading: 'lazy' }) : null);
        if (x === now) here = row; return cap ? [cap, row] : [row];
      }));
      if (only !== was) box.scrollTop = here ? here.offsetTop - box.clientHeight / 2 + here.offsetHeight / 2 : 0;
      was = only;
    };
    const chip = (a, inner) => h('button.as-dy-toc__who', { dataset: { key: a.key }, onclick: () => { if (a.key !== state.diary.only) { state.diary.only = a.key; stay = true; commit('diary'); } } }, h('span', inner), h('small', a.name));
    toc = () => {
      const who = Dy.authors(), sig = who.map(a => a.key).join('|');
      if (sig !== had) { had = sig; name = new Map(who.map(a => [a.key, a.name])); whos.hidden = who.length < 2; whos.replaceChildren(chip({ key: '', name: '全部' }, icon('users', 22)), ...who.map(a => chip(a, face(a)))); }
      [...whos.children].forEach(b => b.classList.toggle('is-on', b.dataset.key === state.diary.only)); rows();
    };
    const s = sheet({ title: '目录', cls: 'as-dy-toc', content: [whos, box], onClose: () => { toc = null; } });
    s.el.style.setProperty('--n', total); toc();
  }
  // 一篇：改了就把这一页换掉
  let stk = null;   // 点开的贴纸面板：这一页要重画时先关掉，不然它管的是旧的那张
  const redo = x => { stk?.close(); const nw = leaf(x); els.set(x, nw); Promise.all([...nw.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => { if (els.get(x) === nw) { const old = shs.get(x).firstChild, top = old?.scrollTop; shs.get(x).replaceChildren(nw); if (old?.className === nw.className) nw.scrollTop = top; layout(); } }); };   // 图解码好了再换上去，不闪
  function leaf(x) {
    const r = hash(x.id), st = !x.st ? defaults(x, r) : x.st.some(o => auto(o) && o.d !== 2) ? x.st = modern(x, r) : x.st; if (x.lay == null && x.mix) settle(x, st, r >>> 3);
    const lay = x.lay ?? r % 3, wx = wxOf(x), d = new Date(x.at.replace(/-/g, '/'));
    const ph = h('div.as-dy-photo' + (lay === 1 ? '.is-stamp' : lay > 2 ? '.is-print' : ''), { style: `--r:${r % 9 - 4}deg`, onclick: () => picMenu(x) }, photo(x),
      lay > 2 ? null : lay === 1 ? tint(BASE + 'stamp' + (r >>> 3) % 4 + '.webp', '.as-dy-photo__frame', 0) : h('img.as-dy-photo__frame', { src: BASE + 'paper1.webp', alt: '' }));
    ph._k = key(x);
    const a = Dy.author(Dy.keyOf(x)), zone = h('div.as-dy-zone'), wk = '周' + (WEEK[d.getDay()] || ''), wxImg = wx && BASE + 'weather-' + wx + '.webp', more = h('button.as-dy-leaf__more', { 'aria-label': '更多', onclick: () => leafMenu(x) }, icon('more', 18, 3.2));
    const head = h('header.as-dy-leaf__head', h('span.as-dy-leaf__face', face(a)), h('div.as-dy-leaf__who', h('b', a.name), h('span', `${ymd(x.at)} ${wk} ${x.hm}`)), wx ? h('img.as-dy-leaf__wx', { src: wxImg, alt: x.weather }) : null);
    const lace = tint(BASE + LACES[(r >>> 10) % LACES.length] + '.webp', '.as-dy-lace', 1);
    const el = h('article.as-dy-leaf.is-l' + lay, lay > 2
      ? compose(x, { name: a.name, y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), wk, wx: wxImg, head, lace, ph, st, img: (k, cls) => tint(BASE + k + '.webp', '.is-hue' + cls, 1), stamp: tint(BASE + 'stamp0.webp', '', 0) })
      : [head, lace, ph, h('div.as-dy-leaf__text', lay === 2 ? tint(BASE + LIGHT[(r >>> 6) % LIGHT.length] + '.webp', '.as-dy-tape', 2) : null, x.text)], zone);
    if (el.contains(head)) head.append(more); else { more.classList.add('is-alone'); el.append(more); }
    setTone(el, Dy.themeOf(x)); wear(el, x); useFont(el, handOf(a.key));
    const own = el._own = ownOf(x);
    // 自己放的照片：和生成的配图分开放，夹在正文中间那段后面（前三种版式正文是一整块，放在正文后面）
    if (own) { const fig = h('div.as-dy-photo.is-print.is-own', { style: `--r:${r % 7 - 3}deg`, onclick: () => ownMenu(x) }, h('img.as-dy-photo__img', { src: own, alt: '照片' }));
      const ps = [...el.querySelectorAll('p')].filter(p => !p.closest('.as-dy-photo, [hidden]')), at = ps[lay === 3 ? ps.length - 1 : ps.length - 1 >> 1];
      if (lay === 8) el.querySelector('.as-dy-film').append(fig); else if (at) (at.closest('.as-dy-bit') || at).after(fig); else if (lay === 5) el.querySelector('.as-dy-hl').after(fig); else zone.before(fig); }
    el._st = st;
    const nooks = {}; st.forEach(o => lay === 8 && o.k === 'photo' || ((o.g ? nooks[o.g[0]] ||= seat(el, o) || heapIn(zone, o) : seat(el, o)) || (o.a === 'e' ? zone : el)).append(stickOf(x, el, o)));
    return el;
  }
  // 在那句话前面留一块空地给贴纸，字绕着走；那句话找不到（改过字、收起来了）就回 undefined，摆到正文下面
  const nookOf = (o, w, hh) => h('span.as-dy-nook' + (o.f ? '.is-left' : '') + (o.g ? '.is-heap' : ''), { style: `width:${w}px;height:${Math.ceil((hh + 8) / 30) * 30 - 8}px` });   // 高凑成整行，信纸的横线才对得上
  const heapIn = (zone, o) => { const nook = nookOf(o, o.g[1], o.g[2]); zone.append(nook); return nook; };
  function seat(el, o) {
    if (!o.q) return;
    for (const p of [...el.querySelectorAll('.as-dy-leaf__text, p'), ...el.querySelectorAll('.as-dy-hl')]) {
      if (p.closest('[hidden], .as-dy-photo')) continue;
      for (const n of p.childNodes) {
        if (n.nodeType !== 3) continue;
        const i = [o.q, o.q.slice(1)].map(q => n.data.indexOf(q)).find(i => i >= 0); if (i == null) continue;   // 杂志的头一个字是单独放大的，少一个字也算
        const nook = o.g ? nookOf(o, o.g[1], o.g[2]) : nookOf(o, o.w, o.w * tall(o.k));
        const cap = i < 1 && n.previousElementSibling; cap ? cap.before(nook) : n.splitText(i).before(nook); p.classList.add('is-nook');
        if (o.g && p.closest('.as-dy-cols')) { const k = Math.min(1, 146 / o.g[1]); Object.assign(nook.style, { transform: `scale(${k})`, transformOrigin: '0 0', margin: `6px ${o.g[1] * (k - 1)}px ${6 + o.g[2] * (k - 1)}px 0` }); }   // 杂志两栏窄：整堆缩小
        return nook;
      }
    }
  }
  // 从字旁边拿走：换成按整页算的位置，字合回去
  const unseat = (el, o, s) => { const nook = s.closest('.as-dy-nook'); if (!nook || !s._ghost && !s.isConnected) return;   // 这一页刚被换掉：量不出位置，别动
    if (s._ghost) { s._ghost.remove(); s._ghost = null; } else Object.assign(o, onPage(el, s));
    o.a = 't'; delete o.q; delete o.f; delete o.g; el.append(s); nook.firstChild || nook.remove(); paint(s); };   // 一堆里还有别的就留着空地
  // 一堆里的：只在这一块里挪动、缩放就还留在这堆，拖远了才拿出来
  const near = (o, s) => { const nook = o.g && s.closest('.as-dy-nook'); if (!nook) return; if (!s._ghost) return true;
    const b = s._ghost.getBoundingClientRect(), N = nook.getBoundingClientRect(), px = ((b.left + b.right) / 2 - N.left) / N.width, py = ((b.top + b.bottom) / 2 - N.top) / N.height;
    if (px < -.1 || px > 1.1 || py < -.1 || py > 1.1) return;
    s._ghost.remove(); s._ghost = null; o.x = px * 100; o.y = py * nook.offsetHeight; paint(s); return true; };
  const over = st => Math.max(0, ...st.map(o => o.z || 0)) + 1;   // 贴纸分在两处（正文下面那块、整页），谁在上面按 z 比
  const keep = (x, el) => { x.st = el._st; Dy.save(); };
  const stickOf = (x, el, o) => stick(o, s => { near(o, s) || unseat(el, o, s); keep(x, el); }, async s => {
    const w = stk = sheet({ title: '贴纸', onClose: () => { stk = null; }, content: [o.k === 'photo' || o.k === 'cut' ? null : hues(x, el, s), h('div.as-prompt-bar.as-dy-stbar',
      btn('删除', 'danger', () => { w.close(); el._st.splice(el._st.indexOf(o), 1); const nook = s.closest('.as-dy-nook'); s.remove(); nook && !nook.firstChild && nook.remove(); keep(x, el); }),
      o.k === 'photo' ? btn('换一张', 'secondary', async () => { w.close(); const [src] = await pickPhotos(); if (!src) return; o.src = src; s.querySelector('.as-dy-st__pic').src = src; keep(x, el); }) : null,
      btn('下移一层', 'secondary', () => shift(x, el, s, -1)), btn('上移一层', 'secondary', () => shift(x, el, s, 1)))] });
    w.el.previousElementSibling.style.background = 'none';
  });
  // 一张贴纸换颜色：原色、跟着主题色的四档、几个常用的、自己调。只动这一张，不重画别的
  function hues(x, el, s) {
    const o = s._o, later = debounce(() => Dy.save(), 300); let wait = 0;
    const set = c => { x.st = el._st; o.d = 0; if (c) o.c = c; else { delete o.c; delete o.t; } const t = s.querySelector('.as-dy-tint');
      if (c && t) { wait = 0; t.style.cssText += ';' + hueOf(c); } else if (!c || !wait) { const me = wait = {}; const nw = art(o); (nw.querySelector('img') || nw).decode().catch(() => {}).then(() => { if (wait === me) { wait = 0; s.replaceChildren(art(o)); } }); } lit(); later(); };
    const dot = (c, name) => h('button' + (c ? '' : '.is-raw'), { 'aria-label': name, dataset: { c }, style: { background: c }, onclick: () => set(c) }, c ? null : '原');
    const mine = h('button.is-own', { 'aria-label': '自己调', onclick: () => { wheel.hidden = !wheel.hidden; if (wheel.hidden) return; if (!wheel.firstChild) wheel.append(colorWheel(o.c?.[0] === '#' ? o.c : Dy.themeOf(x), v => set(v.slice(0, 7))));
      el.scrollTop += Math.max(0, s.getBoundingClientRect().bottom + 16 - row.closest('.as-sheet').getBoundingClientRect().top); } });   // 别被面板挡住，边调边看
    const row = setTone(h('div.as-dy-hues', { dataset: { noSwipe: '' } }, dot('', '原色'), mine, [['var(--p1)', '浅'], ['var(--p2)', '中'], ['var(--p3)', '深'], ['var(--pop)', '点缀色']].map(a => dot(...a)),
      ['樱粉', '珊瑚', '枇杷黄', '嫩芽', '薄荷', '苔绿', '海雾', '晴空', '薰衣草', '奶杏'].map(n => dot(Dy.THEMES[n], n))), Dy.themeOf(x)), wheel = h('div', { hidden: true });
    const lit = () => [...row.children].forEach(b => b.classList.toggle('is-on', b === mine ? o.c?.[0] === '#' && !Object.values(Dy.THEMES).includes(o.c) : b.dataset.c === (o.c || (o.t != null ? '-' : ''))));
    lit(); return h('div', row, wheel);
  }
  // 上移 / 下移一层：只和压在一起的比，不然隔空换了位置看不出来。正文的字也算一层（u：在字下面）
  function shift(x, el, s, by) {
    const o = s._o, all = [...el.querySelectorAll('.as-dy-st')], a = s.getBoundingClientRect();
    const hit = t => { const b = t.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; };
    const layer = u => all.filter(t => !!t._o.u === u).sort((p, q) => (p._o.z || 0) - (q._o.z || 0));   // 从下到上
    let l = layer(!!o.u); const i = l.indexOf(s), t = by > 0 ? l.slice(i + 1).find(hit) : l.slice(0, i).findLast(hit);
    if (!t && !!o.u === by < 0) { toast(by > 0 ? '已经在最上面了' : '已经在最下面了'); return; }
    // 夹在字旁边的先拿出来：便签、信纸那些框是歪的，框里的盖不过框外的
    if (t) { l.splice(i, 1); l.splice(l.indexOf(t) + (by > 0), 0, s); const nook = s.closest('.is-heap'); nook && nook === t.closest('.is-heap') || [s, t].forEach(n => unseat(el, n._o, n)); }
    else { o.u = by < 0; l = layer(o.u).filter(t => t !== s); by < 0 ? l.push(s) : l.unshift(s); if (by < 0) unseat(el, o, s); }
    const rest = layer(!o.u); o.d = 0; (o.u ? [...l, ...rest] : [...rest, ...l]).forEach((t, n) => { t._o.z = n; paint(t); }); keep(x, el);
  }
  // 刚拆出来的：和这一页没动过的那些一起重新排
  const spread = (x, cuts) => { const el = els.get(x); x.st = el._st = redeco(x, [...el._st, ...cuts.map(c => ({ k: 'cut', src: c.src, b: c.w, d: 2 }))], hash(x.id), el._st.some(topTape)); Dy.save(); };
  // 加贴纸 / 照片：放在这一页露在面板上面的那块
  const put = (x, list) => { let again = false; const el = els.get(x), y = el.scrollTop + (el.clientHeight || 640) * .24;
    list.forEach((o, i) => { Object.assign(o, { a: 't', ...(list.length > 2 ? { x: [20, 50, 80][i % 3], y: y + (i / 3 | 0) * 100 } : { x: 50 + i * 8, y: y + i * 16 }), r: 0, s: 1, z: over(el._st) }); el._st.push(o); if (el.classList.contains('is-l8') && o.k === 'photo') again = true; else el.append(stickOf(x, el, o)); }); keep(x, el); if (again) redo(x); };
  // 拍立得里面：有图放图；在生图放转圈（点一下取消）；没图写画面（英文提示词点开看）
  const photo = x => drawing.has(x.id) ? h('div.as-dy-photo__none', h('span.as-spin'), h('small', '在生图，点一下取消'))
    : x.pic ? h('img.as-dy-photo__img', { src: x.pic, alt: flat(x.desc) || '配图' })
      : h('div.as-dy-photo__none', h('p', flat(x.desc) || '还没有配图'));
  // 正在给一篇已有照片的生图：先当照片已经挪到正文里来画，真的挪等图生好了（core 的 draw），途中退出也不会丢
  const ownOf = x => x.own || (drawing.has(x.id) && x.pic && !x.ai ? x.pic : '');
  const key = x => (drawing.has(x.id) ? '~' : '') + x.pic;
  const fill = (x, ph) => { ph._k = key(x); const nw = photo(x), im = nw.tagName === 'IMG' ? nw : null; (im ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ph.firstChild.replaceWith(nw)); };
  const mainOf = x => els.get(x).querySelector('.as-dy-photo:not(.is-own)');
  async function picMenu(x) {
    const mine = x.pic && !x.ai;   // 这一格现在放的是自己的照片，不是生成的
    if (drawing.has(x.id)) { drawing.get(x.id).abort(); return; }
    const v = await new Promise(res => {
      const pick = k => { res(k); s.close(); }, part = (t, text, right) => text ? h('div.as-dy-say', h('div.as-dy-say__head', t, right), h('p', text)) : null;
      const s = sheet({ title: '配图', onClose: () => res(null), content: [part('画面', flat(x.desc)),
        part('英文提示词', x.prompt, h('button', { onclick: () => navigator.clipboard?.writeText(x.prompt).then(() => toast('已复制'), () => toast('复制失败')) }, '复制')),
        h('div.as-prompt-bar', x.pic ? btn('删除', 'danger', () => pick('del')) : null, x.pic && x.ai && x.own ? null : btn(mine ? '换一张' : '放照片', 'secondary', () => pick('up')), btn(x.pic && x.ai ? '重新生图' : '生图', 'primary', () => pick('gen')))].filter(Boolean) });
    });
    if (v === 'del') { x.pic = x.own || ''; x.own = ''; x.ai = 0; await Dy.save(); }
    if (v === 'up') { const got = await addPhotos(() => pages.isConnected); if (!got) return; if (got.cuts) { spread(x, got.cuts); redo(x); return; } const [src] = got.whole; if (x.pic && x.ai) x.own = src; else x.pic = src; await Dy.save(); }
    if (v !== 'gen') return;
    const ac = new AbortController(); drawing.set(x.id, ac); if (mine) redo(x); else fill(x, mainOf(x));
    try { await Dy.draw(x, ac.signal); toast('配好图了'); } catch (e) { toast(ac.signal.aborted ? '已取消' : '生图失败：' + e.message); }
    drawing.delete(x.id); Dy.save();   // 途中可能换过排版、合上再翻开过：叫现在开着的那本换
  }
  async function ownMenu(x) {
    const v = await actionSheet('照片', [{ value: 'up', label: '换一张' }, { value: 'del', label: '删除', danger: true }]); if (!v) return;
    const [src] = v === 'up' ? await pickPhotos() : ['']; if (v === 'up' && !src) return;
    if (x.own) x.own = src; else { x.pic = src; x.ai = 0; }   // 还在生图：照片其实还在主格里
    Dy.save();
  }
  async function leafMenu(x) {
    const v = await actionSheet(ymd(x.at), [{ value: 'look', label: '改样式' }, { value: 'edit', label: '改内容' }, { value: 'del', label: '删除', danger: true }]);
    if (v === 'look') { lookSheet(x); return; }
    if (v === 'del' && await dialog({ title: '删除这一篇？', confirm: '删除', danger: true })) { const d = await Dy.load(); d.pages.splice(d.pages.indexOf(x), 1); await Dy.save(); }
    if (v !== 'edit') return;
    const y = { weather: x.weather, title: x.title || '', hl: x.hl || '', text: x.text, desc: x.desc, prompt: x.prompt };
    const s = sheet({ title: '改这一篇', content: [
      field('天气', input({ value: y.weather, onInput: v => { y.weather = v.trim(); } })),
      field('标题', input({ value: y.title, onInput: v => { y.title = v.trim(); } })),
      field('正文', textarea({ value: y.text, rows: 8, onInput: v => { y.text = v.trim(); } })),
      field('重点', input({ value: y.hl, onInput: v => { y.hl = v.trim(); } })),
      field('画面', textarea({ value: y.desc, rows: 2, onInput: v => { y.desc = v.trim(); } })),
      field('生图提示词', textarea({ value: y.prompt, rows: 2, onInput: v => { y.prompt = v.trim(); } })),
      h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('保存', 'primary', async () => {
        if (!y.text) { toast('正文不能空着'); return; }
        const was = parts(x); Object.assign(x, y);
        const now = parts(x); if (x.times && now.length !== was.length) x.times = now.map(p => x.times[was.indexOf(p)] || '');   // 加了段、删了段：时间跟着原来那段走
        x.st = els.get(x)._st; await Dy.save(); s.close(); redo(x);
      })),
    ] });
  }
  // 改样式：版式、纸、颜色、贴纸都在这一张里，点了上面那页马上变；面板后面不压暗，看得清
  async function lookSheet(x) {
    await loadMine();
    const st = () => els.get(x)._st, r = hash(x.id), later = debounce(() => Dy.save(), 400);
    const pal = (k, v, name, dot, go) => h('button.as-dy-pal', { dataset: { k, v }, onclick: go }, dot, h('span', name));
    const lit = () => { const on = { lay: x.lay ?? r % 3, skin: els.get(x)._skin, pal: Dy.themeOf(x) }; box.querySelectorAll('.as-dy-pal').forEach(b => b.classList.toggle('is-on', b.dataset.v === String(on[b.dataset.k]))); setTone(box, Dy.themeOf(x)); };
    const go = () => { x.st = st(); Dy.save(); redo(x); lit(); }, set = (k, v) => () => { x[k] = v; if (k === 'skin') x.sk = 1; go(); };
    const color = v => { x.pal = v; setTone(els.get(x), Dy.themeOf(x)); later(); lit(); };   // 只改这一页的 --t，不重画
    const opt = (k, t) => h('button.as-dy-add-st', { onclick: () => put(x, [{ k, w: k.startsWith('tape') ? 120 : k.startsWith('bit') ? 30 : k.startsWith('note') ? 130 : 90, ...(t != null && { t }) }]) }, t != null ? tint(BASE + k + '.webp', '', t) : h('img', { src: BASE + k + '.webp', alt: '', loading: 'lazy' }));
    const tabs = {
      版式: () => h('div.as-dy-pals', fits(x, st()).map(i => pal('lay', i, LAYS[i], null, set('lay', i)))),
      纸: () => h('div.as-dy-pals', pal('skin', '?', '随机', h('i.is-dice', '?'), () => { const l = SKINS.map(k => k[0]).filter(k => k !== els.get(x)._skin); set('skin', l[Math.floor(Math.random() * l.length)])(); }), SKINS.map(([v, name]) => pal('skin', v, name, h('i.is-p-' + (v || 'none')), set('skin', v)))),
      颜色: () => h('div', h('div.as-dy-pals', Object.entries(Dy.THEMES).map(([k, c]) => pal('pal', c, k, h('i', { style: `background:${c}` }), () => color(k)))), field('自己调', colorWheel(Dy.themeOf(x), v => color(v.slice(0, 7))))),
      // 分类像微信表情那样：左右滑换一类，点上面的名字也行；最前面是放照片
      贴纸: () => {
        const own = h('div.as-dy-addgrid'), fillOwn = () => own.replaceChildren(h('button.as-dy-add-st.is-photo', { onclick: () => { own.classList.toggle('is-del'); } }, icon('trash', 22), h('small', '删除')), ...mine.map(c => h('button.as-dy-add-st.is-cut', { onclick: () => { if (!own.classList.contains('is-del')) { put(x, asCuts([c])); return; } mine = mine.filter(m => m !== c); keepMine(); if (mine.length) fillOwn(); else open('贴纸'); } }, h('img', { src: c.src, alt: '' }))));
        if (mine?.length) fillOwn();
        const names = [...(mine?.length ? ['我的'] : []), ...Object.keys(KINDS)], pager = h('div.as-dy-pager', { dataset: { noSwipe: '' } }, names.map(n => n === '我的' ? own : h('div.as-dy-addgrid', KINDS[n].map(k => opt(k, k.startsWith('wl') ? 1 : k.startsWith('tape') ? 0 : null)))));
        const tags = names.map((n, i) => h('button', { onclick: () => pager.scrollTo({ left: i * pager.clientWidth, behavior: 'smooth' }) }, n)), bar = h('div.as-dy-kinds', { dataset: { noSwipe: '' } }, tags);
        const mark = () => { const i = Math.round(pager.scrollLeft / pager.clientWidth) || 0; tags.forEach((t, k) => t.classList.toggle('is-on', k === i)); bar.scrollTo({ left: tags[i].offsetLeft - bar.clientWidth / 2 + tags[i].offsetWidth / 2, behavior: 'smooth' }); };
        let at = -1; pager.onscroll = () => { const i = Math.round(pager.scrollLeft / pager.clientWidth); if (i !== at) { at = i; mark(); } }; tags[0].classList.add('is-on');
        return h('div.as-dy-stk', h('div.as-dy-kindbar', h('button.as-dy-addpic', { 'aria-label': '放照片', onclick: async () => { const got = await addPhotos(() => pages.isConnected); if (!got) return; if (got.cuts) { spread(x, got.cuts); redo(x); } else put(x, got.whole.map(src => ({ k: 'photo', src, w: 96 }))); if (got.cuts && cur === '贴纸') open('贴纸'); } }, icon('image', 20), '照片'), bar), pager);
      },
    };
    let cur = ''; const pane = h('div.as-dy-look__pane'), open = k => { cur = k; pane.replaceChildren(tabs[k]()); pane.scrollTop = 0; lit(); };
    const box = h('div.as-dy-look__in', segmented(Object.keys(tabs).map(k => [k, k]), '版式', open), pane, h('div.as-prompt-bar', btn('洗牌', 'primary', () => { const el = els.get(x); el._st = redeco(x, el._st, Math.random() * 2 ** 31 | 1); x.skin = el._skin; shuffle(x, el._st); x.sk = 1; go(); })));
    const s = sheet({ title: '改样式', cls: 'as-dy-look', content: box }); s.el.previousElementSibling.style.background = 'none'; open('版式');
  }
  const show = () => draw().then(() => toc?.()).catch(e => { toast('日记打不开，详情见日志'); log('error', '日记', '翻开失败：' + e.message, e.stack); });
  const off = subscribe(w => { if (w === 'diary') show(); if (w === 'hands') dress(); });
  dress(); show();
  p.el._onLeave = () => { finish?.(); off(); curl.end(); if (read) Dy.save(); };
  return p.el;
}

/* ---------- 写一篇：最近的事 / 从岁岁砂挑几件事 / 选楼层；能先放几张自己的照片 ---------- */
const ping = () => document.querySelectorAll('.as-dy-write').forEach(b => b.replaceChildren(...(job ? [h('span.as-spin')] : b._idle)));
// 写什么：最近的（正文 + 手机聊天）/ 从岁岁砂挑几件事 / 挑几层正文；可以先放几张自己的照片（放了就不生图，照片贴进这一页）
let src = 'recent';
async function writeSheet() {
  if (job) { job.abort(); return; }
  await Dy.load(); const mem = await M.load();
  // 谁来写：AI 挑、联系人、剧情里出现过的人（岁岁砂的人物表、以前写过的人）、我，或者自己填
  const cs = friends(), had = n => n === myName() || cs.some(c => M.namesOf(c).has(n));
  const others = [...new Set([...mem.ppl.map(q => q.name), ...Dy.authors().filter(a => a.key.startsWith('n:')).map(a => a.name)])].filter(n => n && !had(n));
  const only = state.diary.only; let who = !only ? null : only === 'me' ? { me: 1, name: myName() } : contact(only) || { name: Dy.author(only).name };
  const label = () => !who ? 'AI 挑' : who.id ? nameOf(who) : who.name;
  const whoRow = item({ title: '谁来写', value: label(), chevron: true, onClick: async () => {
    const v = await actionSheet('谁来写', [{ value: 'ai', label: 'AI 挑' }, ...cs.map(c => ({ value: c, label: nameOf(c) })), ...others.map(n => ({ value: { name: n }, label: n })), { value: { me: 1, name: myName() }, label: `${myName()}（我）` }, { value: 'new', label: '填一个名字' }]);
    if (!v) return;
    if (v === 'new') { const n = ((await dialog({ title: '谁来写', input: { placeholder: '名字或身份' } })) || '').trim(); if (!n) return; who = cs.find(c => M.namesOf(c).has(n)) || { name: n }; }
    else who = v === 'ai' ? null : v;
    whoRow.querySelector('.as-list-item__value').textContent = label(); events();
  } });
  const pick = new Set(), total = M.chatMsgs().length, fl = [Math.max(0, total - 5), Math.max(0, total - 1)];
  let photos = [], cuts = [], adding = false;
  const events = () => { pick.clear(); const evs = (who ? M.evOf(who) : mem.ev).filter(e => !e.off).slice(-40).reverse();
    box.mem.replaceChildren(evs.length ? group('', evs.map(e => toggleItem({ title: e.title, sub: ymd(e.at) }, false, on => { on ? pick.add(e) : pick.delete(e); }))) : empty(who ? '岁岁砂里还没有 TA 的事' : '岁岁砂里还没有记事')); };
  const box = {
    mem: h('div'),
    floor: total ? field(`从第几层到第几层（一共 ${total} 层，从 0 数）`, h('div.as-mem-range', ...fl.map((v, i) => wheelField(Array.from({ length: total }, (_, k) => [k, `第 ${k} 层`]), v, x => { fl[i] = x; }, i ? '到第几层' : '从第几层')).flatMap((b, i) => i ? [h('span', '到'), b] : [b]))) : empty('现在没有打开酒馆的聊天'),
  };
  events();
  const show = () => Object.entries(box).forEach(([k, el]) => { el.hidden = k !== src; });
  const ph = btn('放几张照片', 'secondary', async () => { const got = await addPhotos(() => s.el.isConnected, () => { adding = true; }).finally(() => { adding = false; }); if (!got) return; photos = got.whole || []; cuts = got.cuts || []; ph.textContent = got.cuts ? `放了 ${cuts.length} 个贴纸` : `放了 ${photos.length} 张照片`; });
  const s = sheet({ title: '写一篇', content: [ group('', [whoRow]),
    h('div.as-dy-src', segmented([['recent', '最近的事'], ['mem', '岁岁砂'], ['floor', '选楼层']], src, v => { src = v; show(); })), box.mem, box.floor,
    h('div.as-dy-acts', ph),
    h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('写', 'primary', () => {
      if (adding) { toast('照片还没放好'); return; }
      if (src === 'floor' && (!total || fl[1] < fl[0])) { toast('楼层没选对'); return; }
      s.close(); run(who, { events: src === 'mem' ? [...pick] : [], floors: src === 'floor' ? fl : null, photos, cuts });
    })),
  ] });
  show();
}
async function run(who, opts) {
  if (job) return;
  const ac = job = new AbortController(), k = win.key; ping();
  try {
    const x = await waiting(who ? `${who.id ? nameOf(who) : who.name}在写日记…` : 'AI 在挑人写日记…', sig => Dy.write(who, opts, sig), ac);
    if (!x) return;
    if (win.key !== k) { toast('日记写好了，在刚才那个聊天窗口里'); return; }
    if (state.diary.only && state.diary.only !== Dy.keyOf(x)) { state.diary.only = ''; commit('diary'); }   // 正只看别人写的：回到大家，看得到新的这篇
    toast(`${Dy.author(Dy.keyOf(x)).name}写好了`); nav.top()?.el._read?.(x);   // 配图只写画面和提示词，点了「生图」才生
  } catch (e) { toast(e.message); }
  finally { job = null; ping(); }
}
