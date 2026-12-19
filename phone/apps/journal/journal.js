// 手帐：春日书桌，一整个 3D 场景，单独放在 scene.html 里用 iframe 装进来；关掉这一页 iframe 就没了，不会留在后台一直画
import { h } from '../../core/util.js';
import { page } from '../../core/ui.js';

export function open() {
  const p = page({ app: 'journal', id: 'journal-desk', title: '手帐', large: true, back: true, cls: 'as-jn' });
  p.body.append(h('iframe.as-jn__scene', { src: new URL('./scene.html', import.meta.url).href, title: '春日书桌' }));
  return p.el;
}
