// TA 手机里的各个应用，照苹果自带应用的样子排。每个：rows（AI 写的一行行）→ 页面里的内容；push(标题, 内容, 类名) 再盖一层详情。
import { h, sortZh, onLongPress, pickFile } from '../../core/util.js';
import { icon, actionSheet, dialog, busy, toast, sheet, cropImage } from '../../core/ui.js';
import { kvGet, kvSet, kvDel, contact, state, commit, nickIn } from '../../core/store.js';
import { generateImage, resolveConn, flat, lookOf } from '../../core/api.js';
import * as time from '../../core/time.js';
import { saveRead, agoAt, DT, ts, S as peekCfg, edit } from './gen.js';
import { picKey as photoKey } from '../../core/photos.js';
import { nameOf, inksFor, autoInk, sharedWith, drawn, INKLINE } from '../chat/engine.js';
import { myName } from '../../core/promptstore.js';

// 钱照 TA 用的币种写（AI 在「我的」那行写的三个字母；不是真币种就当人民币）：人民币 ¥、日元 JP¥、美元 US$
const cur = code => { const k = String(code || '').trim().toUpperCase(), F = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: Intl.supportedValuesOf('currency').includes(k) ? k : 'CNY' });
  return { F, money: n => { const P = F.formatToParts(n); return [h('small', P.filter(x => x.type === 'currency').map(x => x.value).join('')), P.filter(x => x.type !== 'currency' && x.type !== 'literal').map(x => x.value).join('')]; } }; };
// 订单详情的下单时间照真 App 写到秒（AI 只写到分，秒按订单凑一个，同一单每次一样）；以前存下的「几天前」（AI 写歪了没换成日期）这里补换
const nowS = () => { const st = time.isStory() ? time.story() : null; return st ? new Date(st.date.getFullYear(), st.date.getMonth(), st.date.getDate(), st.hh, st.mm) : new Date(); }, fixT = t => ts(t) ? t : agoAt(t, nowS()) || t;
const fullT = (t, salt) => { const v = ts(t), d = new Date(v), p2 = n => String(n).padStart(2, '0'); return v ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2([...String(salt)].reduce((a, c) => a + c.charCodeAt(0), 0) % 60)}` : t || ''; };
const yuan = v => (parseFloat(String(v).replace(/[^\d.+-]/g, '')) || 0).toFixed(2);
const list = kids => h('div.pk-list', kids);
const face = (name, url) => h('i.pk-face', url ? { style: { backgroundImage: `url("${url}")` } } : name.slice(0, 1));
// 这几个图标公共那套里没有（听筒、钟、九宫格、三条线、小云朵）：自己描的线条，借 icon() 的壳换一条路径
const G = { cart: 'M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6.2M9.5 20a1 1 0 1 0 0-.01M17.5 20a1 1 0 1 0 0-.01', truck: 'M2 6h11v10H2zM13 9h4.5l3.5 3.5V16h-8M6 18.5a1.5 1.5 0 1 0 0-.01M17 18.5a1.5 1.5 0 1 0 0-.01', loc: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', refund: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M9.5 9l2.5 3 2.5-3M12 12v5M9.5 14h5', brush: 'M20.5 3.5a2 2 0 0 0-2.8 0L9.5 11.7l2.8 2.8 8.2-8.2a2 2 0 0 0 0-2.8zM8.3 13.2c-1.9 0-3.3 1.5-3.3 3.3 0 1.4-1 2-2 2.3 1 1.2 2.6 1.7 4 1.7 2.3 0 4.1-1.8 4.1-4 0-.4-.1-.8-.2-1.2', call: 'M7.2 5.2C5.5 10 14 18.5 18.8 16.8', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2', lines: 'M4 7h16M7 12h10M10 17h4',
  pad: 'M6 5h.01M12 5h.01M18 5h.01M6 11h.01M12 11h.01M18 11h.01M6 17h.01M12 17h.01M18 17h.01',
  cloud: 'M7.5 15.5h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.4 8a3.75 3.75 0 0 0 .1 7.5zM6 19.2h.01M3.8 21.4h.01',
  // 备忘录里的：文件夹、分享、三个点、清单、回形针、圈里一支笔
  folder: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z', share: 'M12 15V3.5M8 7l4-3.5L16 7M7 11H5.5v9.5h13V11H17', more: 'M5 12h.01M12 12h.01M19 12h.01',
  // 相册里的：图库（两张叠着的照片）、精选集（叠着的卡片）、调整（三根滑杆）、滤镜（三个圆）、曝光（太阳）、对比度（半边的圆）、饱和度（一滴水）
  lib: 'M7 4.5h11a2 2 0 0 1 2 2V15M4.5 8h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM2.5 17l3.5-3.5 3 3 2-2 5 5', coll: 'M7 4h10M5 7.5h14M5 11h14a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 5 11z',
  adj: 'M4 7h8M16 7h4M14 5v4M4 17h3M11 17h9M9 15v4', sun: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v2M12 19v2M5.6 5.6 7 7M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4 7 17M17 7l1.4-1.4', half: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16', sat: 'M12 3.5c3 3.6 6 6.9 6 10.3a6 6 0 0 1-12 0c0-3.4 3-6.7 6-10.3zM6.5 14h11', fx: 'M8 9a4 4 0 1 0 8 0 4 4 0 1 0-8 0zM5 15a4 4 0 1 0 8 0 4 4 0 1 0-8 0zM11 15a4 4 0 1 0 8 0 4 4 0 1 0-8 0z',
  todo: 'M5.5 8.3a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 17.3a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM11 6.3h9.5M11 15.3h6', clip: 'M19 11.5 12.5 18a4 4 0 0 1-5.7-5.7l7-7a2.7 2.7 0 0 1 3.8 3.8l-6.9 6.9a1.3 1.3 0 0 1-1.9-1.9l6-6', pen: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.6 16 12 7.5l3.4 8.5M9.9 13.2h4.2' };
// 实心的：听筒、钟、小人、九个点（标签栏、拨打键用）、播放键（Safari 里的视频）。.cut 是挖空的那几笔，颜色跟着页面底色
const F = { call: '<path d="M6.3 3.2c.9-.4 1.9 0 2.3.9l1.3 2.9c.4.8.1 1.8-.6 2.3l-1.4 1c1 2.2 2.8 4 5 5l1-1.4c.5-.7 1.5-1 2.3-.6l2.9 1.3c.9.4 1.3 1.4.9 2.3l-.6 1.4c-.6 1.3-2 2.1-3.4 1.8C9.4 18.9 5.1 14.6 3.8 8.3c-.3-1.4.5-2.8 1.8-3.4z"/>',
  clock: '<circle cx="12" cy="12" r="10.5"/><path class="cut" d="M12 6.6V12H7.4" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  play: '<path d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10.3-6.8a1 1 0 0 0 0-1.6L9.6 4.4c-.7-.5-1.6 0-1.6.8z"/>',
  person: '<circle cx="12" cy="12" r="10.5"/><circle class="cut" cx="12" cy="9.6" r="3.7"/><path class="cut" d="M5.4 18.4c1.4-2.3 3.9-3.6 6.6-3.6s5.2 1.3 6.6 3.6A9.9 9.9 0 0 1 12 21.9a9.9 9.9 0 0 1-6.6-3.5z"/>',
  star: '<path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  dots: [5, 12, 19].map(y => [5, 12, 19].map(x => `<circle cx="${x}" cy="${y}" r="2.7"/>`).join('')).join('') };
const fill = (k, size) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${F[k]}</svg>`; return t.content.firstChild; };
// 名字的拼音首字母（通讯录分组）：拿每个字母开头的第一个字比，不用带拼音表
const PY = '阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀', PYK = 'ABCDEFGHJKLMNOPQRSTWXYZ';
const initial = s => { const c = String(s).trim()[0] || '#'; if (/[a-z]/i.test(c)) return c.toUpperCase(); if (!/[\u4e00-\u9fff]/.test(c)) return '#';
  let k = '#'; for (let i = 0; i < PY.length && c.localeCompare(PY[i], 'zh-CN-u-co-pinyin') >= 0; i++) k = PYK[i]; return k; };
// 时间照 iPhone 写：列表里今天写几点，昨天、这一周写星期几，再早写年/月/日；对话里写日子 + 几点（AI 有时写成完整日期）
export const when = (t, full) => {
  const m = DT.exec(t || ''); if (!m) return t || '';
  const d = new Date(+m[1], m[2] - 1, +m[3]), now = time.isStory() ? time.story().date : new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - d) / 864e5);
  const hm = m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : '', wk = '日一二三四五六'[d.getDay()];
  if (full) return [days === 0 ? '今天' : days === 1 ? '昨天' : days > 1 && days < 7 ? '星期' + wk : `${+m[2]}月${+m[3]}日 周${wk}`, hm].filter(Boolean).join(' ');   // 对话里的时间：日子 + 几点
  return days === 0 && hm ? hm : days === 1 ? '昨天' : days > 1 && days < 7 ? '星期' + wk : `${m[1]}/${+m[2]}/${+m[3]}`;
};
// 通讯录的头像：名字第一个字（自己那张是粉紫的）；有头像就放头像
const face2 = (name, url, me = '') => h('i.pk-face2' + me, url ? { style: { backgroundImage: `url("${url}")` } } : null, url ? '' : String(name || '?').trim().slice(0, 1));
// 不是中文的：AI 在后面附了「[翻译：…]」，显示时去掉，原文和中文都记在那几个字上
const TR = /\s*[[［【]翻译[:：]\s*((?:[^[\]［］【】]|[[［【](?:[^[\]［］【】]|[[［【][^\]］】]*[\]］】])*[\]］】])*)[\]］】]/;   // 翻译里可以再套两层括号（[图：[表情]…]）
// 心声的几个情绪：AI 有时整串只在最后附一个翻译（「a、b、c[翻译：甲、乙、丙]」），个数对得上就拆成一个词一个翻译；括号里的顿号不拆
const SEP = /[、,，](?![^[\]［］【】]*[\]］】])/;
const moods = s => { const [a, z] = untr(s), A = a.split(SEP), Z = z.split(SEP);
  return (z && (s.match(/翻译[:：]/g) || []).length === 1 && A.length > 1 && A.length === Z.length ? A.map((x, i) => `${x.trim()}[翻译：${Z[i].trim()}]`) : s.split(SEP)).map(x => x.trim()).filter(Boolean); };
const untr = s => { const m = TR.exec(s || ''); return m ? [s.slice(0, m.index) + s.slice(m.index + m[0].length), m[1]] : [s || '', '']; };
const painting = new Set();   // 相册里正在画的那几张（退出大图再进来也不能再画一次）
let view = (a, zh) => [a, zh];   // 显示哪一版：peek.js 按 TA 现在说的语言换（setView）
export const setView = f => { view = f; };
// 整个 TA 的手机共用一个「译」：点一下所有页面都换中文，再点一下全换回原文；新打开的页面跟着现在这个
let zh = false;
const trOn = () => zh;
export function trs(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hit = [];
  while (w.nextNode()) if (TR.test(w.currentNode.data)) hit.push(w.currentNode);
  for (const n of hit) { const p = n.data.split(TR); n.replaceWith(...p.flatMap((x, i) => i % 2 ? [] : i + 1 < p.length ? (([a, z]) => z ? [x.match(/^\s*/)[0], Object.assign(h('bdi.pk-trs', zh ? z : a), { _a: a, _z: z })] : [x.match(/^\s*/)[0] + a])(view(x.trim(), p[i + 1])) : x ? [x] : [])); }
}
function flipAll(root) {
  zh = !zh;
  root.querySelectorAll('.pk-trs').forEach(s => { s.textContent = zh ? s._z : s._a; });
  root.querySelectorAll('.pk-trx').forEach(x => x._put(zh));
  root.querySelectorAll('.pk-tl').forEach(b => { b.textContent = zh ? '原' : '译'; b.classList.toggle('is-on', zh); });
}
// 这一页有能翻译的字，就在顶栏右边放「译」（顶栏右边已经有按钮的，放在它左边）
// 照 iPhone：滚到头了还能再拖一段，松手弹回（--pull，只跟手指，不碰滚动本身）；拖上去的内容一样从顶栏的毛玻璃底下过
export function pull(body) {
  let last = null, off = 0;
  const set = () => body.style.setProperty('--pull', (Math.sign(off) * Math.min(140, Math.abs(off) * .4)).toFixed(1) + 'px');
  body.addEventListener('touchstart', e => { const c = e.target.closest('[data-no-swipe]'); last = c && body.contains(c) ? null : e.touches[0].clientY; off = 0; body.classList.remove('is-back'); }, { passive: true });   // 在画布这类地方按下的不拖（画画时整页跟着抖）；查手机整个外框也带着这个记号（挡你手机的右滑返回），那个不算
  body.addEventListener('touchmove', e => {
    if (last == null) return;
    const y = e.touches[0].clientY, dy = y - last; last = y;
    const top = body.scrollTop <= 0, end = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
    if (!off && !(dy > 0 && top) && !(dy < 0 && end)) return;
    const was = off; off += dy; if (was && Math.sign(off) !== Math.sign(was)) off = 0; set();
  }, { passive: true });
  body.addEventListener('touchend', () => { if (!off) return; off = 0; body.classList.add('is-back'); set(); }, { passive: true });
  // 标题和按钮同一行的页（信息、文件夹、通话）：往上滑了，大标题缩成小标题、顶上那块磨成雾（照 iPhone 录屏）。抓 capture：哪一层在滚都接得到
  body.addEventListener('scroll', e => { const hd = e.target.querySelector?.('.pk-top2.is-big'); hd && hd.classList.toggle('is-up', e.target.scrollTop > 6); }, { passive: true, capture: true });
}
// 你自己手机里照 iPhone 画的页（电话、短信）：和查手机同一套样子；照 393 宽量的整体缩放，日间 / 夜间跟着手机，外语右上一个「译」
export function iosPage(app, id, cls = '') {
  const body = h('div.pk-app__body'), L = h('div.pk-app.is-raw' + cls, body), el = h('section.as-page.as-ios', { dataset: { asApp: app, asPage: id } }, L);
  const phone = document.querySelector('.as-phone');
  pull(body);   // 「译」是整部手机一起换的：别的页上的「译 / 原」也要跟着变
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.isConnected) { trs(n.nodeType === 1 ? n : n.parentNode); trBtn(L, phone || el); } }))).observe(body, { childList: true, subtree: true });
  const dark = () => el.classList.toggle('is-dark', phone?.dataset.mode === 'night'), mo = phone && new MutationObserver(dark);
  mo?.observe(phone, { attributes: true, attributeFilter: ['data-mode'] }); dark();
  requestAnimationFrame(() => { body.style.zoom = (el.clientWidth / 393).toFixed(3); });
  el._onLeave = () => mo?.disconnect();
  return { el, body };
}
// 照 iPhone 的左滑 / 右滑：这一行跟着手指走、露出后面的圆按钮，过了一半就停在打开的样子；点按钮做事，点这一行或别的地方收回。
// left：左滑露出的（在右边），right：右滑露出的（在左边），每个 [图标, 颜色, 点了做什么]。贴着左边缘起手的、没有 right 的行往右滑，都留给「右滑返回」
let opened = null;
export const gone = w => w.animate([{ height: w.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished.then(() => w.remove());   // 删掉的那一行收起来
export function swipe(row, left = [], right = []) {
  const btn = ([ic, bg, fn, label]) => h('button.pk-swipe__b' + (label ? '.has-l' : ''), { style: { '--bg': bg }, onclick: e => { e.stopPropagation(); shut(); fn(wrap); } }, label ? [h('i', icon(ic, 20, 2)), h('small', label)] : icon(ic, 22, 2));   // label：圆下面写一行字（备忘录照 iPhone）
  const wrap = h('div.pk-swipe', right.length ? h('div.pk-swipe__l', right.map(btn)) : null, left.length ? h('div.pk-swipe__r', left.map(btn)) : null, row);
  const wL = left.length * 58 + 6, wR = right.length * 58 + 6;
  let s = null, x = 0, dragged = false;   // dragged：刚拖完，紧跟着的那下 click 不算点
  const go = v => { x = v; row.style.transform = v ? `translateX(${v}px)` : ''; wrap.classList.toggle('is-open', !!v); };
  const shut = () => { go(0); if (opened === shut) opened = null; };
  row.addEventListener('pointerdown', e => { dragged = false; if (e.clientX - wrap.getBoundingClientRect().left < 24) return; if (right.length || x) e.stopPropagation(); s = { x0: e.clientX - x, y0: e.clientY, on: false, id: e.pointerId }; });
  row.addEventListener('pointermove', e => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x0, dy = Math.abs(e.clientY - s.y0);
    if (!s.on) { if (Math.abs(dx - x) > 8 && Math.abs(dx - x) > dy * 1.3) { if (!x && !right.length && dx > 0) { s = null; dragged = true; return; } s.on = true; row.setPointerCapture(e.pointerId); wrap.classList.add('is-drag'); if (opened && opened !== shut) opened(); } else { if (dy > 10) s = null; return; } }
    e.stopPropagation();   // 这一行接手了：外面的「右滑返回」别再跟着动（自己手机从右边缘起手往左滑，它也会当成返回）
    const v = Math.max(left.length ? -wL - 40 : 0, Math.min(right.length ? wR + 40 : 0, dx));
    row.style.transform = `translateX(${v}px)`; wrap.classList.add('is-open');
  });
  const end = e => { if (!s) return; const on = s.on, v = e.clientX - s.x0; s = null; wrap.classList.remove('is-drag'); if (!on) return;
    dragged = true;
    go(v < -wL / 2 && left.length ? -wL : v > wR / 2 && right.length ? wR : 0); if (x) opened = shut; };
  row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
  row.addEventListener('click', e => { if (dragged || x) { e.stopPropagation(); e.preventDefault(); if (!dragged) shut(); dragged = false; } }, { capture: true });
  return wrap;
}
export function trBtn(layer, root) {
  const slot = layer.querySelector('.pk-top2, .pk-app__bar, .tb-head, .tb-bar, .tb-me__r, .el-head, .el-bar, .el-me');
  if (!slot || layer.querySelector('.pk-tl') || !layer.querySelector('.pk-trs, .pk-trx')) return;
  const btn = h('button.pk-glass.is-round.pk-tl' + (zh ? '.is-on' : ''), { 'aria-label': '翻译', onclick: () => flipAll(root) }, zh ? '原' : '译');
  const last = slot.lastElementChild;
  if (last && ((slot.children.length > 2 && last.matches('button')) || last.matches('.pk-nt__pill, .pk-nt__r'))) last.before(btn); else slot.append(btn);   // 顶栏是空的（钱包、购物车这些没有返回键的）也要放得进去
}
export const ink = (k, size, w) => { const s = icon('info', size, w); s.firstChild.setAttribute('d', G[k]); return s; };
// 备忘录里画的图单独存在 kv 里（apps/memo/draw.js）；读过的记着，重画这一页时直接用，不空一下
export const inks = new Map();
// 夜里：画里的黑色（和很深的灰）看成白色，不然黑底上看不见；别的颜色照你选的原样（浅粉就是浅粉，白就是白）；放进来的照片（编号带 pic）不换
export const blackish = c => { const m = /^#([\da-f]{6})$/i.exec(c || ''), v = m && m[1].match(/../g).map(x => parseInt(x, 16)); return !!v && Math.max(...v) < 90 && Math.max(...v) - Math.min(...v) < 30; };
export const flipBlack = a => { for (let i = 0; i < a.length; i += 4) { const mx = Math.max(a[i], a[i + 1], a[i + 2]); if (a[i + 3] && mx < 90 && mx - Math.min(a[i], a[i + 1], a[i + 2]) < 30) { a[i] = 255 - a[i]; a[i + 1] = 255 - a[i + 1]; a[i + 2] = 255 - a[i + 2]; } } };
// 每张画另备一张夜里看的（同一张图只算一次），挂在 --night 上，夜里由样式换上去（页面切白天黑夜不用重画）
const nights = new Map();
const nightOf = url => { if (nights.has(url)) return nights.get(url); let p;
  if (url.startsWith('data:image/svg')) { const t = decodeURIComponent(url.slice(url.indexOf(',') + 1)).replace(/(stroke|fill)="#000"/g, '$1="#fff"'); p = Promise.resolve('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t)); }
  else p = (async () => { const im = new Image(); im.src = url; await im.decode(); const c = h('canvas', { width: im.width, height: im.height }), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height); flipBlack(d.data); x.putImageData(d, 0, 0); return URL.createObjectURL(await new Promise(ok => c.toBlob(ok))); })().catch(() => '');
  nights.set(url, p); return p; };
const pic = (key, cls) => { const im = h('img.' + cls, { alt: '', src: inks.get(key) }), set = s => { im.src = s; !key.startsWith('memo-draw:pic') && nightOf(s).then(u => u && im.style.setProperty('--night', `url("${u}")`)); };
  if (inks.has(key)) set(inks.get(key)); else kvGet(key).then(s => { if (s) { inks.set(key, s); set(s); } }, () => {}); return im; };
export const inkImg = key => { const im = pic(key, 'pk-nt__ink'); im.dataset.key = key; return im; };
// 回放：TA 画的（AI 写的 svg，编号带 svg）一个形状一个形状描出来，第一次滑到眼前时自己放；你画的照存下来的每一笔放（编号后面加 :s 的那份，以前画的没存就放不了）。
// 都是在图上面盖一张，放完拿掉
const play = async img => { if (img._busy) return; img._busy = 1; const key = img.dataset.key, done = () => { img.style.visibility = ''; img._busy = 0; };
  const url = String(inks.get(key) || await kvGet(key).catch(() => '') || ''), svg = url.startsWith('data:image/svg'), log = !svg && await kvGet(key + ':s').catch(() => null);
  if (!svg && !log?.length) return done();
  await img.decode().catch(() => {});
  let top; if (log) top = h('canvas', { width: img.naturalWidth, height: img.naturalHeight }); else { const box = h('div'); box.innerHTML = decodeURIComponent(url.slice(url.indexOf(',') + 1)); top = box.firstElementChild; }
  top.classList.add('pk-nt__ink', 'is-play'); Object.assign(top.style, { left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: img.offsetWidth + 'px', height: img.offsetHeight + 'px' });
  img.after(top); img.style.visibility = 'hidden';
  if (log) await (await import('../memo/draw.js')).replay(top, log, !!img.closest('.is-dark'));
  else { const L = [...top.querySelectorAll('path, circle, ellipse, rect, line, polyline, polygon')], per = Math.min(500, 4500 / L.length); let t = 0;
    // 有描边的：顺着线描出来，描到七成再把颜色填上；只有颜色的：淡入
    await Promise.all(L.map(e => { const cs = getComputedStyle(e), len = cs.stroke !== 'none' ? e.getTotalLength() : 0, d = per * (len ? .6 + Math.min(1, len / 800) : .5);
      const a = e.animate(len ? [{ strokeDasharray: len, strokeDashoffset: len, fillOpacity: 0 }, { strokeDasharray: len, strokeDashoffset: 0, fillOpacity: 0, offset: .7 }, { strokeDasharray: len, strokeDashoffset: 0, fillOpacity: cs.fillOpacity }]
        : [{ opacity: 0 }, { opacity: cs.opacity }], { duration: d, delay: t, fill: 'backwards', easing: 'ease-in-out' }); t += d * .8; return a.finished; })).catch(() => {}); }
  top.remove(); done(); };
const firstLook = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; firstLook.unobserve(e.target);
  state.settings.inkPlayed = [...(state.settings.inkPlayed || []), e.target.dataset.key].slice(-300); commit('settings'); play(e.target); }), { threshold: .5 });
const taInk = key => { const im = Object.assign(inkImg(key), { onclick: e => play(e.currentTarget) });
  if (!(state.settings.inkPlayed || []).includes(key)) { im.style.visibility = 'hidden'; firstLook.observe(im); } return im; };
// 没头像的人：苹果那种蓝灰底的小人（纯样式画的）；有头像就放头像
export const ava = (name, url) => h('i.pk-ava', url ? { style: { backgroundImage: `url("${url}")` } } : null);
const ABC = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '+', ''];
/** 整页自己画的应用（不要公共的标题栏） */
export const RAW = ['短信', '消息', '电话', '搜索', '相册', '备忘录', '日历', '购物车', '饿了吗'];
const of = (R, k) => R.filter(r => r[0] === k);
// 一排分段按钮：点了只换下面那一块
function tabs(names, show) {
  const el = h('div.pk-tabs', names.map((n, i) => h('button' + (i ? '' : '.is-on'), { onclick: e => { [...el.children].forEach(b => b.classList.toggle('is-on', b === e.currentTarget)); show(n); } }, n)));
  show(names[0]); return el;
}
const groupBy = (R, k) => { const m = new Map(); R.forEach(r => (m.get(r[k]) || m.set(r[k], []).get(r[k])).push(r)); return [...m]; };

