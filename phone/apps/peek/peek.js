// 查手机：TA 桌上的一角（作者让 GPT 画的一整张画，白天 / 夜里各一张，东西的位置一样）。
// 水杯、照片、笔、耳机、手机是从画里抠出来单独放的，点一下各自动一动；只有点手机会把它拿起来，上滑解锁后是 TA 的满屏手机。
// 看谁的手机：桌上右上角点名字换人（记在 kv 的 peek:who:窗口）。手机里的内容只在点「生成」时找 AI（gen.js），各应用的样子在 apps.js。
import { h, pickFile } from '../../core/util.js';
import { kvGet, kvSet, contact, friends, win, state } from '../../core/store.js';
import { myName } from '../../core/promptstore.js';
import { page, toast, navText, sheet, avatar, icon, cropImage, actionSheet } from '../../core/ui.js';
import * as time from '../../core/time.js';
import { nameOf, sharedWith, fixInk } from '../chat/engine.js';
import { FORMS, load, make, pickApps, running, setWall, S, speakIn, relangPeek, namesPeek } from './gen.js';
import { VIEWS, RAW, trs, trBtn, setView, pull, aiRows } from './apps.js';
import { setup } from './setup.js';

const BASE = 'assets/peek/', W = 852, H = 1846;
const pc = (v, all) => v / all * 100 + '%';
// 桌上能动的东西：[名字, 图, 左, 上, 宽, 高（画上的像素）]
const THINGS = [['水杯', 'water', 505, 300, 240, 345], ['照片', 'photo', 171, 980, 295, 305], ['笔', 'pen', 535, 1006, 302, 380], ['耳机', 'buds', 277, 285, 213, 168]];
const PHONE = ['手机', 'phone', 10, 392, 456, 516];
// 把斜放的手机屏摆正：屏幕四个角 → 一个 1×1 方块的四个角（事先算好的透视矩阵，三行）
const FACE = [[1.9219, -0.9494, 0.0676], [0.3933, 1.4361, -0.2326], [0.0261, 0.2559, 1]];
const APPS = ['备忘录', '相册', '日历', '钱包', '购物车', '饿了吗', '论坛', '短信', 'AI', '设置', '资源库'];
const DOCK = ['电话', '搜索', '消息', '音乐'];

const night = () => { const hh = time.isStory() ? time.story().hh : new Date().getHours(); return hh < 6 || hh >= 19; };
const clock = () => { const s = time.isStory() ? time.story() : { hh: new Date().getHours(), mm: new Date().getMinutes(), date: new Date() }; return [`${s.hh}:${String(s.mm).padStart(2, '0')}`, s.date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })]; };

