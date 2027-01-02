// 公共积木：页面、顶栏、列表组、开关、分段选择、滑块、抽屉、弹窗、轻提示……
// 类名都按设计规范的门牌号来（as-xxx），皮肤靠这些名字改样子。
import { h, $, pickFile, onLongPress } from './util.js';
import { state, commit } from './store.js';
import * as time from './time.js';

let root = null;
export function mountUI(phoneEl) { root = phoneEl; }

/* ---------- 图标（细线条） ---------- */
const P = {
  back: 'M15 5l-7 7 7 7', home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z', chevron: 'M9 6l6 6-6 6', plus: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4', shop: 'M3 9l1.5-5h15L21 9M3 9h18M5 9v11h14V9M10 20v-6h4v6', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7', undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', note: 'M7 4h10l3 3v13H7zM10 10h7M10 14h7M10 18h4',
  palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.3-1.1-1.4-1.1-2.6 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  sort: 'M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4',
  hourglass: 'M6 3h12M6 21h12M7 3v3a5 5 0 0 0 10 0V3M7 21v-3a5 5 0 0 1 10 0v3M12 11v2',
  phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2', db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', eyeOff: 'M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2', chat: 'M4 5h16v11H9l-5 4z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-5-6.7',
  moments: 'M12 12m-9 0a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3v9l6 4', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', comment: 'M4 5h16v11H9l-5 4z',
  sparkle: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', sparkles: 'M10 5l1.7 5.3L17 12l-5.3 1.7L10 19l-1.7-5.3L3 12l5.3-1.7zM18 3l.8 2.2L21 6l-2.2.8L18 9l-.8-2.2L15 6l2.2-.8z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  send: 'M4 12l16-8-6 16-3-7z', play: 'M8 5v14l11-7z', pause: 'M8 5v14M16 5v14', prev: 'M18 6v12L9 12zM6 6v12', next: 'M6 6v12l9-6zM18 6v12',
  drop: 'M15 4l5 5-2.5 2.5-5-5zM13.5 8.5 5 17l-1 3 3-1 8.5-8.5', shuffle: 'M4 7h3c3 0 4.5 1.5 6 5s3 5 6 5h1M4 17h3c1.6 0 2.7-.5 3.6-1.3M14.4 8.3C15.3 7.5 16.4 7 18 7h2M17 4l3 3-3 3M17 14l3 3-3 3', repeat: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h16M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4', repeatOne: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h16M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4M11 10l1.5-1v6', music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', down: 'M6 9l6 6 6-6', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  wallet: 'M4 7h15v12H4zM4 7l11-3v3M16 13h.01', bookmark: 'M7 4h10v17l-5-4-5 4z', download: 'M12 4v11M7 10l5 5 5-5M5 20h14', upload: 'M12 15V4M7 9l5-5 5 5M5 20h14', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  chatdots: 'M4 5h16v11H9l-5 4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01', msgread: 'M4 5h16v11H9l-5 4zM8.5 10.5l2.5 2.5 4.5-4.5', msgunread: 'M4 5h16v11H9l-5 4zM13 10.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0z', at: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.6 7.2', hash: 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z', shield: 'M12 3l7 3v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6zM9 9.5l3 5 3-5', thumb: 'M7 10v10H4V10zM7 10l4-7c1.6 0 2.6 1.1 2.3 2.7L12.8 9H19a2 2 0 0 1 2 2.3l-1.2 6.9A2 2 0 0 1 17.8 20H7', share: 'M11 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6M9 15c.6-4.5 4.4-7 10.5-7M16.5 4.5 20 8l-3.5 3.5', mail: 'M3.5 6h17v13h-17zM4 7l8 6 8-6',
  tree: 'M12 21v-7M12 14l-3-3M12 15l3-3M12 3a6 6 0 0 0-5.6 8.2A4 4 0 0 0 8 19h8a4 4 0 0 0 1.6-7.8A6 6 0 0 0 12 3z',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', shrink: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  headphones: 'M4 16v-4a8 8 0 0 1 16 0v4M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z',
  volume: 'M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12', rain: 'M7 14a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 5.5a4 4 0 0 1 .5 8.5zM8 17l-1 3M12 17l-1 3M16 17l-1 3',
  pin: 'M9 3h6M10 3v6l-3 4h10l-3-4V3M12 13v8',
  folder: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4', moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  flame: 'M12 21c-3.9 0-7-2.7-7-6.5 0-3.3 2.4-5.2 3.6-8.5.4 1.9 1.6 3 2.6 3.4C11.4 6.6 13 4.4 15 3c-.3 3 3 5.4 3.9 8.3.3 1 .1 2.2.1 3.2 0 3.8-3.1 6.5-7 6.5z',
};
export function icon(name, size = 22, stroke = 1.7) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', stroke);
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || P.info); s.appendChild(p);
  return s;
}

/* ---------- 页面 ---------- */
export function page({ app, id, title = '', large = false, back = true, right = null, onBack = null, cls = '' }) {
  const backBtn = back ? h('button.as-navbar__back', { 'aria-label': '返回', onclick: () => (onBack ? onBack() : root.dispatchEvent(new CustomEvent('as-back'))) }, icon('back', 24, 2)) : h('span.as-navbar__spacer');
  const titleEl = h('div.as-navbar__title', title);
  const nav = h('header.as-navbar', backBtn, titleEl, h('div.as-navbar__right', right));
  const body = h('div.as-page__body');
  if (large) nav.classList.add('is-inline');   // 标题直接放在返回键旁边
  const el = h('section.as-page' + (cls ? '.' + cls : ''), { dataset: { asApp: app, asPage: id } }, nav, body);
  body.addEventListener('scroll', () => nav.classList.toggle('is-scrolled', body.scrollTop > 8), { passive: true });
  return { el, body, nav, setTitle: t => { titleEl.textContent = t; } };
}
export const navBtn = (iconName, label, onclick) => h('button.as-navbar__btn', { 'aria-label': label, onclick }, icon(iconName, 22, iconName === 'more' ? 3.2 : 1.8));
export const navText = (label, onclick, primary = false) => h('button.as-navbar__text' + (primary ? '.is-primary' : ''), { onclick }, label);