const AIPICS = {}, AIHUE = { 豆包: '#5b8cff', Gemini: '#8e7bef', Claude: '#d97757', GPT: '#3a3a3c', DeepSeek: '#4d6bfe', 罗伯特: '#ff8200' };
const aiReady = kvGet('peek:aiava').then(x => { Object.assign(AIPICS, x); }); aiReady.catch(() => {});
const AIAS = [[/gpt/i, 'GPT'], [/deep\s*seek/i, 'DeepSeek'], [/gemini/i, 'Gemini'], [/claude/i, 'Claude'], [/豆包/, '豆包'], [/罗伯特/, '罗伯特'], [/^系统/, '系统']];
/** AI 群里能排出来的那几句：{ t, who, me, think, text }。名字写得不太一样的（ChatGPT、带空格、带冒号）认成同一个；TA 自己那句写成名字（me）的也算自己；内容里带「｜」被切开的拼回去；以前一对一的那种（标题｜自己 / AI｜内容）不要 */
// AI 漏写了时间那格（「自己｜这句谁说的｜…」「豆包｜豆包｜…」）：往前挪一格
const noT = r => !/\d/.test(r[0] || '') && (r[1] === r[0] || /这句谁说的/.test(r[1] || '')) ? ['', r[0], ...r.slice(2)] : r;
export const aiRows = (R, me) => R.map(noT).filter(r => r[2] && !(r[3] && /^(自己|AI)$/.test(String(r[2]).trim()))).map(r => { const raw = String(r[1] || '').trim().replace(/[:：]$/, ''), think = /[（(]\s*(想|思考)[^）)]*[）)]/.test(raw), n = raw.replace(/\s*[（(][^）)]*[）)]\s*$/, '').trim();
  return { t: r[0], who: (AIAS.find(([re]) => re.test(n)) || [0, n])[1], me: /^自己$/.test(n) || (!!me && n === me), think, text: r.slice(2).filter(Boolean).join('｜') }; });
// 消息：你手机里真有的（和你的私聊、TA 在的群）排前面，后面是 AI 写的 TA 和别人的聊天；都从 TA 那边看，TA 说的在右边
function chats(R, D) {
  const note = (R.find(r => r[0] === '备注') || [])[2], drafts = R.filter(r => r[0] === '草稿'), by = groupBy(R.filter(r => r[0] !== '备注' && r[0] !== '草稿'), 0);
  return [...D.real.map(x => ({ ...x, title: x.you && note || x.title })), ...D.pairs,
    ...by.map(([who, L]) => ({ title: who.replace(/^群[：:]/, ''), group: /^群[：:]/.test(who), msgs: L.map(r => ({ me: /自己/.test(r[2]), who: r[2], t: r[1], text: r[3] })) }))]
    .map(x => ({ ...x, draft: (drafts.find(r => r[1] === x.title) || [])[2] }));
}

// 大标题往上滑、一半钻进顶栏时，顶栏中间换成小标题（和 iPhone 一样）
export function bigTitle(head, big) {
  requestAnimationFrame(() => { const b = big.parentElement; b && b.addEventListener('scroll', () => { const r = big.getBoundingClientRect(); head.classList.toggle('is-up', r.bottom - r.height / 2 < head.getBoundingClientRect().bottom); }, { passive: true }); });
}
/** 短信、消息都照 iPhone 的「信息」排：列表（蓝点 = 最后一条是对方发的、还没点开过，点开过的记在 D.read）和对话页。
 *  一个对话：同一个人连着发的只有最后一条带小尾巴，换人、隔了时间就隔开一点；群里别人说的第一条上面写名字 */
// 两条之间隔了一小时以上（或者不是同一天）才在中间写时间，和 iPhone 一样
export const far = (a, b) => { const day = t => String(t || '').replace(/\s*\d{1,2}:\d{2}.*$/, ''), min = t => { const m = /(\d{1,2}):(\d{2})/.exec(t || ''); return m ? m[1] * 60 + +m[2] : null; };
  return day(a) !== day(b) || min(a) == null || min(b) == null || Math.abs(min(b) - min(a)) >= 60; };
function messenger(threads, push, D, pop, o) {
  // 左滑露出已读 / 未读和删除（右滑是返回）：都只记在这部手机自己的数据里（D.hide / D.unread），你那边真的聊天不动
  const seen = D.read ||= [], hid = D.hide ||= [], marked = D.unread ||= [], k = x => o.key + x.title, N = s => D.nm?.[s] || s;   // 名字显示成带翻译的（gen.js 的 namesPeek）；认对话、记已读还用原来的名字
  const isNew = x => marked.includes(k(x)) || (!x.msgs[x.msgs.length - 1].me && !seen.includes(k(x)));
  const setNew = (x, on) => { marked.splice(0, marked.length, ...marked.filter(y => y !== k(x))); if (on) marked.push(k(x)); else if (!seen.includes(k(x))) seen.push(k(x)); saveRead(D); };
  threads = threads.filter(x => !hid.includes(k(x)));
  let unread = threads.filter(isNew).length;
  const open = (x, row) => { const L = x.msgs; if (isNew(x)) { setNew(x, false); unread--; row.classList.remove('is-new'); } push(x.title, [
    h('div.pk-top2.is-chat', h('button.pk-glass.pk-backpill', { 'aria-label': '返回', onclick: pop }, icon('back', 24, 2.4), unread ? h('em', unread) : null),
      h('div.pk-peer', ava(x.title, x.avatar), h('b.pk-glass', h('span', N(x.title)), icon('chevron', 12, 2.6)))),
    h('small.pk-meta', '信息 · ' + o.kind, h('br'), when(L[0].t, true)),
    L.map((m, i) => { const p = L[i - 1], n = L[i + 1], gap = p && far(p.t, m.t);
      return [gap ? h('small.pk-meta.is-gap', when(m.t, true)) : null, x.group && !m.me && (!p || gap || p.me || p.who !== m.who) ? h('small.pk-by', N(m.who)) : null,
        h('div.pk-bub' + (m.me ? '.is-me' : '') + (!n || n.me !== m.me || n.t !== m.t || far(m.t, n.t) || (x.group && n.who !== m.who) ? '.is-tail' : ''), m.text)]; }),
    o.spam && o.spam(x) ? h('div.pk-spam', h('span', '不认识此商家？'), h('button', '报告垃圾信息')) : null,
    h('div.pk-float', h('button.pk-glass.is-round', { 'aria-label': '更多' }, icon('plus', 22, 2.2)), h('div.pk-glass.pk-find', h('span', '信息 · ' + o.kind), icon('mic', 20, 2)))], 'is-raw.pk-sms'); };
  // 大标题和右上角按钮同一行；不要「编辑」（作者定的）
  const head = h('div.pk-top2.is-big', h('h1', o.title), h('div.pk-nt__r', h('button.pk-glass.is-round', { 'aria-label': '筛选' }, ink('lines', 22, 2.2))));
  return [head,
    h('div.pk-msgs', threads.map(x => { const last = x.msgs[x.msgs.length - 1], row = h('button.pk-msg' + (isNew(x) ? '.is-new' : ''), { onclick: () => open(x, row) },
      ava(x.title, x.avatar), h('div', h('b', h('span', N(x.title)), h('time', when(last.t)), icon('chevron', 14, 2.6)),
        h('span', x.draft ? [h('em.is-draft', '草稿'), x.draft] : x.group && !last.me ? [N(last.who), '：', last.text] : last.text)));   // 名字和内容分开放：各自切换，中间的冒号不会被吃掉
      // 已读 / 未读和删除都是左滑露出来；往右滑是返回（作者定的）
      // 没读的这条：按钮是「标成已读」（打勾）；读过的：「标成未读」（带点）
      const rd = on => on ? 'msgread' : 'msgunread';
      return swipe(row, [[rd(isNew(x)), '#007aff', w => { const on = !isNew(x); setNew(x, on); row.classList.toggle('is-new', on); unread += on ? 1 : -1; w.querySelector('.pk-swipe__b').replaceChildren(icon(rd(on), 22, 2)); }],
        ['trash', '#ff3b30', async w => { if (!await dialog({ title: '删除这段对话？', confirm: '删除', danger: true })) return; hid.push(k(x)); saveRead(D); gone(w); }]]); })),
    h('div.pk-float', h('div.pk-glass.pk-find', icon('search', 22, 2.4), h('span', '搜索'), icon('mic', 20, 2)), h('button.pk-glass.is-round', { 'aria-label': '写信息' }, icon('edit', 22, 2)))];
}