export function open() {
  let back = () => false;   // 返回键、右滑返回：在手机里先退回桌上，在桌上才退出
  const whoB = navText('', () => choose());
  const p = page({ app: 'peek', id: 'peek-main', title: '', back: true, cls: 'as-peek', right: whoB, onBack: () => back() || p.el.dispatchEvent(new CustomEvent('as-back', { bubbles: true })) });
  const mode = night() ? 'night' : 'day';
  p.el.dataset.mode = mode;
  const thing = ([name, k, x, y, w, hh], onclick) => h('button.pk-thing', { 'aria-label': name, dataset: { k }, style: { left: pc(x, W), top: pc(y, H), width: pc(w, W), height: pc(hh, H) }, onclick },
    h('img', { src: `${BASE}${k}-${mode}.webp`, alt: '', draggable: false }));
  const move = e => { const b = e.currentTarget; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); };
  const phone = thing(PHONE, () => near(true));
  const art = h('div.pk-art', h('img', { src: `${BASE}desk-${mode}.webp`, alt: '', draggable: false }), THINGS.map(t => thing(t, move)), h('div.pk-dim'), phone);
  const [t, d] = clock();
  const lock = h('div.pk-lock', { dataset: { noSwipe: '' } }, h('b', t), h('span', d), h('em', '上滑解锁'));
  const pill = h('div.pk-pill', { role: 'button', onclick: () => leave() }), genB = h('div.pk-pill', { role: 'button', onclick: () => running() ? running().ac.abort() : c ? pickApps(c, start) : choose() });
  const home = h('div.pk-home', h('div.pk-top', pill, genB),
    h('div.pk-grid', APPS.map((n, i) => app(n, i, openApp))), h('div.pk-dock', DOCK.map((n, i) => app(n, 12 + i, openApp))));
  const stage = h('div.pk-stage', art, lock, home);
  p.el.prepend(stage);
  // TA 写的外文后面附着翻译：盖上去的页面一放进来就换成能切换的，顶栏放一个「译」（apps.js 的 trs、trBtn）
  // TA 说中文就只给中文；说的就是生成时那种语言给原文；换成别的语言给机翻的那版（gen.js 的 relangPeek）
  setView((a, zh) => { if (!c) return [a, zh]; const l = speakIn(c); return /^zh/.test(l) ? [zh, ''] : l === (D.lang || l) ? [a, zh] : [(D.mt?.[l] || {})[zh] || a, zh]; });
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (!n.isConnected || !n.parentNode) return; const e = n.nodeType === 1 ? n : n.parentNode, L = e.closest('.pk-app'); trs(e); L && trBtn(L, stage); }))).observe(stage, { childList: true, subtree: true });

  // 看的是谁、TA 手机里现在有什么
  let c = null, D = { apps: {}, real: [], pairs: [], calls: [] };
  const paintGen = () => { genB.textContent = running() ? '取消' : '生成'; };
  async function setWho(x) {
    while (layers.length) layers.pop().remove();
    c = x; D = await load(c); paintWall();
    // 以前生成的名字还没翻的，打开时补（免费机翻，不找 AI）；记住是谁的：等的时候换了人，翻好的不往别人那儿放
    const C = c, DD = D;
    namesPeek(C, DD).then(async a => { const n = await relangPeek(C, DD); if (c !== C) return; if (D !== DD) Object.assign(D.nm ||= {}, DD.nm); (a || n) && layers.forEach(l => l._fill && l._fill()); }).catch(e => toast(e.message));
    whoB.textContent = nameOf(c); pill.textContent = `${nameOf(c)}的手机`;
    kvSet('peek:who:' + win.key, c.id).catch(() => {});
  }
  function choose() {
    if (!friends().length) { toast('聊天里还没有联系人'); return; }
    const s = sheet({ title: '看谁的手机', content: h('div.pk-who', friends().map(x => h('button' + (x === c ? '.is-on' : ''), { onclick: () => { s.close(); setWho(x); } }, avatar(x.avatar, nameOf(x), 54), h('span', nameOf(x))))) });
  }
  kvGet('peek:who:' + win.key).catch(() => '').then(id => { const x = contact(id); x ? setWho(x) : choose(); });
  paintGen();
  const start = names => { const run = make(c, names, got => { if (got.who !== c.id) return; D = got; layers.forEach(l => l._fill && l._fill()); }); paintGen(); run.finally(paintGen); };

  // 手机里一层层盖上去的页面：应用是从小放大，点进去的详情从右边滑进来
  const layers = [];
  function show(title, fill, cls, sub) {
    const body = h('div.pk-app__body'); pull(body);
    const raw = /is-raw/.test(cls);   // 整页自己画的（信息、电话）：不要这里的标题栏
    const el = h('div.pk-app' + (cls ? '.' + cls : ''), !raw && h('div.pk-app__bar', sub && h('button', { onclick: () => pop() }, icon('back', 20, 2.4), sub)), !raw && h(sub ? 'h2' : 'h1', title), body,
      h('button.pk-app__home', { 'aria-label': '回到桌面', onclick: () => { while (layers.length > 1) layers.pop().remove(); pop(); } }));
    if (raw) body.style.zoom = (stage.clientWidth / 393).toFixed(3);   // 信息、电话是照 393 宽的 iPhone 量的：手机宽窄不一样就整体缩放
    el._fill = () => body.replaceChildren(...[fill()].flat(3).filter(Boolean)); el._fill();
    stage.append(el); layers.push(el);
    el._a = el.animate(sub ? [{ transform: 'translateX(100%)' }, { transform: 'none' }] : [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  }
  function pop() { const el = layers.pop(); if (!el) return; el._a.reverse(); el._a.finished.then(() => el.remove()); }
  // 手机里的右滑返回：最上面那层跟着手指走、露出下面那层，松手时过了三分之一（或者甩得快）就退掉；在 TA 的桌面上右滑是放下手机。
  // 你自己手机的右滑会把整页查手机拖走，所以进了 TA 的手机就关掉那个（near 里），用这个
  let sw = null;
  // 按在能左右滑、又不在最左边的东西上（钱包的卡、日历的月、大图）：往右滑是翻回上一张，不是返回
  const inScroll = t => { for (let el = t; el && el !== stage; el = el.parentElement) if (el.scrollLeft > 4) return true; return false; };   // 吸附停稳时可能差一两像素
  stage.addEventListener('pointerdown', e => { if (stage.classList.contains('is-open') && !e.target.closest('.pk-tabs') && !inScroll(e.target)) sw = { x: e.clientX, y: e.clientY, t: performance.now(), el: layers[layers.length - 1], on: false }; });
  stage.addEventListener('pointermove', e => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = Math.abs(e.clientY - sw.y);
    if (!sw.on) { if (dx > 16 && dx > dy * 1.6) { sw.on = true; stage.setPointerCapture(e.pointerId); } else { if (dy > 14 || dx < -20) sw = null; return; } }
    if (sw.el) sw.el.style.transform = `translateX(${Math.max(0, dx)}px)`;
  });
  const swEnd = e => {
    const s = sw; sw = null; if (!s || !s.on) return;
    const dx = e.clientX - s.x, go = e.type === 'pointerup' && (dx > stage.clientWidth / 3 || dx / (performance.now() - s.t) > .6);
    if (!s.el) { if (go) leave(); return; }
    s.el.style.transition = 'transform .22s ease-out'; s.el.style.transform = go ? 'translateX(100%)' : '';
    if (go) layers.splice(layers.indexOf(s.el), 1);
    setTimeout(() => go ? s.el.remove() : s.el.style.transition = '', 230);
  };
  stage.addEventListener('pointerup', swEnd); stage.addEventListener('pointercancel', swEnd);
  // TA 手机的日间 / 夜间：设置里选，「跟随」就是跟你手机现在的
  const paintMode = () => stage.classList.toggle('is-dark', S().mode === 'night' || (S().mode !== 'day' && p.el.closest('.as-phone').dataset.mode === 'night'));
  // 「跟随」时自己的手机换了日间 / 夜间（系统切了深色模式也会），TA 的手机马上跟着换
  const modeWatch = new MutationObserver(() => stage.classList.contains('is-near') && paintMode());
  requestAnimationFrame(() => { const ph = p.el.closest('.as-phone'); ph && modeWatch.observe(ph, { attributes: true, attributeFilter: ['data-mode'] }); });
  // 生成结束（gen.js 报的）：按钮变回「生成」；写好的填到现在开着的这页
  const onPeek = e => { paintGen(); const got = e.detail; if (!got || !c || got.who !== c.id || D === got) return; D = got; layers.forEach(l => l._fill && l._fill()); };
  document.addEventListener('as-peek', onPeek);
  p.el._onLeave = () => { modeWatch.disconnect(); document.removeEventListener('as-peek', onPeek); setView((a, zh) => [a, zh]); };   // 退出就换回原样：你自己的短信、备忘录不按 TA 的语言显示
  // TA 的壁纸（每个人一张，没换过就是默认那张）：只改几个变量，锁屏和桌面一起换
  const paintWall = () => { const w = D.wall, st = stage.style; st.setProperty('--wall', w ? `url("${w.img}")` : ''); st.setProperty('--wo', w ? w.fx[0] : ''); st.setProperty('--wb', w ? w.fx[1] : ''); };
  async function wall() {
    const w = D.wall, how = w ? await actionSheet('壁纸', [{ value: 'box', label: '重新框、调亮度' }, { value: 'new', label: '换一张' }, { value: 'off', label: '恢复默认' }]) : 'new';
    if (!how) return;
    const f = how === 'new' ? await pickFile() : how === 'box' ? w.src : null; if (how !== 'off' && !f) return;
    const r = how === 'off' ? null : await cropImage(f, stage.clientWidth / stage.clientHeight, 1100, false, { fx: how === 'box' ? w.fx : [1, 1], box: how === 'box' ? w.box : null }); if (how !== 'off' && !r) return;
    try { await setWall(c, r); } catch (e) { toast('没存上：' + e.message); return; }
    if (r) D.wall = r; else delete D.wall; paintWall();
  }
  const library = () => h('div.pk-list', h('button.pk-row', { onclick: wall }, h('b', '壁纸'), icon('chevron', 16, 2.2)));
  function openApp(name) {
    if (!c) { choose(); return; }
    if (name === '资源库') { show(name, library); return; }
    // 论坛、音乐就是你手机里那两个应用，换成 TA 的身份看（as.js）
    if (name === '论坛' || name === '音乐') { import('./as.js').then(A => A[name === '论坛' ? 'forumAs' : 'musicAs'](c)).catch(e => toast('打不开：' + e.message)); return; }
    if (name !== '设置' && !VIEWS[name]) { toast(`「${name}」还没做`); return; }
    const sub = n => (t, kids, cls) => show(t, typeof kids === 'function' ? kids : () => kids, cls, n);
    const none = n => h('div.pk-none', '还没有内容', h('button', { onclick: () => running() ? toast('正在生成，等它写完') : start([n]) }, '生成（用一次 API）'));
    // 一个应用的内容：有 AI 写的就排出来；消息里你手机上真有的聊天不用生成也能看
    // 你和 TA 共用的备忘录（你自己的备忘录 App 里选了和 TA 共用的）：TA 手机里也有同一张，那边写着是和你共用
    const ours = n => n === '钱包' ? (D.apps.钱包 ? D.pay : []) : n === '备忘录' ? state.notes.filter(r => r[0] === '共用' && sharedWith(r).includes(c.id)).map(fixInk).map(r => Object.assign(['共用', r[1], r[2], myName(), r[4], r[5]], { 11: r[11] })) : [];
    const has = n => (n === 'AI' ? aiRows(D.apps.AI?.rows || [], D.name).length : D.apps[n]) || (n === '消息' && D.real.length) || (n === '短信' && D.sms) || (n === '电话' && D.calls.length) || ours(n).length;
    const body = n => () => has(n) ? VIEWS[n]([...((D.apps[n] || {}).rows || []), ...ours(n)], sub(n), D, pop) : none(n);
    show(name, name === '设置' ? () => setup(c, t => show(t, body(t), '', '设置'), paintMode) : body(name), RAW.includes(name) && has(name) ? 'is-raw' : 'is-' + (Object.keys(FORMS).indexOf(name) + 1));
  }

  // 拿起手机：手机从桌上飞起来、摆正，屏幕正好铺满；到了再亮起锁屏。
  // 斜着到正着之间切成十几小步（让浏览器自己从头补到尾，中间会乱飞）
  let fly;
  function near(on) {
    if (on) {
      const sw = stage.clientWidth, sh = stage.clientHeight, tx = -art.offsetLeft - phone.offsetLeft, ty = -art.offsetTop - phone.offsetTop;
      const g = [FACE[0].map((v, i) => sw * v + tx * FACE[2][i]), FACE[1].map((v, i) => sh * v + ty * FACE[2][i]), FACE[2]].map(r => [r[0] / phone.offsetWidth, r[1] / phone.offsetHeight, r[2]]);
      const at = t => { const a = g.map((r, i) => r.map((v, j) => (i === j ? 1 - t : 0) + t * v)); return { transform: `matrix3d(${a[0][0]},${a[1][0]},0,${a[2][0]},${a[0][1]},${a[1][1]},0,${a[2][1]},0,0,1,0,${a[0][2]},${a[1][2]},0,${a[2][2]})` }; };
      fly = phone.animate(Array.from({ length: 13 }, (_, i) => at(i / 12)), { duration: 700, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'both' });
    } else fly?.reverse();
    stage.classList.toggle('is-near', on); p.el.classList.toggle('is-in', on); on ? stage.dataset.noSwipe = '' : delete stage.dataset.noSwipe;
    if (on) paintMode();
    if (on && c) load(c).then(x => { D = x; });   // 你手机里的聊天可能有新的
    if (!on) stage.classList.remove('is-open');
  }
  // 设置里关了开场的桌面：一打开就是 TA 解了锁的桌面，放下手机就是退出查手机
  const direct = S().desk === false;
  const leave = () => { if (direct) { p.el.dispatchEvent(new CustomEvent('as-back', { bubbles: true })); return; } near(false); lock.style.transform = ''; };
  if (direct) { stage.classList.add('is-near', 'is-open', 'is-direct'); p.el.classList.add('is-in'); stage.dataset.noSwipe = ''; lock.style.transform = 'translateY(-105%)'; requestAnimationFrame(paintMode); }
  // 上滑解锁：锁屏跟着手指往上走，过了五分之一就滑走，露出 TA 的桌面
  let y0 = null;
  lock.addEventListener('pointerdown', e => { y0 = e.clientY; lock.setPointerCapture(e.pointerId); lock.style.transition = 'none'; });
  lock.addEventListener('pointermove', e => { if (y0 != null) lock.style.transform = `translateY(${Math.min(0, e.clientY - y0)}px)`; });
  const up = e => {
    if (y0 == null) return;
    const dy = e.clientY - y0; y0 = null; lock.style.transition = '';
    if (dy < -lock.offsetHeight / 5) { lock.style.transform = 'translateY(-105%)'; stage.classList.add('is-open'); } else lock.style.transform = '';
  };
  lock.addEventListener('pointerup', up); lock.addEventListener('pointercancel', up);
  back = p.el._onBack = () => { if (layers.length) { pop(); return true; } if (direct || !stage.classList.contains('is-near')) return false; leave(); return true; };
  return p.el;
}

function app(name, i, open) {
  return h('button.as-home-app', { onclick: () => open(name) }, h('span.as-home-app__icon', { style: { backgroundPosition: `${i % 4 / 3 * 100}% ${(i >> 2) / 3 * 100}%` } }), h('span.as-home-app__name', name));
}
