// 商业街：一张画铺满整页、横着滑。画是 Blender 渲的（脚本在 prototype/street），天空是空的，后面垫会飘的云；
// 两只猫、点了会弹的招牌和机器各是一小层，盖在原来的位置上
import { h } from '../../core/util.js';
import { page, navBtn, toast } from '../../core/ui.js';
import * as nav from '../../core/nav.js';

const BASE = 'assets/street/', W = 3680, H = 2040;   // 整条街的像素尺寸，下面的坐标都按它算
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
const BULBS = [...[1648, 1692, 1735, 1779, 1822, 1865, 1909, 1952].map(x => [x, 1438]), ...[2261, 2301, 2341, 2381, 2421, 2461, 2501, 2541].flatMap(x => [[x, 1377], [x, 1420]])];   // 大头贴机、娃娃机招牌上的小灯泡
const img = (name, cls, style = '') => `<img class="${cls}" src="${BASE}${name}.webp" alt="" draggable="false" style="${style}">`;
const scene = () => `<div class="st-px">${img('street', 'st-bg')}
${Object.entries(SHOPS).map(([k, [, , b]]) => img('it-' + k, 'st-it is-' + k, at(...b))).join('')}
${BULBS.map(([x, y], i) => `<i class="st-bulb" style="left:${x / W * 100}%;top:${y / H * 100}%;animation-delay:${-(i * 7 % 10) * .24}s"></i>`).join('')}
<i class="st-flash" style="left:${757 / W * 100}%;top:${1100 / H * 100}%"></i>
${Object.entries(SHOPS).map(([k, [name, b]]) => `<button class="st-hot" data-x="${k}" aria-label="${name}" style="${at(...b)}"></button>`).join('')}
${Object.entries(CATS).map(([k, [name, b, say]]) => `<button class="st-cat is-${k}" data-cat="${k}" aria-label="${name}" style="${at(...b)}"><span class="st-cat__in">${k === 'kit' ? '<i class="st-tail"></i>' : img('cat-nap', 'st-cat__a')}${img(k === 'kit' ? 'cat-happy' : 'cat-wake', 'st-cat__b')}</span>${k === 'nap' ? '<i class="st-z">z</i><i class="st-z">z</i>' : ''}<b class="st-say">${say}</b></button>`).join('')}</div>`;

const meow = {};
function pet(el) {
  const k = el.dataset.cat, a = meow[k] = meow[k] || new Audio(`${BASE}meow-${k}.mp3`);
  a.volume = k === 'nap' ? .35 : .5; a.currentTime = 0; a.play().catch(() => {});   // 手机不让响就只动一动
  replay(el, 'is-pet', 1500);
}
/** 放一遍动画；没放完又点就从头再来 */
function replay(el, cls, ms) { clearTimeout(el._t); el.classList.remove(cls); el.getBoundingClientRect(); el.classList.add(cls); el._t = setTimeout(() => el.classList.remove(cls), ms); }

export function open() {
  const studio = () => import('./studio.js').then(m => { if (nav.top()?.el === p.el) m.openStudio(); });   // 等相机弹完的工夫可能已经返回了
  const p = page({ app: 'street', id: 'street-main', title: '商业街', large: true, back: true, cls: 'as-street', right: [navBtn('camera', '照相馆', studio)] });
  const stage = h('div.st-stage', { dataset: { noSwipe: '' }, html: `<div class="st-cloud"></div><div class="st-cloud is-far"></div><div class="st-scroll">${scene()}</div>${'<i class="st-petal"></i>'.repeat(7)}` }); p.el.prepend(stage);
  const sc = stage.querySelector('.st-scroll'), street = sc.firstChild;
  const pre = name => Object.assign(new Image(), { src: `${BASE}${name}.webp` }).decode().catch(() => {});
  Promise.all([street.firstChild.decode().catch(() => {}), pre('cat-kit'), pre('cat-nap')]).then(() => sc.classList.add('is-in'));   // 街和猫都解码好了再一起出来，不然猫会先飘在半空
  sc.addEventListener('mousedown', e => e.preventDefault());   // 点了不拿焦点：拿到焦点的 0.8 秒里，防键盘把页面顶歪的那段会把横滑拨回去
  // 手机上原生横滑；电脑上用鼠标拖着滑
  let x0 = 0, s0 = 0, drag = 0, moved = 0;
  sc.addEventListener('pointerdown', e => { if (e.pointerType != 'mouse') return; x0 = e.clientX; s0 = sc.scrollLeft; drag = 1; sc.classList.add('drag'); });
  sc.addEventListener('pointermove', e => { if (drag) sc.scrollLeft = s0 - (e.clientX - x0); });
  const up = e => { if (!drag) return; drag = 0; sc.classList.remove('drag'); if (Math.abs(e.clientX - x0) > 6) moved = Date.now(); };
  sc.addEventListener('pointerup', up); sc.addEventListener('pointerleave', up);
  requestAnimationFrame(() => { sc.scrollLeft = 1500 * street.clientWidth / W - sc.clientWidth / 2; });   // 一进来正对着楼梯和两只猫
  sc.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || Date.now() - moved < 300) return;
    if (t.dataset.cat) return pet(t);
    const k = t.dataset.x; replay(street.querySelector('.st-it.is-' + k), 'is-pop', 600);
    if (k === 'photo') setTimeout(studio, 420); else toast(`${SHOPS[k][0]} · 准备中`);   // 照相馆：相机弹一下、闪光灯亮完再进
  });
  return p.el;
}