// TA 存的备注：电话里「联系人｜真名｜备注｜这是谁」；通话记录、短信里写的是真名，显示成备注（以前存的只有备注那一格，就照旧）
const nicks = D => new Map(of((D.apps.电话 || {}).rows || [], '联系人').filter(r => r.length > 3 && r[2]).map(r => [r[1], r[2]]));
export const PICS = new Map();   // 相册里画好的图：这次打开期间记着，不用每次再从存储里读
export const VIEWS = {
  // 相册：照 iPhone「照片」（作者录的视频）。底下两个标签：图库（五列小格子，最新的在最底下，一打开就在最底下）、精选集（「固定」的几个相簿：个人收藏、最近保存、地图、截屏、隐藏、最近删除）；右下角搜索。
  // 照片是 AI 写的一句画面，格子是按画面配色的渐变 + 小图标；点开大图左右滑换张，顶上日期药丸，底下缩略图条和「分享 | ♡ ⓘ 调整 | 删除」；
  // ⓘ 看信息（编号、尺寸这些按画面在手机这边编，不找 AI）；「调整」能真的套滤镜、调亮度对比度饱和度（存着，哪里看都带着）；⋯ 里「画出来」点一次用生图画一张；删除进「最近删除」
  相册: (R, push, D, pop) => {
    const hid = D.hide ||= [], fav = D.fav ||= [], fx = D.fx ||= {}, key = p => '相册:' + p.what, hue = t => [...t].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
    const no = el => Object.assign(el, { onclick: () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`) });
    const toP = r => ({ k: r[0], what: flat(r[1]), wide: /〔横〕/.test(r[1] || ''), t: r[2] || '', place: r[0] === '删除' ? '' : r[3] || '', why: r[0] === '删除' ? r[3] || '' : '', src: r[4] || '', who: r[6] || '', en: r[0] === '图库' && !/[\u3400-\u9fff]/.test(flat(r[5] || '')) ? flat(r[5] || '') : '' });
    const byT = (a, b) => ts(a.t) - ts(b.t);
    const lib = () => of(R, '图库').map(toP).filter(p => !hid.includes(key(p))).sort(byT);
    const binned = () => [...of(R, '删除').map(toP), ...[...of(R, '图库'), ...of(R, '隐藏')].map(toP).filter(p => hid.includes(key(p)))].filter(p => !hid.includes('相册删:' + p.what)).sort(byT);
    const kind = p => /截屏|截图/.test(p.src) ? 'shot' : p.src && !/相机/.test(p.src) ? 'app' : 'cam';
    const glyph = p => /自拍|合照|人像/.test(p.what) ? 'user' : { shot: 'grid', app: 'download', cam: 'camera' }[kind(p)];
    const n = p => [...p.what].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const picKey = p => photoKey(D.id, p.what);
    // 滤镜：每个是几样 CSS 滤镜 [名字, 套满时的值, 不套时的值]，力度 0~1 在两者之间取；调整的曝光、对比度、饱和度是 -100~100
    const FX = { 原片: [], 鲜明: [['saturate', 1.4, 1], ['contrast', 1.08, 1]], 鲜暖色: [['saturate', 1.3, 1], ['sepia', .2, 0]], 鲜冷色: [['saturate', 1.25, 1], ['hue-rotate', -14, 0]],
      反差: [['contrast', 1.35, 1]], 反差暖色: [['contrast', 1.3, 1], ['sepia', .28, 0]], 反差冷色: [['contrast', 1.3, 1], ['hue-rotate', -18, 0], ['saturate', .9, 1]],
      单色: [['grayscale', 1, 0]], 银色调: [['grayscale', 1, 0], ['contrast', 1.15, 1], ['brightness', 1.06, 1]], 黑白: [['grayscale', 1, 0], ['contrast', 1.5, 1]] };
    const css = e => !e ? '' : [...(FX[e.f] || []).map(([f, v, z]) => `${f}(${z + (v - z) * (e.k ?? 1)}${f === 'hue-rotate' ? 'deg' : ''})`),
      e.b ? `brightness(${1 + e.b / 200})` : '', e.c ? `contrast(${1 + e.c / 200})` : '', e.s ? `saturate(${1 + e.s / 100})` : ''].filter(Boolean).join(' ');
    const art = (p, cls = '', e = fx[key(p)]) => { const el = h('div.pk-ph__art' + cls, { style: { '--h': hue(p.what), filter: css(e) } }, icon(glyph(p), 22, 1.6), h('span', p.what));
      const show = u => { el.style.backgroundImage = `url("${u}")`; el.classList.add('is-drawn'); };
      if (PICS.has(picKey(p))) show(PICS.get(picKey(p))); else kvGet(picKey(p)).then(u => { if (u) { PICS.set(picKey(p), u); show(u); } }, () => {});
      el._show = show; return el; };
    const ymd = p => { const d = new Date(ts(p.t)); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
    const hm = p => (/(\d{1,2}:\d{2})/.exec(p.t) || [''])[0];
    // 药丸上的日子：今天 / 昨天 / 这一周的写星期几 / 再早写几月几号（照剧情时间）
    const day = p => { const t = ts(p.t); if (!t) return p.t; const d = new Date(t), now = time.isStory() ? time.story().date : new Date(), k = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
      return k === 0 ? '今天' : k === 1 ? '昨天' : k > 1 && k < 7 ? '星期' + '日一二三四五六'[d.getDay()] : `${d.getMonth() + 1}月${d.getDate()}日`; };
    // 大图：左右滑换张（滚动对齐），顶上日期药丸、底下缩略图和一排按钮跟着这张变
    const viewer = (L, i0, bin, again) => {
      let i = i0;
      const pill = h('div.pk-glass.pk-ph__pill'), pager = h('div.pk-ph__pager'), strip = h('div.pk-ph__strip'), card = h('div.pk-ph__info');
      const slides = L.map(p => h('div.pk-ph__slide', art(p, '.is-big'), h('p', p.what)));
      pager.append(...slides); strip.append(...L.map((p, j) => h('button', { onclick: () => go(j) }, art(p))));
      const meta = p => { const k = kind(p), x = n(p), mb = k === 'cam' ? (1.6 + x % 30 / 10).toFixed(1) + ' MB' : 300 + x % 600 + ' KB', t = ts(p.t), d = new Date(t);
        return [h('div.pk-ph__cap', p.what), h('b', t ? `${ymd(p)} 星期${'日一二三四五六'[d.getDay()]} ${hm(p)}` : p.t), h('small', ink('cloud', 16, 1.9), 'IMG_' + (1000 + x % 9000)),
          h('div.pk-ph__cam', h('div', h('b', k === 'cam' ? '后置摄像头' : k === 'shot' ? '截屏' : '无相机信息'), h('i', k === 'shot' ? 'PNG' : k === 'cam' ? 'HEIF' : 'JPEG')),
            h('small', k === 'cam' ? '主摄 — 24 mm ƒ1.78' : '无镜头信息'), h('small', (k === 'cam' ? '12 MP · 3024 × 4032 · ' : k === 'shot' ? '3 MP · 1179 × 2556 · ' : '2 MP · 1080 × 1920 · ') + mb),
            h('div.pk-ph__exif', ...(k === 'cam' ? ['ISO ' + (50 + x % 8 * 50), '24 mm', '0 ev', 'ƒ1.78', '1/' + (60 + x % 5 * 60) + ' s'] : ['-', '-', '-', '-', '-']).map(v => h('span', v)))),
          h('div.pk-ph__place', p.place || '没有位置'), k === 'app' ? h('div.pk-ph__row', icon('download', 16, 2), `从「${p.src.replace(/保存|下载|的/g, '').trim()}」保存`) : null,
          p.why ? h('div.pk-ph__row', icon('trash', 16, 2), p.why) : null]; };
      const paint = () => { const p = L[i]; if (!p) return;
        pill.replaceChildren(h('b', day(p)), h('small', hm(p)));
        [...strip.children].forEach((b, j) => b.classList.toggle('is-on', j === i)); strip.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
        heart.classList.toggle('is-on', fav.includes(key(p))); card.replaceChildren(...meta(p)); };
      const go = j => { pager.scrollTo({ left: j * pager.clientWidth, behavior: 'smooth' }); };
      pager.addEventListener('scroll', () => { const j = Math.round(pager.scrollLeft / pager.clientWidth); if (j !== i) { i = j; paint(); } }, { passive: true });
      const heart = h('button', { 'aria-label': '喜欢', onclick: () => { const k = key(L[i]), on = !fav.includes(k); fav.splice(0, fav.length, ...fav.filter(y => y !== k)); if (on) fav.push(k); heart.classList.toggle('is-on', on); saveRead(D); again(); } }, icon('heart', 22, 2));
      const tip = h('button', { 'aria-label': '信息', onclick: () => wrap.classList.toggle('is-info') }, icon('info', 22, 2));
      const adj = h('button', { 'aria-label': '调整', onclick: () => edit(L[i], e => { [slides[i], strip.children[i]].forEach(b => { b.firstChild.style.filter = css(e); }); again(); }) }, ink('adj', 22, 2));
      // 删除：照 iPhone 从垃圾桶那里冒出一小块说明 + 红字「删除照片」，点别处收起
      const ask = h('div.pk-ph__pop', { hidden: true }, h('p', bin ? '这张照片会被彻底删除，不能恢复。' : '这张照片会移到「最近删除」，30 天后彻底删除。'), h('button', { onclick: () => {
        ask.hidden = true; const p = L[i]; hid.push(bin ? '相册删:' + p.what : key(p)); saveRead(D);
        if (bin && !state.moments.some(m => m.pk === picKey(p))) { kvDel(picKey(p)).catch(() => {}); PICS.delete(picKey(p)); }   // 最近删除里再删：画好的图也真删掉（动态里用着这张的留着，不然动态跟着没图）
        L.splice(i, 1); slides.splice(i, 1)[0].remove(); strip.children[i].remove(); again();
        if (!L.length) return pop(); i = Math.min(i, L.length - 1); pager.scrollLeft = i * pager.clientWidth; paint(); } }, '删除照片'));
      const trash = h('button.pk-glass.is-round', { 'aria-label': '删除', onclick: e => { e.stopPropagation(); ask.hidden = !ask.hidden; } }, icon('trash', 22, 2));
      // 画笔：还没画的点一下就画（转圈时再点一下取消）；画过的先问一句，免得手滑又花一次钱
      const more = h('button.pk-glass.is-round', { 'aria-label': '画出来', onclick: () => !more._ac && painting.has(picKey(L[i])) ? toast('这张正在画') : (more._ac || !PICS.has(picKey(L[i])) ? Promise.resolve(1) : actionSheet('', [{ value: 'draw', label: '重画一张' }])).then(v => v && busy(more, async s => {
        const p = L[i], [pr, ref, cn] = lookOf(contact(D.id), `${p.what}，手机随手拍的照片${p.wide ? '〔横〕' : ''}`, p.en, resolveConn('image', 'peek'), p.who); painting.add(picKey(p));
        const u = await generateImage(pr, '查手机', cn, s, ref).finally(() => painting.delete(picKey(p)));
        if (!u) return; await kvSet(picKey(p), u); PICS.set(picKey(p), u); const j = L.indexOf(p); if (j >= 0) { slides[j].firstChild._show(u); strip.children[j].firstChild._show(u); } again(); toast('画好了');   // 画的时候可能划到别张、删了几张：按这张现在在哪贴
      }).catch(e => toast(e.message))) }, ink('brush', 22, 1.9));
      const wrap = h('div.pk-ph__view', { onclick: e => { if (!ask.contains(e.target)) ask.hidden = true; } }, pager, card);
      push('', () => [h('div.pk-top2.pk-ph__vtop', h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), pill, more), wrap,
        h('div.pk-ph__foot', strip, h('div.pk-ph__bar', no(h('button.pk-glass.is-round', { 'aria-label': '分享' }, ink('share', 22, 1.9))), h('div.pk-glass.pk-ph__mid', heart, tip, adj), trash), ask)], 'is-raw.pk-ph-full');
      requestAnimationFrame(() => { pager.scrollLeft = i * pager.clientWidth; paint(); });
    };
    // 调整（照 iPhone 的编辑）：上面「取消 | 完成」，中间照片，底下两个标签：调整（曝光、对比度、饱和度，拖刻度尺）、滤镜（一排小图，选了拖刻度尺调力度）
    const edit = (p, done) => {
      const old = fx[key(p)] || {}, e = { f: '原片', k: 1, b: 0, c: 0, s: 0, ...old };
      let tab = '滤镜', knob = 'b';
      const pic = art(p, '.is-big', e), label = h('span.pk-ph__fname'), head = h('b'), tools = h('div.pk-ph__tools'), ruler = h('input.pk-ph__ruler', { type: 'range' });
      const face = k => (e[k] ? String(Math.round(e[k])) : ink({ b: 'sun', c: 'half', s: 'sat' }[k], 22, 1.9));   // 圆钮里：没调是图标，调了是数
      const look = () => { pic.style.filter = css(e); label.textContent = tab === '滤镜' && e.f !== '原片' ? e.f : ''; };
      const set = () => { const f = tab === '滤镜'; head.textContent = tab; Object.assign(ruler, f ? { min: 0, max: 100, value: e.k * 100 } : { min: -100, max: 100, value: e[knob] }); ruler.hidden = f && e.f === '原片';
        tabs.forEach(b => b.classList.toggle('is-on', b.dataset.t === tab));
        tools.replaceChildren(...(f ? Object.keys(FX).map(k => h('button' + (k === e.f ? '.is-on' : ''), { onclick: () => { e.f = k; e.k = 1; set(); look(); } }, art(p, '', { f: k }), h('small', k)))
          : [['b', '曝光'], ['c', '对比度'], ['s', '饱和度']].map(([k, t]) => h('button.pk-ph__knob' + (k === knob ? '.is-on' : ''), { onclick: () => { knob = k; set(); } }, h('i', face(k)), h('small', t))))); };
      ruler.addEventListener('input', () => { if (tab === '滤镜') e.k = ruler.value / 100; else { e[knob] = +ruler.value; tools.querySelector('.is-on i').replaceChildren(face(knob)); } look(); });
      const tabs = ['调整', '滤镜'].map(t => h('button', { dataset: { t }, onclick: () => { tab = t; set(); look(); } }, ink(t === '调整' ? 'adj' : 'fx', 22, 1.9), h('small', t)));
      const same = () => ['f', 'k', 'b', 'c', 's'].every(k => (old[k] ?? { f: '原片', k: 1 }[k] ?? 0) === e[k]);
      const quit = async () => { if (same() || await dialog({ title: '确定要放弃更改吗？', confirm: '放弃更改', danger: true })) pop(); };
      const save = () => { if (e.f === '原片' && !e.b && !e.c && !e.s) delete fx[key(p)]; else fx[key(p)] = { f: e.f, k: e.k, b: e.b, c: e.c, s: e.s }; saveRead(D); pop(); done(e); };
      set(); look();
      push('', () => [h('div.pk-top2.pk-ph__etop', h('button.pk-glass', { onclick: quit }, '取消'), head, h('button.pk-glass.is-ok', { onclick: save }, '完成')),
        h('div.pk-ph__stage', pic, label), h('div.pk-ph__efoot', tools, ruler, h('div.pk-ph__etabs', ...tabs))], 'is-raw.pk-ph-full.pk-ph-edit');
    };
    // 一页格子（相簿 / 搜索）：三列；大图里删了一张、改了样子，格子跟着重排（again）
    const grid = (L, bin, again, cls = '') => h('div.pk-ph__grid' + cls, L.map((p, j) => h('button', { onclick: () => viewer(L, j, bin, again) }, art(p))));
    // 点「固定」里的一个：上面是最新一张的大封面（相簿名、几张），下面三列格子；地图按地点一段一段
    const album = (t, get, bin) => { const sb = h('div.pk-ph__sub'), again = () => { const L = get(), c = L[L.length - 1];
        sb.replaceChildren(h('div.pk-ph__cover', c ? art(c, '.is-big') : h('div.pk-ph__art.is-big.is-empty'), h('b', t), h('small', L.length + ' 张')),
          ...(t === '地图' ? groupBy(L.map(p => [p.place, p]), 0).flatMap(([pl, ps]) => [h('h3.pk-ph__sec', pl), grid(ps.map(x => x[1]), bin, again, '.is-3')]) : [L.length ? grid(L, bin, again, '.is-3') : h('p.pk-ph__none', '没有照片')]));
        paintMain(); };
      again(); push('', () => [h('div.pk-top2.pk-ph__atop', h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4))), sb], 'is-raw.pk-ph-al'); };
    const PIN = [['个人收藏', () => lib().filter(p => fav.includes(key(p)))], ['最近保存', () => lib().filter(p => kind(p) === 'app')], ['地图', () => lib().filter(p => p.place)],
      ['截屏', () => lib().filter(p => kind(p) === 'shot')], ['隐藏', () => of(R, '隐藏').map(toP).filter(p => !hid.includes(key(p))).sort(byT), 'lock'], ['最近删除', binned, 'trash', true]];
    const tile = ([t, get, lock, bin]) => { const L = get(), c = L[L.length - 1];
      return h('button.pk-ph__tile', { onclick: () => album(t, get, bin) }, lock || !c ? h('div.pk-ph__art.is-empty', icon(lock || 'image', 30, 1.6)) : art(c), h('b', t), t === '个人收藏' ? h('i', icon('heart', 13, 2.4)) : null); };
    const search = () => { const box = h('div.pk-ph__sub'), q = h('input.pk-ph__q', { type: 'search', placeholder: '搜索', oninput: () => {
        const k = q.value.trim(), L = k ? lib().filter(p => (p.what + p.place + p.src).includes(k)) : []; box.replaceChildren(k ? L.length ? grid(L, false, () => {}, '.is-3') : h('p.pk-ph__none', '没有结果') : ''); } });
      push('', () => [h('div.pk-top2.pk-ph__atop', h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), h('label.pk-glass.pk-ph__qbox', icon('search', 17, 2.2), q)), box], 'is-raw.pk-ph-al');
      requestAnimationFrame(() => q.focus()); };
    const ava0 = contact(D.id)?.avatar;
    const box = h('div.pk-ph__main'), title = h('div.pk-ph__title'), right = h('div.pk-ph__tr'), top = h('div.pk-top2.pk-ph__top', title, right), bar = h('div.pk-float.pk-ph__float');
    let tab = '图库', mode = '全部';
    const newFirst = () => !!peekCfg().phNew, body = () => box.closest('.pk-app__body'), toEnd = () => { const b = body(); if (b) b.scrollTop = newFirst() ? 0 : b.scrollHeight; };
    // 换样子时照 iPhone：旧的缩小、变糊、淡掉，新的从稍大变清楚；底栏选中的那颗玻璃滑过去、图库按钮和两个标签互相变形（浏览器不支持就直接换）
    const vt = fn => document.startViewTransition ? document.startViewTransition(fn) : fn();
    const pickDay = () => { const by = groupBy(lib().filter(p => ts(p.t)).reverse().map(p => [ymd(p), p]), 0);
      return by.length ? by.map(([d, ps]) => h('button', { onclick: () => { shut(); album(d, () => lib().filter(p => ts(p.t) && ymd(p) === d)); } }, h('span', `${d.slice(5)} · ${ps.length} 张`))) : [h('small', '照片都没有日期')]; };
    // 筛选键：照 iPhone 从按钮那里长出来的玻璃菜单；「选一天」在菜单里往下展开
    let menu = null;
    const shut = () => { const m = menu; menu = null; if (m) m.animate([{}, { opacity: 0, scale: .6, filter: 'blur(6px)' }], { duration: 180, easing: 'ease-in' }).finished.then(() => m.remove()); };
    const order = v => { shut(); if (newFirst() !== v) vt(() => { peekCfg().phNew = v; commit('apps'); paintMain(); toEnd(); }); };
    const openMenu = () => { if (menu) return shut();
      const days = h('div.pk-ph__days-m'), more = h('button.pk-ph__more', { onclick: () => { const on = !days.childElementCount; const h0 = menu.offsetHeight; days.replaceChildren(...on ? pickDay() : []); more.classList.toggle('is-on', on);
        menu.animate([{ height: h0 + 'px' }, { height: menu.offsetHeight + 'px' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' }); } }, h('span', '选一天'), icon('chevron', 16, 2.2));
      menu = h('div.pk-ph__menu', [[true, '从新到旧'], [false, '从旧到新']].map(([v, t]) => h('button', { onclick: () => order(v) }, h('i', newFirst() === v ? icon('check', 16, 2.4) : ''), h('span', t))), h('hr'), more, days);
      top.append(menu);
      setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!menu || menu.contains(e.target)) return; if (!sort.contains(e.target)) shut(); document.removeEventListener('pointerdown', off, true); }, true)); };
    const sort = h('button.pk-glass.is-round', { 'aria-label': '查看方式', onclick: openMenu }, ink('lines', 22, 2.2));
    const seg = [['年', '年'], ['月', '月'], ['全部', '全部']].map(([m, t]) => h('button', { onclick: () => mode !== m && vt(() => { mode = m; paintMain(); toEnd(); }) }, t));
    const go = t => vt(() => { tab = t; paintMain(); if (t === '图库') toEnd(); else body().scrollTop = 0; });
    const paintBar = () => { const L = tab === '图库', search0 = h('button.pk-glass.is-round', { 'aria-label': '搜索', style: { viewTransitionName: 'pkph-q' }, onclick: search }, icon('search', 22, 2.2));
      bar.replaceChildren(L ? h('button.pk-glass.is-round.pk-ph__lib', { 'aria-label': '精选集', style: { viewTransitionName: 'pkph-tab' }, onclick: () => go('精选集') }, ink('lib', 24, 1.9)) : null,
        L ? h('div.pk-glass.pk-ph__seg', { style: { viewTransitionName: 'pkph-seg', '--i': ['年', '月', '全部'].indexOf(mode) } }, h('i', { style: { viewTransitionName: 'pkph-ind' } }), ...seg) : null,
        L ? null : h('div.pk-glass.pk-ph__tabs', { style: { viewTransitionName: 'pkph-tab' } }, [['图库', 'lib'], ['精选集', 'coll']].map(([t, g]) => h('button' + (t === tab ? '.is-on' : ''), { onclick: () => t !== tab && go(t) }, ink(g, 22, 1.9), h('small', t)))),
        L ? null : h('i'), search0);
      seg.forEach((b, j) => b.classList.toggle('is-on', j === ['年', '月', '全部'].indexOf(mode))); };
    // 标题下面的日期照 iPhone 跟着滚动变：写的是现在看得到的那几排照片是哪几天拍的（同一年的后半截不再写年）
    let shown = [];
    const span = (p, q) => { const [a, z] = [p, q].filter(x => x && ts(x.t)).sort((x, w) => ts(x.t) - ts(w.t)).map(ymd), y = a && a.slice(0, 5); return !a ? '' : a === z || !z ? a : `${a} 至 ${z.startsWith(y) ? z.slice(5) : z}`; };
    const dates = () => { const b = body(), g = box.firstElementChild, s = title.lastElementChild; if (!b || !s || mode !== '全部' || tab !== '图库' || !g || !g.firstElementChild) return;
      const rh = g.firstElementChild.offsetHeight + 2, r0 = Math.max(0, Math.floor((b.scrollTop + top.offsetHeight - g.offsetTop - 44) / rh)), r1 = Math.floor((b.scrollTop + b.clientHeight - g.offsetTop - 44) / rh);
      const t = span(shown[r0 * 5], shown[Math.min(shown.length - 1, r1 * 5 + 4)]); if (t && s.textContent !== t) s.textContent = t; };
    const paintMain = () => { const L = lib(); shut(); paintBar(); top.classList.toggle('is-dim', tab === '图库' && L.length > 0);
      if (tab === '精选集') { title.replaceChildren(h('b', '精选集'), h('small', L.length + ' 张照片'));
        right.replaceChildren(no(h('button.pk-glass.is-round', { 'aria-label': '更多' }, ink('more', 22, 2.8))), ava('', ava0));
        box.replaceChildren(h('div.pk-ph__coll', h('h3.pk-ph__sec', '固定'), h('div.pk-ph__tiles', PIN.map(tile)))); return; }
      title.replaceChildren(h('b', '图库'), h('small', span(L[0], L[L.length - 1])));
      right.replaceChildren(sort, no(h('button.pk-glass', '选择')));
      if (mode === '全部') { const O = shown = newFirst() ? [...L].reverse() : L;
        box.replaceChildren(h('div.pk-ph__grid', O.map((p, j) => h('button', { onclick: () => viewer(O, j, false, paintMain) }, art(p))))); requestAnimationFrame(dates); }
      else { const by = groupBy(L.map(p => { const t = ts(p.t), d = new Date(t); return [!t ? '更早' : mode === '年' ? d.getFullYear() + '年' : `${d.getFullYear()}年${d.getMonth() + 1}月`, p]; }), 0);
        box.replaceChildren(h('div.pk-ph__cards', by.map(([k, ps]) => h('button.pk-ph__card', { onclick: () => vt(() => { mode = '全部'; paintMain(); toEnd(); }) }, art(ps[ps.length - 1][1], '.is-big'), h('b', k), h('small', ps.length + ' 张'))))); } };
    paintMain();
    // 顶上照 iPhone 是透明的：照片滑到标题底下时才垫一层渐变的毛玻璃，字变白
    requestAnimationFrame(() => { const b = body(); if (!b) return; toEnd(); b.style.viewTransitionName = 'pkph-body';
      const up = () => { top.classList.toggle('is-over', b.scrollTop > 2); dates(); }; b.addEventListener('scroll', up, { passive: true }); up(); });
    return [top, box, bar];
  },
  // AI：一个群，TA 和六个 AI，白底蓝泡。一行：时间｜谁说的｜内容；「系统」是中间的小灰字，「DeepSeek（想）」是它答之前露出来的那段，收着，点一下展开。以前一对一的那种（四格）不显示了
  // 头像默认是名字的第一个字，点一下换成自己的图（各家的图标自己传；存在 kv 的 peek:aiava，看谁的手机都一样），有图的不再写名字
  AI: (R, push, D) => {
    const L = aiRows(R, D.name), box = h('div.pk-ais');
    const show = n => box.querySelectorAll('[data-ai]').forEach(e => { if (e.dataset.ai !== n) return; if (e.tagName === 'SMALL') e.hidden = !!AIPICS[n]; else { e.style.backgroundImage = AIPICS[n] ? `url("${AIPICS[n]}")` : ''; e.style.backgroundColor = AIPICS[n] ? 'transparent' : ''; e.textContent = AIPICS[n] ? '' : n[0]; } });
    const pick = async n => {
      try { await aiReady; } catch (e) { return toast('头像读不出来：' + e.message); }   // 没读到以前存的就别存：会把别的头像盖掉
      const v = AIPICS[n] ? await actionSheet(n, [{ value: 'new', label: '换一张' }, { value: 'off', label: '不用图', danger: true }]) : 'new'; if (!v) return;
      if (v === 'off') delete AIPICS[n];
      else { const f = await pickFile(), u = f && await cropImage(f, 1, 120, true); if (!u) return; AIPICS[n] = u; }
      show(n); kvSet('peek:aiava', AIPICS).catch(e => toast('头像没存上：' + e.message));
    };
    box.append(...L.map((m, i) => { const p = L[i - 1], gap = !p ? !!m.t : !!(m.t && p.t) && far(p.t, m.t), first = !p || gap || p.who !== m.who || p.me;   // 漏写时间的行不当成隔开了
      return [gap ? h('small.pk-meta.is-gap', when(m.t, true)) : null,
        m.who === '系统' ? h('small.pk-meta.is-gap', m.text) : m.me ? h('div.pk-bub.is-me', m.text)
          : h('div.pk-ai', first ? h('button.pk-ai__ava', { 'data-ai': m.who, 'aria-label': m.who + '的头像', style: { '--c': AIHUE[m.who] || '#8e8e93' }, onclick: () => pick(m.who) }) : h('i.pk-ai__ava'),
            h('div', first ? h('small.pk-by', { 'data-ai': m.who }, m.who) : null, m.think ? h('details.pk-ai__think', h('summary', `已深度思考（用时 ${Math.max(2, Math.round(m.text.length / 9))} 秒）`), h('div', m.text)) : h('div.pk-bub', m.text)))]; }).flat());
    [...new Set(L.filter(m => !m.me).map(m => m.who))].forEach(show);
    return [box];
  },
  屏幕使用时间: R => { const max = Math.max(...R.map(r => +r[1] || 0), 1), all = R.reduce((a, r) => a + (+r[1] || 0), 0), hm = m => (m >= 60 ? Math.floor(m / 60) + ' 小时 ' : '') + (m % 60) + ' 分钟';
    return [h('div.pk-day', '今天'), h('div.pk-card', h('b.pk-big', hm(all))), list(R.map(([n, m]) => h('div.pk-row', h('div', h('b', n), h('i.pk-bar', { style: { width: (+m || 0) / max * 100 + '%' } })), h('time', hm(+m || 0)))))]; },
  // 备忘录：照 iPhone 的「备忘录」（作者录的视频）：文件夹 → 这个文件夹里的便签（按多久以前分段）→ 一条便签。
  // 一行：便签｜标题｜日期｜文件夹｜正文；清单的正文是一样一样的（√ 办了、○ 没办）；草稿第四格是写给谁；共用第四格是和谁共用，正文每行开头「名字：」是谁写的；
  // 已删｜标题｜哪天删的｜正文 是 TA 自己删掉、还在「最近删除」里的；心声｜情绪｜话 是上了锁的那条。哪一行前面写了「划掉：」就划掉。以前存的便签没有文件夹那一格，涂鸦不显示了
  // 你自己的备忘录 App（apps/memo）也用这一套：D.write / D.tick / D.del / D.share 给了就能写、能勾、能删、能选和谁共用；每一页都是现算的，改完能原地重画
  备忘录: (R, push, D, pop) => {
    const now = time.isStory() ? time.story().date : new Date(), TICK = /^([√✓✔☑○◯□☐]|\[[ xX]\])\s*/, CUT = /^划掉[:：]\s*/, BY = /^([^：:]{1,12})[：:]\s*/, HUE = ['#ffd60a', '#ff6482', '#64d2ff', '#bf5af2'];
    const day = t => { const m = DT.exec(t || '') || /()(\d{1,2})[-/.月](\d{1,2})/.exec(t || ''); return m ? new Date(+m[1] || now.getFullYear(), m[2] - 1, +m[3]) : null; };
    const calc = () => { const heart = R.find(r => r[0] === '心声');
      const all = [...(heart ? [{ r: heart, k: '心声', t: '私密', d: '', f: '', moods: heart[1] || '', body: heart[2] || '' }] : []),
        ...R.filter(r => r[0] !== '心声' && r[0] !== '涂鸦').map(r0 => { const k = ['便签', '清单', '草稿', '共用', '已删'].includes(r0[0]) ? r0[0] : '', r = k ? r0.slice(1) : r0;
          return r.length < 4 ? { r: r0, k: k === '已删' ? k : '便签', t: r[0], d: r[1], f: '', body: r[2] || '' } : { r: r0, k: k || '便签', t: r[0], d: r[1], f: k === '草稿' || k === '共用' ? '' : r[2] || '', to: r[2], body: r[3] || '' }; }).sort((a, b) => (day(b.d) || 0) - (day(a.d) || 0))];
      return { notes: all.filter(n => n.k !== '已删'), bin: all.filter(n => n.k === '已删') }; };
    const lines = n => n.body.split('//').map(x => x.trim()).filter(Boolean), fo = n => { const [a, z] = untr(n.f); return /^备忘录$/.test((z || a).trim()) ? '' : a.trim(); };   // 没写文件夹的就在「备忘录」里：AI 写明了「备忘录」（中文那半是也算）的也算同一个
    const sec = n => { const d = day(n.d); if (n.r?.[7]) return '置顶'; if (n.k === '心声') return ''; if (!d) return '更早'; const ago = (now - d) / 864e5;
      return ago < 7 ? '过去 7 天' : ago < 30 ? '过去 30 天' : d.getFullYear() === now.getFullYear() ? d.toLocaleDateString('zh-CN', { month: 'long' }) : d.getFullYear() + ' 年'; };
    const back = () => h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 24, 2.4));
    // TA 手机里的清单也能勾：改的是查手机存的那份（重新生成才换掉）
    const keep = () => (D.keep ? D.keep() : edit(D.id, d => { if (D.apps.备忘录) d.apps.备忘录 = D.apps.备忘录; }).catch(e => toast('没存上：' + e.message)));
    const tick = (r, i, dot) => { const L = r[4].split('//').map(x => x.trim()).filter(Boolean), on = !dot.classList.contains('is-done'), was = r[4], b = (D.apps.备忘录?.base || []).find(x => x[0] === r[0] && x[1] === r[1] && x[4] === was);
      L[i] = L[i].replace(/[√✓✔☑○◯□☐]/, on ? '√' : '○'); r[4] = L.join('//'); if (b) b[4] = r[4]; dot.classList.toggle('is-done', on); keep(); };   // 这层之前就有的那条（base 里也有）一起勾上：同一层楼再生成时勾不会丢
    // TA 的手机上点这些（写、分享、更多、清单…）：不让动，只说一句（你自己的备忘录照常用）
    const no = el => (D.del ? el : Object.assign(el, { onclick: () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`) }));
    const write = x => no(h('button.pk-glass.is-round', { 'aria-label': '写备忘录', onclick: D.write && (() => D.write(x)) }, icon('edit', 22, 2)));
    // 共用的：你涂你的颜色（默认黄），TA 涂 TA 的印象色（映像里挑，没挑过从头像取；两个太像就把 TA 的换开），别的人按顺序分
    const folks = n => { const L = sharedWith(n.r || []).map(contact).filter(Boolean); return L.length ? L : [contact(D.id)].filter(Boolean); };
    const inkBy = (n, by, who) => { const cs = folks(n), ks = inksFor(cs), k = cs.findIndex(c => [c.name, c.nick, c.remark, nameOf(c)].includes(by));
      return by === myName() ? ks[0] : k >= 0 ? ks[k + 1] : HUE[(who.indexOf(by) + 1) % 4]; };
    // 谁建的：第十二格记着；以前的没记，看第一行是谁写的
    const maker = n => { const k = n.r?.[11], c = k && k !== 'me' && contact(k), first = BY.exec(n.body.split('//')[0] || '');
      const who = k === 'me' ? myName() : c ? nameOf(c) : first ? first[1] : ''; return D.del && who === myName() ? '我' : who; };
    // 一行：共用的先认是谁写的（每个人一个颜色），再认打没打勾、是不是划掉的；网址标成链接
    // 前面的「谁：」、勾、「划掉：」中文翻译那半也带着一份：一起去掉，不然点「译」后圈后面又冒出一个 √
    const both = (x, re) => x.replace(re, '').replace(new RegExp('([[［【]翻译[:：]\\s*)' + re.source.slice(1)), '$1');
    // 长按一张画 / 照片：你自己的备忘录里弹「接着画 / 删除这张」，共用里 TA 画的是「让 TA 重新回 / 删除这张」；第几行按长按那一刻现找（新画的也认得）
    const at = (n, key) => String(n.r[4] || '').split('//').map(x => x.trim()).filter(Boolean).findIndex(x => x.endsWith('✎' + key));
    const inkMenu = (im, n, by) => onLongPress(im, () => actionSheet('', [by ? { value: 'again', label: `让 ${by} 重新回` } : { value: 'draw', label: '接着画' }, { value: 'del', label: '删除这张', danger: true }])
      .then(v => v === 'draw' ? D.draw(n.r, null, im.dataset.key, im, x => wire(x, n)) : v && at(n, im.dataset.key) >= 0 && D.unsay(n.r, at(n, im.dataset.key), v === 'again')));
    const wire = (im, n) => { im.onclick = () => play(im); if (D.draw) D.unsay ? inkMenu(im, n) : onLongPress(im, () => D.draw(n.r, null, im.dataset.key, im, x => wire(x, n))); return im; };
    const para = (x, n, who, i) => { let by = '', done = null, m;
      if (n.k === '共用' && (m = BY.exec(x))) { by = m[1]; x = both(x, BY); if (!who.includes(by)) who.push(by); }
      if ((m = TICK.exec(x) || TICK.exec(TR.exec(x)?.[1] || ''))) { done = /[√✓✔☑xX]/.test(m[1]); x = both(x, TICK); }   // 勾只写在了中文那半里的也认
      const k = INKLINE.exec(x)?.[1];   // 画：和字一样占一行，点了接着画（你自己的）
      // 画：点一下一笔一笔再放一遍；你自己的备忘录里长按你画的，接着画
      if (k) { const im = k.startsWith('memo-draw:svg') ? taInk(k) : wire(inkImg(k), n); if (D.unsay && by && by !== myName() && k.startsWith('memo-draw:svg')) inkMenu(im, n, by);
        return h('figure.pk-nt__fig', by ? { dataset: { by }, style: { '--c': inkBy(n, by, who) } } : null, by && h('small', by), im); }
      const cut = CUT.test(x); x = both(x, CUT);
      const p = h('p' + (done != null ? '.is-todo' : '') + (cut ? '.is-cut' : ''), by ? { dataset: { by }, style: { '--c': inkBy(n, by, who) } } : null, done != null && h('i' + (done ? '.is-done' : ''), { role: 'button', onclick: e => (D.tick || tick)(n.r, i, e.currentTarget) }), by && h('small', by),
        h('span', x.split(/(https?:\/\/[^\s[\]]+)/).map((v, i) => i % 2 ? h('u', v) : v)));
      // 共用的：长按别人写的那一句，删掉，或者删掉让 TA 重新回（你自己的备忘录）
      if (D.unsay && by && by !== myName()) onLongPress(p, () => actionSheet('', [{ value: 'again', label: `让 ${by} 重新回` }, { value: 'del', label: '删除这句', danger: true }]).then(v => v && D.unsay(n.r, i, v === 'again')));
      return p; };
    const open = n0 => push(n0.t, () => { const S = calc(), n = [...S.notes, ...S.bin].find(x => x.r === n0.r) || n0, m = DT.exec(n.d || ''), who = [];
      const body = h('div.pk-nt__lines', lines(n).map((x, i) => para(x, n, who, i)));   // 名字默认不写，点顶上的小人才出来
      // 共用的：一排小圆点写着谁是什么颜色（好几个人一起记时光看颜色分不清）
      const key = () => { const cs = folks(n), ks = inksFor(cs); return h('div.pk-nt__key', [[D.del ? '我' : myName(), ks[0]], ...cs.map((c, i) => [nameOf(c), ks[i + 1]])].map(([nm, c]) => h('span', { style: { '--c': c } }, nm))); };
      let legend = n.k === '共用' ? key() : null;
      if (legend) folks(n).forEach(c => autoInk(c).then(ch => { if (!ch) return; body.querySelectorAll('[data-by]').forEach(p => p.style.setProperty('--c', inkBy(n, p.dataset.by, who))); const L = key(); legend.replaceWith(L); legend = L; }, () => {}));   // 头像第一次取色：取好只换颜色
      return [h('div.pk-top2', back(), h('div.pk-glass.pk-nt__pill', n.k === '共用' && h('button', { 'aria-label': '谁写的', onclick: () => body.classList.toggle('is-who') }, icon('users', 22, 1.9)),
          D.share ? h('button.is-ink', { 'aria-label': '和谁共用', onclick: () => D.share(n.r) }, ink('share', 22, 1.9)) : no(ink('share', 22, 1.9)), h('button.is-ink', { 'aria-label': '更多', onclick: () => more(n) }, ink('more', 22, 2.8)))),
        h('time.pk-nt__date', (m ? `${m[1]}年${+m[2]}月${+m[3]}日${m[4] ? ` ${m[4].padStart(2, '0')}:${m[5]}` : ''}` : n.d) + (n.k === '共用' ? ' — 共享' : '')), n.t ? h('h1', n.t) : null,
        n.k === '心声' ? [h('small.pk-unlock', icon('lock', 14, 2.2), '已用面容解锁'), h('div.pk-moods', moods(n.moods).map(x => h('span', x)))] : null,
        n.k === '共用' ? h('small.pk-nt__to', (m => { const to = (n.to || '别人').split('、').filter(x => x !== m); return (m ? `${m}创建 · ` : '') + (to.length ? `与 ${to.join('、')} 共用` : '共用'); })(maker(n))) : null, legend, body,
        // 底下一排：清单（进去在最后加一行 ○）、放照片（接在最后，和画一样占一行）、画画；TA 的手机上点了只说一句
        h('div.pk-float', D.todo ? h('div.pk-glass.pk-nt__pill', h('button.is-ink', { 'aria-label': '清单', onclick: () => D.todo(n.r) }, ink('todo', 22, 1.9)),
          h('button.is-ink', { 'aria-label': '放照片', onclick: () => D.clip(n.r).then(x => x && body.append(para(x, n, who, n.r[4].split('//').map(y => y.trim()).filter(Boolean).length - 1))) }, ink('clip', 22, 1.9)),
          h('button.is-ink', { 'aria-label': '画画', onclick: () => D.draw(n.r, body, '', null, x => wire(x, n)) }, ink('pen', 22, 1.9)))
          : no(h('div.pk-glass.pk-nt__pill', ink('todo', 22, 1.9), ink('clip', 22, 1.9), ink('pen', 22, 1.9))), h('i'), write(n.r))]; }, 'is-raw.pk-nt.is-doc');
    // 这是 TA 的手机：左滑能看到删除，点了不让删（你自己的备忘录才真的删）
    const inBase = r => (D.apps.备忘录?.base || []).find(x => x[0] === r[0] && x[1] === r[1] && x[4] === r[4]);
    const nope = () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`);
    // TA 手机里翻到不想要的能删（删的是查手机存的那份，重新生成时只加新的、不会再写回来）；和你共用的那几张在你自己的备忘录里删
    const drop = D.drop || (async rs => { const src = D.apps?.备忘录?.rows || [], mine = rs.filter(r => src.includes(r));
      if (!mine.length) { toast('共用的去你自己的备忘录里删'); return false; }
      if (!await dialog({ title: mine.length > 1 ? `删除 ${mine.length} 条备忘录？` : '删除这条备忘录？', confirm: '删除', danger: true })) return false;
      mine.forEach(r => { const b = inBase(r); if (b) D.apps.备忘录.base.splice(D.apps.备忘录.base.indexOf(b), 1); src.splice(src.indexOf(r), 1); R.splice(R.indexOf(r), 1); }); keep(); });
    const del = D.del || ((r, w) => drop([r]).then(ok => { if (ok !== false && w) gone(w); }));
    const pin = (r, w) => { const b = inBase(r); r[7] = r[7] ? 0 : 1; if (b) b[7] = r[7]; keep(); w.closest('.pk-nt__cards')?._paint(); };
    // 长按一条：后面变暗，这一条放大给你看，底下一组菜单（照 iPhone）；TA 的手机上只有置顶、复制能用
    const menu = (n, w) => { const L = w.closest('.pk-app'), close = () => ov.remove();
      const act = (ic, label, fn, red) => h('button' + (red ? '.is-red' : ''), { onclick: () => { close(); fn(); } }, icon(ic, 20, 2), h('small', label));
      const line = (ic, label, fn) => h('button.pk-ctx__li', { onclick: () => { close(); fn(); } }, icon(ic, 18, 2), label);
      const ov = h('div.pk-ctx', { onclick: e => { if (e.target === ov) close(); } },
        h('div.pk-ctx__card', n.t ? h('b', n.t) : null, lines(n).slice(0, 14).map(x => h('p', bare(n, x)))),
        h('div.pk-ctx__menu', h('div.pk-ctx__acts', act('share', '共享', D.share ? () => D.share(n.r) : nope), act('folder', '移动', D.move ? () => D.move([n.r]) : nope), act('trash', '删除', () => del(n.r, w), true)),
          n.k !== '已删' && n.r ? line('pin', n.r[7] ? '取消置顶备忘录' : '置顶备忘录', () => pin(n.r, w)) : null,
          line('note', '复制备忘录', () => copy(n))));
      L.append(ov); trs(ov); };
    const copy = n => navigator.clipboard.writeText([n.t, ...lines(n).map(x => bare(n, x))].filter(Boolean).join('\n')).then(() => toast('已复制'), () => toast('复制不了'));
    // 打开的那一条右上角「⋯」：和长按那组一样（最近删除里的多一个「恢复」）；删了就退回列表
    const more = async n => { const bin = n.k === '已删', v = await actionSheet('', [bin && D.restore && { value: 'back', label: '恢复' }, !bin && n.r && { value: 'pin', label: n.r[7] ? '取消置顶' : '置顶' },
      !bin && D.move && n.k !== '共用' && { value: 'move', label: '移动' }, !bin && D.share && { value: 'share', label: '共享' }, { value: 'copy', label: '复制' }, n.r && { value: 'del', label: '删除' }].filter(Boolean));
      if (v === 'back') { D.restore(n.r); pop(); } else if (v === 'pin') { n.r[7] = n.r[7] ? 0 : 1; keep(); } else if (v === 'move') D.move([n.r]); else if (v === 'share') D.share(n.r); else if (v === 'copy') copy(n);
      else if (v === 'del') { await del(n.r); if (!R.includes(n.r) || !bin && n.r[0] === '已删') pop(); } };
    // 列表里那一行：前面的名字、勾、「划掉：」都不要（翻译那半里的也去掉）
    const bare = (n, x) => both(both(n.k === '共用' ? both(x, BY) : x, TICK), CUT).replace(/✎memo-draw:(pic)?\S+$/, (_, p) => (p ? '［照片］' : '［画］'));
    const row = (n, all) => Object.assign(swipe(h('button.pk-nt__row' + (n.r && n.r[6] ? '.is-new' : ''), { onclick: e => { const c = e.currentTarget.closest('.pk-nt__cards'); if (c?._pick) return c._pick(n, e.currentTarget);
      if (D.seen && n.r[6]) { e.currentTarget.classList.remove('is-new'); D.seen(n.r); } open(n); } }, h('b', n.t || bare(n, lines(n)[0] || '新建备忘录')),
      h('span', n.d && h('time', n.k === '已删' && day(n.d) ? `还剩 ${Math.max(1, 30 - Math.floor((now - day(n.d)) / 864e5))} 天` : when(n.d)), n.k === '心声' ? [icon('lock', 13, 2.2), '已锁定'] : bare(n, lines(n)[n.t ? 0 : 1] || '无更多文本')),
      n.k === '共用' ? h('small', icon('users', 14, 1.8), `与 ${n.to || '别人'} 共用`) : all && h('small', ink('folder', 14, 1.8), n.f || '备忘录'), n.r && drawn(n.r)[0] && pic(drawn(n.r)[0], 'pk-nt__thumb')),
      // 置顶也放进左滑；往右滑是返回（作者定的）
      [...n.r && n.k !== '已删' ? [['pin', '#ff9f0a', w => pin(n.r, w), n.r[7] ? '取消置顶' : '置顶']] : [], ['share', '#0a84ff', () => (D.share ? D.share(n.r) : nope()), '共享'], ['folder', '#5e5ce6', () => (D.move ? D.move([n.r]) : nope()), '移动'], ['trash', 'var(--tint)', w => del(n.r, w), '删除']]), { _q: (n.t + n.body + n.f).toLowerCase(), _n: n });
    let fold = false;   // 「置顶」那一段收起来没有（点段标题收起 / 展开）
    // 一个文件夹（sel 从现在的全部里挑出这一页的）：按多久以前分段，每段一张卡片；底下的搜索是真的（只在这一页里找）
    const folder = (name, sel, all, focus) => { let find;
      push(name, () => { const tb = h('b', name), big = h('h1', name), cards = h('div.pk-nt__cards');   // 置顶 / 取消置顶后只重排这一页的卡片
        // 点「⋯」就是选择备忘录：每条前面一个圈，点了勾上；顶上写选了几条，底下换成移动 / 删除（一条没选时是全部）
        const picked = new Set(), more = h('button.pk-glass.is-round', { 'aria-label': '选择备忘录', onclick: () => pickMode(true) }, ink('more', 22, 2.8));
        const done = h('button.pk-glass.is-round', { 'aria-label': '完成', onclick: () => pickMode(false) }, icon('check', 22, 2.4));
        const mv = h('button.pk-glass', { hidden: !D.move, onclick: () => D.move(chosen()).then(ok => ok !== false && pickMode(false)) }), dl = h('button.pk-glass.is-del', { onclick: () => drop(chosen()).then(ok => { if (ok !== false) { pickMode(false); paint(); } }) });
        const chosen = () => (picked.size ? [...picked] : sel(calc()).filter(n => n.r).map(n => n.r));
        // 选的时候左上角的返回换成「全选」，全选上了就变「取消全选」
        const every = () => { const L = sel(calc()).filter(n => n.r); return L.length && L.every(n => picked.has(n.r)); };
        const allBtn = h('button.pk-glass', { onclick: () => { if (every()) picked.clear(); else sel(calc()).forEach(n => n.r && picked.add(n.r));
          cards.querySelectorAll('.pk-swipe').forEach(w => w.lastChild.classList.toggle('is-sel', picked.has(w._n.r))); count(); } }, '全选'), bk = back();
        const bar = h('div.pk-float.pk-nt__pick', mv, h('i'), dl);
        const count = () => { const k = picked.size; allBtn.textContent = every() ? '取消全选' : '全选'; tb.textContent = big.textContent = k ? `已选定 ${k} 项` : name; mv.textContent = k ? '移动' : '移动全部'; dl.textContent = k ? '删除' : '全部删除'; };
        const pickMode = on => { picked.clear(); cards.classList.toggle('is-pick', on); cards._pick = on && ((n, el) => { picked.has(n.r) ? picked.delete(n.r) : picked.add(n.r); el.classList.toggle('is-sel', picked.has(n.r)); count(); });
          head.lastChild.replaceWith(on ? done : more); head.firstChild.replaceWith(on ? allBtn : bk); float.hidden = on; bar.hidden = !on; count(); cards.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); };
        const head = h('div.pk-top2', bk, tb, more); bigTitle(head, big);
        const paint = cards._paint = () => { const L = sel(calc()).sort((a, b) => !!b.r?.[7] - !!a.r?.[7]), up = L.some(n => n.r?.[7]);   // 有置顶的：心声并进置顶那一组，不单独一张卡片
          cards.replaceChildren(...groupBy(L.map(n => [n.k === '心声' && up ? '置顶' : sec(n), n]), 0).flatMap(([t, G]) => {
          const card = h('div.pk-nt__card', { hidden: t === '置顶' && fold }, G.map(([, n]) => { const w = row(n, all); onLongPress(w.lastChild, () => !cards._pick && menu(n, w)); if (picked.has(n.r)) w.lastChild.classList.add('is-sel'); return w; }));
          return [t === '置顶' ? h('h3.pk-nt__fold' + (fold ? '.is-shut' : ''), { onclick: e => { fold = !fold; card.hidden = fold; e.currentTarget.classList.toggle('is-shut', fold); } }, t, icon('chevron', 15, 2.8)) : h('h3', t), card]; })); };
        paint();
        find = h('input', { type: 'search', placeholder: '搜索', 'aria-label': '搜索', oninput: e => { const q = e.target.value.trim().toLowerCase();
          cards.querySelectorAll('.pk-swipe').forEach(w => { w.hidden = !!q && !w._q.includes(q); });
          cards.querySelectorAll('.pk-nt__card').forEach(c => { c.hidden = c.previousElementSibling.hidden = ![...c.children].some(w => !w.hidden); }); } });
        const float = h('div.pk-float', h('label.pk-glass.pk-find', icon('search', 22, 2.4), find, icon('mic', 20, 2)), write(all || /^(共享|最近删除|备忘录)$/.test(name) ? '' : name));
        bar.hidden = true;
        return [head, big, cards, float, bar]; }, 'is-raw.pk-nt');
      if (focus) find.focus({ preventScroll: true });
    };
    const S = calc(), ALL = x => x.notes, SH = x => x.notes.filter(n => n.k === '共用');
    const head = h('div.pk-top2.is-big', h('h1', '文件夹'), h('div.pk-nt__r', no(h('button.pk-glass.is-round', { 'aria-label': '新建文件夹', onclick: D.folder }, ink('folder', 22, 1.9))), no(h('button.pk-glass', '编辑'))));   // 大标题和右边的按钮同一行（作者定的）
    const frow = (name, sel, all, ic = ink('folder', 24, 1.7)) => h('button.pk-row', { onclick: () => folder(name, sel, all) }, ic, h('b', name), h('span', '' + sel(S).length), icon('chevron', 16, 2.2));
    return [head, SH(S).length ? h('div.pk-nt__card', frow('共享', SH, false, icon('users', 24, 1.7))) : null, h('h3.pk-nt__f', 'iCloud', icon('chevron', 15, 2.8)),
      h('div.pk-nt__card', frow('全部备忘录', ALL, true), [...new Set(['', ...S.notes.map(fo)])].map(f => frow(f ? S.notes.find(n => fo(n) === f).f : '备忘录', x => x.notes.filter(n => fo(n) === f))),
        S.bin.length ? frow('最近删除', x => x.bin, false, icon('trash', 24, 1.7)) : null),
      h('div.pk-float', h('button.pk-glass.pk-find', { onclick: () => folder('全部备忘录', ALL, true, true) }, icon('search', 22, 2.4), h('span', '搜索'), icon('mic', 20, 2)), write(''))];
  },
  // 搜索：谷歌那样，彩色的字、圆的搜索框、常去的网站，下面分 搜索 / 历史记录 / 收藏夹 / 无痕。
  // 点一条搜索、一个网页，进去就是那一页（文章或视频）；内容都是生成时一起写好的，点开不找 AI
  搜索: (R, push, D, pop) => {
    const host = u => { try { return new URL(/^https?:/.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, ''); } catch { return u || ''; } };
    const hue = s => `hsl(${Math.abs([...String(s)].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7)) % 360} 55% 52%)`;
    // 一页：看过｜收藏｜无痕 + 类型｜标题｜网址｜时间｜看完想的｜正文｜视频的时长和播放量；v0.8.591 以前存的格式也认
    const pg = r => /^(文章|视频)$/.test(r[1]) ? { type: r[1], title: r[2], u: r[3], t: r[4], thought: r[5], body: r[6], meta: r[7] }
      : r[0] === '收藏' ? { type: '文章', title: r[1], u: r[2], body: r[3] } : r[0] === '看过' ? { type: '文章', title: r[1], u: r[2], thought: r[3], t: r[4], body: r[5] } : { type: '文章', title: r[3], u: r[4], t: r[2], body: r[5] };
    const of = k => R.filter(r => r[0] === k).map(pg), seen = of('看过'), favs = of('收藏'), priv = of('无痕');
    // 收藏、搜索只写了标题的，正文和看完想的用同标题那页的
    const full = p => { const o = { ...[...seen, ...priv].find(y => y.title === p.title) }; for (const k in p) if (p[k]) o[k] = p[k]; return o; };
    const tap = go => go && { role: 'button', onclick: go };
    const open = (p, dark) => (p = full(p)).body && (() => page(p, dark));
    const ofFind = r => ({ title: r[3], u: r[4], body: /::|：：/.test(r[5] || '') ? '' : r[5] });
    const back = () => h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4));
    const kind = p => p.type === '视频' ? icon('play', 17, 2) : icon('note', 17, 1.9);
    // 正文：// 分段；「■小标题：」一节、「> 」引用、「[图：…]」配图的位置，**词** 标蓝
    const rich = v => v.split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? h('b', x) : x);
    const block = (v, i) => { let m;
      if ((m = /^[[［【][图図][:：]\s*([\s\S]*?)[\]］】]$/.exec(v))) return h('figure.pk-saf__pic', h('div', { style: { '--c': hue('图' + i) } }, icon('image', 30, 1.5)), h('figcaption', m[1]));
      if ((m = /^[>＞》]\s*([\s\S]*)$/.exec(v))) return h('blockquote', ...rich(m[1]));
      if ((m = /^[■●•]\s*([^：:]{1,16})[：:]\s*([\s\S]*)$/.exec(v))) return h('p.is-sec', h('strong', ...rich(m[1])), h('br'), ...rich(m[2]));
      return h('p', ...rich(v)); };
    const blocks = v => v.split(/(?<!:)\/\//).map(x => x.trim()).filter(Boolean).map(block);   // 配图的颜色按第几段定：原文、中文切换时不变色
    // 原文和要显示的那版：AI 有时每段后面各附一个翻译，有时整篇末尾附一个（里面也用 // 分段）
    const both = s => {
      const one = (s.match(/[[［【]翻译[:：]/g) || []).length === 1 && /^([\s\S]*?)\s*[[［【]翻译[:：]\s*([\s\S]*)[\]］】]\s*$/.exec(s);
      if (one) return view(one[1], one[2]);
      const V = s.split(/(?<!:)\/\//).map(untr).map(([a, z]) => z ? view(a, z) : [a, '']);
      return [V.map(v => v[0]).join('//'), V.some(v => v[1]) ? V.map(v => v[1] || v[0]).join('//') : ''];
    };
    // 一个网页：顶上返回、网址、小云朵（点开是 TA 看完想的）；文章是网站、标题、正文，视频是播放器、标题、简介
    const page = (p, dark) => {
      const T = [p.title, p.body, p.thought || ''].map(both), h2 = h('h2.pk-saf__h'), art = h('div.pk-saf__art'), think = h('p');
      const put = z => { const [a, b, c] = T.map(([x, y]) => z && y || x); h2.textContent = a; art.replaceChildren(...blocks(b)); think.replaceChildren(...rich(c)); };
      if (T.some(x => x[1])) Object.assign(art, { _put: put }).classList.add('pk-trx');
      put(trOn());
      const cloud = p.thought && h('div.pk-saf__think', { hidden: true }, h('small', '看完'), think);
      const dur = (/\d{1,2}:\d{2}(?::\d{2})?/.exec(p.meta || '') || [''])[0], views = (p.meta || '').replace(dur, '').replace(/^[\s·,，、|｜]+|[\s·,，、|｜]+$/g, '');
      const meta = h('div.pk-saf__meta', h('i', { style: { background: hue(host(p.u)) } }, (host(p.u) || '?').slice(0, 1).toUpperCase()), h('b', host(p.u)), views && h('span', views), p.t && h('span', when(p.t)));
      push('', () => [h('div.pk-top2.pk-saf__top', back(), h('div.pk-saf__url', icon(p.type === '视频' ? 'play' : 'globe', 14, 2), h('span', (p.u || '').replace(/^https?:\/\//, ''))),
        cloud && h('button.pk-glass.is-round', { 'aria-label': '看完想的', onclick: () => { cloud.hidden = !cloud.hidden; } }, ink('cloud', 22, 1.9))), cloud,
        h('div.pk-saf.is-page' + (dark ? '.is-dark' : ''), p.type === '视频' ? [h('div.pk-saf__player', fill('play', 30), dur && h('time', dur)), h2, meta, art] : [meta, h2, art])], 'is-raw');
    };
    const site = (p, right, dark) => h('div.pk-web__row', tap(open(p, dark)), h('i', (host(p.u) || p.title || '?').slice(0, 1).toUpperCase()), h('div', h('b', p.title), h('small', host(p.u))), right);
    const query = r => h('div.pk-web__q', tap(open(ofFind(r))), icon('search', 18, 2.2), h('b', r[1]), r[2] && h('time', when(r[2])));
    const list = (title, n, kids, dark) => [h('div.pk-web__head', h('b', title), n != null && h('small', `${n} 条`)), h('div.pk-web__card.is-list' + (dark ? '.is-dark' : ''), kids)];
    const finds = R.filter(r => r[0] === '搜索');
    const panes = {
      搜索: () => finds.length ? list('最近搜索', null, finds.map(query)) : null,
      历史记录: () => list('最近访问', null, R.filter(r => r[0] === '搜索' || r[0] === '看过').map(r => r[0] === '搜索' ? query(r) : (p => site(p, h('time', when(p.t))))(pg(r)))),
      收藏夹: () => list('网页收藏', favs.length, favs.map(p => site(p, icon('bookmark', 17, 2)))),
      无痕: () => list('无痕浏览', priv.length, priv.map(p => site(p, p.type === '视频' ? icon('play', 17, 2) : icon('eyeOff', 17, 2), true)), true),
    };
    const box = h('div.pk-web__pane'), go = k => { [...tabsEl.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === k)); box.replaceChildren(...[panes[k]()].flat(4).filter(Boolean)); };
    const tabsEl = h('nav.pk-web__tabs', Object.keys(panes).map(k => h('button', { onclick: () => go(k) }, k)));
    // 常去的：看过的网页里出现最多的几个网站
    const top = [...seen.reduce((m, p) => m.set(host(p.u), (m.get(host(p.u)) || 0) + 1), new Map())].filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    go('搜索');
    return [h('div.pk-top2.pk-web__top'), h('div.pk-web',
      h('div.pk-web__logo', [...'Google'].map(c => h('span', c))),
      h('div.pk-web__field', icon('search', 18, 2.2), h('span', '搜索或输入网址'), icon('mic', 18, 2)),
      top.length ? h('div.pk-web__sites', top.map(([u]) => h('div', h('i', u.slice(0, 1).toUpperCase()), h('small', u)))) : null,
      tabsEl, box),
      h('div.pk-web__bar', h('div', icon('globe', 15, 2), h('span', seen[0] ? host(seen[0].u) : 'google.com')), icon('back', 20, 2.2), icon('chevron', 20, 2.2), h('button', { 'aria-label': '收藏夹', onclick: () => go('收藏夹') }, icon('bookmark', 20, 2)))];
  },
  // 信息、电话照 iPhone 自带的排：整页自己画（顶上的玻璃按钮、底下浮着的搜索条 / 标签栏），不用公共的标题栏
  // 短信里和你的那段照你手机「短信」里真有的放，AI 写的和你的不要（以前生成的也藏起来）
  短信: (R, push, D, pop) => { const known = new Set(of((D.apps.电话 || {}).rows || [], '联系人').flatMap(r => r.slice(1, 3))), nick = nicks(D);
    return messenger([...(D.sms ? [{ ...D.sms, title: nick.get(myName()) || myName() }] : []), ...groupBy(R.filter(r => r[0] !== myName() && r[0] !== nick.get(myName())), 0).map(([who, L]) => ({ title: nick.get(who) || who, msgs: L.map(r => ({ me: /自己/.test(r[2]), t: r[1], text: r[3] })) }))], push, D, pop,
      { title: '信息', kind: '短信', key: '', spam: x => /^[\d\s()+-]{5,}$/.test(x.title) && !known.has(x.title) && !x.msgs.some(m => m.me) }); },
  消息: (R, push, D, pop) => messenger(chats(R, D), push, D, pop, { title: '消息', kind: 'iMessage', key: '消息:' }),
  // 照 iPhone 的「电话」：底下浮着三个标签 + 搜索；点搜索换成「通话 / 语音留言」那一页，底下换成键盘 · 搜索条 · 关
  电话: (R, push, D, pop) => {
    const box = h('div.pk-pane'), nick = nicks(D), me = [myName(), nick.get(myName())], calls = [...D.calls, ...R.filter(r => r[0] !== '联系人' && r[0] !== '留言' && !me.includes(r[0]))].sort((a, b) => ts(b[2]) - ts(a[2])), notes = of(R, '留言').filter(r => !me.includes(r[1])), num = h('div.pk-pad__num'), nm = who => nick.get(who) || who, nmT = who => D.nm?.[nm(who)] || nm(who);
    const miss = k => /未接/.test(k), place = (s, who) => !s || /\d\s*[分秒:：]|^\d+$/.test(s) ? (/\d{3}/.test(who) ? '未知' : '手机') : s;   // 以前存的这一格是通话时长，不是归属地
    // D.dial / D.note：你自己的「电话」App 也用这一页，那边按了真打、点留言能听；查手机里没有，就只是样子
    const callBtn = (who, loc) => h('i.pk-dial', { onclick: e => { e.stopPropagation(); D.dial ? D.dial(who, loc) : toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`); } }, fill('call', 22));
    // 有留言的未接来电：名字下面写「语音留言」，点开看留言（照 iPhone）。留言和那通未接是同一个人、同一时间；以前生成的没对齐，就配同一个人时间最近、还没配过的那通
    const vm = new Map(), mc = n => calls.filter(r => miss(r[1]) && r[0] === n[1] && !vm.has(r));
    // 先把时间一字不差的都配上，剩下的再去找最近的（不然前一条会抢走后一条正好对上的那通）
    notes.forEach(n => { const r = n.x ? calls.find(r => r.x === n.x) : mc(n).find(r => r[2] === n[2]); if (r) vm.set(r, n); });
    const done = new Set(vm.values());
    notes.filter(n => !n.x && !done.has(n)).forEach(n => { const r = mc(n).sort((a, b) => Math.abs(ts(a[2]) - ts(n[2])) - Math.abs(ts(b[2]) - ts(n[2])))[0]; if (r) vm.set(r, n); });
    // 留言的字和页面上别的字一样过 trs：几段各带翻译、换过语言的都对得上，开着时照页面现在是原文还是译文
    const listen = n => { if (D.note) return D.note(n); const [, who, t, len, text = ''] = n, p = h('p.as-ph-vm__text', text.replace(/\s*\/\/\s*/g, '\n')); trs(p);   // 「//」是分段，卡片里换成换行
      const ss = [...p.querySelectorAll('.pk-trs')]; let on = zh;
      const tr = ss.length ? h('button', { onclick: () => { on = !on; ss.forEach(x => { x.textContent = on ? x._z : x._a; }); tr.textContent = on ? '原' : '译'; } }, on ? '原' : '译') : null;
      sheet({ title: `${nm(who)} 的语音留言`, content: h('div.as-ph-vm', h('small', [when(t), len].filter(Boolean).join(' · ')), p, tr ? h('div.as-ph-vm__acts', tr) : null) }); };
    const call = r => { const [who, kind = '', t, loc] = r, n = vm.get(r), el = h('div.pk-call' + (miss(kind) ? '.is-miss' : ''), n ? { onclick: () => listen(n) } : null, ava(nm(who), D.face?.(who)), h('div', h('b', nmT(who)), h('span', n ? '语音留言' : [h('em', '主号'), place(loc, who)])), h('time', when(t)), callBtn(who, loc));
      return D.del ? swipe(el, [['trash', '#ff3b30', w => D.del(r, w)]]) : el; };
    const note = r => { const [, who, t, len, text] = r; return h('div.pk-call.is-note', D.note ? { onclick: () => D.note(r) } : null, ava(nm(who), D.face?.(who)), h('div', h('b', nmT(who)), h('span', h('em', '主号'), len || '00:00'), h('p', `“${text || ''}”`)), h('time', when(t)), callBtn(who)); };
    const head = (t, go) => h('div.pk-sec', h('b', t), h('button', { onclick: go }, '查看全部'));
    const panes = {
      通话: () => { let f = '全部'; const L = h('div.pk-calls', calls.map(call));
        const pick = async () => { const v = await actionSheet('筛选', ['全部', '未接来电', '语音留言'].map(label => ({ value: label, label, active: label === f }))); if (!v || v === f) return;
          f = v; L.replaceChildren(...(v === '语音留言' ? notes.map(note) : calls.filter(r => v === '全部' || miss(r[1])).map(call))); };
        // 不要「编辑」，大标题和筛选同一行（作者定的）
        const top = h('div.pk-top2.is-big', h('h1', '通话'), h('div.pk-nt__r', h('button.pk-glass.is-round', { 'aria-label': '筛选', onclick: pick }, ink('lines', 20, 2.2)))); return [top, L]; },
      通讯录: () => {
        const by = new Map(); of(R, '联系人').map(r => r.length > 3 ? r[2] || r[1] : r[1]).sort(sortZh).forEach(n => { const k = initial(n); (by.get(k) || by.set(k, []).get(k)).push(n); });
        const secs = [...by].sort((a, b) => (a[0] === '#') - (b[0] === '#') || a[0].localeCompare(b[0]));
        const list = h('div.pk-book', h('div.pk-book__me', face2(D.name, D.avatar, '.is-me'), h('div', h('b', D.name), h('span', '我的名片'))),
          secs.map(([k, L]) => [h('div.pk-book__k', { dataset: { k } }, k), L.map(who => h('div.pk-book__row', D.dial ? { onclick: () => D.dial(who) } : null, face2(who, D.face?.(who)), h('div', h('b', D.nm?.[who] || who))))]));
        const jump = k => { const el = list.querySelector(`[data-k="${k}"]`); el && el.scrollIntoView({ block: 'start' }); };
        return [h('div.pk-top2', h('button.pk-glass.is-round', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), h('b', '联系人'), h('button.pk-glass.is-round', { 'aria-label': '新建' }, icon('plus', 22, 2.2))),
          list, h('div.pk-index', [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map(k => h('button', { onclick: () => jump(k) }, k)))];
      },
      // 按了数字，拨打键右边出来一个删除键；拨打 = 清空
      拨号键盘: () => { const del = h('button.pk-pad__del', { 'aria-label': '删除', hidden: true, onclick: () => { num.textContent = num.textContent.slice(0, -1); del.hidden = !num.textContent; } }, icon('close', 18, 2.6));
        return [num, h('div.pk-pad', [...'123456789*0#'].map((d, i) => h('button', { onclick: () => { num.textContent += d; del.hidden = false; } }, h('b', d), h('small', ABC[i])))),
          h('div.pk-pad__row', h('i'), h('button.pk-pad__call', { 'aria-label': '拨打', onclick: () => { D.dial?.(num.textContent); num.textContent = ''; del.hidden = true; } }, fill('call', 36)), del)]; },
    };
    // 底下的标签：灰色的那块像一滴水滑到新的那格（中途鼓一下），新那格的图标也跟着鼓一下
    const tab = n => { const bs = [...bar.querySelectorAll('button')], i = bs.findIndex(b => b.dataset.n === n), old = bs.find(b => b.classList.contains('is-on'));
      if (old && old !== bs[i]) { pill.animate([{ scale: '1 1' }, { scale: '1.14 1.06', offset: .35 }, { scale: '1 1' }], { duration: 460, easing: 'ease-out' }); bs[i].firstChild.animate([{ scale: 1 }, { scale: 1.28, offset: .4 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); }
      pill.style.transform = `translateX(${i * 100}%)`; bs.forEach(b => b.classList.toggle('is-on', b === bs[i])); box.dataset.pane = { 通话: 'calls', 通讯录: 'book', 拨号键盘: 'pad' }[n]; box.replaceChildren(...panes[n]()); float.replaceChildren(bar, findB); };
    const pill = h('i.pk-tabpill');
    const bar = h('div.pk-glass.pk-tabbar', pill, [['通话', 'clock'], ['通讯录', 'person'], ['拨号键盘', 'dots']].map(([n, ic]) => h('button', { dataset: { n }, onclick: () => tab(n) },
      h('i', fill(ic, 26), n === '通话' && calls.some(r => miss(r[1])) ? h('sup', calls.filter(r => miss(r[1])).length) : null), h('span', n))));
    // 搜索：上面是通话和语音留言各几条，底下是 键盘 · 搜索条 · 关
    const find = () => { box.dataset.pane = 'find'; box.replaceChildren(head('通话', () => tab('通话')), h('div.pk-calls', calls.slice(0, 5).map(call)), ...(notes.length ? [head('语音留言', () => tab('通话')), h('div.pk-calls', notes.map(note))] : []));
      float.replaceChildren(h('button.pk-glass.is-round', { 'aria-label': '拨号键盘', onclick: () => tab('拨号键盘') }, fill('dots', 26)), h('div.pk-glass.pk-find', icon('search', 20, 2.4), h('span', '搜索'), icon('mic', 20, 2)),
        h('button.pk-glass.is-round', { 'aria-label': '关', onclick: () => tab('通话') }, icon('close', 22, 2.2))); };
    const findB = h('button.pk-glass.is-round', { 'aria-label': '搜索', onclick: find }, icon('search', 22, 2.6)), float = h('div.pk-float');
    tab('通话');
    return [box, float];
  },
  // 购物车：照淘宝（作者定的，偷看用不上的不做，其余照着仿）。底下三格：消息 · 购物车 · 我的；订单列表、订单详情从「我的」点进去
  购物车: (R, push, D, pop) => {
    const me = [myName(), nicks(D).get(myName())].filter(Boolean), mine = w => me.includes(String(w || '').trim()), no = () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`), num = n => parseInt(n) || 1;
    // 同一家店 AI 有时原文写得不一样（混了一个繁体字），中文那版一样就算同一家，名字用第一次出现的那个
    const seen = new Map(), shop = s => { const k = untr(s)[1].trim() || String(s || '').trim(); return seen.get(k) ?? (seen.set(k, s), s); }, rows = k => R.filter(r => r[0] === k);
    // 以前只有购物车一种行：商品｜价格｜数量｜店铺｜心里话｜加购天数｜买给谁
    const cart = [...rows('购物车').map(r => r.slice(1)), ...R.filter(r => !['购物车', '订单', '消息', '卡片', '推荐', '通知', '评价', '足迹', '收藏', '我的'].includes(r[0])).map(([a, p, n, s, , days, who]) => [a, '', p, n, s, '', days, who])].map(r => (r[4] = shop(r[4]), r));
    const orders = rows('订单').map(r => { r = r.slice(1); r[5] = shop(r[5]); r[7] = fixT(r[7]); return r; }).sort((a, b) => ts(b[7]) - ts(a[7]));
    // 店铺聊天：消息和卡片（确认地址 / 推荐 / 评价客服）按店分、按时间排；推荐的商品另写在「推荐」行，挂在那家店的推荐卡上
    const chats = groupBy(R.filter(r => r[0] === '消息' || r[0] === '卡片').map(r => [r[0], shop(r[1]), ...r.slice(2)]), 1).map(([k, L]) => [k, L.sort((a, b) => ts(a[2]) - ts(b[2]))]).sort((a, b) => ts(b[1].at(-1)[2]) - ts(a[1].at(-1)[2]));
    const recs = rows('推荐').map(r => [shop(r[1]), ...r.slice(2)]), notes = groupBy(rows('通知').sort((a, b) => ts(a[2]) - ts(b[2])), 1), foot = rows('足迹'), favs = rows('收藏').map(r => (r[4] = shop(r[4]), r)), my = rows('我的')[0] || [];
    const c = contact(D.id), nk = c && nickIn(c, 'shop'), ncn = c?.nickCn?.shop, nick = !nk ? 'tb' + String([...D.id || ''].reduce((a, x) => a * 31 + x.charCodeAt(0) >>> 0, 7)).slice(0, 9) : ncn && ncn !== nk ? `${nk}[翻译：${ncn}]` : nk;
    const PAL = ['#fde8e1', '#fff2d6', '#e3f4ea', '#e4eefc', '#efe6fb', '#fbe4ee'], hue = x => PAL[[...String(x)].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length], ic = (k, z, w) => (G[k] ? ink : icon)(k, z, w);
    const photo = (name, emo) => h('i.tb-pic', { style: { background: hue(name) } }, emo || '🛍️'), logo = s => h('i.tb-ava', { style: { background: hue(s) } }, untr(s)[0].trim()[0] || '店');
    const p2 = n => String(n).padStart(2, '0'), day = t => when(t).replace(/^\d\d(\d\d)\/(\d+)\/(\d+)$/, (_, y, m, d) => `${y}/${p2(m)}/${p2(d)}`), stamp = t => { const v = ts(t), d = new Date(v); return v ? `${d.getMonth() + 1}月${d.getDate()}日 ${p2(d.getHours())}:${p2(d.getMinutes())}` : t; };
    const { F, money } = cur(my[6]);
    const price = v => h('b.tb-price', money(+yuan(v))), page = (t, kids, cls = '') => push(t, () => h('div.tb.is-sub' + cls, bar(t, cls), kids()), 'is-raw');
    const bar = (t, cls) => h('div.tb-bar' + (cls ? '.is-left' : ''), h('button', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), h('b', t), cls ? h('button', { 'aria-label': '店铺', onclick: no }, icon('shop', 22, 1.8)) : null, h('button', { 'aria-label': '更多', onclick: no }, icon('more', 22, 2.2)));
    const goods = ([name, spec, , n, , emo], extra) => h('div.tb-item', photo(name, emo), h('div', h('b.tb-name', name), spec ? h('span.tb-spec', spec) : null, extra, h('span.tb-qty', '×' + num(n))));
    const SAY = { 待付款: '等待买家付款', 待发货: '买家已付款', 待收货: '卖家已发货', 待评价: '交易成功', 退款售后: '退款中', 已完成: '交易成功' }, EXP = { 待收货: '运输中', 退款售后: '退货中' };
    const BTN = { 待付款: ['取消订单', '修改地址', '付款'], 待发货: ['修改地址', '提醒发货'], 待收货: ['查看物流', '确认收货'], 待评价: ['再买一单', '评价'], 退款售后: ['查看详情'], 已完成: ['删除订单', '再买一单'] };
    const ST = [['待付款', 'wallet'], ['待发货', 'box'], ['待收货', 'truck'], ['待评价', 'comment'], ['退款售后', 'refund']], lab = s => s === '退款售后' ? '退款/售后' : s;
    const phone = String(c?.phone || '').replace(/\D/g, '').replace(/^(\d{3})\d+(\d{4})$/, '$1****$2');
    const detail = o => { const [st, , , paid, , sh, , t, who, addr, logi, note] = o;
      page('订单详情', () => [h('div.tb-status', h('b', SAY[st] || st), st === '退款售后' && note ? h('span', '退款原因：', h('span', note)) : null),
        logi ? h('div.tb-card.tb-line', ic('truck', 22, 1.8), h('div', h('b', logi), h('span', '物流最新'))) : null,
        who || addr ? h('div.tb-card.tb-line', ic('loc', 22, 1.8), h('div', h('b', who || ''), h('span', addr || ''))) : null,
        h('div.tb-card', h('div.tb-shop', h('b', sh || '店铺'), icon('chevron', 12, 2.4)), goods(o.slice(1))),
        h('div.tb-card.tb-info', h('div', h('span', '实付款'), price(paid)), h('div', h('span', '下单时间'), h('span', fullT(t, o[1] + o[5]))), h('div', h('span', '订单编号'), h('span', String(ts(t)).slice(-12).padStart(12, '6'))))]); };
    const order = o => { const [st, , , paid, , sh] = o;
      return h('div.tb-card.tb-order', { onclick: () => detail(o) }, h('div.tb-shop', h('b', sh || '店铺'), icon('chevron', 12, 2.4), h('em', SAY[st] || st)), goods(o.slice(1)),
        h('div.tb-paid', '实付款 ', price(paid)), h('div.tb-btns', (BTN[st] || []).map((b, i, a) => h('button' + (i === a.length - 1 ? '.is-main' : ''), { onclick: e => { e.stopPropagation(); no(); } }, b)))); };
    // 订单列表：顶上一排状态，点哪个只换下面那一列
    const orderList = f => push('我的订单', () => { const list = h('div.tb-olist'), tabs = h('div.tb-otabs');
      const pick = k => { [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.k === k)); const L = orders.filter(o => k === '全部' || o[0] === k); list.replaceChildren(...(L.length ? L.map(order) : [h('div.tb-empty', '没有相关订单')])); };
      tabs.append(...['全部', ...ST.map(x => x[0])].map(k => h('button', { dataset: { k }, onclick: () => pick(k) }, lab(k)))); pick(f);
      return h('div.tb.is-sub', bar('我的订单'), tabs, list); }, 'is-raw');
    // 评价中心：上面 TA 的头像和被浏览 / 点赞 / 评论，下面三栏——待评价（订单里待评价的）、可追评（交易成功的）、已评价（TA 以前写的），切换只换下面那一列
    const revs = rows('评价').map(r => { r = r.slice(1); r[2] = shop(r[2]); return r; }), REW = ['100淘金币', '2淘气值', '50淘金币', '5淘气值'], stars = () => h('div.tb-stars', [1, 2, 3, 4, 5].map(() => fill('star', 22)));
    const ymd = t => { const v = ts(t), d = new Date(v); return v ? `${d.getFullYear()}年${p2(d.getMonth() + 1)}月${p2(d.getDate())}日` : t; };
    const rline = (o, btn, tag) => h('div.tb-rrow', photo(o[1], o[6]), h('div', h('b', o[1]), o[2] ? h('span', o[2]) : null), h('button', { onclick: no }, tag ? h('sup', tag) : null, btn));
    const rate = f => push('评价', () => { const list = h('div.tb-olist'), tabs = h('div.tb-rtabs'), todo = orders.filter(o => o[0] === '待评价'), done = orders.filter(o => o[0] === '已完成'), sum = i => revs.reduce((a, r) => a + (parseInt(r[i]) || 0), 0);
      const T = { 待评价: () => groupBy(todo, 5).map(([sh, L]) => h('div.tb-card', h('div.tb-shop', h('b', sh || '店铺'), L.length > 1 ? h('span.tb-pill', { onclick: no }, '合并评价') : null),
            L.map(o => { const k = [...String(o[1])].length % REW.length; return [rline(o, '去评价', REW[k]), h('div.tb-rbar', h('span', `得${REW[k]}`), stars())]; }))),
          可追评: () => done.map(o => h('div.tb-card', h('div.tb-shop', h('b', o[5] || '店铺')), rline(o, '追评'))),
          已评价: () => revs.slice().sort((a, b) => ts(b[4]) - ts(a[4])).map(([n, sp, sh, e, t, txt, v, c, l]) => h('div.tb-card.tb-rv', h('div.tb-shop', h('b', ymd(t)), h('span', '公开', icon('chevron', 12, 2.4))), h('p', txt),
            h('div.tb-rg', photo(n, e), h('div', h('span', n), sp ? h('small', sp) : null)), h('div.tb-rn', [['eye', v], ['chat', c], ['thumb', l]].map(([k, x]) => h('span', icon(k, 16, 1.8), String(parseInt(x) || 0)))))) };
      const pick = k => { [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.k === k)); const L = T[k](); list.replaceChildren(...(L.length ? L : [h('div.tb-empty', k === '已评价' ? '还没有评价' : '没有可以评价的订单')])); };
      tabs.append(...Object.keys(T).map(k => h('button', { dataset: { k }, onclick: () => pick(k) }, k, k === '待评价' && todo.length ? ' ' + todo.length : ''))); pick(f);
      return h('div.tb.is-sub', h('div.tb-bar.is-left', h('button', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), h('b', '评价', h('small', { onclick: no }, '问答')), h('span.tb-rule', { onclick: no }, '规则'), h('button', { 'aria-label': '更多', onclick: no }, icon('more', 22, 2.2))),
        h('div.tb-rme', ava(D.name, D.avatar), [['被浏览', sum(6)], ['被点赞', sum(8)], ['被评论', sum(7)]].map(([t, v]) => h('div', h('b', String(v)), h('small', t)))), tabs, list); }, 'is-raw');
    const express = () => page('交易物流', () => orders.filter(o => o[10]).map(o => h('div.tb-card.tb-exp', { onclick: () => detail(o) }, photo(o[1], o[6]), h('div', h('b', EXP[o[0]] || (o[0] === '待评价' || o[0] === '已完成' ? '已签收' : SAY[o[0]] || o[0]), h('time', day(o[7]))), h('span', o[10])))));
    // 聊天里的卡片：照店家发来的样子画，按钮只是摆着
    // 商品一行：图、名字（两行）、价格，打折的后面划掉原价
    const deal = (n, p, e, was) => h('div.tb-rec', { onclick: no }, photo(n, e), h('div', h('span', n), h('div', price(p), +yuan(was) > +yuan(p) ? h('s', money(+yuan(was))) : null)));
    const card = (s, k, txt, who) => { const [title, line] = String(txt || '').split(/(?<!:)\/\//), o = k === '确认地址' && (orders.find(x => x[5] === s && x[0] === '待发货') || orders.find(x => x[5] === s)), items = recs.filter(r => r[0] === s);
      const body = k === '确认地址' ? o && [h('b.tb-ct', '请确认收货地址'), h('div.tb-cg', photo(o[1], o[6]), h('span', o[1]), h('div', price(o[3]), h('small', `共${num(o[4])}件`))),
          h('div.tb-kv', h('span', '收货人'), h('span', o[8] || D.name)), phone && !mine(o[8]) ? h('div.tb-kv', h('span', '手机号码'), h('span', phone + '（号码保护中，仅自己可见）')) : null, h('div.tb-kv', h('span', '详细地址'), h('span', o[9] || '')),
          h('div.tb-cbtn', h('button', { onclick: no }, '修改地址'), h('button.is-main', { onclick: no }, '确认'))]
        : k === '推荐' ? [h('b.tb-ct', title || '为你推荐'), line ? h('p.tb-cl', line) : null, items.map(([, n, p, e, was]) => deal(n, p, e, was)), items.length === 1 ? h('button.tb-buy', { onclick: no }, '立即下单') : null]
        : null;
      // 评价客服：真淘宝是一张通栏的卡，五个灰色表情
      if (/评价/.test(k)) return h('div.tb-cbox.is-wide', h('b.tb-ct', '您对', h('span', who || '客服'), '的服务满意吗'), h('div.tb-faces', [['😠', '很不满'], ['😢', '不满'], ['😐', '一般'], ['😊', '满意'], ['😍', '很满意']].map(([e, t]) => h('button', { onclick: no }, h('i', e), h('small', t)))));
      return body && [h('div.tb-bub', logo(s), h('div', who ? h('small', who) : null, h('div.tb-cbox', body))), h('small.tb-refuse', k === '推荐' ? '拒收本店营销活动消息' : '拒收本店订单服务消息')]; };
    const isMe = m => m[0] === '消息' && /^\s*(自己|我)\s*$/.test(m[3]), agent = (L, i) => L.slice(0, i).reverse().find(m => m[0] === '消息' && !isMe(m) && !/^\s*店铺\s*$/.test(m[3]))?.[3]?.trim() || '';
    const chat = ([s, L]) => page(s, () => [h('div.tb-msgs', L.map((m, i) => { const self = isMe(m);
        return [!i || far(L[i - 1][2], m[2]) ? h('small.tb-time', stamp(m[2])) : null, m[0] === '卡片' ? card(s, String(m[3]).trim(), m[4], agent(L, i))
          : self ? h('div.tb-bub.is-me', h('small', '已读'), h('p', m[4]), ava(D.name, D.avatar)) : h('div.tb-bub', logo(s), h('div', h('small', !m[3] || /^\s*店铺\s*$/.test(m[3]) ? '客服' : m[3]), h('p', m[4])))]; })),
      h('div.tb-input', h('div.tb-chips', [['smile', '评价客服'], ['grid', '自助服务'], ['list', '订单查询']].map(([k, t]) => h('span', { onclick: no }, icon(k, 14, 1.8), t))), h('div', icon('mic', 22, 1.8), h('i'), icon('smile', 22, 1.8), icon('shop', 22, 1.8), icon('plus', 22, 1.8)))], '.is-chat');
    const NT = { 服务提醒: ['bell', '#ffb400'], 活动优惠: ['wallet', '#ff2d55'], 官方客服: ['headphones', '#ff7a00'], 互动娱乐: ['star', '#ff4d4f'] };
    const mrow = (face, title, sub, t, badge, go) => h('div.tb-mrow', { onclick: go }, face, h('div', h('b', title), h('span', sub)), h('div.tb-mr', h('time', t ? day(t) : ''), badge ? h('sup', badge) : null));
    const shelf = (L, cols = '') => h('div.tb-fall' + cols, L.map(([, n, p, e]) => h('div.tb-fcard', { onclick: no }, photo(n, e), h('span.tb-name', n), price(p))));
    const pages = {
      // 通知点开过就不算未读（记在这部手机自己的数据里；重新生成、有了新的一条又算未读）
      消息: () => { const logi = orders.find(o => o[10]), ref = orders.find(o => o[0] === '退款售后'), read = D.read ||= [], rk = ([k, L]) => '购物通知' + k + L.at(-1)[2];
        const un = x => read.includes(rk(x)) ? 0 : x[1].reduce((a, r) => a + (parseInt(r[4]) || 0), 0), cnt = h('small'), total = () => { const n = notes.reduce((a, x) => a + un(x), 0); cnt.textContent = n ? ` (${n})` : ''; };
        const top = [logi && mrow(h('i.tb-ava.is-sys', ic('truck', 24, 1.8)), '交易物流', ['您的订单【', h('span', logi[1]), '】', h('span', logi[10])], logi[7], '', express),
          ref && mrow(h('i.tb-ava.is-sys.is-blue', ic('refund', 24, 1.8)), '售后保障', ['您的订单【', h('span', ref[1]), '】退款处理中'], ref[7], 0, () => orderList('退款售后'))].filter(Boolean);
        return [h('div.tb-head', h('div', h('b', '消息', cnt), h('span.tb-pill', { onclick: no }, '清除未读')), icon('search', 22, 2), icon('users', 22, 1.8), icon('plus', 22, 2)),
          top.length ? h('div.tb-mlist', top) : null,
          h('div.tb-mlist', notes.map(x => { const [k, L] = x, last = L.at(-1), [ik, col] = NT[String(k).trim()] || NT.服务提醒, tile = () => h('i.tb-ava.is-sys', { style: { background: col } }, icon(ik, 22, 1.9));
            const row = mrow(tile(), k, last[3], last[2], un(x), () => { if (!read.includes(rk(x))) { read.push(rk(x)); saveRead(D); row.querySelector('sup')?.remove(); total(); }
              // 通知：官方号发来的卡片——标题、内容，下面是这条说的那件商品和按钮
              page(k, () => h('div.tb-msgs', L.map((r, i) => [!i || far(L[i - 1][2], r[2]) ? h('small.tb-time', stamp(r[2])) : null, h('div.tb-bub', tile(), h('div', h('small', k), h('div.tb-cbox', r[5] ? h('b.tb-ct', r[5]) : null, h('p.tb-cl', r[3]),
                r[6] && +yuan(r[7]) ? [deal(r[6], r[7], r[9], r[8]), h('button.tb-buy', { onclick: no }, String(k).trim() === '活动优惠' ? '立即抢购' : '去看看')] : null)))]))); });
            return row; }),
            chats.map(x => { const last = x[1].at(-1); return mrow(logo(x[0]), x[0], last[0] === '卡片' ? `[${String(last[3]).trim() === '推荐' ? '为你推荐' : String(last[3]).trim()}]` : last[4], last[2], 0, () => chat(x)); })),
          !top.length && !notes.length && !chats.length ? h('div.tb-empty', '还没有消息') : null, void total()]; },
      // 购物车：勾哪件就算哪件（只是在这里点着玩，不存）
      购物车: () => { const on = new Set(), regs = [], sum = h('b.tb-price'), go = h('button', { onclick: no });
        const sync = () => { regs.forEach(([el, rs]) => el.classList.toggle('is-on', rs.length > 0 && rs.every(r => on.has(r)))); sum.replaceChildren(...money(cart.filter(r => on.has(r)).reduce((a, r) => a + yuan(r[2]) * num(r[3]), 0))); go.textContent = on.size ? `结算(${on.size})` : '结算'; };
        const ck = rs => { const el = h('i.tb-ck', { role: 'checkbox', onclick: () => { const v = !rs.every(r => on.has(r)); rs.forEach(r => (v ? on.add(r) : on.delete(r))); sync(); } }); regs.push([el, rs]); return el; };
        const item = r => h('div.tb-row', ck([r]), goods(r, [h('div.tb-tags', parseInt(r[6]) > 0 ? h('em', `加购${parseInt(r[6])}天`) : null), price(r[2])]));
        const out = [h('div.tb-head', h('b', '购物车', h('small', ` (${cart.length})`)), h('span', { onclick: no }, '管理')),
          ...groupBy(cart, 4).map(([s, rs]) => h('div.tb-card', h('div.tb-shop', ck(rs), h('b', s || '店铺'), icon('chevron', 12, 2.4)), rs.map(item))),
          cart.length ? null : h('div.tb-empty', '购物车还是空的'), h('div.tb-pay', h('label', ck(cart), '全选'), h('span', '合计: ', sum), go)];
        sync(); return out; },
      我的: () => { const [, lv, hb, quan, coin, pts] = my, shops = [...seen.values()].filter(s => String(s || '').trim());
        const addrs = () => page('收货地址', () => [...new Map(orders.filter(o => o[9]).sort((a, b) => mine(a[8]) - mine(b[8])).map(o => [untr(o[9])[0].trim(), o])).values()].map((o, i) => h('div.tb-card.tb-line', ic('loc', 22, 1.8), h('div', h('b', o[8] || D.name, mine(o[8]) ? null : h('small', ' ' + phone), i ? null : h('em.tb-def', '默认')), h('span', o[9])))));
        return [h('div.tb-me', ava(D.name, D.avatar), h('div', h('b', nick), h('span', lv ? h('em.tb-lv', lv) : null, h('small', `关注店铺 ${shops.length}`))),
            h('div.tb-me__r', [['loc', '地址', addrs], ['headphones', '客服', no], ['gear', '设置', no]].map(([k, t, f]) => h('button', { onclick: f }, ic(k, 22, 1.7), h('small', t))))),
          my.length ? h('div.tb-card.tb-assets', [['本月花了', F.format(orders.filter(o => { const d = new Date(ts(o[7])), n = time.isStory() ? time.story().date : new Date(); return !['待付款', '退款售后'].includes(o[0]) && d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); }).reduce((a, o) => a + +yuan(o[3]), 0))], ['优惠券', `${parseInt(quan) || 0}张`], ['淘金币', String(parseInt(coin) || 0)], ['积分', String(parseInt(pts) || 0)]].map(([t, v]) => h('div', h('small', t), h('b', v)))) : null,
          h('div.tb-card.tb-quick', [['box', '快递', express], ['star', '收藏', () => page('收藏', () => favs.map(([, n, p, e, s]) => h('div.tb-card', h('div.tb-item', photo(n, e), h('div', h('b.tb-name', n), s ? h('span.tb-spec', s) : null, price(p))))))],
            ['shop', '关注店铺', () => page('关注店铺', () => h('div.tb-mlist', shops.map(s => mrow(logo(s), s, '', '', 0, no))))], ['clock', '足迹', () => page('足迹', () => groupBy(foot.map(r => [parseInt(r[4]) ? parseInt(r[4]) === 1 ? '昨天' : `${parseInt(r[4])}天前` : '今天', ...r]), 0).map(([d, L]) => [h('h3.tb-sec', d), shelf(L.map(r => r.slice(1)), '.is-3')]))]]
            .map(([k, t, f]) => h('button', { onclick: f }, ic(k, 24, 1.6), h('span', t)))),
          h('div.tb-card', h('div.tb-shop', h('b', '我的订单'), h('span', { onclick: () => orderList('全部') }, '全部', icon('chevron', 12, 2.4))),
            h('div.tb-ostat', ST.map(([s, icn]) => { const k = orders.filter(o => o[0] === s).length; return h('button', { onclick: () => (s === '待评价' ? rate(s) : orderList(s)) }, h('i', ic(icn, 26, 1.6), k ? h('sup', k) : null), h('span', lab(s))); }))),
          foot.length ? [h('h3.tb-sec', '足迹'), shelf(foot)] : null]; },
    };
    const main = h('div.tb-main'), tabs = h('div.tb-tabs');
    const tab = n => { [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.n === n)); main.replaceChildren(...pages[n]().flat(3).filter(Boolean)); };
    tabs.append(...[['消息', 'chat'], ['购物车', 'cart'], ['我的', 'user']].map(([n, k]) => h('button', { dataset: { n }, onclick: () => tab(n) }, h('i', ic(k, 24, 1.8), n === '购物车' && cart.length ? h('sup', cart.length) : null), h('span', n))));
    tab('购物车');
    return h('div.tb', main, tabs);
  },
  // 饿了吗：米白配暖黄。底下浮着一条胶囊导航（首页 / 订单 / 我的）；首页的店铺卡片里直接露出招牌菜和价格；
  // 正在配送的那单有一张示意地图（街区、湖、公园、路线、骑手），下面是进度和骑手卡
  饿了吗: (R, push, D, pop) => {
    const no = () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`), rows = k => R.filter(r => r[0] === k), my = rows('我的')[0] || [], { F, money } = cur(my[3]);
    const seen = new Map(), shop = s => { const k = untr(s)[1].trim() || String(s || '').trim(); return seen.get(k) ?? (seen.set(k, s), s); };
    // 以前只有一种行：店名｜点了什么｜花了多少｜时间｜备注，都当已送达
    const orders = [...rows('订单').map(r => r.slice(1)), ...R.filter(r => !['订单', '店铺', '我的'].includes(r[0])).map(([s, what, p, t, note]) => [s, '已送达', what, p, t, note])].filter(o => String(o[0] || '').trim()).map(o => (o[0] = shop(o[0]), o[4] = fixT(o[4]), o)).sort((a, b) => ts(b[4]) - ts(a[4]));
    const shops = rows('店铺').filter(r => String(r[1] || '').trim()).map(r => { r = r.slice(1); r[0] = shop(r[0]); return r; }), st = o => String(o[1] || '已送达').trim();
    const c = contact(D.id), nk = (c && nickIn(c, 'eat')) || D.name, ncn = c?.nickCn?.eat, nick = ncn && ncn !== nk ? `${nk}[翻译：${ncn}]` : nk;
    const PAL = ['#fde8d4', '#fff1c9', '#e6f2df', '#fbe2e2', '#ece4f7', '#e1eef7'], hue = x => PAL[[...String(x)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PAL.length], ic = (k, z, w) => (G[k] ? ink : icon)(k, z, w);
    const tile = (x, emo, cls = '') => h('i.el-pic' + cls, { style: { background: hue(x) } }, emo || '🍱'), price = v => h('b.el-price', money(+yuan(v)));
    const items = o => String(o[2] || '').split(/(?<!:)\/\//).map(x => x.trim()).filter(Boolean), sum = o => { const L = items(o); return [L[0] || '', L.length > 1 ? ` 等${L.length}件` : '']; };
    const p2 = n => String(n).padStart(2, '0'), hm = v => { const d = new Date(v); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }, stamp = t => { const v = ts(t), d = new Date(v); return v ? `${d.getMonth() + 1}月${d.getDate()}日 ${hm(v)}` : t || ''; };
    const due = o => ts(o[4]) ? `预计 ${hm(ts(o[4]) + (parseInt(shops.find(x => x[0] === o[0])?.[3]) || 30) * 6e4)} 送达` : '骑手正在路上', stars = n => h('span.el-stars', [1, 2, 3, 4, 5].map(i => h('i' + (i <= n ? '.is-on' : ''), '★')));
    const bar = (t, cls = '') => h('div.el-bar' + cls, h('button', { 'aria-label': '返回', onclick: pop }, icon('back', 22, 2.4)), h('b', t), h('button', { 'aria-label': '更多', onclick: no }, icon('more', 22, 2.2)));
    const page = (t, kids) => push(t, () => h('div.el.is-sub', bar(t), kids()), 'is-raw');
    const STEP = [['note', '已下单'], ['flame', '出餐中'], ['truck', '配送中'], ['check', '已送达']];
    const steps = k => h('div.el-steps', STEP.map(([i, t], j) => h('div' + (j <= k ? '.is-on' : ''), h('i', ic(i, 18, 1.9)), h('small', t))));
    const rider = o => o[6] ? h('div.el-rider', h('i.el-ava', untr(o[6])[0].trim()[0] || '骑'), h('div', h('b', o[6]), h('small', '骑手')), h('button', { 'aria-label': '打电话', onclick: e => { e.stopPropagation(); no(); } }, icon('phone', 18, 2)), h('button', { 'aria-label': '发消息', onclick: e => { e.stopPropagation(); no(); } }, icon('chat', 18, 2))) : null;
    // 示意地图：四乘四的街区，左下一块公园、右上一片湖，橙色路线从店沿着路拐到家，骑手走到一大半
    const along = (P, f) => { const L = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])); let d = L.reduce((a, b) => a + b) * f, i = 0; while (d > L[i]) d -= L[i++]; const [a, b] = [P[i], P[i + 1]], k = d / L[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i]; };
    const map = o => { const P = [[96, 100], [96, 200], [296, 200], [296, 300]], [rx, ry, i] = along(P, .58), pts = A => A.map(p => p.map(Math.round).join(',')).join(' '), X = [-20, 96, 196, 296, 413], Y = [-20, 100, 200, 300, 420], B = [];
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const x = X[a] + 11, y = Y[b] + 11, w = X[a + 1] - X[a] - 22, hh = Y[b + 1] - Y[b] - 22;
        B.push(a === 0 && b === 2 ? `<rect class="pk" x="${x}" y="${y}" width="${w}" height="${hh}" rx="12"/>${[[30, 230], [55, 255], [24, 270], [70, 225]].map(([cx, cy]) => `<circle class="tr" cx="${cx}" cy="${cy}" r="9"/>`).join('')}`
          : `<rect class="bk" x="${x}" y="${y}" width="${w}" height="${hh}" rx="10"/>${(a + b) % 2 ? `<path class="al" d="M${x} ${y + hh / 2}h${w}"/>` : `<path class="al" d="M${x + w / 2} ${y}v${hh}"/>`}`); }
      const t = document.createElement('template'), emo = String(o[10] || '🍱').replace(/[<>&"']/g, '');
      t.innerHTML = `<svg class="el-map" viewBox="0 0 393 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${B.join('')}<path class="wt" d="M318 -10c40 10 70 30 85 60v50c-30 10-60 0-80-20s-30-60-5-90z"/>
        <polyline class="rt" points="${pts(P)}"/><polyline class="rt is-done" points="${pts([...P.slice(0, i + 1), [rx, ry]])}"/>
        <g transform="translate(96 100)"><circle class="pin" r="21"/><text>${emo}</text></g><g transform="translate(296 300)"><circle class="home" r="21"/></g><g transform="translate(${Math.round(rx)} ${Math.round(ry)})"><circle class="rider" r="19"/><text>🛵</text></g></svg>`;
      const svg = t.content.firstChild, home = icon('home', 22, 2.2); home.setAttribute('x', 285); home.setAttribute('y', 289); svg.append(home); return svg; };
    // 这个月（按剧情时间）没取消的单加起来
    const now = time.isStory() ? time.story().date : new Date(), month = orders.filter(o => { const d = new Date(ts(o[4])); return st(o) !== '已取消' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).reduce((a, o) => a + +yuan(o[3]), 0);
    const qty = o => items(o).reduce((a, x) => a + (parseInt((/[×xX*]\s*(\d+)/.exec(untr(x)[0]) || [])[1]) || 1), 0) || 1, stop = f => e => { e.stopPropagation(); f(); };
    const rateBar = t => h('div.el-rate', { onclick: stop(no) }, h('span', t), h('span', [1, 2, 3, 4, 5].map(() => fill('star', 20))));
    const track = o => push('配送中', () => { const t = ts(o[4]) + (parseInt(shops.find(x => x[0] === o[0])?.[3]) || 30) * 6e4;
      return h('div.el.is-sub.is-track', bar('', '.is-float'), map(o), h('div.el-sheet', h('i.el-grip'), h('b.el-eta', ts(o[4]) ? `预计 ${hm(t)}-${hm(t + 9e5)}` : '骑手正在路上'), o[7] ? h('small.el-tip', '送至 ', h('span', o[7])) : null,
        h('div.el-acts', [['edit', '改订单信息'], ['shop', '联系商家'], ['chat', '联系骑手'], ['bell', '催单'], ['close', '取消订单']].map(([k, n]) => h('button', { onclick: no }, icon(k, 20, 1.8), h('small', n)))), steps(2), rider(o),
        h('div.el-card.el-mini', tile(o[0], o[10], '.is-s'), h('div', h('b', o[0]), h('span', ...sum(o))), price(o[3])))); }, 'is-raw');
    const detail = o => page('订单详情', () => { const off = st(o) === '已取消';
      return [h('div.el-status', h('b', off ? '订单已取消' : '订单已送达'), off ? null : h('small', '感谢你对饿了吗的信任，期待再次光临')),
        h('div.el-card', h('div.el-oh', tile(o[0], o[10], '.is-s'), h('b', o[0]), icon('chevron', 12, 2.4)), items(o).map(x => h('div.el-line', h('span', x))), h('div.el-total', h('span', '实付'), price(o[3]))),
        parseInt(o[8]) ? h('div.el-card.el-rv', h('b', '我的评价'), stars(parseInt(o[8])), o[9] ? h('p', o[9]) : null, o[11] ? h('div.el-reply', h('b', '商家回复'), h('p', o[11])) : null) : off ? null : rateBar('这份体验，值得被记录'),
        h('div.el-card.el-kv', [['备注', o[5]], ['送达地址', o[7]], ['骑手', o[6]], ['下单时间', fullT(o[4], o[0] + o[2])], ['订单号', String(ts(o[4])).slice(-12).padStart(12, '8')]].filter(([, v]) => v).map(([k, v]) => h('div', h('span', k), h('span', v))))]; });
    // 订单卡照真外卖 App：店名一行，下面一大张图、点的第一样和件数、实付；配送中多一条骑手，送到了还没评的底下一排灰星
    const BT = { 配送中: ['联系商家', '联系骑手'], 已取消: ['再来一单'] };
    const card = o => { const s = st(o), L = items(o), B = BT[s] || (parseInt(o[8]) ? ['再来一单'] : ['评价', '再来一单']);
      return h('div.el-card.el-order', { onclick: () => (s === '配送中' ? track(o) : detail(o)) }, h('div.el-oh', tile(o[0], o[10], '.is-s'), h('b', o[0]), icon('chevron', 12, 2.4), h('em' + (s === '已取消' ? '.is-off' : s === '配送中' ? '.is-hot' : ''), s)),
        h('div.el-ob', tile(L[0] || o[0], o[10], '.is-m'), h('span', L[0] || ''), h('div', price(o[3]), h('small', `共${qty(o)}件`))),
        s === '配送中' ? h('div.el-ride', h('i', '🛵'), h('div', h('b', '骑手正在为你送货'), h('small', due(o))), icon('chevron', 12, 2.4)) : null,
        h('div.el-of', h('time', stamp(o[4])), h('div', B.map((b, i) => h('button' + (i === B.length - 1 ? '.is-main' : ''), { onclick: stop(no) }, b)))),
        s === '已送达' && !parseInt(o[8]) ? rateBar(o[5] ? '这份体验，值得被记录' : `评价将帮助${(String(o[0]).length * 97) % 2000 + 100}人选购`) : null); };
    const shopCard = s => { const [n, sc, sold, min, km, emo, tag] = s, dishes = [[s[7], s[8]], [s[9], s[10]], [s[11], s[12]]].filter(d => d[0] && +yuan(d[1]));
      return h('div.el-card.el-shop', { onclick: no }, h('div.el-sh', tile(n, emo, '.is-m'), h('div', h('b', n), sc ? h('div.el-meta', h('em', `${sc}分`), h('span', `月售${parseInt(sold) || 0}+`), h('span', `${parseInt(min) || 30}分钟 ${km || 1}km`)) : null, tag ? h('span.el-tag', tag) : null)),
        dishes.length ? h('div.el-dishes', dishes.map(([dn, dp]) => h('div', tile(dn, emo, '.is-d'), h('span', dn), h('div', price(dp), h('button', { 'aria-label': '加购', onclick: stop(no) }, icon('plus', 14, 2.6)))))) : null); };
    const live = () => orders.filter(o => st(o) === '配送中'), todo = () => orders.filter(o => st(o) === '已送达' && !parseInt(o[8]));
    // 评价中心：上面是评过几单、待评价几单、五星几单；下面两栏，切换只换下面
    const rateC = f => push('评价中心', () => { const list = h('div.el-list'), tabs = h('div.el-otabs'), done = orders.filter(o => parseInt(o[8]));
      const T = { 待评价: () => todo().map(card), 已评价: () => done.map(o => h('div.el-card.el-rv', h('div.el-oh', tile(o[0], o[10], '.is-s'), h('b', o[0]), icon('chevron', 12, 2.4)), h('time', stamp(o[4])),
        h('div.el-sat', h('span', '满意度'), stars(parseInt(o[8]))), o[9] ? h('p', o[9]) : null, h('small.el-ate', '点的：', h('span', items(o).join('、'))), o[11] ? h('div.el-reply', h('b', '商家回复'), h('p', o[11])) : null)) };
      const pick = k => { [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.k === k)); const L = T[k](); list.replaceChildren(...(L.length ? L : [h('div.el-empty', k === '待评价' ? '都评价过了' : '还没有评价')])); };
      tabs.append(...Object.keys(T).map(k => h('button', { dataset: { k }, onclick: () => pick(k) }, k, k === '待评价' && todo().length ? ' ' + todo().length : ''))); pick(f);
      return h('div.el.is-sub', bar('评价中心'), h('div.el-card.el-rstat', ava(D.name, D.avatar), [['已评价', done.length], ['待评价', todo().length], ['五星好评', done.filter(o => parseInt(o[8]) === 5).length]].map(([t, v]) => h('div', h('b', String(v)), h('small', t)))), tabs, list); }, 'is-raw');
    const addrs = () => page('收货地址', () => [...new Map(orders.filter(o => o[7]).map(o => [untr(o[7])[0].trim(), o[7]])).values()].map((a, i) => h('div.el-card.el-addr', ic('loc', 20, 1.8), h('div', h('b', nick, i ? null : h('em', '默认')), h('span', a)), icon('edit', 18, 1.8))));
    // 订单页：上面一排状态，下面「常点」（按点过几次排），再下面订单卡；切状态只换下面那一列
    const OT = { 全部订单: () => orders, 待收货: live, 待评价: todo, 退款: () => orders.filter(o => st(o) === '已取消') };
    let of = '全部订单';
    const pages = {
      首页: () => { const addr = orders.find(o => o[7])?.[7], again = [...new Map(orders.filter(o => st(o) !== '已取消').map(o => [o[0], o])).values()].slice(0, 6);
        return [h('div.el-head', h('div.el-loc', ic('loc', 18, 2), h('b', addr || '选择收货地址'), icon('chevron', 12, 2.4)), icon('bell', 22, 1.9)),
          h('div.el-search', icon('search', 18, 2), h('span', my[4] || '想吃点什么'), h('button', { onclick: no }, '搜索')),
          h('div.el-cats', [['🍜', '美食'], ['🧋', '奶茶'], ['🍰', '甜品'], ['🍱', '快餐'], ['🍉', '水果'], ['🛒', '超市']].map(([e, t]) => h('button', { onclick: no }, h('i', e), h('small', t)))),
          live().map(o => h('div.el-onway', { onclick: () => track(o) }, h('i', '🛵'), h('div', h('b', '外卖正在路上'), h('small', due(o))), icon('chevron', 12, 2.4))),
          h('div.el-banner', h('div', h('small', '天天爆红包'), h('b', '今日下单抽免单'), h('button', { onclick: no }, '去看看')), h('i', '🍔')),
          again.length ? [h('div.el-sec', h('b', '再来一单')), h('div.el-again', again.map(o => h('button', { onclick: no }, tile(o[0], o[10], '.is-m'), h('span', o[0]), h('small', '再来一单'))))] : null,
          h('div.el-sec', h('b', '常点的店')), (shops.length ? shops : again.map(o => [o[0], '', '', '', '', o[10]])).map(shopCard), !orders.length && !shops.length ? h('div.el-empty', '还没有点过外卖') : null]; },
      订单: () => { const list = h('div.el-list'), tabs = h('div.el-otabs'), freq = [...orders.filter(o => st(o) !== '已取消').reduce((m, o) => m.set(o[0], [o, (m.get(o[0])?.[1] || 0) + 1]), new Map()).values()].sort((a, b) => b[1] - a[1]);
        const pick = k => { of = k; [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.k === k)); const L = OT[k](); list.replaceChildren(...(k === '待评价' && L.length ? [h('div.el-card.el-rc', { onclick: () => rateC('待评价') }, h('i', fill('star', 24)), h('div', h('b', '评价中心'), h('small', `${L.length}个订单待评价`)), h('button', '去看看'))] : []), ...(L.length ? L.map(card) : [h('div.el-empty', '没有相关订单')])); };
        tabs.append(...Object.keys(OT).map(k => h('button', { dataset: { k }, onclick: () => pick(k) }, k, k === '待评价' && todo().length ? h('sup', todo().length) : null))); pick(of);
        return [h('div.el-head', h('div.el-find', icon('search', 18, 2), h('span', '搜订单')), h('button.el-ico', { onclick: no }, icon('plus', 20, 1.9), h('small', '常点'))), tabs,
          freq.length ? h('div.el-again.is-freq', freq.slice(0, 8).map(([o, n]) => h('button', { onclick: no }, tile(o[0], o[10], '.is-m'), h('span', o[0]), h('small', `点过${n}次`)))) : null, list]; },
      我的: () => [h('div.el-me', ava(D.name, D.avatar), h('div', h('b', nick), h('small', '吃货等级 Lv.' + (1 + Math.min(5, Math.floor(orders.length / 2))))), h('button', { 'aria-label': '设置', onclick: no }, icon('gear', 22, 1.8))),
        h('div.el-card.el-assets', [['本月外卖', F.format(month)], ['吃货豆', String(parseInt(my[2]) || 0)], ['订单', String(orders.length)]].map(([t, v]) => h('div', h('b', v), h('small', t)))),
        h('div.el-card', h('div.el-ct', h('b', '我的订单'), h('span', { onclick: () => { of = '全部订单'; tab('订单'); } }, '全部', icon('chevron', 12, 2.4))),
          h('div.el-grid', [['待收货', 'truck', live().length], ['待评价', 'comment', todo().length], ['全部订单', 'list', 0]].map(([k, i, n]) => h('button', { onclick: () => { of = k; tab('订单'); } }, h('i', ic(i, 24, 1.7), n ? h('sup', n) : null), h('small', k))))),
        h('div.el-card', h('div.el-ct', h('b', '常用功能')), h('div.el-grid', [['收货地址', 'loc', addrs], ['评价中心', 'star', () => rateC('已评价')], ['客服', 'headphones', no], ['发票', 'note', no]].map(([k, i, f]) => h('button', { onclick: f }, h('i', ic(i, 24, 1.7)), h('small', k)))))],
    };
    const main = h('div.el-main'), tabs = h('div.el-tabs');
    const tab = n => { [...tabs.children].forEach(b => b.classList.toggle('is-on', b.dataset.n === n)); main.replaceChildren(...pages[n]().flat(3).filter(Boolean)); main.closest('.pk-app__body')?.scrollTo(0, 0); };
    tabs.append(...[['首页', 'home'], ['订单', 'list'], ['我的', 'user']].map(([n, k]) => h('button', { dataset: { n }, onclick: () => tab(n) }, icon(k, 22, 1.9), h('span', n))));
    tab('首页');
    return h('div.el', main, tabs);
  },
  // 日历：上面一张天气，下面五天一排（能往前往后翻），点哪天看哪天的事
  // 日历：上面一整个月（左右滑换月），每天一个圆——TA 那天的心情表情，没写心情就用那天第一件事配的表情（旧的没配表情的是个小点）；下面列选中那天的心情和安排，过去的变浅
  日历: (R, push, D) => {
    const st = time.isStory() ? time.story() : null, now = st ? new Date(st.date.getFullYear(), st.date.getMonth(), st.date.getDate(), st.hh, st.mm) : new Date();
    const kd = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, day = s => { const m = /(?:(\d{4})[/.\-年])?(\d{1,2})[/.\-月](\d{1,2})/.exec(s || ''); return m && new Date(+m[1] || now.getFullYear(), m[2] - 1, +m[3]); };
    const mood = new Map(R.filter(r => r[0] === '心情' && day(r[1])).map(r => [kd(day(r[1])), r]));
    // 时间写成「09:00-11:30」：开始和结束；只写了一个钟点的就只有开始，过没过按结束（没有就按开始）算
    const E = R.filter(r => !['天气', '心情'].includes(r[0])).map(([d, t, what, where, emo]) => { const x = day(d), [a, b] = [...String(t || '').matchAll(/(\d{1,2})\s*[:：点]\s*(\d{1,2})?/g)].map(m => Math.min(23, +m[1]) * 60 + Math.min(59, +m[2] || 0));
      return x && { k: kd(x), min: a ?? -1, end: b > a ? b : -1, what, where, emo: String(emo || '').trim(), past: +x + (b > a ? b : a ?? 1440) * 6e4 < now }; }).filter(Boolean).sort((a, b) => a.min - b.min);
    // 月份：从最早有东西的那个月到最晚的后一个月（离现在一年以上的不算，免得一条写错年份的拉出几十页）
    const ym = d => d.getFullYear() * 12 + d.getMonth(), all = [now, ...R.map(r => day(r[r[0] === '心情' ? 1 : 0])).filter(d => d && Math.abs(d - now) < 366 * 864e5)].map(ym), m0 = Math.min(...all), months = Array.from({ length: Math.max(...all) - m0 + 2 }, (_, i) => m0 + i);
    let pick = kd(now);
    const no = el => Object.assign(el, { onclick: () => toast(`这是${D.name}的手机，不可以乱动哦 (>﹏<)`) });
    const title = h('b.pk-cal__ym'), box = h('div.pk-cal__day'), btns = new Map();
    const grid = h('div.pk-cal__months', months.map(n => { const y = Math.floor(n / 12), m = n % 12, lead = new Date(y, m, 1).getDay(), len = new Date(y, m + 1, 0).getDate();
      return h('div', Array.from({ length: lead }, () => h('i')), Array.from({ length: len }, (_, i) => { const d = new Date(y, m, i + 1), k = kd(d), mo = mood.get(k);
        const b = h('button' + (k === kd(now) ? '.is-today' : '') + (E.some(e => e.k === k) ? '.has' : ''), { onclick: () => paint(d) }, h('span', mo ? mo[2] : E.find(e => e.k === k && e.emo)?.emo || ''), h('small', i + 1)); btns.set(k, b); return b; })); }));
    const head = n => { title.textContent = `${Math.floor(n / 12)}年${n % 12 + 1}月`; };
    grid.addEventListener('scroll', () => head(months[Math.round(grid.scrollLeft / grid.clientWidth)] ?? m0), { passive: true });
    // 点一天只换勾选和下面那天的内容，月历不重画
    const paint = (d, jump) => { btns.get(pick)?.classList.remove('is-on'); pick = kd(d); btns.get(pick)?.classList.add('is-on');
      const mo = mood.get(pick), L = E.filter(e => e.k === pick);
      box.replaceChildren(h('h3', `${d.getMonth() + 1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]}`), mo ? h('p.pk-cal__mood', h('span', mo[2]), mo[3]) : null,
        ...(L.length ? L.map(e => h('div.pk-cal__row' + (e.past ? '.is-past' : ''), h('time', e.min < 0 ? '全天' : [e.min, e.end].filter(v => v >= 0).map(v => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`).join('-')), h('div', h('b', e.what), e.where && h('small', e.where)))) : [h('p.pk-cal__none', '这天没有安排')]));
      if (jump) { grid.scrollLeft = (ym(d) - m0) * grid.clientWidth; head(ym(d)); } };
    paint(now); head(ym(now)); requestAnimationFrame(() => paint(now, true));
    return [h('div.pk-top2.pk-cal__top', title, no(h('div.pk-glass.pk-cal__tools', icon('search', 22, 2.2), icon('plus', 22, 2.2)))),
      h('div.pk-cal__week', [...'日一二三四五六'].map(w => h('span', w))), grid, box, h('div.pk-float', h('button.pk-glass', { onclick: () => paint(now, true) }, '今天'))];
  },
  // 钱包：上面一排卡（左右滑换卡），卡面是 TA 挑的质感色，写着币种和卡号后四位，信用卡是已用 / 额度，共享卡写和谁共用；
  // 下面是这张卡的：花了多少、按分类的彩条、共享卡每人花了多少、账单（全部 / 支出 / 收入）。点眼睛藏起所有金额。以前只有一个「余额」的当成一张卡
  钱包: R => {
    const num = v => parseFloat(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
    const fmt = (ccy, v, sign) => { let f; try { f = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: ccy }); } catch (e) { f = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }); }
      return (sign && v > 0 ? '+' : sign && v < 0 ? '-' : '') + f.format(sign ? Math.abs(v) : v); };
    const old = R.find(r => r[0] === '余额'), tail = v => (String(v || '').match(/\d{4}/) || [''])[0];
    let cards = R.filter(r => r[0] === '卡').map(([, name, kind, ccy, bal, t4, face, mates]) => ({ name: name || '卡', kind: kind || '储蓄卡', ccy: (/[A-Z]{3}/.exec(String(ccy || '').toUpperCase()) || ['CNY'])[0], bal: String(bal || '0'), t4: tail(t4), face, mates: String(mates || '').split(/[、,，\s]+/).filter(Boolean) }));
    if (!cards.length) cards = [{ name: '余额', kind: '储蓄卡', ccy: 'CNY', bal: old ? old[1] : '0', t4: '', face: '', mates: [] }];
    const T = R.filter(r => !['卡', '余额'].includes(r[0])).map(([t, what, v, cat, t4, who, note]) => ({ t: t || '', what: what || '', note: note || '', v: (/^\s*\+/.test(v) || cat === '收入' ? 1 : -1) * Math.abs(num(v)), cat: cat || '其他', t4: tail(t4), who: who || '' }));
    const cardOf = x => cards.find(c => c.t4 && c.t4 === x.t4) || cards[0], when = s => { const m = /(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\s+(\d{1,2}:\d{2}))?/.exec(s); return m ? `${+m[2]}月${+m[3]}日${m[4] ? ' ' + m[4] : ''}` : s; };
    const FACE = ['香槟金', '玫瑰金', '曜黑', '深海蓝', '翡翠绿', '极光紫', '钛灰'], COL = ['#ff9f0a', '#ff375f', '#30b0c7', '#5e5ce6', '#34c759', '#bf5af2', '#8e8e93'];
    let hide = false;
    const money = [], cash = (txt, cls = '') => { const el = h('span.pk-wl__m' + cls, hide ? '****' : txt); el._t = txt; money.push(el); return el; };
    const eye = h('button.pk-wl__eye', { 'aria-label': '隐藏金额', onclick: () => { hide = !hide; eye.replaceChildren(icon(hide ? 'eyeOff' : 'eye', 20, 2)); money.forEach(el => { el.textContent = hide ? '****' : el._t; }); } }, icon('eye', 20, 2));
    const face = c => { const f = FACE.includes(c.face) ? c.face : c.kind === '信用卡' ? '曜黑' : c.kind === '共享' ? '玫瑰金' : FACE[[...c.name].reduce((a, x) => a + x.charCodeAt(0), 0) % FACE.length]; return FACE.indexOf(f); };
    const strip = h('div.pk-wl__cards', cards.map(c => { const [used, cap] = c.bal.split('/').map(num), credit = c.kind === '信用卡' && cap > 0;
      return h('div.pk-wl__slot', h('div.pk-wl__card', { dataset: { f: face(c) } }, h('div.pk-wl__top', h('b', c.name), h('small', c.kind)),
        credit ? h('div.pk-wl__bal', h('small', '已用'), cash(fmt(c.ccy, used)), h('i.pk-wl__bar', h('i', { style: { width: Math.min(100, used / cap * 100) + '%' } })), h('small', '额度 ', cash(fmt(c.ccy, cap))))
          : h('div.pk-wl__bal', h('small', c.kind === '共享' && c.mates.length ? '和 ' + c.mates.join('、') + ' 共用' : '余额'), cash(fmt(c.ccy, num(c.bal)))),
        h('div.pk-wl__foot', h('span', c.t4 ? '•••• ' + c.t4 : ''), h('span', c.ccy)))); }));
    // 每张卡下面那块各画一份并排放着，滑卡时跟着一起左右挪；停稳后别的几份收起高度，页面不会多出一截空白
    const dots = h('div.pk-wl__dots', cards.map(() => h('i'))), panes = cards.map(() => h('div.pk-wl__pane')), track = h('div.pk-wl__track', panes), sides = cards.map(() => '全部');
    // 不是共享卡却有「谁花的」：是 AI 把空着的那格省了，附言挤到了这一格
    const fill = n => { const c = cards[n], side = sides[n], L = T.filter(x => cardOf(x) === c).map(x => x.note || c.kind === '共享' || !x.who ? x : { ...x, note: x.who }), out = L.filter(x => x.v < 0), total = -out.reduce((a, x) => a + x.v, 0);
      const sum = (key, list) => [...list.reduce((m, x) => m.set(key(x), (m.get(key(x)) || 0) - x.v), new Map())].sort((a, b) => b[1] - a[1]);
      const pct = v => { const p = v / total * 100; return p < 1 ? '<1%' : Math.round(p) + '%'; }, cats = sum(x => x.cat, out), who = c.kind === '共享' ? sum(x => x.who || '没写', out) : [];
      panes[n].replaceChildren(...(total ? [h('div.pk-day', '这段时间花了 ', cash(fmt(c.ccy, total))),
        h('div.pk-card', h('div.pk-spend', cats.map(([, v], i) => h('i', { style: { flex: v, background: COL[i % COL.length] } }))),
          h('div.pk-spend__list', cats.map(([k, v], i) => h('div', h('i', { style: { background: COL[i % COL.length] } }), h('span', k), h('small', pct(v)), cash(fmt(c.ccy, v), '.is-num')))))] : []),
        ...(who.length ? [h('div.pk-day', '谁花了多少'), h('div.pk-card', h('div.pk-spend__list', who.map(([k, v]) => h('div', h('span', k), h('small', pct(v)), cash(fmt(c.ccy, v), '.is-num')))))] : []),
        h('div.pk-day.pk-wl__head', '账单', h('div.pk-wl__seg', ['全部', '支出', '收入'].map(s => h('button' + (s === side ? '.is-on' : ''), { onclick: () => { sides[n] = s; fill(n); } }, s)))),
        list(L.filter(x => side === '全部' || (side === '收入') === (x.v > 0)).sort((a, b) => ts(b.t) - ts(a.t)).map(x => h('div.pk-row.pk-wl__row', h('div', h('b', x.what), cash(fmt(c.ccy, x.v, true), x.v > 0 ? '.is-in' : ''),
          h('span', [when(x.t), x.cat, c.kind === '共享' && x.who].filter(Boolean).join(' · ')), x.note ? h('p.pk-wl__note', x.note) : null)))));
    };
    const on = i => { [...dots.children].forEach((d, k) => d.classList.toggle('is-on', k === i)); panes.forEach((x, k) => x.classList.toggle('is-on', k === i)); };
    // 滑到第几张（带小数）。最后一张贴着右边停，停不到「张数 × 卡距」那么远，最后一段按实际能滑的距离算
    const pos = () => { const step = (strip.firstChild?.offsetWidth || 1) + 12, a = (cards.length - 2) * step, x = strip.scrollLeft;
      return x <= a ? x / step : cards.length - 2 + (x - a) / Math.max(1, strip.scrollWidth - strip.clientWidth - a); };
    // 手指还按着（停在半路）不算停稳
    let still, held = false;
    const settle = () => { if (held) return; track.style.transform = `translateX(${-Math.round(pos()) * 100}%)`; track.classList.remove('is-sliding'); };
    const later = () => { clearTimeout(still); still = setTimeout(settle, 140); };
    strip.addEventListener('scroll', () => { const p = Math.min(cards.length - 1, Math.max(0, pos()));
      track.classList.add('is-sliding'); track.style.transform = `translateX(${-p * 100}%)`; on(Math.round(p)); later(); }, { passive: true });
    strip.addEventListener('touchstart', () => { held = true; }, { passive: true });
    for (const t of ['touchend', 'touchcancel']) strip.addEventListener(t, () => { held = false; later(); }, { passive: true });
    cards.forEach((_, k) => fill(k)); on(0);
    return [h('div.pk-wl__hd', h('span', cards.length + ' 张卡'), eye), strip, cards.length > 1 ? dots : null, h('div.pk-wl__box', track)];
  },
};
