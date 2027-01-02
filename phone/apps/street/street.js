// 商业街：一页正好一栋房子，左右滑会自己停正。画的脚本在 prototype/street，白天夜里各一套（夜里的文件名带 -n）；天空、云和星星、树、街各是一层，滑的时候树走得慢一点；
// 两只猫、点了会弹的招牌和机器各是一小层，盖在原来的位置上。会动的都只动位置和透明度，不让那张大画跟着重画（重画一次手机要卡好几秒）
import { h } from '../../core/util.js';
import { page, navBtn, toast, icon, actionSheet } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { state, commit } from '../../core/store.js';

const BASE = 'assets/street/', W = 3680, H = 2800;   // 整条街的像素尺寸，下面的坐标都按它算
const at = (x0, y0, x1, y1) => `left:${x0 / W * 100}%;top:${y0 / H * 100}%;width:${(x1 - x0) / W * 100}%;height:${(y1 - y0) / H * 100}%`;
// 名字、点哪一块、弹起来的那件东西在哪
const SHOPS = {
  photo: ['照相馆', [200, 800, 1095, 1290], [665, 1032, 1056, 1295]],
  flower: ['花店', [170, 1290, 1095, 1850], [201, 1114, 649, 1287]],
  post: ['邮局', [1419, 1472, 1600, 1855], [1419, 1472, 1615, 1855]],
  booth: ['大头贴', [1600, 1284, 1980, 1855], [1591, 1284, 1998, 1851]],
  gacha: ['一番赏', [1980, 1322, 2240, 1855], [1950, 1322, 2261, 1854]],
  claw: ['娃娃机', [2240, 1327, 2568, 1855], [2230, 1327, 2568, 1855]],
  closet: ['服装店', [2620, 640, 3640, 1160], [3293, 730, 3613, 864]],
  paper: ['文具店', [2620, 1160, 3640, 1860], [2643, 1160, 3270, 1340]],
};
const CATS = { nap: ['睡觉的橘猫', [1244, 1423, 1446, 1565], '呼……喵？'], kit: ['玩毛线球的小灰猫', [1150, 1631, 1445, 1876], '喵～'] };
const STOPS = [785, 2092, 3013];   // 每一页正中间对着街上哪里
const SKY = [['time', '按时间', 'moments'], ['mode', '跟随深浅色', 'eye'], ['day', '一直白天', 'sun'], ['night', '一直夜里', 'moon']];
// 大头贴机、娃娃机招牌上的小灯泡：一组里一半一半轮着亮，一半画在一个元素上
const BULBS = [[1620, 1410, 1980, 1466, [1648, 1692, 1735, 1779, 1822, 1865, 1909, 1952].map(x => [x, 1438])], [2233, 1349, 2569, 1448, [2261, 2301, 2341, 2381, 2421, 2461, 2501, 2541].flatMap(x => [[x, 1377], [x, 1420]])]];
const bulbs = half => BULBS.map(([x0, y0, x1, y1, b]) => `<i class="st-bulb" style="${at(x0, y0, x1, y1)};background:${b.filter((_, i) => i % 2 === half).map(([x, y]) => `radial-gradient(circle .55cqw at ${(x - x0) / W * 100}cqw ${(y - y0) / W * 100}cqw, #fffbe0 18%, rgba(255, 226, 130, .75) 38%, rgba(255, 214, 90, 0) 70%)`)}"></i>`).join('');
const img = (name, cls = '', style = '') => `<img class="${cls}" src="${BASE}${name}.webp?3" alt="" draggable="false" style="${style}">`;   // ?3：夜里的图换过，别拿到手机里留着的旧图
const scene = n => `<div class="st-px"><div class="st-trees">${img('trees' + n)}</div>${[1, 2, 3].map(i => img(`street-${i}${n}`, 'st-bg is-' + i)).join('')}${STOPS.map(x => `<i class="st-stop" style="left:${x / W * 100}%"></i>`).join('')}
${bulbs(0)}${bulbs(1)}
${Object.entries(SHOPS).map(([k, [name, b]]) => `<button class="st-hot" data-x="${k}" aria-label="${name}" style="${at(...b)}"></button>`).join('')}
${Object.entries(CATS).map(([k, [name, b, say]]) => `<button class="st-cat is-${k}" data-cat="${k}" aria-label="${name}" style="${at(...b)}"><span class="st-cat__in">${k === 'kit' ? `<i class="st-tail"><i>${img('cat-kit' + n)}</i></i>` : img('cat-nap' + n, 'st-cat__a')}${img((k === 'kit' ? 'cat-happy' : 'cat-wake') + n, 'st-cat__b')}</span>${k === 'nap' ? '<i class="st-z">z</i><i class="st-z">z</i>' : ''}<b class="st-say">${say}</b></button>`).join('')}
<i class="st-flash" style="left:${757 / W * 100}%;top:${1100 / H * 100}%"></i></div>`;

const meow = {};
function pet(el) {
  const k = el.dataset.cat, a = meow[k] = meow[k] || new Audio(`${BASE}meow-${k}.mp3`);
  a.volume = k === 'nap' ? .35 : .5; a.currentTime = 0; a.play().catch(() => {});   // 手机不让响就只动一动
  replay(el, 'is-pet', 1500);
}
/** 放一遍动画；没放完又点就从头再来 */
function replay(el, cls, ms) { clearTimeout(el._t); el.classList.remove(cls); el.getBoundingClientRect(); el.classList.add(cls); el._t = setTimeout(() => el.classList.remove(cls), ms); }

/** 现在该是白天还是夜里 */
function isNight() {
  const sky = state.apps.street?.sky || 'time', hr = new Date().getHours();
  return sky === 'time' ? hr < 6 || hr >= 18 : sky === 'mode' ? document.getElementById('phone').dataset.mode === 'night' : sky === 'night';
}

export function open() {
  const studio = () => import('./studio.js').then(m => { if (nav.top()?.el === p.el) m.openStudio(); });   // 等相机弹完的工夫可能已经返回了
  const flower = () => import('./flower.js').then(m => { if (nav.top()?.el === p.el) m.openFlower(isNight()); });
  const sky = navBtn('sun', '白天夜里', async () => {
    const now = state.apps.street?.sky || 'time', v = await actionSheet('白天夜里', SKY.map(([value, label, ic]) => ({ value, label, icon: ic, active: value === now })));
    if (v) { (state.apps.street ||= {}).sky = v; commit('street'); paint(); }
  });
  const p = page({ app: 'street', id: 'street-main', title: '商业街', large: true, back: true, cls: 'as-street', right: [sky, navBtn('camera', '照相馆', studio)] });
  const many = (cls, n) => `<i class="${cls}"></i>`.repeat(n);
  const stage = h('div.st-stage', { dataset: { noSwipe: '' }, html: `<div class="st-night">${many('st-star', 9)}${many('st-meteor', 2)}</div><div class="st-clouds">${many('st-cloud', 4)}</div><div class="st-scroll"></div><div class="st-petals">${many('st-petal', 6)}</div><div class="st-flies">${many('st-fly', 7)}</div><div class="st-dots">${many('', 3)}</div>` }); p.el.prepend(stage);
  const sc = stage.querySelector('.st-scroll'), dots = [...stage.querySelector('.st-dots').children];
  let night = null, street = null;
  /** 换成该有的那套：新的在上面解码好再淡进来，旧的才拿走 */
  const paint = async () => {
    const n = isNight(); if (n === night) return; night = n;
    const s = h('div', { html: scene(n ? '-n' : '') }).firstChild; s._n = n ? '-n' : '';
    await Promise.all([...[...s.querySelectorAll('.st-trees img, .st-bg, .st-tail img, .st-cat__a')].map(x => x.decode().catch(() => {})), street || new Promise(r => setTimeout(r, 420))]);   // 第一次等 App 放大的动画放完再上，不抢它的时间
    if (night !== n || !stage.isConnected) return;
    if ([...s.querySelectorAll('.st-bg, .st-trees img')].some(x => !x.naturalWidth)) { night = null; return; }   // 图没下载下来：留着旧的，过会儿再试
    const old = street; street = s; sc.append(s); stage.classList.toggle('is-night', n); sky.replaceChildren(icon(n ? 'moon' : 'sun', 22, 1.8));
    s.getBoundingClientRect(); s.classList.add('is-in'); setTimeout(() => old?.remove(), 520);
  };
  stage.classList.toggle('is-night', isNight());
  requestAnimationFrame(paint);
  const tick = setInterval(() => p.el.isConnected ? paint() : clearInterval(tick), 2000);   // 到点了、手机换了深浅色，自己跟着换
  let cur = -1;
  const mark = () => { const i = street ? stops().reduce((a, x, k, l) => Math.abs(x - sc.scrollLeft) < Math.abs(l[a] - sc.scrollLeft) ? k : a, 0) : 0; if (i !== cur) { dots[cur]?.classList.remove('is-on'); dots[cur = i].classList.add('is-on'); } };
  const stops = () => STOPS.map(x => Math.max(0, Math.min(sc.scrollWidth - sc.clientWidth, x / W * street.clientWidth - sc.clientWidth / 2)));
  mark(); sc.addEventListener('scroll', mark, { passive: true });
  sc.addEventListener('mousedown', e => e.preventDefault());   // 点了不拿焦点：拿到焦点的 0.8 秒里，防键盘把页面顶歪的那段会把横滑拨回去
  // 手机上原生横滑；电脑上用鼠标拖着滑，松手滑到最近的一页
  let x0 = 0, s0 = 0, drag = 0, moved = 0;
  sc.addEventListener('pointerdown', e => { if (e.pointerType != 'mouse') return; x0 = e.clientX; s0 = sc.scrollLeft; drag = 1; sc.classList.add('drag'); });
  sc.addEventListener('pointermove', e => { if (drag) sc.scrollLeft = s0 - (e.clientX - x0); });
  const up = e => {
    if (!drag) return; drag = 0; const d = e.clientX - x0; if (Math.abs(d) < 7) return sc.classList.remove('drag'); moved = Date.now();
    const l = stops(), from = l.reduce((a, x, k) => Math.abs(x - s0) < Math.abs(l[a] - s0) ? k : a, 0);
    sc.scrollTo({ left: l[Math.max(0, Math.min(2, from + (Math.abs(d) > 40 ? -Math.sign(d) : 0)))], behavior: 'smooth' }); setTimeout(() => drag || sc.classList.remove('drag'), 600);
  };
  sc.addEventListener('pointerup', up); sc.addEventListener('pointerleave', up);
  sc.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t || Date.now() - moved < 300) return;
    if (t.dataset.cat) return pet(t);
    const k = t.dataset.x, s = street; let it = s.querySelector('.st-it.is-' + k);
    if (k === 'photo') setTimeout(studio, 420); else if (k === 'flower') setTimeout(flower, 420); else toast(`${SHOPS[k][0]} · 准备中`);   // 照相馆：相机弹一下、闪光灯亮完再进
    if (!it) { it = h('div', { html: img(`it-${k}${s._n}`, 'st-it is-' + k, at(...SHOPS[k][2])) }).firstChild; s.lastChild.before(it); await it.decode().catch(() => {}); }   // 第一次点到才放进来
    replay(it, 'is-pop', 600);
  });
  return p.el;
}
