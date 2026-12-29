// 日记一页的版式（东西怎么摆）和纸（底色、花纹），两样分开选、随便搭；样子在 diary.css 的 is-l0～is-l10、is-p-xx。
import { h } from '../../core/util.js';
import { flat } from '../../core/api.js';

export const LAYS = ['拍立得', '邮票', '便签', '时间线', '信纸', '只留重点', '小票', '杂志', '胶片', '明信片', '拼贴'];
export const SKINS = [['', '手帐纸'], ['plain', '素白'], ['kraft', '牛皮纸'], ['grid', '格子'], ['stripe', '条纹'], ['memphis', '彩色'], ['night', '夜空']];
const OWN = { 4: 'kraft', 5: 'plain', 6: 'stripe', 7: 'memphis', 8: 'night', 9: 'stripe', 10: 'grid' };   // 自动挑版式时配的纸
export const parts = x => x.text.split(/\n+/).map(s => s.trim()).filter(Boolean);
export const snaps = st => st.filter(o => o.k === 'photo').map(o => o.src);

/** 这一篇能用哪几种版式：缺东西的（没有时间、没有标题、照片不够）不拿出来选 */
export function fits(x, st) {
  const n = parts(x).length, ok = { 3: (x.times || []).filter(Boolean).length > 1, 5: !!x.hl, 6: (x.slip || []).length > 1, 7: !!x.title, 8: !!x.pic && (!!x.own || snaps(st).length > 0), 10: n > 1 };
  return LAYS.map((_, i) => i).filter(i => ok[i] !== false);
}
/** 新写的一篇自动挑一种（按这一篇定，不靠抽签） */
export const settle = (x, st, r) => { const l = fits(x, st); x.lay = l[r % l.length]; x.skin = OWN[x.lay] || ''; };
/** 洗牌：版式、纸各换一个 */
export function shuffle(x, st) {
  const any = (l, now) => { const o = l.filter(v => v !== now); return o[Math.floor(Math.random() * o.length)]; };
  x.lay = any(fits(x, st), x.lay); x.skin = any(SKINS.map(s => s[0]), x.skin);
}

/** 3～10 这八种怎么摆。c：{ name 谁写的, y m d 年月日, wk 周几, wx 天气图的地址, head 页头, lace 蕾丝, ph 照片, st 贴纸, img(图名, 类名), stamp 邮票框 } */
export function compose(x, c) {
  const ps = parts(x), t = x.times || [], P = (s, k = '') => h('p' + k, s), title = x.title && h('h2', x.title), sky = x.weather || '', date = `${c.m}月${c.d}日`;
  return {
    3: () => [c.head, c.lace, h('div.as-dy-line', ps.map((s, i) => h('div', h('u', t[i] || ''), i === Math.min(1, ps.length - 1) ? c.ph : null, P(s))))],
    4: () => [h('div.as-dy-letter', c.img('paper9', '.as-dy-clip'), h('small', [date, sky].filter(Boolean).join(' · ')), title, ps.map(s => P(s)), c.ph, h('div.as-dy-sign', c.name), c.img('paper6', '.as-dy-env'))],
    5: () => { const more = h('div', { hidden: true }, ps.map(s => P(s))), b = h('button.as-dy-open', { onclick: () => { more.hidden = !more.hidden; b.textContent = more.hidden ? '展开全文' : '收起'; } }, '展开全文');
      return [h('div.as-dy-big', h('b', `${c.m}.${c.d}`), h('small', c.wk, h('br'), sky || c.name)), title, c.ph, h('div.as-dy-hl', x.hl || ps[0]), more, b, h('div.as-dy-sign', c.name)]; },
    6: () => [h('div.as-dy-slip', title || h('h2', date), h('small', `${x.at} ${x.hm} ${sky}`), h('hr'), (x.slip || []).map(([a, b]) => h('div.as-dy-slip__row', h('span', a), h('span', b))), h('hr'), c.ph, ps.map(s => P(s)), h('hr'),
      x.hl ? h('div.as-dy-slip__row.is-sum', h('span', '合计'), h('span', x.hl)) : null, h('i.as-dy-bar'), h('small', '经手人：' + c.name))],
    7: () => [h('div.as-dy-mag', h('small', `${c.y}.${c.m}.${c.d} ${sky}`), title || h('h2', date), h('small', c.name)), c.ph, x.hl ? h('div.as-dy-hl', x.hl) : null,
      h('div.as-dy-cols', ps.map((s, i) => i ? P(s) : h('p', h('span.as-dy-cap', [...s][0]), [...s].slice(1).join(''))))],
    8: () => [h('div.as-dy-reel', title || h('h2', date), h('small', [`${c.y}.${c.m}.${c.d}`, c.wk, sky, c.name].filter(Boolean).join(' · '))), h('div.as-dy-film', c.ph, snaps(c.st).map(src => h('img', { src, alt: '照片' }))), ps.map(s => P(s))],
    9: () => [h('div.as-dy-card', c.ph), h('div.as-dy-card.is-back', h('div.as-dy-post', h('div.as-dy-post__st', c.stamp, c.wx ? h('img', { src: c.wx, alt: '' }) : null), h('div.as-dy-post__mark', `${c.m}.${c.d}`), h('i', x.title || '寄给那一天'), h('i', date + ' ' + x.hm), h('i', c.name)), ps.map(s => P(s)))],
    10: () => [c.head, h('div.as-dy-bits', h('div.as-dy-pin', c.img('paper12', '.as-dy-bull'), c.ph), ps.map((s, i) => [h('div.as-dy-bit.is-b' + i % 3, P(s)), i === 0 && (x.slip || [])[0] ? h('div.as-dy-tick', c.img('paper4', ''), h('span', flat(x.slip[0].join(' ')))) : null]))],
  }[x.lay]();
}