/* ---------- 列表 ---------- */
export function group(header, items, footer) {
  return h('div.as-list-group', header && h('div.as-list-group__header', header), h('div.as-list-group__body', items), footer && h('div.as-list-group__footer', footer));
}
const ICON_COLORS = { blue: '#6d8fd8', orange: '#f0a067', green: '#6dbb93', purple: '#9b87d8', pink: '#e48ba6', gray: '#9aa0ab', teal: '#5fb2b8', red: '#e5787a', gold: '#d9b25f' };
export function item({ icon: ic, color = 'blue', title, sub, value, chevron = false, onClick, right, danger = false, cls = '' }) {
  const el = h('div.as-list-item' + (cls ? '.' + cls : '') + (danger ? '.as-list-item--danger' : '') + (onClick ? '.is-tappable' : ''),
    { role: onClick ? 'button' : null, tabindex: onClick ? 0 : null, onclick: onClick, onkeydown: onClick ? e => { if (e.key === 'Enter') onClick(e); } : null },
    ic && h('span.as-list-item__icon', { style: { background: ICON_COLORS[color] || color } }, typeof ic === 'string' ? icon(ic, 17, 2) : ic),
    h('div.as-list-item__main', h('div.as-list-item__title', title), sub && h('div.as-list-item__sub', sub)),
    value != null && h('div.as-list-item__value', value),
    right, chevron && h('span.as-list-item__chevron', icon('chevron', 16, 2)));
  return el;
}
export function switchEl(on, onChange, label) {
  const b = h('button.as-switch', { role: 'switch', 'aria-checked': String(!!on), 'aria-label': label || '开关' });
  b.classList.toggle('is-active', !!on);
  const show = v => { on = !!v; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); };
  b.addEventListener('click', e => { e.stopPropagation(); show(!on); onChange && onChange(on); });
  b.set = show;   // 别处改了这个开关（比如悬浮窗上点了解锁）时，这里跟着拨过去，不触发 onChange
  return b;
}
export function toggleItem(opts, on, onChange) { return item({ ...opts, right: switchEl(on, onChange, typeof opts.title === 'string' ? opts.title : opts.title.textContent) }); }
export function segmented(options, value, onChange, idBase) {
  const wrap = h('div.as-segmented', { role: 'tablist' });
  options.forEach(([v, label]) => {
    const b = h('button', { id: idBase ? `${idBase}-${v}` : null, role: 'tab', onclick: e => {
      e.stopPropagation(); if (value === v) return; value = v;
      [...wrap.children].forEach(x => x.classList.toggle('is-active', x === b)); onChange(v, b);
    } }, label);
    if (v === value) b.classList.add('is-active');
    wrap.appendChild(b);
  });
  return wrap;
}
export function slider({ min = 0, max = 1, step = .01, value = 0, onInput, id }) {
  const s = h('input.as-slider', { type: 'range', min, max, step, value, id });
  s.addEventListener('input', () => onInput(parseFloat(s.value)));
  return s;
}
/** 调图的一行滑条（亮度、透明度、模糊…）：调过了（不是默认值）右边出一个恢复键，点了只恢复这一行。o 是 slider 的范围 + fmt 显示 */
export function fxRow(label, value, def, o, onSet) {
  const out = h('output', o.fmt(value)), sl = slider({ ...o, value, onInput: v => set(v) });
  const back = h('button.as-fx-undo', { 'aria-label': '恢复' + label, onclick: () => { set(def); sl.value = def; } }, icon('undo', 16, 2));
  const set = v => { out.textContent = o.fmt(v); back.style.visibility = v === def ? 'hidden' : ''; onSet(v); };
  back.style.visibility = value === def ? 'hidden' : '';   // 藏起来也占着位置，滑条不会忽长忽短
  return h('div.as-settings-slider-row', h('span.as-fx-label', label), sl, out, back);
}
/** 上下左右四个小按钮：点一下挪 1 像素，按住一直挪；中间是「回到原位」。onMove(dx, dy) */
export function nudger(onMove, onReset) {
  let t = 0;
  const stop = () => clearInterval(t);
  const arrow = (label, dx, dy, rot) => h('button.as-nudge__btn', { type: 'button', 'aria-label': label,
    onpointerdown: e => { e.preventDefault(); onMove(dx, dy); stop(); t = setTimeout(() => { t = setInterval(() => onMove(dx, dy), 60); }, 350); },
    onpointerup: stop, onpointerleave: stop, onpointercancel: stop }, h('span', { style: { rotate: rot + 'deg' } }, icon('chevron', 18, 2.2)));
  return h('div.as-nudge', arrow('往上', 0, -1, -90), arrow('往左', -1, 0, 180), h('button.as-nudge__mid', { type: 'button', onclick: onReset }, '原位'), arrow('往右', 1, 0, 0), arrow('往下', 0, 1, 90));
}
/** 选颜色（照 iPhone 的「光谱」）：一块横着是色相、上白下黑的光谱，手指按到哪就是哪个颜色；下面「鲜艳」调灰一点还是艳一点。onChange 收到 #rrggbb。所有选颜色的地方都用它 */
/** alpha：多一根「透明度」（气泡用），出来的是 #rrggbbaa */
const DEF_COLORS = ['#8e8e93', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#5ac8fa', '#007aff', '#af52de'];
export function colorWheel(hex, onChange, alpha) {
  const nx = document.createElement('canvas').getContext('2d'), norm = c => { nx.fillStyle = '#000'; nx.fillStyle = c; return nx.fillStyle; };   // 什么写法的颜色都让浏览器换成 #rrggbb
  const toHsl = x => { const n = parseInt(x.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
    const hh = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [hh * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  let cur = norm(hex.slice(0, 7)), [hu, sa, li] = toHsl(cur), al = hex.length > 7 ? parseInt(hex.slice(7), 16) / 255 : 1;
  if (!sa) sa = 1;   // 白、黑、灰：光谱照常是彩色的，不然整块都是灰的
  const emit = () => onChange(cur + (alpha ? Math.round(al * 255).toString(16).padStart(2, '0') : ''));
  const W = 360, cvs = h('canvas.as-wheel__disc', { width: W, height: W / 2 }), ctx = cvs.getContext('2d'), knob = h('span.as-wheel__knob');
  const paint = () => { const g = ctx.createLinearGradient(0, 0, W, 0), v = ctx.createLinearGradient(0, 0, 0, W / 2);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60},${sa * 100}%,50%)`);
    [[0, '#fff'], [.5, 'rgba(255,255,255,0)'], [.5, 'rgba(0,0,0,0)'], [1, '#000']].forEach(([t, c]) => v.addColorStop(t, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, W / 2); ctx.fillStyle = v; ctx.fillRect(0, 0, W, W / 2); };
  const place = () => { knob.style.left = hu / 3.6 + '%'; knob.style.top = (1 - li) * 100 + '%'; knob.style.background = cur; };
  const set = () => { cur = norm(`hsl(${hu},${sa * 100}%,${li * 100}%)`); place(); emit(); };
  // 用过的颜色记几个（最近的在前），下次打开排在常用色那一排
  const used = () => state.settings.colors || DEF_COLORS, keep = () => { state.settings.colors = [cur, ...used().filter(c => c !== cur)].slice(0, 8); commit('settings'); };
  const pick = e => { const r = cvs.getBoundingClientRect(), k = v => Math.min(1, Math.max(0, v)); hu = k((e.clientX - r.left) / r.width) * 360; li = 1 - k((e.clientY - r.top) / r.height); set(); };
  const wrap = h('div.as-wheel__wrap', { 'data-no-swipe': '' }, cvs, knob);
  wrap.addEventListener('pointerdown', e => { e.preventDefault(); wrap.setPointerCapture(e.pointerId); pick(e); });
  wrap.addEventListener('pointermove', e => { if (wrap.hasPointerCapture(e.pointerId)) pick(e); });
  wrap.addEventListener('pointerup', keep);
  const out = h('output', Math.round(sa * 100) + '%'), sl = slider({ min: 0, max: 1, step: .01, value: sa, onInput: v => { sa = v; out.textContent = Math.round(v * 100) + '%'; paint(); set(); } });
  sl.addEventListener('change', keep);
  paint(); place();
  // 一排小圆点：吸管（手机上哪儿都能吸）、主题色、白、黑（光谱上很难点准），后面是用过的
  const to = (c, save) => { cur = norm(c); [hu, sa, li] = toHsl(cur); if (!sa) sa = 1; sl.value = sa; out.textContent = Math.round(sa * 100) + '%'; paint(); place(); emit(); save && keep(); };
  const dot = (c, label = c, cls = '') => h('button.as-wheel__swatch' + cls, { type: 'button', 'aria-label': label, style: { background: c }, onclick: () => to(c) });
  const swatches = h('div.as-wheel__swatches', h('button.as-wheel__swatch.as-wheel__drop', { type: 'button', 'aria-label': '吸管', onclick: () => dropper(c => to(c, true)) }, icon('drop', 12, 2)),
    dot(norm(getComputedStyle(root || document.body).getPropertyValue('--as-color-accent').trim() || '#3a7aa3'), '主题色', '.is-theme'), dot('#ffffff'), dot('#000000'), ...used().map(c => dot(c)));
  const aOut = h('output', Math.round((1 - al) * 100) + '%');
  return h('div.as-wheel', wrap, h('div.as-settings-slider-row', h('span', '鲜艳'), sl, out),
    alpha ? h('div.as-settings-slider-row', h('span', '透明度'), slider({ min: 0, max: 1, step: .01, value: 1 - al, onInput: v => { al = 1 - v; aOut.textContent = Math.round(v * 100) + '%'; emit(); } }), aOut) : null, swatches);
}
/** 吸管：开着的抽屉先藏起来，手指按住挪，手指上方的圈套住哪儿、圈就变成那儿的颜色，松手选中（#rrggbb 给 onPick），抽屉回来 */
export function dropper(onPick, { doc = document, hide } = {}) {
  // 悬浮歌词能放在酒馆页面上：那边没有小手机的样式，盖层、圈都用行内样式；没有提示条，松手就是选好
  const ph = doc === document, top = ph ? root : doc.body;
  hide = hide || [...root.querySelectorAll('.as-sheet, .as-sheet-mask')]; hide.forEach(e => { e.style.visibility = 'hidden'; });
  if (ph) root.classList.add('is-dropping');
  const ring = h('i', { style: 'display:none;position:absolute;box-sizing:border-box;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;border:8px solid transparent;box-shadow:0 0 0 1.5px #fff,inset 0 0 0 1.5px #fff,0 2px 10px rgba(0,0,0,.45);pointer-events:none' });
  const cover = h('div.as-drop', { 'data-no-swipe': '', style: `position:${ph ? 'absolute' : 'fixed'};inset:0;z-index:${ph ? 88 : 2147483002};touch-action:none` }, ring);
  let n = 0, last = '';
  const at = e => {
    const b = ph ? root.getBoundingClientRect() : { left: 0, top: 0, width: 1 }, k = ph ? b.width / root.offsetWidth : 1, x = e.clientX, y = e.clientY, me = ++n;
    ring.style.left = (x - b.left) / k + 'px'; ring.style.top = (y - b.top) / k - 64 + 'px';   // 吸的是手指按着的那一点；圈画在手指上面显示吸到的颜色，不被手指挡住
    return colorAt(doc, x, y).then(c => { if (me === n && c) { last = c; ring.style.borderColor = c; } return c; });
  };
  const end = c => { cover.remove(); root.classList.remove('is-dropping'); hide.forEach(e => { e.style.visibility = ''; }); if (ph) toastEl?.classList.remove('is-open'); if (c) onPick(c); };
  cover.addEventListener('pointerdown', e => { e.stopPropagation(); cover.setPointerCapture(e.pointerId); ring.style.display = 'block'; at(e); });
  cover.addEventListener('pointermove', e => { if (cover.hasPointerCapture(e.pointerId)) at(e); });
  cover.addEventListener('pointerup', e => at(e).catch(() => '').then(c => end(c || last)));
  top.append(cover);
  if (ph) toast('按住挪到要的颜色上，松手就选好', { label: '取消', fn: () => cover.isConnected && end(), wait: true });
}
// 屏幕上这一点是什么颜色（网页没法直接截屏，只能一层层看）：线条图读线的颜色（手指粗，旁边几像素也算），字读字色（渐变填色的按左右算唱到没唱到），
// 图片 / 画布 / 背景图读那个像素（按铺满算，带上亮度、模糊），都不是就读底色。别的网站的图读不了就跳过
const hex = c => { const m = c.match(/[\d.]+/g), k = /^color\(/.test(c) ? 255 : 1; return m && (m[3] == null || +m[3] > .05) ? '#' + m.slice(0, 3).map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('') : ''; };   // rgb(…) 或 color(srgb 0–1 …)
const seen = el => !el.closest('.as-drop') && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true);   // 藏着的（透明的锁屏那些）不算
const shots = new WeakMap();
async function pixel(el, cs, x, y) {
  const src = el.currentSrc || el.href?.baseVal || (cs.backgroundImage.match(/url\("?(.+?)"?\)/) || [])[1], r = el.getBoundingClientRect(), key = src + cs.filter + r.width + r.height;
  let c = shots.get(el);
  if (el.tagName === 'CANVAS') c = { x: el.getContext('2d'), w: el.width / r.width, hh: el.height / r.height };
  else if (!c || c.key !== key) {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src;
    await im.decode();
    const cv = h('canvas', { width: Math.round(r.width), height: Math.round(r.height) }), x2 = cv.getContext('2d', { willReadFrequently: true }), k = (/contain/.test(cs.backgroundSize) ? Math.min : Math.max)(r.width / im.width, r.height / im.height);   // 按 contain 放的小图标按 contain 算
    x2.filter = cs.filter.replace(/url\([^)]*\)/g, '').trim() || 'none';
    x2.drawImage(im, (r.width - im.width * k) / 2, (r.height - im.height * k) / 2, im.width * k, im.height * k);
    shots.set(el, c = { key, x: x2, w: 1, hh: 1 });
  }
  const d = c.x.getImageData((x - r.left) * c.w | 0, (y - r.top) * c.hh | 0, 1, 1).data;
  return d[3] ? hex(`rgb(${d[0]},${d[1]},${d[2]})`) : '';
}
function ink(el, cs, x, y) {
  for (const t of el.childNodes) {
    if (t.nodeType !== 3 || !t.textContent.trim()) continue;
    const rg = el.ownerDocument.createRange(); rg.selectNodeContents(t);
    if (![...rg.getClientRects()].some(q => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom)) continue;
    const c = hex(cs.color); if (c) return c;
    const stops = [...cs.backgroundImage.matchAll(/(rgba?\([^)]*\))\s*([\d.]+)%/g)], r = el.getBoundingClientRect(), f = (x - r.left) / r.width * 100;
    if (stops.length) return hex((stops.find(m => f <= +m[2]) || stops[stops.length - 1])[1]);
  }
  return '';
}
async function colorAt(doc, x, y) {
  const css = el => el.ownerDocument.defaultView.getComputedStyle(el), top = doc === document ? root : doc.body;
  for (const [dx, dy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]])
    for (const el of doc.elementsFromPoint(x + dx, y + dy)) { if (el._pick) break; if (el instanceof el.ownerDocument.defaultView.SVGGeometryElement && seen(el)) { const cs = css(el), c = hex(cs.stroke !== 'none' ? cs.stroke : cs.fill); if (c) return c; } }   // 碰到自己会说读哪儿的图（_pick）就不往下看图形了
  for (const el of doc.elementsFromPoint(x, y)) {
    if (!top.contains(el) || !seen(el)) continue;
    if (el._pick) { const c = typeof el._pick === 'function' ? el._pick(x, y) : await pixel(el._pick, css(el._pick), x, y).catch(() => ''); if (c) return c; }   // 画在 WebGL 里、或者在 SVG 里的图：自己告诉吸管该读哪儿
    const cs = css(el);
    const c = ink(el, cs, x, y) || ((/^(CANVAS|IMG)$/.test(el.tagName) || /url\(/.test(cs.backgroundImage)) && await pixel(el, cs, x, y).catch(() => '')) || hex(cs.backgroundColor);
    if (c) return c;
  }
  return '';
}
/** 一根滑条两个圆点，拖出一个范围（回复 1–5 条）。是两根叠在一起的滑条，只有圆点能按 */
export function rangeRow(label, { min, max, value: [lo, hi], unit = '条', onInput }) {
  const out = h('output'), box = h('div.as-range');
  const a = h('input.as-slider', { type: 'range', min, max, step: 1, value: lo }), b = h('input.as-slider', { type: 'range', min, max, step: 1, value: hi });
  const pct = v => (v - min) / (max - min) * 100 + '%';
  const paint = () => { out.textContent = `${lo}–${hi} ${unit}`; box.style.setProperty('--lo', pct(lo)); box.style.setProperty('--hi', pct(hi)); a.style.zIndex = lo === max ? 2 : ''; };
  a.addEventListener('input', () => { lo = Math.min(+a.value, hi); a.value = lo; paint(); onInput([lo, hi]); });
  b.addEventListener('input', () => { hi = Math.max(+b.value, lo); b.value = hi; paint(); onInput([lo, hi]); });
  box.append(a, b); paint();
  return h('div.as-settings-slider-row', h('span', label), box, out);
}
export function input({ value = '', placeholder = '', type = 'text', onInput, id, cls = '' }) {
  const i = h('input.as-input' + (cls ? '.' + cls : ''), { value, placeholder, type, id, autocomplete: 'off', spellcheck: false });
  if (onInput) i.addEventListener('input', () => onInput(i.value));
  return i;
}
export function textarea({ value = '', placeholder = '', rows = 4, onInput, id }) {
  const t = h('textarea.as-textarea', { placeholder, rows, id, spellcheck: false });
  t.value = value;
  const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 640) + 'px'; };
  t.addEventListener('input', () => { grow(); onInput && onInput(t.value); });
  requestAnimationFrame(grow);
  return t;
}
/** 标题旁边的小 i：点开看一两句说明 */
export const withInfo = (title, text) => h('span.as-info-head', title, h('button.as-info-btn', { 'aria-label': title + '说明', onclick: e => { e.stopPropagation(); dialog({ title, text, confirm: '知道了', cancel: '' }); } }, icon('info', 15, 2)));
export function field(label, control, hint) { return h('label.as-field', h('span.as-field__label', label), control, hint && h('span.as-field__hint', hint)); }
export function btn(label, variant = 'primary', onclick, attrs = {}) { return h('button.as-btn.as-btn--' + variant, { onclick, ...attrs }, label); }
// 默认头像上的字用真实姓名的最后一个字：传进来的多半是备注 / 网名（「大狗狗！！」只剩个「！」），按它找回是谁
const realOf = n => (n && state.contacts.find(c => c.remark === n || c.nick === n) || {}).name || (n && n === state.me.nick && state.me.realName) || n;
export function avatar(url, name = '', size = 40, shape = 'round') {
  name = realOf(name);
  const el = h('span.as-avatar' + (shape === 'square' ? '.as-avatar--square' : ''), { style: { width: size + 'px', height: size + 'px', fontSize: Math.round(size * .42) + 'px' } });
  if (url) el.appendChild(h('img', { src: url, alt: '', loading: 'lazy', onerror: () => { el.innerHTML = ''; el.textContent = (name || '?').slice(-1); el.style.background = colorFor(name); } }));
  else { el.textContent = (name || '?').slice(-1); el.style.background = colorFor(name); }
  return el;
}
export function colorFor(s) {
  const pal = ['#7d8fb3', '#b88b74', '#8aa58f', '#a387b8', '#c49a6c', '#6f9db3', '#b37d8f', '#8c8fb0'];
  let n = 0; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return pal[n % pal.length];
}
export function empty(text, action) { return h('div.as-empty', h('div.as-empty__art', icon('sparkle', 34, 1.4)), h('div.as-empty__text', text), action); }
export function badge(n) { return n > 0 ? h('span.as-badge', n > 99 ? '99+' : String(n)) : null; }

/* ---------- 抽屉 ---------- */
/** 选日期（作者：系统日历只能一个月一个月翻，换年份太慢）：点一下出年、月、日三列滚轮，滑一下就到。
 *  值是「年-月-日」；noYear 时年份那列最上面多一个「不知道哪年」，选了值就只有「月-日」。返回的按钮 .value 能读能写 */
export function dateField(value, onChange = () => {}, noYear = false) {
  const show = v => !v ? '选日期' : /^\d{4}/.test(v) ? v.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日') : v.replace(/^0?(\d+)-0?(\d+)$/, '$1月$2日 · 不知道哪年');
  const b = h('button.as-input.as-date', { type: 'button', onclick: async () => { const v = await pickDate(value, noYear); if (v == null) return; b.value = v; onChange(v); } }, show(value));
  Object.defineProperty(b, 'value', { get: () => value, set: v => { value = v; b.textContent = show(v); } });
  return b;
}
// 一列滚轮：停下来时正中那一格就是选中的；只换那一格的颜色，不重画
function wheel(items, cur, set) {
  const col = h('div.as-wheel'), fill = l => { col.replaceChildren(...l.map(([v, t]) => h('div', { dataset: { v } }, t))); };
  let t = 0, l = items; fill(l);
  const pick = () => { const i = Math.max(0, Math.min(l.length - 1, Math.round(col.scrollTop / 40))); [...col.children].forEach((c, k) => c.classList.toggle('on', k === i)); return l[i][0]; };
  col.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => set(pick()), 90); });
  col.go = v => { const i = Math.max(0, l.findIndex(x => x[0] === v)); col.scrollTop = i * 40; pick(); };
  col.reset = (nl, v) => { l = nl; fill(l); col.go(v); };
  requestAnimationFrame(() => col.go(cur));
  return col;
}
/** 几列滚轮挑数（cols = [[[值, 显示]…], 现在的值]…）：回每列选中的值，取消回 null */
export function pickWheels(title, cols) {
  return new Promise(res => {
    const v = cols.map(c => c[1]); let done = false;
    const s = sheet({ title, content: [h('div.as-wheels', ...cols.map(([l, cur], i) => wheel(l, cur, x => { v[i] = x; }))),
      h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('确定', 'primary', () => { done = true; s.close(); res(v); }))],
      onClose: () => { if (!done) res(null); } });
  });
}
/** 点一下用滚轮挑一个（作者：能选就别让人打字）。items = [[值, 显示]…]；返回的按钮 .value 能读能写 */
export function wheelField(items, value, onChange = () => {}, title = '') {
  const show = v => (items.find(x => x[0] === v) || [, v])[1];
  const b = h('button.as-input.as-date', { type: 'button', onclick: async () => { const v = await pickWheels(title, [[items, value]]); if (!v) return; b.value = v[0]; onChange(v[0]); } }, show(value));
  Object.defineProperty(b, 'value', { get: () => value, set: v => { value = v; b.textContent = show(v); } });
  return b;
}
/** 选时间：时、分两列滚轮，值是「HH:MM」 */
export function timeField(value, onChange = () => {}) {
  const p2 = n => String(n).padStart(2, '0'), col = (n, u) => Array.from({ length: n }, (_, i) => [i, p2(i) + u]);
  const b = h('button.as-input.as-date', { type: 'button', onclick: async () => {
    const [hh, mm] = value.split(':').map(Number), v = await pickWheels('选时间', [[col(24, ' 时'), hh], [col(60, ' 分'), mm]]); if (!v) return;
    b.value = `${p2(v[0])}:${p2(v[1])}`; onChange(b.value);
  } }, value);
  Object.defineProperty(b, 'value', { get: () => value, set: v => { value = v; b.textContent = v; } });
  return b;
}
function pickDate(value, noYear) {
  return new Promise(res => {   // 还没填日期时停在故事里的今天
    const now = (time.isStory() && time.story().date) || new Date(), m = /^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})$/.exec(value || ''), p2 = n => String(n).padStart(2, '0');
    let y = m ? +(m[1] || 0) : now.getFullYear(), mo = m ? +m[2] : now.getMonth() + 1, d = m ? +m[3] : now.getDate(), done = false;
    if (!y && !noYear) y = now.getFullYear();
    const dim = () => new Date(y || 2000, mo, 0).getDate(), days = () => Array.from({ length: dim() }, (_, i) => [i + 1, i + 1 + ' 日']);
    const fixDay = () => { if (dc.children.length === dim()) return; if (d > dim()) d = dim(); dc.reset(days(), d); };   // 这个月的天数变了才重排「日」那列
    const yc = wheel([...(noYear ? [[0, '不知道哪年']] : []), ...Array.from({ length: 201 }, (_, i) => [1900 + i, 1900 + i + ' 年'])], y, v => { y = v; fixDay(); });
    const mc = wheel(Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 + ' 月']), mo, v => { mo = v; fixDay(); });
    const dc = wheel(days(), d, v => { d = v; });
    const s = sheet({ title: '选日期', content: [h('div.as-wheels', yc, mc, dc),
      h('div.as-prompt-bar', btn('取消', 'secondary', () => s.close()), btn('确定', 'primary', () => { done = true; s.close(); res(y ? `${y}-${p2(mo)}-${p2(d)}` : `${p2(mo)}-${p2(d)}`); }))],
      onClose: () => { if (!done) res(null); } });
  });
}
export function sheet({ title, content, onClose, cls = '' }) {
  const mask = h('div.as-sheet-mask');
  const grab = h('div.as-sheet__grab');
  const el = h('div.as-sheet' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-label': title || '' }, grab, title && h('div.as-sheet__title', title), h('div.as-sheet__body', content));
  root.append(mask, el);
  requestAnimationFrame(() => { mask.classList.add('is-open'); el.classList.add('is-open'); });
  let closed = false;
  const close = () => {
    if (closed) return; closed = true; document.removeEventListener('as-sheets-close', close);
    mask.classList.remove('is-open'); el.classList.remove('is-open'); el.style.transform = '';
    setTimeout(() => { mask.remove(); el.remove(); }, 280); onClose && onClose();
  };
  // 长按弹出来的抽屉：手指抬起时那一下 click 会落在遮罩上，别当成「点外面关掉」
  const t0 = Date.now(); mask.addEventListener('click', () => { if (Date.now() - t0 > 500) close(); });
  // 往下拖关闭，拉过头会回弹
  let y0 = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button, input, textarea, .as-sheet__body')) return; y0 = e.clientY; el.style.transition = 'none'; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (y0 == null) return; const dy = e.clientY - y0; el.style.transform = `translateY(${dy < 0 ? dy * .25 : dy}px)`; });
  el.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; el.style.transition = ''; if (dy > 80) close(); else el.style.transform = ''; });
  document.addEventListener('as-sheets-close', close);   // 应用整个关掉（回桌面、酒馆换聊天）时，开着的抽屉一起收掉，别留在桌面上
  return { el, close };
}
/** 选项抽屉：返回所选的 value，取消返回 null */
export function actionSheet(title, options) {
  return new Promise(res => {
    let done = false;
    const s = sheet({ title, content: h('div.as-actions', options.map(o => h('button.as-actions__item' + (o.danger ? '.is-danger' : '') + (o.active ? '.is-active' : ''), {
      onclick: () => { done = true; s.close(); res(o.value); } }, o.icon && icon(o.icon, 20), h('span', o.label), o.active && icon('check', 18, 2))),
    h('button.as-actions__cancel', { onclick: () => s.close() }, '取消')), onClose: () => { if (!done) res(null); } });
  });
}

/** 能多选的底部菜单：点一项勾上 / 取消，「完成」交回勾着的那些（value 的数组）；没点完成就关掉是 null */
export function pickSheet(title, options) {
  return new Promise(res => {
    let done = false; const on = new Set(options.filter(o => o.active).map(o => o.value));
    const s = sheet({ title, content: h('div.as-actions.is-many', options.map(o => { const b = h('button.as-actions__item' + (on.has(o.value) ? '.is-active' : ''), {
      onclick: () => { on.has(o.value) ? on.delete(o.value) : on.add(o.value); b.classList.toggle('is-active', on.has(o.value)); } }, h('span', o.label), icon('check', 18, 2)); return b; }),
    h('button.as-actions__cancel', { onclick: () => { done = true; s.close(); res([...on]); } }, '完成')), onClose: () => { if (!done) res(null); } });
  });
}

/** 设图片（头像、背景、封面）：从相册选（选完拖一拖、捏一捏框出要的那块）/ 填图片链接 / 恢复默认。
 *  ratio = 宽 ÷ 高（'screen' 就是手机屏幕的比例），size = 存下来的长边像素，png = 留透明。返回图片（dataURL 或链接）；'' 是恢复默认；null 是没改 */
export async function pickImage(title, { ratio = 1, size = 320, has = false, png = false } = {}) {
  const v = await actionSheet(title, [{ value: 'file', label: '从相册选择', icon: 'image' }, { value: 'url', label: '图片链接', icon: 'link' }, has && { value: '', label: '恢复默认', icon: 'close' }].filter(Boolean));
  if (v === '') return '';
  if (v === 'url') {
    const u = ((await dialog({ title: '图片链接', input: { placeholder: '图片链接' } })) || '').trim();
    if (!u) return null;
    if (!(await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = u; }))) { toast('这个链接打不开图片'); return null; }
    return u;
  }
  if (v !== 'file') return null;
  const f = await pickFile();
  return f ? cropImage(f, ratio === 'screen' ? root.clientWidth / root.clientHeight : ratio, size, png) : null;
}
/** more = { fx: [不透明度, 亮度], box }：背景图用。框下面多两条「透明度、亮度」，拖着就看到；box 是上次框的地方（重新框时摆回去）。
 *  这时返回 { img 框好的, src 框之前的原图（以后回来重新框）, box, fx }，透明度、亮度不烧进图里，只记两个数 */
export function cropImage(file, ratio, size, png, more) {
  return new Promise(res => {
    // 相册原图动辄四千像素，直接拖着缩放手机会卡：先缩到最长边 2048（存下来最多 1100，够用）画在画布上，拖的是这张小的
    const url = typeof file === 'string' ? file : URL.createObjectURL(file), pic = new Image(), img = h('canvas.as-crop__img'), fx = more?.fx && [...more.fx];
    const fw = Math.min(root.clientWidth - 48, (root.clientHeight - 200) * ratio), fh = fw / ratio;
    const frame = h('div.as-crop__frame', { style: { width: fw + 'px', height: fh + 'px' } }, img);
    let s = 1, min = 1, x = 0, y = 0, gap = 0;   // 图片缩放倍数、左上角在框里的位置
    const fit = () => { s = Math.max(s, min); x = Math.min(0, Math.max(fw - img.width * s, x)); y = Math.min(0, Math.max(fh - img.height * s, y)); img.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
    pic.onload = () => {
      const k = Math.min(1, 2048 / Math.max(pic.naturalWidth, pic.naturalHeight));
      img.width = Math.round(pic.naturalWidth * k); img.height = Math.round(pic.naturalHeight * k); img.getContext('2d').drawImage(pic, 0, 0, img.width, img.height);
      min = s = Math.max(fw / img.width, fh / img.height); x = (fw - img.width * s) / 2; y = (fh - img.height * s) / 2;
      if (more?.box) { const [bx, by, bw] = more.box; s = fw / bw; x = -bx * s; y = -by * s; }
      fit();
    };
    pic.onerror = () => { toast('这张图打不开'); done(null); };
    // 一根手指拖，两根手指捏着缩放（围着框的中间缩）；框外面的图也看得见（压暗），在哪儿拖都行
    const pts = new Map();
    const box = h('div.as-crop.is-pick' + (fx ? '.has-fx' : ''));
    box.onpointerdown = e => { if (e.target.closest('button')) return; box.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); gap = 0; };
    box.onpointermove = e => {
      const old = pts.get(e.pointerId); if (!old) return; pts.set(e.pointerId, e);
      if (pts.size === 1) { x += e.clientX - old.clientX; y += e.clientY - old.clientY; }
      else { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (gap) { const ns = Math.max(min, s * d / gap), r = ns / s; x = fw / 2 - (fw / 2 - x) * r; y = fh / 2 - (fh / 2 - y) * r; s = ns; } gap = d; }
      fit();
    };
    box.onpointerup = box.onpointercancel = e => { pts.delete(e.pointerId); gap = 0; };
    box.onwheel = e => { e.preventDefault(); const ns = Math.max(min, s * (e.deltaY < 0 ? 1.1 : .9)), r = ns / s; x = fw / 2 - (fw / 2 - x) * r; y = fh / 2 - (fh / 2 - y) * r; s = ns; fit(); };
    const look = () => { img.style.opacity = fx[0]; img.style.filter = fx[1] !== 1 ? `brightness(${fx[1]})` : ''; };
    if (fx) look();
    box.append(frame, fx ? h('div.as-crop__fx', fxRow('透明度', +(1 - fx[0]).toFixed(2), 0, { min: 0, max: .9, step: .05, fmt: v => v ? Math.round(v * 100) + '%' : '不透明' }, v => { fx[0] = +(1 - v).toFixed(2); look(); }),
      fxRow('亮度', fx[1], 1, { min: .3, max: 1.5, step: .05, fmt: v => Math.round(v * 100) + '%' }, v => { fx[1] = v; look(); })) : '', h('div.as-crop__bar', btn('取消', 'secondary', () => done(null)), btn('确定', 'primary', () => {
      const k = size / Math.max(fw, fh), c = document.createElement('canvas');
      c.width = Math.round(fw * k); c.height = Math.round(fh * k);
      c.getContext('2d').drawImage(img, -x / s, -y / s, fw / s, fh / s, 0, 0, c.width, c.height);
      const out = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .86);
      done(fx ? { img: out, src: img.toDataURL('image/jpeg', .86), box: [-x / s, -y / s, fw / s].map(Math.round), fx } : out);
    })));
    function done(v) { if (url !== file) URL.revokeObjectURL(url); box.remove(); root.classList.remove('is-cropping'); res(v); }
    root.classList.add('is-cropping'); root.append(box); pic.src = url;   // is-cropping：底下的动画（下雨天的雨和字）先停，不然拖图会卡
  });
}

/* ---------- 弹窗 ---------- */
// 点输入框弹出键盘时，浏览器会把它「滚进视野」，连本来不该滚的外框（overflow: hidden 的手机外壳、页面）也滚歪，那一下看着像闪。这种外框滚了就拨回去
document.addEventListener('focusin', e => {
  const keep = [];
  for (let el = e.target.parentElement; el; el = el.parentElement) if (el === document.scrollingElement || /hidden|clip/.test(getComputedStyle(el).overflowY)) keep.push([el, el.scrollTop, el.scrollLeft]);
  const back = () => keep.forEach(([el, t, l]) => { if (el.scrollTop !== t) el.scrollTop = t; if (el.scrollLeft !== l) el.scrollLeft = l; });
  addEventListener('scroll', back, true); setTimeout(() => removeEventListener('scroll', back, true), 800);
});
/** 聚焦输入框但不让界面跟着跳：手机弹键盘时浏览器会把输入框「滚进视野」，连本来不该滚的手机外框也滚歪，那一下看着像闪。滚了就拨回去 */
function focusStill(el) {
  const keep = [];
  for (let e = el.parentElement; e; e = e.parentElement) keep.push([e, e.scrollTop, e.scrollLeft]);
  const back = () => keep.forEach(([e, t, l]) => { if (e.scrollTop !== t) e.scrollTop = t; if (e.scrollLeft !== l) e.scrollLeft = l; });
  el.focus({ preventScroll: true });
  addEventListener('scroll', back, true); setTimeout(() => removeEventListener('scroll', back, true), 800);
}
export function dialog({ title, text, confirm = '确定', cancel = '取消', danger = false, typed = null, input: inp = null }) {
  return new Promise(res => {
    const mask = h('div.as-dialog-mask');
    let field1 = null;
    const ok = h('button.as-dialog__btn' + (danger ? '.is-danger' : '.is-primary'), { onclick: () => done(field1 ? field1.value : true) }, confirm);
    if (typed) {
      field1 = h('input.as-input', { placeholder: `请输入 ${typed}` });
      ok.disabled = true; field1.addEventListener('input', () => { ok.disabled = field1.value.trim() !== typed; ok.classList.toggle('is-ready', !ok.disabled); });
    } else if (inp) {
      field1 = h('input.as-input', { placeholder: inp.placeholder || '', value: inp.value || '' });
      field1.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) done(field1.value); });
    }
    const box = h('div.as-dialog', { role: 'alertdialog' }, h('div.as-dialog__title', title), text && h('div.as-dialog__text', text), field1, inp?.under?.(field1),   // under：框下面再挂点东西（比如边打边翻的对照）
      h('div.as-dialog__actions', cancel && h('button.as-dialog__btn', { onclick: () => done(null) }, cancel), ok));
    mask.appendChild(box); root.appendChild(mask);
    requestAnimationFrame(() => { mask.classList.add('is-open'); field1 && focusStill(field1); });
    function done(v) { mask.classList.remove('is-open'); setTimeout(() => mask.remove(), 200); res(v === true ? true : v == null ? (typed || inp ? null : false) : v); }
  });
}

/* ---------- 轻提示 ---------- */
let toastEl = null, toastT = 0;
/* 要等的事都要能取消（作者定的规矩，以后新加的也一样）。点了取消就不等了：提示「已取消」，返回 undefined；
 * fn 拿到 signal，能断的断掉（找 AI 的传给 generate 的 stop）。只把「要等的那一步」放进 fn，拿到结果后再动页面，取消了就不会再动 */
const run = (ac, fn) => new Promise((ok, no) => {
  if (ac.signal.aborted) return ok();   // 早就取消了的：监听不会再响，直接算取消
  ac.signal.addEventListener('abort', () => { toast('已取消'); ok(); }, { once: true });
  Promise.resolve().then(() => fn(ac.signal)).then(v => ac.signal.aborted || ok(v), e => ac.signal.aborted || no(e));
});
/** 提示条转圈 +「取消」 */
export function waiting(msg, fn, ac = new AbortController()) {   // ac 可以从外面给：同一个按钮再点一下也能取消；msg 可以是函数（等的途中换一句，比如进到下一步了）
  const t0 = Date.now(), opt = { label: '取消', fn: () => ac.abort(), wait: true }, m = () => typeof msg === 'function' ? msg() : msg;
  const tick = setInterval(() => toast(`${m().replace(/…$/, '')} · ${Math.round((Date.now() - t0) / 1000)} 秒`, opt), 1000);   // 每秒更新「几秒」，让人知道一直在动
  toast(m(), opt); return run(ac, fn).finally(() => clearInterval(tick));
}
/* 找 AI 时收到了多少字（作者定的：所有要等的都要写）。core/api.js 每收到一点报一次；aiCount 给一个自己会更新的小字，
   挂着的等待提示条、转圈的按钮、聊天里的「正在输入」都放一个。只换这几个字，不重画别的 */
const aiEls = new Set(); let aiN = 0;
document.addEventListener('as-ai', e => { aiN = e.detail || 0; for (const el of aiEls) if (el.isConnected) el.textContent = aiN ? el._f(aiN) : ''; else aiEls.delete(el); });
export function aiCount(f = n => `${n} 字`) { const el = h('span.as-ai-n', aiN ? f(aiN) : ''); el._f = f; aiEls.add(el); return el; }
/** 按钮干活时（拉取、试听…）转圈、大小不变，再点一下就取消；给了 msg 就同时挂一条带「取消」的提示 */
export async function busy(btn, fn, msg) {
  if (btn._ac) { btn._ac.abort(); return; }
  const ac = btn._ac = new AbortController(), old = [...btn.childNodes]; btn.style.minWidth = btn.offsetWidth + 'px'; btn.replaceChildren(h('span.as-spin'), aiCount());
  if (msg) toast(msg, { label: '取消', fn: () => ac.abort(), wait: true });
  try { return await run(ac, fn); } finally { btn._ac = null; btn.replaceChildren(...old); btn.style.minWidth = ''; }
}
/** action = true：要等的操作，带等待动画一直挂着，直到下一条 toast 把它换掉（所以结束时一定要再 toast 一句结果） */
export function toast(msg, action) {
  if (!toastEl) { toastEl = h('div.as-toast', { role: 'status' }); root.appendChild(toastEl); }
  const wait = action === true || !!(action && action.wait); if (action === true) action = null;   // { label, fn, wait: true }：转圈 + 按钮（比如「取消」），一直挂着
  toastEl.innerHTML = '';
  toastEl.append(...(wait ? [h('i.as-spin')] : []), h('span', msg, wait && aiCount(n => ` · 收到 ${n} 字`)));
  if (action) toastEl.append(h('button.as-toast__action', { onclick: () => { toastEl.classList.remove('is-open'); action.fn(); } }, action.label));
  toastEl.classList.toggle('has-action', !!action);
  // 收起的计时放进同一帧：页面切到后台时这一帧会等到回来才跑，计时放外面会先收起、回来又被这一帧打开，就再也不收了
  clearTimeout(toastT);
  requestAnimationFrame(() => { toastEl.classList.add('is-open'); clearTimeout(toastT); if (!wait) toastT = setTimeout(() => toastEl.classList.remove('is-open'), action ? 3600 : 1900); });
}

/* ---------- 横幅通知 ---------- */
export function banner({ avatarEl, title, text, onClick }) {
  const b = h('div.as-banner', { role: 'status', onclick: () => { hide(); onClick && onClick(); } }, avatarEl, h('div.as-banner__main', h('b', title), h('span', text)));
  root.appendChild(b);
  requestAnimationFrame(() => b.classList.add('is-open'));
  let y0 = null;
  b.addEventListener('pointerdown', e => { y0 = e.clientY; });
  b.addEventListener('pointerup', e => { if (y0 != null && e.clientY - y0 < -20) hide(); y0 = null; });
  const t = setTimeout(hide, 4200);
  function hide() { clearTimeout(t); b.classList.remove('is-open'); setTimeout(() => b.remove(), 400); }
}
export { $ };
/** 长按拿起来（轻轻放大、带影子），跟着手指走；经过别的就让位，别的滑过去；松手落回空位，done 里存顺序。vert：上下排的一列（不是格子） */
export function sortable(el, done, vert) {
  onLongPress(el, e0 => {
    const grid = el.parentNode;
    let x0 = e0.clientX, y0 = e0.clientY, px = x0, py = y0;
    const place = () => { el.style.transform = `translate(${vert ? 0 : px - x0}px, ${py - y0}px) scale(${vert ? 1.03 : 1.08})`; };
    el.classList.add('is-dragging'); el.style.transition = 'transform 150ms ease, box-shadow 150ms'; place();
    setTimeout(() => { if (el.classList.contains('is-dragging')) el.style.transition = 'box-shadow 150ms'; }, 150);
    navigator.vibrate && navigator.vibrate(10);
    const move = e => {
      e.stopPropagation();   // 别让「右滑返回」也收到
      px = e.clientX; py = e.clientY; place();
      const over = [...grid.children].find(x => { if (x === el) return false; const r = x.getBoundingClientRect(); return (vert || (px > r.left && px < r.right)) && py > r.top && py < r.bottom; });
      if (!over) return;
      const r = over.getBoundingClientRect(), ref = (vert ? py > r.top + r.height / 2 : px > r.left + r.width / 2) ? over.nextSibling : over;
      if (ref === el || ref === el.nextSibling) return;   // 本来就在那儿
      // 先记下每个的位置，挪完再让它们从旧位置滑到新位置
      const kids = [...grid.children], was = new Map(kids.map(k => [k, k.getBoundingClientRect()]));
      grid.insertBefore(el, ref);
      kids.forEach(k => {
        if (k === el) return;
        const a = was.get(k), b = k.getBoundingClientRect(); if (a.left === b.left && a.top === b.top) return;
        k.style.transition = 'none'; k.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px)`;
        requestAnimationFrame(() => { k.style.transition = 'transform 220ms ease'; k.style.transform = ''; });
      });
      // 自己换了位置：起点跟着挪，还是在手指底下
      const a = was.get(el), b = el.getBoundingClientRect(); x0 += b.left - a.left; y0 += b.top - a.top; place();
    };
    const noScroll = e => e.preventDefault();
    const up = () => {
      removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('touchmove', noScroll);
      el.style.transition = 'transform 200ms ease, box-shadow 200ms'; el.style.transform = ''; el.classList.remove('is-dragging');
      setTimeout(() => { el.style.transition = ''; }, 220);
      done([...grid.children]);
    };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('touchmove', noScroll, { passive: false });
  });
}
