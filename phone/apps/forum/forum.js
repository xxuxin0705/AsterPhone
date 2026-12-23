// 论坛的页面：全是积木。底部几个标签、首页几个信息流、发现 / 小组页放哪些积木，都由正在用的样子（looks.js）决定；
// 每条帖子、每层楼把零件全备齐（头像、V、名字、来自、小组、+关注、标题、正文、话题、配图、热门回复、回应数、转评赞…），显示哪些、怎么排交给样子的 CSS。
// 列表只在第一次显示时画一遍，之后新帖子插到最上面；点赞、关注、翻译只改那一个元素
import { h, pickFile, fileToDataURL } from '../../core/util.js';
import { state, commit, contact, friends, kvSet } from '../../core/store.js';
import { page, navBtn, navText, icon, avatar, empty, badge, toast, waiting, busy, aiCount, group, item, field, toggleItem, segmented, actionSheet, dialog, btn, sheet, input, textarea, pickImage, fxRow, colorWheel, nudger } from '../../core/ui.js';
import * as nav from '../../core/nav.js';
import { log } from '../../core/log.js';
import { applyTexts } from '../../core/skin.js';
import { addFrame, pickDeco, decoName, loadImg, deco, frameOf } from '../../core/deco.js';
import { LANGS, langName, langFor, translate, liveTr, myOut, myLang } from '../../core/translate.js';
import { generateImage, resolveConn, flat, lookOf } from '../../core/api.js';
import { myName } from '../../core/promptstore.js';
import * as time from '../../core/time.js';
import { nameOf } from '../chat/engine.js';
import { look, word, defWord, applyLook, hasGroups } from './looks.js';
import { dressOf, dressed, fade, dressMenu, dressOne, setOwn, keep, fillCss, COVERS, BTNS, loadSets, saveSet, setFade, PIECES, setTiles, hooks, covers, wearNew } from './dress.js';
import * as E from './engine.js';

const phone = () => document.querySelector('#phone');
const noTitle = () => word('forum.title.need') === 'no';
const W = (k, tag = 'span') => h(tag, { dataset: { asText: k } }, defWord(k));   // 跟着样子、皮肤换字的一小段
const keyOf = E.keyOf;
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const pad = n => String(n).padStart(2, '0');
/** 今天的说「几分钟前」，昨天的「昨天 21:04」，今年的「10-28」 */
function when(ts) {
  const d = new Date(ts), n = new Date(), md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (d.toDateString() === n.toDateString()) return time.ago(ts);
  if (d.toDateString() === new Date(n - 864e5).toDateString()) return `昨天 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.getFullYear() === n.getFullYear() ? md : `${d.getFullYear()}-${md}`;
}
const ICONS = { repost: 'send', comment: 'comment', like: 'heart' }, icOf = k => (look().layout.icons || {})[k] || ICONS[k];

/* ---------- 要等的事：同一件事同时只跑一个。按钮转圈带字数，再点就取消；退出再进来还是转圈 ---------- */
const jobs = {}, jbs = new Set();
export const stopJobs = () => Object.values(jobs).forEach(a => a.abort());   // 查手机里退出 TA 的论坛：还在等的 AI 都不要了
function jobBtn(key, idle, start, tag = 'button.as-navbar__btn.as-fo-job') {
  const b = h(tag, { onclick: e => { e.stopPropagation(); if (jobs[key]) jobs[key].abort(); else start(); } });
  b.dataset.job = key; b._idle = idle; jbs.add(b); paintJob(b);
  return b;
}
function paintJob(b) { const on = !!jobs[b.dataset.job]; b.classList.toggle('is-busy', on); b.replaceChildren(...(on ? [h('span.as-spin'), aiCount()] : b._idle())); }
function go(key, msg, fn) {
  const ac = jobs[key] = new AbortController(), repaint = () => { for (const b of jbs) if (b.dataset.job === key) { if (b.isConnected) paintJob(b); else jbs.delete(b); } };
  repaint();
  return waiting(msg, fn, ac).catch(e => { toast(e.message); }).finally(() => { delete jobs[key]; repaint(); });
}

/* ---------- 新帖子到了：插到所有开着、对得上的列表最上面；热榜重画 ---------- */
const lists = new Set();   // { el, match(p) }
// 帖子多的时候先画前面一屏，后面的分批接上（一次全画完，手机上要卡好几秒）
function fill(el, posts) {
  el.append(...posts.slice(0, 12).map(p => card(p)));
  const more = i => { if (i >= posts.length || !el.isConnected && i > 12) return; el.append(...posts.slice(i, i + 20).map(p => card(p))); applyTexts(); setTimeout(() => more(i + 20), 30); };
  setTimeout(() => more(12), 60);
  return el;
}
function liveList(match, posts) {
  const el = fill(h('div.as-fo-list'), posts);
  lists.add({ el, match });
  if (!posts.length) el.append(empty('还没有帖子'));
  return el;
}
const hots = new Set();
function landed(got) {
  for (const l of lists) {
    if (!l.el.isConnected) { lists.delete(l); continue; }
    const mine = got.filter(l.match); if (!mine.length) continue;
    l.el.querySelector(':scope > .as-empty')?.remove(); l.el.prepend(...mine.map(p => card(p)));
  }
  for (const f of hots) if (f.el.isConnected) f.draw(); else hots.delete(f);
  applyTexts();
}
const feedTo = (b, opts = {}) => go('feed:' + b, '正在刷新…', s => E.feed(b, { ...opts, hold: id => !!views.get(id)?.el.isConnected || !!jobs['thread:' + id] }, s)).then(got => {
  if (got) { document.querySelectorAll('article.as-fo-post[data-id]').forEach(a => { if (!E.postOf(a.dataset.id) && !a.dataset.id.startsWith('pk')) a.remove(); }); landed(got); toast(`刷到 ${got.length} 条${got.pm ? '，有人私信你' : ''}`); }   // 换掉的旧帖从页面上拿掉
  return got; });

/* ---------- 零件 ---------- */
// 会员牌子：名字后面那块 VIP / SVIP（帖子、评论里小一号）
const vipEl = (w, mini) => w.vip ? h('i.as-fo-vip.is-' + w.vip + (mini ? '.is-mini' : ''), { title: w.vip.toUpperCase() }) : null;
const VIPS = [['', '不开'], ['vip', 'VIP'], ['svip', 'SVIP']];
const vMark = () => h('span.as-fo-post__v', { 'aria-label': '认证' }, icon('check', 9, 3.4));
function ava(by, size, framed) {
  if (by.anon) return h('span.as-avatar.as-fo-anon', { style: { width: size + 'px', height: size + 'px' } }, icon('user', Math.round(size * .5), 1.8));
  const w = E.who(by), a = avatar(w.avatar, w.name, size);
  return framed ? addFrame(a, by.k === 'c' ? frameOf(contact(by.id), 'forum') : by.k === 'me' ? E.F().accounts.find(x => x.id === by.id)?.frame ?? state.me?.frame : E.over(by).frame) : a;   // 头像框用资源库「个性装扮」里给这个人选的；我的号各自选，没选过跟着聊天里我的
}
/** 正文里的 #话题#、@网名 标成蓝色：点话题搜这个话题，点 @ 进这个人的主页 */
const AT = /@([^\s@#：:，,。！？!?、（）()]{1,20})/g;
function byAt(n) { const a = E.F().accounts.find(x => E.accName(x) === n); return a ? { k: 'me', id: a.id } : E.byName(n, 'global'); }
function rich(text) {
  return String(text).split(/(#[^#\n]{1,30}#|@[^\s@#：:，,。！？!?、（）()]{1,20})/).map(s => /^#.+#$/.test(s) ? h('span.as-fo-topic', { onclick: e => { e.stopPropagation(); openTopic(s.slice(1, -1)); } }, s)
    : /^@/.test(s) ? h('span.as-fo-topic', { onclick: e => { e.stopPropagation(); openUser(byAt(s.slice(1))); } }, s) : s);
}
/** 「@」按钮：从熟人、营销号、关注的人里点一个，插到光标那里 */
async function atPick(t) {
  const ns = [...new Set([...E.onForum().map(E.netName), ...E.F().bots.map(b => b.name), ...(state.forum.follows || []).filter(k => k.startsWith('n:')).map(k => k.slice(2))])];
  if (!ns.length) { toast('还没有可以 @ 的人'); return; }
  const n = await actionSheet('@ 谁', ns.map(x => ({ value: x, label: x }))); if (!n) return;
  t.setRangeText('@' + n + ' ', t.selectionStart, t.selectionEnd, 'end'); t.focus();
}
/** 我 @ 了谁：出评论时让 TA 来 */
const atNote = text => { const ns = [...new Set([...text.matchAll(AT)].map(m => m[1]))]; return ns.length ? `里面 @ 了 ${ns.join('、')}，被 @ 的人看到了会来回（用 TA 的网名）。` : ''; };
/** 外语只显示一种：右上角「译」一下，整个论坛的原文 / 中文一起换（只换字，不重画） */
const isZh = () => phone().dataset.forumZh === '1';
// @ 的网名不跟着翻译变：一边 @ 的是论坛上真有的号、另一边 @ 的不是（被翻译过），就换成真有的那个
let known = null, knownAt = 0;
const knownNames = () => { if (!known || Date.now() - knownAt > 3000) { known = E.knownNames().sort((a, b) => b.length - a.length); knownAt = Date.now(); } return known; };
const fixAt = (s, other) => {
  const K = knownNames(), real = t => K.find(n => t.startsWith('@' + n)), want = (String(other).match(/@[^\s@，。！？、,.!?：:）)」]+/g) || []).map(real).filter(Boolean); let i = 0;
  return want.length ? s.replace(/@[^\s@，。！？、,.!?：:）)」]+/g, t => { const r = real(t); if (r) { i++; return t; } return want[i] ? '@' + want[i++] : t; }) : s;
};
function trEl(o, el, f = x => [x]) { const show = () => el.replaceChildren(...f(isZh() && o.tr ? fixAt(o.tr, o.text) : o.tr ? fixAt(o.text, o.tr) : o.text)); if (o.tr) { el.classList.add('as-fo-tx'); el._flip = show; } show(); return el; }
const tx = (o, cls) => [trEl(o, h('div.' + cls), rich)];
// 这一页没有外语就不显示（CSS）
// 按钮上的字（译 / 原）跟着手机上的记号走（CSS），换了底部标签也对得上
// 主页上的大名字：长了就缩小一点，尽量一行放下（全角算 1 个字、半角算半个；最小 15px，再长就分两行，CSS 让两行差不多长）
const nameSize = n => { const len = [...String(n)].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 1 : .55), 0); return len > 10 ? Math.max(15, Math.floor(200 / len)) + 'px' : ''; };
const trTog = () => h('button.as-navbar__btn.as-fo-trtog', { 'aria-label': '原文 / 中文', onclick: () => { phone().dataset.forumZh = isZh() ? '' : '1'; document.querySelectorAll('.as-fo-tx').forEach(e => e._flip()); } });
function likeBtn(o) {
  const n = h('span.as-fo-act__n', E.fmt(o.likes));
  const b = h('button.as-fo-act.is-like' + (o.liked ? '.is-on' : ''), { 'aria-label': '赞', dataset: { n: o.likes || 0 }, onclick: e => {
    e.stopPropagation(); o.liked = !o.liked; delete o.lg; o.likes = Math.max(0, (o.likes || 0) + (o.liked ? 1 : -1));
    b.classList.toggle('is-on', o.liked); n.textContent = E.fmt(o.likes); b.dataset.n = o.likes; E.save();
    const fx = o.liked && dressOf('me:' + E.F().cur).like;
    if (fx) { const im = h('img.as-fo-likefx', { src: fx, alt: '' }); b.append(im); setTimeout(() => im.remove(), 900); }
  } }, icon(icOf('like'), 16, 1.8), n, W('forum.act.like', 'span.as-fo-act__w'));
  return b;
}
const act = (k, n, onclick) => h('button.as-fo-act.is-' + k, { dataset: { n: n || 0 }, onclick }, icon(icOf(k), 16, 1.8), h('span.as-fo-act__n', E.fmt(n)), W('forum.act.' + k, 'span.as-fo-act__w'));
/** +关注：点了只换这个人身上所有关注按钮的字 */
const following = k => (state.forum.follows || []).includes(k);
// 主页底栏：没关注是右边一个大的橙色「+ 关注」，关注了变成和旁边一样的「已关注」
const paintFol = x => { const on = following(x.dataset.key); x.lastChild.replaceWith(W(on ? 'forum.followed' : 'forum.follow')); };
const paintFollow = b => { const on = following(b.dataset.key); b.classList.toggle('is-on', on); b.replaceChildren(W(on ? 'forum.followed' : 'forum.follow')); };
function toggleFollow(k) {
  const f = state.forum.follows; if (following(k)) f.splice(f.indexOf(k), 1); else f.push(k); commit('forum');
  document.querySelectorAll(`.as-fo-follow[data-key="${CSS.escape(k)}"]`).forEach(paintFollow);
  document.querySelectorAll(`.as-fo-ubar__item[data-key="${CSS.escape(k)}"]`).forEach(paintFol); applyTexts();
}
// 照真微博：关注了中间弹一下「关注成功」；取消要先点「取消关注」，再确认一次
function hud(text) { const x = h('div.as-fo-hud', icon('check', 30, 2.2), h('span', text)); phone().append(x); setTimeout(() => x.classList.add('is-out'), 1100); setTimeout(() => x.remove(), 1400); }
async function doFollow(k, name) {
  if (!following(k)) { toggleFollow(k); hud('关注成功'); return true; }
  if (await actionSheet(name, [{ value: 'off', label: '取消关注' }]) !== 'off' || !await dialog({ title: '确定不再关注？', confirm: '确定' })) return false;
  toggleFollow(k); return true;
}
function followBtn(by) {
  if (by.anon || by.k === 'me') return null;
  const b = h('button.as-fo-follow', { dataset: { key: keyOf(by) }, onclick: e => { e.stopPropagation(); doFollow(b.dataset.key, E.who(by).name); } });
  paintFollow(b); return b;
}
/** 帖子右上角的小箭头（微博那样）：关注 / 取消关注、编辑、删除（谁的帖子都能改；TA 的手机里不能删） */
function postMenu(p) {
  const by = p.by, k = keyOf(by), other = !by.anon && by.k !== 'me';
  if (E.isLent() && !other && E.isReal(p.id)) return null;   // 什么都不能做的帖不出小箭头
  return h('button.as-fo-post__menu', { 'aria-label': '更多', onclick: async e => {
    e.stopPropagation();
    const list = e.currentTarget.closest('.as-fo-list'), home = list && R?.el.contains(list) && !R.el.classList.contains('is-picking');   // 首页的帖能多选
    const v = await actionSheet(E.who(by).name, [...(other ? [{ value: 'f', label: following(k) ? '取消关注' : '关注', icon: 'user' }] : []), ...(by.k === 'me' && !by.anon && !E.isReal(p.id) ? [{ value: 'top', label: p.top ? '取消置顶' : '置顶', icon: 'star' }] : []),
      ...E.isReal(p.id) ? [] : [{ value: 'edit', label: '编辑', icon: 'edit' }], ...E.isLent() ? [] : [...home ? [{ value: 'pick', label: '多选', icon: 'list' }] : [], { value: 'del', label: '删除', icon: 'trash', danger: true }]]);   // 查手机里：你论坛本来就有的帖不在这里改
    if (v === 'pick') pickPosts(list, p.id);
    if (v === 'f') doFollow(k, E.who(by).name);
    if (v === 'top') pin(p);
    if (v === 'edit') editPost(p);
    if (v === 'del' && await dialog({ title: '删掉这条？', confirm: '删除', danger: true })) {
      await E.removePost(p.id); document.querySelectorAll(`article.as-fo-post[data-id="${p.id}"]`).forEach(a => a.remove());
      if (views.has(p.id)) { views.get(p.id).el.isConnected && nav.top()?.el === views.get(p.id).el && nav.pop(); views.delete(p.id); }
      toast('已删除');
    }
  } }, icon('down', 16, 1.6));
}
/** 首页多选删帖：这一栏的帖左边出勾，底栏换成「全选 · 删除 · 取消」；只改勾，不重画 */
function pickPosts(list, first) {
  const root = R.el, tb = root.querySelector(':scope > .as-fo-tabbar'), sel = new Set([first]), ck = a => a.querySelector(':scope > .as-chat-check'), arts = () => [...list.querySelectorAll(':scope > article.as-fo-post[data-id]')], cards = () => arts().filter(ck);   // 多选时新刷出来的不带勾，不算
  const mark = () => { cards().forEach(a => ck(a)?.classList.toggle('is-active', sel.has(a.dataset.id))); allBtn.lastChild.textContent = sel.size && sel.size === cards().length ? '全不选' : '全选'; del.disabled = !sel.size; };
  const allBtn = h('button', { onclick: () => { const all = sel.size < cards().length; sel.clear(); if (all) cards().forEach(a => sel.add(a.dataset.id)); mark(); } }, icon('check', 22, 1.7), h('span', '全选'));
  const del = h('button.is-danger', { onclick: async () => {
    if (!(await dialog({ title: `删除 ${sel.size} 条？`, confirm: '删除', danger: true }))) return;
    let n = 0;
    try { for (const id of sel) { await E.removePost(id); document.querySelectorAll(`article.as-fo-post[data-id="${id}"]`).forEach(a => a.remove()); n++; } toast(`删了 ${n} 条`); }
    catch (e) { log('error', '论坛', '删帖没删完：' + e.message, e); toast(`删了 ${n} 条，剩下的没删成`); }
    off();
  } }, icon('trash', 22, 1.7), '删除');
  const bar = h('div.as-chat-selectbar.as-fo-selbar', allBtn, del, h('button', { onclick: () => off() }, icon('close', 22, 1.7), '取消'));
  const tap = e => { e.stopPropagation(); e.preventDefault(); const a = e.target.closest('article.as-fo-post[data-id]'); if (!a || !ck(a)) return; sel.has(a.dataset.id) ? sel.delete(a.dataset.id) : sel.add(a.dataset.id); mark(); };
  function off() { list.removeEventListener('click', tap, true); cards().forEach(a => ck(a)?.remove()); bar.remove(); tb.hidden = false; root.classList.remove('is-picking'); }
  arts().forEach(a => a.prepend(h('span.as-chat-check', icon('check', 14, 2.6))));
  list.addEventListener('click', tap, true); tb.hidden = true; root.classList.add('is-picking'); root.append(bar); mark();
}
function editPost(p) {
  // 发成外语的帖子：改的是中文那份，改了按映像里我说的语言重翻
  const zh = p.tr || p.text, nt = noTitle() && p.title, title = input({ value: p.title || '', placeholder: '标题' }), body = textarea({ value: nt ? p.title + '\n' + zh : zh, rows: 6, placeholder: '正文' }), from = fromChip(p.dev), vis = p.by.k === 'me' && !p.by.anon && visChip(p.vis);
  editSheet('编辑', [noTitle() ? null : field('标题', title), field('正文', body), field('来自', from), vis && field('谁能看', vis), liveTr(body).box].filter(Boolean), () => {
    const t = body.value.trim(); if (!t) { toast('写点什么'); return false; }
    p.title = noTitle() ? '' : title.value.trim().slice(0, 40); p.dev = from.value; if (vis) { if (vis.value) p.vis = vis.value; else delete p.vis; }
    (t === zh ? Promise.resolve() : myOut(t).then(([x, z]) => { p.text = x; p.tr = z; })).then(() => {
      E.save(); document.querySelectorAll(`article.as-fo-post[data-id="${p.id}"]`).forEach(a => a.replaceWith(card(p, a.classList.contains('is-full')))); applyTexts(); });
  });
}
/** 置顶：一个号只置顶一条；主页上挪到最前面，只换这几张卡片 */
async function pin(p) {
  const on = !p.top, redo = x => document.querySelectorAll(`article.as-fo-post[data-id="${x.id}"]`).forEach(a => a.replaceWith(card(x, a.classList.contains('is-full'))));
  for (const x of (await E.load()).posts) if (x.top && x !== p && same(x.by, p.by)) { x.top = false; redo(x); }
  p.top = on; await E.save(); redo(p); applyTexts();
  if (on) document.querySelectorAll(`.as-fo-list.is-user > article[data-id="${p.id}"]`).forEach(a => a.parentNode.prepend(a));
  toast(on ? '已置顶' : '已取消置顶');
}
/** 转发：写一句话（可以不写），发成我的一条，下面带着原帖 */
function repost(p) {
  writePage({ head: word('forum.act.repost'), ph: '说说分享心得…', empty: true, half: true, done: async ({ text, tr }) => {
    const o = p.rp && E.postOf(p.rp) || p;   // 转发的转发：带着最早那条
    const mine = await E.post({ board: o.board === 'anon' ? 'global' : o.board, text: text || '转发微博', tr, rp: o.id });
    o.reposts = (o.reposts || 0) + 1; await E.save();
    document.querySelectorAll(`article.as-fo-post[data-id="${o.id}"] .is-repost .as-fo-act__n`).forEach(n => { n.textContent = E.fmt(o.reposts); });
    landed([mine]); toast('已转发');
  } });
}
const rpEl = p => { const o = E.postOf(p.rp);
  return h('div.as-fo-post__rp', { onclick: e => { e.stopPropagation(); if (o) openPost(o); } }, o ? [h('b', { onclick: e => { e.stopPropagation(); if (!o.by.anon) openUser(o.by); } }, '@' + E.who(o.by).name), '：', o.title && !noTitle() ? o.title + ' ' : '', trEl(o, h('span'), rich), picEl(o)] : '原微博已删除'); };
function card(p, full) {
  const w = E.who(p.by), g = E.groupOf(p.board), toUser = e => { if (p.by.anon) return; e.stopPropagation(); openUser(p.by); };
  const top = !full && (p.floors || []).filter(f => f.by.k !== 'me').sort((a, b) => b.likes - a.likes)[0];
  return h('article.as-fo-post' + (full ? '.is-full' : '') + (p.title && !noTitle() ? '.has-title' : '.no-title') + (p.pic || p.img ? '.has-media' : ''),
    { dataset: { id: p.id, board: p.board }, onclick: full ? null : () => openPost(p) },
    p.top ? h('div.as-fo-post__pin', h('b.as-fo-post__pinbg'), h('i'), h('span', '置顶')) : null,
    g && hasGroups() ? h('div.as-fo-post__group' + (g.base ? '.is-base' : ''), { onclick: e => { e.stopPropagation(); openBoard(g.id); } }, h('span.as-fo-post__gicon', g.name.slice(0, 1)), h('span.as-fo-post__gname', g.name)) : null,
    h('span.as-fo-post__ava', { onclick: toUser }, ava(p.by, 42, true), w.v ? h('i.as-fo-post__badge.is-' + w.v) : null),
    h('div.as-fo-post__head', trEl({ text: w.name, tr: w.zh }, h('span.as-fo-post__name' + (w.vip ? '.is-vip' : ''), { onclick: toUser })), vipEl(w, true), w.v ? vMark() : null,
      h('span.as-fo-post__meta', h('span.as-fo-post__time', when(p.at)), p.vis ? h('span.as-fo-post__vis', VIS.find(y => y[0] === p.vis)[1]) : null, p.dev || w.dev || w.ip ? h('span.as-fo-post__from', '来自 ', h('b', p.dev || w.dev || w.ip)) : null, g ? h('span.as-fo-post__in', g.name) : null)),
    followBtn(p.by), postMenu(p),
    p.title && !noTitle() ? h('div.as-fo-post__title', p.title) : null,
    ...tx(p.title && noTitle() && p.by.k === 'me' && !E.isLent() ? { ...p, text: p.title + '\n' + p.text } : p, 'as-fo-post__text'),   // 微博没有标题：我以前带标题的帖，标题当正文第一行；别人的不显示标题
    picEl(p), p.rp ? rpEl(p) : null,
    top ? h('div.as-fo-post__hotcmt', h('b', E.floorWho(p, top) + '：'), trEl(top, h('span'))) : null,
    h('span.as-fo-post__count', E.fmt(p.cmts)),
    h('div.as-fo-post__acts', !E.isLent() && act('repost', p.reposts, e => { e.stopPropagation(); repost(p); }), act('comment', p.cmts, full ? null : e => { e.stopPropagation(); openPost(p); }), likeBtn(p)));
}
/* 配图：有图就整张显示（不裁）；只有描述时是一张卡片，点了生图（再点取消） */
function picEl(p) {
  if (p.pic) return h('img.as-fo-post__pic', { src: p.pic, alt: flat(p.img) || '配图', onclick: e => e.stopPropagation() });
  if (!p.img) return null;
  return h('div.as-fo-post__img', { onclick: e => e.stopPropagation() }, h('span', flat(p.img)), jobBtn('pic:' + p.id, () => [icon('image', 15, 1.8), '生成图片'], () => {
    const conn = resolveConn('image', 'forum'); if (!conn) { toast('还没配生图接口'); return; }
    if (E.isReal(p.id)) { toast('这条在你自己的论坛里生图'); return; }   // 查手机里生的图存不回你的论坛
    const lent0 = E.isLent();
    go('pic:' + p.id, '正在生图…', s => { const [pr, ref, cn] = lookOf(p.by && p.by.k === 'c' ? contact(p.by.id) : null, p.img, p.imgEn, conn); return generateImage(pr, '论坛', cn, s, ref); }).then(async u => {
      if (!u) return;
      if (E.isLent() !== lent0) { toast('画的时候进出了查手机，这张没存上'); return; }
      p.pic = u; await E.save(); if (p.pk) kvSet(p.pk, u).catch(() => {});   // 照片库里的那张（相册里的）也一起有图
      document.querySelectorAll(`[data-job="pic:${p.id}"]`).forEach(x => x.parentNode.replaceWith(picEl(p))); toast('图好了');
    });
  }, 'button.as-fo-post__gen'));
}

/* ---------- 我的号：一个小按钮显示现在用哪个号，点了换 ---------- */
/** 来自 / IP 属地：在地图上选，或者自己写一句 */
async function askFrom(title, cur, ip) {
  const x = await actionSheet(title, [{ value: 'map', label: '在地图上选', icon: 'search' }, { value: 'type', label: '自己写', icon: 'edit' }, cur && { value: 'none', label: '不显示', icon: 'close', danger: true }].filter(Boolean));
  if (x === 'map') { const r = await (await import('../../core/mappick.js')).pickPlace(title, '不显示'); return r && (ip && r.ip || r.name); }
  if (x === 'type') { const v = await dialog({ title, input: { value: cur || '', placeholder: title } }); return v == null ? null : v.trim().slice(0, 16); }
  return x === 'none' ? '' : null;
}
/** 发帖、改帖里的「来自」小按钮：value 就是选好的 */
function fromChip(v) {
  const b = h('button.as-fo-acc', { onclick: async e => { e.stopPropagation(); const x = await askFrom('来自', b.value); if (x != null) paint(x); } });
  const paint = x => { b.value = x; b.textContent = x ? '来自 ' + x : '来自'; };
  paint(v || ''); return b;
}
/** 我发的帖谁能看：公开 / 粉丝 / 好友圈 / 仅自己（照微博） */
const VIS = [['', '公开'], ['fans', '粉丝可见'], ['friends', '好友圈'], ['self', '仅自己可见']];
function visChip(v) {
  const b = h('button.as-fo-acc', { onclick: async e => { e.stopPropagation(); const x = await actionSheet('谁能看', VIS.map(([k, label]) => ({ value: k || 'all', label, active: k === b.value }))); if (x) paint(x === 'all' ? '' : x); } });
  const paint = x => { b.value = x; b.textContent = VIS.find(y => y[0] === x)[1]; };
  paint(v || ''); return b;
}
function accChip() {
  const paint = b => { const a = E.curAcc(); b.replaceChildren(avatar(E.who({ k: 'me', id: a.id }).avatar, E.accName(a), 22), h('span', E.accName(a))); };
  const b = h('button.as-fo-acc.as-fo-who', { 'aria-label': '换号', onclick: async e => {
    e.stopPropagation();
    const v = await actionSheet('用哪个号', E.F().accounts.map(a => ({ value: a.id, label: E.accName(a), active: a.id === E.F().cur }))); if (!v) return;
    E.F().cur = v; commit('forum'); document.querySelectorAll('.as-fo-who').forEach(paint); R?.meSwitch?.();
  } });
  paint(b); return b;
}
/** 写东西的整页（发帖、转发、评论都用它，照真微博）：左上取消、中间标题和用哪个号（点了换号）、右上发送；底下一排小图标：@、#、发成哪种语言（发帖多配图）。
 *  选了外语：一边打字一边机翻（免费，不花 API），翻好的显示在正文下面对照着看，发出去的就是这份；@ 的网名不翻。
 *  o：{ head 标题, ph 占位字, title 要不要标题框, chips 正文下面那排, pic 能不能配图, empty 能不能不写, done({ title, text, tr, pic }) } */
function writePage(o) {
  let pic = '', lang = state.me.lang ? myLang() || 'none' : langFor('forum') === 'zh-CN' ? 'none' : langFor('forum'), tr = '', trOf = '', seq = 0, tm = 0;   // 默认发成映像里我说的语言；没选过跟着设置里论坛的语言
  const title = o.title ? h('input.as-fo-cp__title', { placeholder: '标题' }) : null;
  const body = h('textarea.as-fo-cp__body', { placeholder: o.ph, oninput: () => { if (!o.empty) send.disabled = !body.value.trim(); live(); } });
  const pv = h('img.as-fo-compose__pic', { hidden: true, alt: '配图', onclick: () => { pic = ''; pv.hidden = true; } });
  const trBox = h('div.as-fo-cp__tr', { hidden: true });
  // 机翻会把 @ 的网名也翻掉：先换成 @0、@1…（数字机翻不动），翻完再换回来
  const trKeep = async text => { const ats = []; const out = await translate(text.replace(AT, m => '@' + (ats.push(m) - 1)), lang); return out.replace(/@\s?(\d+)/g, (m, n) => ats[n] ?? m); };
  const paintTr = (t, wait) => { trBox.hidden = lang === 'none' || !body.value.trim(); trBox.replaceChildren(h('b', langName(lang)), wait ? h('span.as-spin') : h('span', t)); };
  // 停手 0.6 秒再翻；后打的字翻好了才算，早先发出去的结果回来了也不用
  function live() {
    clearTimeout(tm); if (lang === 'none') return; const text = body.value.trim(), my = ++seq;
    if (!text) { trBox.hidden = true; return; }
    if (text === trOf) return paintTr(tr);
    paintTr('', true);
    tm = setTimeout(() => trKeep(text).then(t => { if (my === seq) { tr = t; trOf = text; paintTr(t); } }, () => { if (my === seq) paintTr('没翻译成，详情见日志'); }), 600);
  }
  const tool = (ic, label, fn) => h('button.as-fo-cp__tool', { 'aria-label': label, onclick: fn }, icon(ic, 24));
  const paintLb = () => { lb.classList.toggle('is-on', lang !== 'none'); lb.lastChild.textContent = lang === 'none' ? '' : langName(lang); };
  const lb = tool('globe', '发成哪种语言', async () => {
    const v = await actionSheet('发成哪种语言', [['none', '不翻译'], ...LANGS.filter(l => l[0] !== 'zh-CN')].map(([value, label]) => ({ value, label, active: value === lang }))); if (!v) return;
    lang = v; trOf = ''; paintLb(); trBox.hidden = true; live();
  }); lb.append(h('small')); paintLb();
  const tools = [
    o.pic && tool('image', '配图', async () => { const f = await pickFile('image/*'); if (!f) return; pic = await fileToDataURL(f, 1080); pv.src = pic; pv.hidden = false; }),
    tool('at', '@', () => atPick(body)),
    tool('hash', '话题', () => { body.setRangeText('##', body.selectionStart, body.selectionEnd, 'end'); body.selectionStart = body.selectionEnd = body.selectionEnd - 1; body.focus(); }),
    lb].filter(Boolean);
  const who = h('button.as-fo-cp__acc', { onclick: async () => {
    const v = await actionSheet('用哪个号', E.F().accounts.map(a => ({ value: a.id, label: E.accName(a), active: a.id === E.F().cur }))); if (!v) return;
    E.F().cur = v; commit('forum'); who.textContent = E.accName(E.curAcc()); R?.meSwitch?.();
  } }, E.accName(E.curAcc()));
  const send = h('button.as-fo-cp__send', { disabled: !o.empty, onclick: () => busy(send, async signal => {
    const text = body.value.trim(); if (!text && !o.empty) return;
    const t = lang === 'none' || !text ? '' : text === trOf ? tr : await trKeep(text); if (signal.aborted) return;
    nav.back(); await o.done({ title: title ? title.value.trim() : '', text: t || text, tr: t && text, pic });
  }, lang === 'none' || body.value.trim() === trOf ? '' : '正在翻译…').catch(() => toast('没翻译成，还没发')) }, '发送');
  const pg = page({ app: 'forum', id: 'forum-write', title: h('div.as-fo-cp__head', h('b', o.head), who), right: [send] });
  pg.nav.firstChild.replaceWith(navText('取消', () => nav.back()));
  pg.el.classList.add('as-fo-cp'); if (o.half) pg.el.classList.add('is-half');   // 评论、转发：只占下半屏，上面的帖子还看得到、能划
  pg.body.append(title || '', body, trBox, pv, h('div.as-fo-cp__chips', o.chips || ''), h('div.as-fo-cp__tools', tools));
  // 半屏写着的时候，上面那页只能看、能划，点不动（不然会在写字页上面再叠页面）；写字页关了就恢复
  const under = o.half && nav.top()?.el, eat = e => { if (pg.el.isConnected && !pg.el.classList.contains('is-leaving')) { e.stopPropagation(); e.preventDefault(); } else under.removeEventListener('click', eat, true); };
  if (under) under.addEventListener('click', eat, true);
  nav.push(pg.el); body.focus();
}
/** 发帖：选版块 / 小组、来自；微博样式没有标题 */
function compose(b0) {
  let board = ['follow', 'all', 'anon'].includes(b0) || !E.groupOf(b0) ? 'global' : b0;
  const from = fromChip(''), vis = visChip(''), where = h('div.as-fo-pick', E.boards().map(g => h('button' + (g.id === board ? '.is-on' : ''), { dataset: { b: g.id }, onclick: () => {
    board = g.id; where.querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x.dataset.b === board)); vis.hidden = board === 'anon';   // 匿名区没有谁能看
  } }, g.base ? word('forum.tab.' + g.id) : g.name)));
  vis.hidden = board === 'anon';
  writePage({ head: word('forum.post.new'), ph: noTitle() ? '分享新鲜事…' : '正文', title: !noTitle(), pic: true, chips: [where, from, vis], done: async x => {
    const p = await E.post({ board, ...x, dev: from.value, vis: board === 'anon' ? '' : vis.value }); landed([p]); openPost(p);
  } });
}

/* ---------- 积木 ---------- */
const head = (k, more) => h('div.as-fo-blockhead', W(k, 'b'), more);
const hotTag = i => (i === 0 ? '沸' : i < 3 ? '热' : i % 4 === 1 ? '新' : '');   // 以前刷的热榜没写标：按名次给
const hotItem = (x, i) => h('button.as-fo-hot__item', { onclick: () => openTopic(x.topic) }, h('b.as-fo-hot__no', String(i + 1)), h('span.as-fo-hot__topic', x.topic), h('small.as-fo-hot__heat', E.fmt(x.heat)),
  [x.tag ?? hotTag(i)].filter(Boolean).map(t => h('i.as-fo-hot__tag', { dataset: { t } }, t)));
const BLOCK = {
  search: () => h('button.as-fo-search', { onclick: () => openSearch('') }, icon('search', 16, 2), W('forum.search.ph')),
  hot: () => {
    const box = h('div.as-fo-hot');
    const draw = () => {
      const hot = state.forum.hot || [];
      box.replaceChildren(head('forum.hot', h('button.as-fo-blockhead__more', { onclick: openHot }, W('forum.hot.more'))),
        hot.length ? h('div.as-fo-hot__list', hot.slice(0, 11).map(hotItem), h('button.as-fo-hot__more', { onclick: openHot }, W('forum.hot.more'))) : E.isLent() ? null : h('div.as-fo-hot__empty', jobBtn('feed:global', () => ['刷新'], () => feedTo('global'), 'button.as-btn.as-btn--secondary')));
    };
    hots.add({ el: box, draw }); draw();
    return box;
  },
  hotlist: () => {   // 整张热搜榜（微博的发现页、点「更多热搜」进的那页）
    // 两张榜点着换：热搜是所有人都看得到的；我的是我那个圈子里在议论的。只换下面的列表
    let mine = false;
    const list = h('div.as-fo-hotlist'), sw = h('div.as-fo-switch.as-fo-hotsw', ['热搜', '我的'].map((t, i) => h('button', { onclick: () => { mine = !!i; draw(); } }, t)));
    const draw = () => { const L = state.forum[mine ? 'hotMine' : 'hot'] || []; [...sw.children].forEach((b, i) => b.classList.toggle('is-on', !!i === mine));
      list.replaceChildren(...L.map(hotItem), L.length ? null : empty(E.isLent() ? '还没有热榜' : '还没有热榜，刷新一下')); };
    hots.add({ el: list, draw }); draw();
    return h('div', sw, list);
  },
  boards: () => {
    const box = h('div.as-fo-boards');
    const draw = () => box.replaceChildren(head('forum.boards'), h('div.as-fo-boards__list', E.boards().map(g => h('button.as-fo-board', { dataset: { b: g.id }, onclick: () => openBoard(g.id) },
      h('span.as-fo-board__icon', g.name.slice(0, 1)), h('span.as-fo-board__name', g.name), g.base ? W('forum.tab.' + g.id, 'span.as-fo-board__tag') : W('forum.group', 'span.as-fo-board__tag'),
      h('span.as-fo-board__count', g.members ? E.fmt(g.members) : '')))));
    hots.add({ el: box, draw }); draw();   // AI 起了新小组也跟着刷新
    return box;
  },
  chips: () => {
    const body = h('div.as-fo-chips__body'), made = {}, row = h('div.as-fo-chips__row');
    const show = id => {
      row.querySelectorAll('button').forEach(b => b.classList.toggle('is-on', b.dataset.b === id));
      if (!made[id]) {
        const m = p => !p.quiet && !p.hid && (id === 'all' ? p.board !== 'anon' : p.board === id);
        made[id] = h('div'); body.append(made[id]);
        E.load().then(d => { made[id].append(liveList(m, d.posts.filter(m))); applyTexts(); });
      }
      for (const [k, el] of Object.entries(made)) el.hidden = k !== id;
    };
    row.append(h('button', { dataset: { b: 'all' }, onclick: () => show('all') }, W('forum.chips.all')), ...E.boards().filter(g => g.id !== 'anon').map(g => h('button', { dataset: { b: g.id }, onclick: () => show(g.id) }, g.name)));
    show('all');
    return h('div.as-fo-chips', head('forum.discuss'), row, body);
  },
};

/* ---------- 主页面：底部标签（样子定几个、是什么） ---------- */
let R = null;   // 开着的主页面
const feedOf = f => p => f !== 'follow' && (p.quiet || p.hid) ? false : f === 'all' ? p.board !== 'anon' : f === 'follow' ? !p.by.anon && p.by.k !== 'me' && (state.forum.follows || []).includes(keyOf(p.by)) : p.board === f;
function homePane(feeds, isHome) {
  const made = {};
  let cur = feeds[0].feed;
  const sw = h('div.as-fo-switch', feeds.map(f => h('button', { dataset: { f: f.feed }, onclick: () => show(f.feed) }, f.text)));
  const box = h('div.as-fo-feeds');
  const refresh = h('span.as-fo-refresh', feeds.map(f => jobBtn('feed:' + f.feed, () => [icon('repeat', 20, 1.9)], () => {
    if (f.feed === 'follow' && !(state.forum.follows || []).length) { toast('还没有关注的人'); return; }
    feedTo(f.feed);
  })));
  function show(f) {
    R.feed = cur = f;
    sw.querySelectorAll('button').forEach(b => b.classList.toggle('is-on', b.dataset.f === f));
    refresh.querySelectorAll('[data-job]').forEach(b => { b.hidden = b.dataset.job !== 'feed:' + f; });
    if (!made[f]) {
      made[f] = h('div'); box.append(made[f]);
      E.load().then(d => {
        made[f].append(liveList(feedOf(f), d.posts.filter(feedOf(f))));
        if (!E.isLent()) made[f].querySelector('.as-empty')?.append(h('div.as-fo-emptybtn', jobBtn('feed:' + f, () => ['刷新'], () => refresh.querySelector(`[data-job="feed:${f}"]`).click(), 'button.as-btn.as-btn--secondary')));
        applyTexts();
      });
    }
    for (const [k, el] of Object.entries(made)) el.hidden = k !== f;
  }
  return { el: box, title: sw, left: [],
    right: [navBtn('search', '搜索', () => openSearch('')), trTog(), !E.isLent() && refresh, ...E.isLent() ? [] : [h('span.as-fo-navpost', navBtn('edit', word('forum.post.new'), () => compose(R.feed)))]],   // TA 手机里不替 TA 发帖
    first: () => show(cur), feed: () => cur };
}
/* ---------- 消息：动态（关注的人新发的）/ 提醒（评论、赞）/ 私信；样子定有哪几栏 ---------- */
const mine = by => by.k === 'me';
const floorBy = (p, f) => (f.by.op ? p.by : f.by);
/** 别人回我的：我帖子底下的直接评论、回我那一层的 */
function received(d) {
  const out = [];
  for (const p of d.posts) for (const f of p.floors || []) {
    if (mine(floorBy(p, f))) continue;
    const up = f.to && f.to !== 'op' && p.floors.find(x => x.id === f.to);
    if (up ? mine(floorBy(p, up)) : mine(p.by)) out.push({ p, f, up });
  }
  return out.sort((a, b) => b.f.at - a.f.at);
}
const sigOf = d => d.posts.length + ':' + d.posts.reduce((n, p) => n + (p.floors || []).length + (p.likes || 0), 0);
const snip = (p, o) => (o.pic ? h('img.as-fo-cmt__pic', { src: o.pic, alt: '' }) : (o.title ? h('div.as-fo-cmt__snip', o.title) : trEl(o, h('div.as-fo-cmt__snip'))));
/** 消息里的一条：谁、做了什么、什么时候，下面是内容，右边是原帖 */
function noteRow(p, o, by, k, body, right = snip(p, p)) {
  return h('div.as-fo-cmt', { onclick: () => openPost(p) },
    h('span.as-fo-cmt__ava', { onclick: e => { e.stopPropagation(); if (!by.anon) openUser(by); } }, ava(by, 48, true)),
    h('div.as-fo-cmt__main', h('div.as-fo-cmt__name', E.who(by).name), h('div.as-fo-cmt__sub', W(k), ' ', when(o.at)), ...body), right);
}
const replyBtns = (p, f) => h('div.as-fo-cmt__btns', !E.isLent() && h('button.as-fo-cmt__btn', { onclick: e => { e.stopPropagation(); replySheet(p, f.id, h('div')); } }, icon('comment', 14, 1.8), '回复'), likeBtn(f));
/** 消息里三栏的东西（新的在前）：{ at 时间, el() 画这一条 }；还没点开看过的算未读 */
const NOTES = {
  at: d => {   // 别人的帖子、评论里 @ 了我的网名
    const me = [...E.myNames(), ...state.forum.ta?.names || []], hit = t => me.some(n => String(t).includes('@' + n)), got = [];
    for (const p of d.posts) {
      if (!mine(p.by) && !p.by.anon && hit(p.text)) got.push({ at: p.at, el: () => noteRow(p, p, p.by, 'forum.at.post', tx(p, 'as-fo-cmt__text'), p.pic ? snip(p, p) : null) });
      for (const f of p.floors || []) if (!mine(floorBy(p, f)) && hit(f.text)) got.push({ at: f.at, el: () => noteRow(p, f, floorBy(p, f), 'forum.at.cmt', [...tx(f, 'as-fo-cmt__text'), replyBtns(p, f)]) });
    }
    return got;
  },
  cmts: d => received(d).map(({ p, f, up }) => ({ at: f.at, el: () => noteRow(p, f, floorBy(p, f), up ? 'forum.cmt.reply' : 'forum.cmt.post',
    [...tx(f, 'as-fo-cmt__text'), up ? h('div.as-fo-cmt__quote', `@${E.floorWho(p, up)}：`, trEl(up, h('span'))) : null, replyBtns(p, f)]) })),
  likes: d => {   // 谁赞了我的帖子、我的评论；没留名字的路人合成一条「还有 N 人」
    const got = [];
    for (const p of d.posts) for (const o of [p, ...(p.floors || [])]) {
      if (!(o === p ? mine(p.by) : mine(floorBy(p, o))) || !o.likes) continue;
      const k = o === p ? 'forum.like.post' : 'forum.like.cmt', L = o.likers || [];
      L.forEach(x => got.push({ at: x.at, el: () => noteRow(p, x, x.by, k, [], snip(p, o)) }));
      if (o.likes > L.length) got.push({ at: o.at, el: () => h('div.as-fo-cmt.is-like', { onclick: () => openPost(p) }, h('span.as-fo-cmt__ava.as-fo-likeava', icon('thumb', 24, 1.8)),
        h('div.as-fo-cmt__main', h('div.as-fo-cmt__name', `${L.length ? '还有 ' : ''}${E.fmt(o.likes - L.length)} 人`), h('div.as-fo-cmt__sub', W(k), ' ', when(o.at))), snip(p, o)) });
    }
    return got;
  },
};
const seen = () => (state.forum.seen = state.forum.seen || {});
/** 红色数字：消息里每一行、底部「消息」标签上（只改这几个数字） */
function markBadges() {
  E.load().then(d => {
    let all = 0;
    for (const k of Object.keys(NOTES)) {
      const n = NOTES[k](d).filter(x => x.at > (seen()[k] || 0)).length; all += n;
      document.querySelectorAll(`.as-fo-nrow[data-k="${k}"] .as-fo-nrow__end`).forEach(e => e.replaceChildren(n ? badge(n) : icon('chevron', 16, 2)));
    }
    document.querySelectorAll('.as-fo-tab[data-tab="inbox"]').forEach(t => { t.querySelector('.as-badge')?.remove(); if (all) t.append(badge(all)); });
  });
}
function openNotes(k) {
  const pg = page({ app: 'forum', id: 'forum-' + k, title: word('forum.inbox.' + k), back: true, right: [trTog()] }), list = h('div.as-fo-cmts');
  E.load().then(d => {
    const r = NOTES[k](d).sort((a, b) => b.at - a.at);
    list.replaceChildren(...(r.length ? r.map(x => x.el()) : [empty('还没有消息')])); applyTexts();
    seen()[k] = Date.now(); commit('forum'); markBadges();
  });
  pg.body.append(list); nav.push(pg.el); applyTexts();
}
function dynRows(d) {
  const ps = d.posts.filter(p => !p.by.anon && following(keyOf(p.by))).sort((a, b) => b.at - a.at).slice(0, 60);
  return ps.length ? ps.map(p => {
    const g = E.groupOf(p.board);
    return h('div.as-fo-dyn', { onclick: () => openPost(p) }, h('span.as-fo-dyn__ava', { onclick: e => { e.stopPropagation(); openUser(p.by); } }, ava(p.by, 44, true)),
      h('div.as-fo-dyn__main', h('div.as-fo-dyn__who', h('b', E.who(p.by).name), ' ', g && !g.base ? word('forum.dyn.in').replace('{g}', g.name) : word('forum.dyn.post')),
        trEl(p, h('div.as-fo-dyn__text')), p.pic ? h('img.as-fo-dyn__pic', { src: p.pic, alt: '' }) : null, h('div.as-fo-dyn__time', when(p.at))));
  }) : [empty('还没有动态')];
}
function inboxPane() {
  const kinds = look().layout.inbox?.length ? look().layout.inbox : ['notice', 'dm'];
  const dyn = h('div.as-fo-dyns'), rows = (ic, k) => h('button.as-fo-nrow', { dataset: { k }, onclick: () => openNotes(k) }, h('span.as-fo-nrow__ic', icon(ic, 26, 1.8)), W('forum.inbox.' + k, 'span.as-fo-nrow__t'), h('span.as-fo-nrow__end', icon('chevron', 16, 2)));
  const dmBox = h('div.as-fo-dms'), dms = () => dmBox;
  const make = { activity: () => dyn, notice: () => h('div.as-fo-notice', rows('at', 'at'), rows('chatdots', 'cmts'), rows('thumb', 'likes'), kinds.includes('dm') ? null : dms()), dm: dms };
  const panes = kinds.map(k => make[k]());
  const sw = h('div.as-fo-switch', kinds.map((k, i) => h('button', { dataset: { k }, onclick: () => pick(i) }, W('forum.inbox.' + k))));
  function pick(i) { sw.querySelectorAll('button').forEach((b, j) => b.classList.toggle('is-on', j === i)); panes.forEach((x, j) => { x.hidden = j !== i; }); }
  pick(Math.max(0, kinds.indexOf('notice')));
  let sig = '';
  let dsig = null;
  const onShow = () => {
    markBadges(); E.load().then(d => { if (sigOf(d) === sig) return; sig = sigOf(d); dyn.replaceChildren(...dynRows(d)); applyTexts(); });   // 有新东西才重画
    E.dmList().then(ds => { const g = ds.map(x => keyOf(x.by) + x.list.length).join(); if (g === dsig) return; dsig = g; dmBox.replaceChildren(...(ds.length ? ds.map(dmRow) : [h('div.as-fo-nodm', '还没有私信')])); });
  };
  return { el: h('div.as-fo-inbox', ...panes), title: sw, onShow, right: [trTog(), navBtn('gear', '设置', openSettings)] };
}
/* ---------- 私信（照真微博） ---------- */
// 红点：查手机里是 TA 一句都没回过的；自己的论坛是对方最后说的那句我还没点开看
const dmRow = d => { const m = d.list.at(-1), dot = (E.isLent() ? !d.list.some(x => x.me) : !m.me && (d.seen || 0) < m.at) ? h('i.as-fo-dmrow__dot') : null;
  return h('button.as-fo-dmrow', { onclick: () => { if (dot && !E.isLent()) { dot.remove(); d.seen = m.at; E.save(); } openDm(d.by); } }, ava(d.by, 48, true), h('span.as-fo-dmrow__main', h('b', E.who(d.by).name), m.pic ? h('small', '[图片]') : trEl(m, h('small'))), h('small.as-fo-dmrow__at', when(m.at)), dot); };
/** 一个人的私信：TA 回过以前只能发 2 条文字；发出去不自动回，点「让 TA 回」才找 AI。营销号那个键是「投稿」：上次投完以后发的合成一篇，营销号回句「收到」就发出来 */
async function openDm(by) {
  const d = await E.dmOf(by), w = E.who(by), k = keyOf(by), bot = by.k === 'bot';
  const pg = page({ app: 'forum', id: 'forum-dm', title: w.name, back: true, right: [trTog()] });
  const bubble = m => h('div.as-fo-dm__msg' + (m.me ? '.is-me' : ''), m.me ? null : h('span', { onclick: () => openUser(by) }, ava(by, 36, true)),
    h('div.as-fo-dm__bub', m.pic ? h('img', { src: m.pic, alt: '' }) : trEl(m, h('span'))));
  const list = h('div.as-fo-dm__list', d.list.map(bubble));
  const add = () => { list.append(...d.list.slice(list.children.length).map(bubble)); pg.body.scrollTop = pg.body.scrollHeight; paint(); };
  const note = h('div.as-fo-dm__note', '在对方回复你之前，你只能发送 2 条文字消息。');
  const fbar = !following(k) && h('div.as-fo-dm__fol', h('button', { 'aria-label': '关闭', onclick: () => fbar.remove() }, icon('close', 18)), h('span', '关注 TA，方便以后常聊'),
    h('button.as-fo-dm__folbtn', { onclick: async () => { if (await doFollow(k, w.name)) fbar.remove(); } }, '+ 关注'));
  const t = h('textarea.as-fo-dm__in', { rows: 1, oninput: () => paint() });
  const tr = liveTr(t);
  const send = async m => { await E.dmSend(d, m); t.value = ''; tr.run(); add(); };
  const plus = h('button.as-fo-dm__tool', { 'aria-label': '发图片', onclick: async () => { const f = await pickFile('image/*'); if (f) send({ pic: await fileToDataURL(f, 1080) }); } }, icon('image', 24));
  const sendB = h('button.as-fo-dm__send', { onclick: async () => { if (!t.value.trim()) return; const [text, z] = await myOut(t.value.trim()); send({ text, tr: z }); } }, '发送');
  const ask = bot ? h('button.as-fo-dm__send', { onclick: () => E.dmSubmit(d).then(p => { add(); landed([p]); toast('投稿发出来了'); }, e => toast(e.message)) }, '投稿')
    // 查手机里不让 AI 回私信：这里的「我」是 TA，回私信的提示词是照你写的
    : E.isLent() ? h('span') : jobBtn('dm:' + k, () => ['让 TA 回'], () => go('dm:' + k, `等 ${w.name} 回…`, s => E.dmReply(d, s)).then(n => {
      if (n == null) return; document.querySelectorAll(`[data-dm="${CSS.escape(k)}"]`).forEach(el => el._add()); toast(n ? 'TA 回你了' : 'TA 没回你');
    }), 'button.as-fo-dm__send');
  function paint() {
    const open = E.dmOpen(d), left = open ? 1 : 2 - d.list.filter(m => m.me).length, typed = !!t.value.trim();
    note.hidden = open; t.disabled = left <= 0; t.placeholder = left <= 0 ? '等 TA 回了才能再发' : ''; plus.hidden = !open;
    const mine = !!d.list.at(-1)?.me || bot; sendB.hidden = !typed && mine; ask.hidden = typed || !mine;   // 对方刚说完、轮到我：只有发送；我说完了才出现「让 TA 回」
  }
  pg.el.dataset.dm = k; pg.el._add = add; pg.el.classList.add('as-fo-dm');
  pg.body.append(fbar || '', E.isLent() ? '' : note, list);
  if (!E.isLent()) pg.el.append(h('div.as-fo-dm__tr', tr.box), h('div.as-fo-dm__bar', plus, t, sendB, ask));   // TA 的手机里只能看
  paint(); nav.push(pg.el); applyTexts(); pg.body.scrollTop = pg.body.scrollHeight;
}
/** 我：就是我自己的主页（照真微博），右上搜索、设置；我的号、营销号、熟人在设置里 */
function mePane(p) {
  const box = h('div.as-fo-me');
  // 换了号：「我」整个换成那个号的主页（先画好再一次换上）
  const build = () => {
    const v = userView({ k: 'me', id: E.curAcc().id }, p.el);
    R.mePaint = v.paint; R.meRefresh = v.refresh; R.meEdit = v.edit; hooks.worn = k => { if (k === 'me:' + E.F().cur) v.paint(); };
    box.replaceChildren(...v.els); applyTexts();
  };
  build(); R.meSwitch = build;
  // 编辑主页：不换页，就在这一页上点哪改哪；顶上一条毛玻璃的条（导入 · 导出 · 完成），一直停在上面
  const ib = (ic, label, onclick) => h('button', { 'aria-label': label, title: label, onclick }, icon(ic, 22, 1.8));
  const bar = h('div.as-fo-editbar', { hidden: true }, h('span', ib('download', '导入', importMe), ib('upload', '导出', exportMe), ib('bookmark', '存成套装', () => saveSet('me:' + E.F().cur))), h('b', '编辑主页'), h('span', h('button.is-done', { onclick: () => edit(false) }, '完成')));
  const edit = on => { bar.hidden = !on; R.meEdit(on); if (!on) toast('已保存'); };
  p.el.querySelector('.as-navbar').append(bar);   // 盖在原来的顶栏上，高度、位置都跟顶栏一样
  return { el: box, title: E.who({ k: 'me', id: E.curAcc().id }).name, onShow: () => {}, right: [navBtn('search', '搜索', () => openSearch('')), navBtn('edit', '编辑主页', () => edit(true)), trTog(),
    // TA 的手机里：没有设置（那是你论坛的设置），换成切大号 / 小号
    E.isLent() ? (E.F().accounts.length > 1 ? navBtn('users', '换号', async () => { const v = await actionSheet('换号', E.F().accounts.map(a => ({ value: a.id, label: E.accName(a), active: a.id === E.F().cur }))); if (v && v !== E.F().cur) { E.F().cur = v; R.meSwitch(); } }) : '') : navBtn('gear', '设置', openSettings)] };
}
/** 发现 / 小组页：样子放哪些积木；发现页第一块是搜索框时放到顶栏 */
function blocksPane(kind, title) {
  const bl = look().layout[kind] || [], top = kind === 'discover' && bl[0] === 'search';
  const right = [trTog(), ...(kind === 'discover' && !E.isLent() ? [jobBtn('feed:global', () => [icon('repeat', 20, 1.9)], () => feedTo('global'))] : [])];
  return { el: h('div.as-fo-blocks', (top ? bl.slice(1) : bl).map(b => BLOCK[b]())), title: top ? BLOCK.search() : title, right };
}
export function open() {
  applyLook();
  // 样子都是照 393 宽的真手机量的：手机窄就整体缩一点，宽就放一点，看着和真 App 一样大（打开时算一次）
  phone().style.setProperty('--fo-zoom', (phone().clientWidth / 393).toFixed(3));
  const p = page({ app: 'forum', id: 'forum-home', title: '论坛', large: true, back: true, cls: 'as-fo-root' });
  const titleEl = p.nav.querySelector('.as-navbar__title'), right = p.nav.querySelector('.as-navbar__right'), left = h('span.as-fo-navleft');
  titleEl.before(left);
  const tabs = look().layout.tabs, panes = [];
  const make = { home: () => homePane(look().layout.home, true), feed: t => homePane([{ feed: t.feed, text: t.text }]), discover: () => blocksPane('discover', '发现'),
    groups: () => blocksPane('groups', word('forum.boards')), inbox: inboxPane, me: () => mePane(p) };
  const bar = h('nav.as-fo-tabbar', { role: 'tablist' }, tabs.map((t, i) => h('button.as-fo-tab', { role: 'tab', dataset: { tab: t.page, i }, onclick: () => show(i) },
    /^img:/.test(t.icon) ? h('i.as-fo-tab__img', { style: { backgroundImage: `var(--fo-img-${t.icon.slice(4)})` } }) : icon(t.icon || 'grid', 24, 1.7), h('span', t.text))));
  let cur = -1;
  function show(i) {
    if (i === cur) return;
    cur = i;
    bar.querySelectorAll('button').forEach((b, j) => b.classList.toggle('is-on', j === i));
    if (!panes[i]) { panes[i] = make[tabs[i].page](tabs[i]); panes[i].el.classList.add('as-fo-pane'); p.body.append(panes[i].el); panes[i].first?.(); }
    panes.forEach((x, j) => { if (x) x.el.hidden = j !== i; });
    const x = panes[i];
    if (x.feed) R.feed = x.feed();
    x.onShow?.();
    titleEl.replaceChildren(x.title || '');
    left.replaceChildren(...(x.left || []));
    right.replaceChildren(...(x.right || []));
    p.el.dataset.tab = tabs[i].page; p.body.scrollTop = 0; applyTexts();
  }
  p.el.append(E.isLent() ? '' : h('button.as-fo-fab', { 'aria-label': word('forum.post.new'), onclick: () => compose(R.feed) }, icon('edit', 22, 2)), bar);
  p.body.addEventListener('scroll', () => p.el.classList.toggle('is-up', p.body.scrollTop > 200), { passive: true });   // 「我」：背景图翻上去了，顶栏变白
  R = { el: p.el, feed: 'global' };
  show(0); markBadges();
  loadSets().then(() => paintBar(bar, dressOf('me:' + E.F().cur)));
  return p.el;
}

/* ---------- 帖子 ---------- */
const views = new Map();   // 帖子 id → 开着的帖子页（出完评论填进去）
/* 微博的评论区：回复缩在它那条评论下面（先露两条，多了点「共 N 条回复」展开）；有粉丝牌、首评、博主、IP 属地 */
const nest = () => !!look().layout.nest, top = f => !f.to || f.to === 'op';
const rootOf = (p, f) => { let x = f; for (let n = 0; n < 50 && !top(x); n++) { const up = p.floors.find(y => y.id === x.to); if (!up) break; x = up; } return x; };
// 粉丝牌：这个人是博主的铁粉 / 金粉 / 钻粉（同一对人每次一样，四成左右有）
const fanOf = (p, by) => { const s = [...keyOf(by) + keyOf(p.by)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return s % 10 < 4 ? [['iron', '铁粉'], ['gold', '金粉'], ['dia', '钻粉']][(s >>> 4) % 3].concat((s >>> 7) % 9 + 1) : null; };
// later：画好以后才加的（自己回的、「再来一些」）——那条评论的回复全部展开，新加的看得到
function putFloor(box, p, f, i, later) {
  box.querySelector(':scope > .as-fo-nocmt')?.remove();
  const el = floorEl(p, f, i), r = nest() && rootOf(p, f), subs = r && r !== f && box.querySelector(`.as-fo-floor[data-id="${r.id}"] .as-fo-floor__subs`);
  if (!subs) return box.append(el);
  subs.append(el);
  const n = subs.querySelectorAll(':scope > .as-fo-floor').length, more = subs.querySelector(':scope > .as-fo-floor__more') || subs.appendChild(h('button.as-fo-floor__more', { onclick: e => { e.stopPropagation(); subs.classList.add('is-open'); } }));
  more.textContent = `共${n}条回复 ›`; subs.append(more); if (later) subs.classList.add('is-open');
}
function floorEl(p, f, i) {
  const w = f.by.op ? E.who(p.by) : E.who(f.by), up = f.to && f.to !== 'op' && p.floors.find(x => x.id === f.to);
  const to = f.to === 'op' ? (nest() ? '' : word('forum.op')) : up && !(nest() && top(up)) ? (up.by.op ? word('forum.op') : E.floorWho(p, up)) : '', fn = nest() ? (p.floors || []).filter(top).indexOf(f) + 1 : i + 1, no = fn > 0 && word('forum.floor'), fan = nest() && !f.by.op && !f.by.anon && fanOf(p, f.by);
  const az = nest() ? (top(f) ? 40 : 26) : 32, bz = Math.max(9, Math.round(az * .32));   // 头像上的 V 跟着头像一起缩：楼中楼的小头像配小 V
  return h('div.as-fo-floor' + (up ? '.is-sub' : '') + (f.by.op ? '.is-op' : '') + (f.by.k === 'me' ? '.is-me' : ''), { dataset: { id: f.id } },
    h('span.as-fo-floor__ava', { onclick: e => { e.stopPropagation(); const u = f.by.op ? p.by : f.by; if (!u.anon) openUser(u); } }, ava(f.by.op ? p.by : f.by, az, true), w.v ? h('i.as-fo-post__badge.is-' + w.v, { style: { width: bz + 'px', height: bz + 'px', right: -Math.round(az / 10) + 'px' } }) : null),
    h('div.as-fo-floor__main',
      h('div.as-fo-floor__who', trEl({ text: w.name, tr: w.zh }, h('span.as-fo-floor__name' + (w.vip ? '.is-vip' : ''))), vipEl(w, true), w.v ? vMark() : null, fan ? h('span.as-fo-fan.is-' + fan[0], fan[1] + fan[2]) : null, f.by.op ? W('forum.op', 'span.as-fo-floor__op') : null, to ? h('span.as-fo-floor__to', '回复 ' + to) : null,
        nest() && f === (p.floors || []).find(top) ? h('span.as-fo-floor__first', '首评') : null),
      up ? h('div.as-fo-floor__quote', h('b', E.floorWho(p, up) + '：'), trEl(up, h('span'))) : null,
      ...tx(f, 'as-fo-floor__text'),
      h('div.as-fo-floor__meta', no ? h('span.as-fo-floor__no', no.replace('{n}', fn)) : null, h('span.as-fo-floor__time', when(f.at)), nest() && (f.ip || w.ip) ? h('span.as-fo-floor__ip', f.ip || w.ip) : null, h('span.as-fo-floor__re', icon('chatdots', 17, 1.7)), likeBtn(f)),
      nest() && top(f) ? h('div.as-fo-floor__subs') : null));
}
const runThread = (p, opts) => jobs['thread:' + p.id] ? null : go('thread:' + p.id, '正在出评论…', s => E.thread(p, s, opts)).then(add => {
  if (!add) return;
  const v = views.get(p.id); if (v && v.el.isConnected) v.add(add);
  document.querySelectorAll(`[data-id="${p.id}"] .as-fo-post__count, [data-id="${p.id}"] .is-comment .as-fo-act__n, [data-post="${p.id}"] .is-comment .as-fo-act__n`).forEach(n => { n.textContent = E.fmt(p.cmts); n.closest('.as-fo-act')?.setAttribute('data-n', p.cmts); });
  toast(add.length ? `新增 ${add.length} 条${word('forum.act.comment')}` : '多了几条转发');
});
/** 回帖：点底下那条、或者点某一层弹出来；to = 回哪一楼（'' 回帖子） */
function replySheet(p, to, floors) {
  if (E.isLent()) return;   // TA 的手机里只能看
  writePage({ half: true, head: word('forum.act.comment'), ph: to ? '回复 ' + E.floorWho(p, p.floors.find(x => x.id === to)) : word('forum.reply.ph'), done: async ({ text, tr }) => {
    const f = await E.reply(p, text, to, tr);
    putFloor(floors, p, f, p.floors.length - 1, true);
    // 不自动出：点评论键时，楼里我还没人回的那几层会让被我回的人来回（看 ask）
  } });
}
function openPost(p) {
  const pg = page({ app: 'forum', id: 'forum-post', title: (hasGroups() && E.groupName(p.board)) || word('forum.post.page'), back: true, right: [trTog(), !E.isReal(p.id) && jobBtn('thread:' + p.id, () => [icon('sparkles', 22, 1.7)], () => ask())] });   // 出评论只在右上角这一个键；TA 手机里你论坛的帖不出（那边才是真的）
  pg.el.dataset.post = p.id;
  const floors = h('div.as-fo-floors');
  (p.floors || []).forEach((f, i) => putFloor(floors, p, f, i));
  // 还没有评论：放个沙发，点了就写
  if (!(p.floors || []).length) floors.append(h('div.as-fo-nocmt', h('span', '🛋️'), h('div', '还没有人评论，快来抢沙发'), !E.isLent() && h('button.as-btn.as-btn--primary', { onclick: () => replySheet(p, null, floors) }, '我来抢首评')));
  // 出评论只在点了才出（右上角那个键）：自己发的帖、投的稿也一样
  // 楼里我说过、还没人接的那几层：直接从楼层里找，不另外记
  const ask = () => {
    if (p.vis === 'self') { toast('仅自己可见，别人看不到'); return; }
    const fl = p.floors || [], wait = fl.map((f, i) => [f, i]).filter(([f, i]) => mine(floorBy(p, f)) && !fl.slice(i + 1).some(x => !mine(floorBy(p, x)) && (x.to === f.id || !f.to)));   // 我说的那层后面还没有别人回它（没指名回谁的，后面有人说话就算接了）
    const q = wait.map(([f, i]) => { const up = f.to && f.to !== 'op' && fl.find(x => x.id === f.to); return `${E.meName()}（${E.who(f.by).name}）在 ${i + 1} 楼${up ? '回复了' + E.floorWho(p, up) : '说'}：「${f.text}」。${up ? '被回复的人要回 TA。' : ''}${atNote(f.text)}`; }).join('\n');
    return runThread(p, q ? { focus: q + '\n别人想回就回。', count: '3～6' } : fl.length ? {} : { count: '10～15', focus: [p.sub ? `这条是 ${E.meName()} 匿名投的稿，营销号替 TA 发出来；网友不知道是谁投的。` : '', atNote(p.text)].filter(Boolean).join('') });
  };
  // 转发 / 评论两栏点着换：转发里是生成的转发和我转发的那几条
  const rps = h('div.as-fo-floors.as-fo-rps', { hidden: true }), sort = h('div.as-fo-sort', W('forum.all.reply', 'span.as-fo-sort__all'), onlyOp());
  const showRp = on => { rps.hidden = !on; floors.hidden = sort.hidden = on; pg.body.querySelectorAll('.as-fo-stat__item').forEach((b, i) => b.classList.toggle('is-on', i === (on ? 0 : 1)));
    // 我转发的那几条直接用原来那条帖（点赞改的是它本身）
    if (on) { const all = [...E.repostsOf(p.id), ...p.rps || []]; rps.replaceChildren(...all.length ? all.map((f, i) => floorEl(p, f, i)) : [empty('还没有人转发')]); } };
  const stat = (k, n, on, go2) => h('button.as-fo-stat__item' + (on ? '.is-on' : ''), go2 ? { onclick: go2 } : {}, W(k), h('span', E.fmt(n)));
  function onlyOp() { const b = h('button.as-fo-sort__op', { onclick: () => { floors.classList.toggle('is-op-only'); b.classList.toggle('is-on'); } }, W('forum.only.op')); return b; }
  floors.addEventListener('click', e => { const el = e.target.closest('.as-fo-floor'); if (!el || e.target.closest('button, .as-fo-floor__ava')) return; replySheet(p, el.dataset.id, floors); });
  pg.body.append(card(p, true), h('div.as-fo-stat', stat('forum.act.repost', p.reposts, false, () => showRp(true)), stat('forum.act.comment', p.cmts, true, () => showRp(false)), stat('forum.act.like', p.likes)),
    sort, floors, rps);
  if (!E.isLent()) pg.el.append(h('div.as-fo-dock', accChip(), h('button.as-fo-dock__pill', { onclick: () => replySheet(p, '', floors) }, W('forum.reply.ph')),
    act('repost', p.reposts, () => repost(p)), act('comment', p.cmts, () => replySheet(p, '', floors)), likeBtn(p)));
  views.set(p.id, { el: pg.el, add: list => { const n = p.floors.length - list.length; list.forEach((f, i) => putFloor(floors, p, f, n + i, true)); } });
  nav.push(pg.el); applyTexts();
}

/* ---------- 主页：右上角「…」装扮（穿套装、单独换一样）；穿了套装主页换成装扮的样子（.is-dressed） ---------- */
// 背景图看得见的那块的下沿是什么颜色（调浅一点）：图下面那层渐变就用它，像真微博那样接上
const tints = new Map();
// 底栏按钮的字：没自己挑颜色就跟着底栏图的颜色走（取平均色，调成看得清的深浅）
const inks = new Map();
const inkOf = u => inks.get(u) || inks.set(u, loadImg(u).then(i => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1; g.drawImage(i, 0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn;
  const hue = !d ? 0 : mx === r ? (gg - b) / d % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
  return d < 8 ? '#555' : `hsl(${Math.round(hue * 60 + 360) % 360}, 65%, 58%)`;
}).catch(() => '')).get(u);
const tintOf = u => tints.get(u) || tints.set(u, new Promise(ok => {
  const i = new Image();
  i.onload = () => {
    const vh = Math.min(i.height, i.width / 1.83), y1 = (i.height + vh) / 2, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 1; g.drawImage(i, 0, y1 - vh * .2, i.width, vh * .2, 0, 0, 1, 1);
    const [r, gg, b] = g.getImageData(0, 0, 1, 1).data, k = v => Math.round(v + (255 - v) * .45);
    ok(`rgb(${k(r)}, ${k(gg)}, ${k(b)})`);
  };
  i.onerror = () => ok(''); i.src = u;
})).get(u);
const same = (a, b) => !a.anon && a.k === b.k && (a.id ? a.id === b.id : a.name === b.name);
function openUser(by) {
  // 右上「···」：编辑资料（别人的也能改，改的只是论坛里看到的样子）、装扮
  const pg = page({ app: 'forum', id: 'forum-user', title: E.who(by).name, back: true, right: [trTog(), navBtn('more', '更多', async () => {
    const x = await actionSheet(E.who(by).name, [{ value: 'edit', label: '编辑资料', icon: 'edit' }, { value: 'dress', label: '装扮', icon: 'palette' }]);
    if (x === 'dress') v.decorate();
    if (x === 'edit') editUser(by, v);
  })] });
  const v = userView(by, pg.el);
  if (v.more) pg.nav.querySelector('.as-navbar__right').lastChild.before(v.more);   // 右上角的刷新：看看 TA 还发了什么
  pg.body.append(...v.els); pg.el.append(v.ubar);
  pg.body.addEventListener('scroll', () => pg.el.classList.toggle('is-up', pg.body.scrollTop > 200), { passive: true });   // 背景图翻上去了：顶栏变白、显示名字
  nav.push(pg.el); applyTexts();
}
/** 主页底栏「推荐」：论坛里出现过的别的人，横着一排，可以直接关注；不找 AI */
async function recommend(by) {
  const k0 = keyOf(by), seen = new Set([k0]), out = [];
  const add = b => { const k = keyOf(b); if (seen.has(k) || b.anon || b.k === 'me') return; seen.add(k); out.push(b); };
  E.F().bots.forEach(x => add({ k: 'bot', id: x.id })); E.onForum().forEach(c => add({ k: 'c', id: c.id }));
  (await E.load()).posts.forEach(p => add(p.by));
  const pick = out.sort((a, b) => hash(k0 + keyOf(a)) - hash(k0 + keyOf(b))).slice(0, 8);
  if (!pick.length) { toast('还没有别人'); return; }
  const s = sheet({ title: `关注 ${E.who(by).name} 的人也关注了`, content: h('div.as-fo-recs', pick.map(x => h('div.as-fo-rec', { onclick: () => { s.close(); openUser(x); } },
    ava(x, 56, true), h('b.as-fo-rec__name', E.who(x).name), followBtn(x)))) });
  applyTexts();
}
/** 一个人的主页：host 是放它的那一页（穿了套装加 .is-dressed、大图铺在上面） */
const ph = t => h('i.as-fo-ph', '+ ' + t);   // 编辑主页时空着的地方：淡淡的「+ 认证」，点了能填；不在编辑时空着的就不占地方
const solids = new Map();
/** 底栏穿上装扮：背景（图 / 纯色 / 渐变，透明度亮度）、按钮小图、字的颜色。我的穿在论坛最下面那条导航上（一打开论坛就穿上），别人的穿在 TA 主页底下那条 */
function paintBar(u0, dr) {
  const fx = (dr.barfx || '1,1').split(',');
  if (!u0.querySelector(':scope > .as-fo-barbg')) u0.prepend(h('i.as-fo-barbg'));
  u0.style.setProperty('--fo-barimg', [dr.bar && `url("${dr.bar}")`, fillCss(dr.barfill)].filter(Boolean).join()); u0.classList.toggle('has-img', !!(dr.bar || dr.barfill));
  u0.classList.toggle('has-fill', !dr.bar && !!dr.barfill?.includes(','));   // 只有渐变才往上淡开，纯色就是纯色
  u0.style.setProperty('--fo-barop', fx[0]); u0.style.setProperty('--fo-barbr', fx[1]);
  u0.querySelectorAll('.as-fo-ubar__item, .as-fo-tab').forEach((x, i) => { const u = dr[BTNS[i]]; if (!x.querySelector('.as-fo-btnpic')) x.firstChild.after(h('i.as-fo-btnpic')); x.classList.toggle('has-pic', !!u); x.style.setProperty('--fo-btnimg', u ? `url("${u}")` : ''); const z = dr[BTNS[i] + 'size']; x.style.setProperty('--fo-btnz', z ? z + 'px' : ''); });   // 每个按钮能单独调大小，没单独调的跟着整条的
  u0.style.setProperty('--fo-btnz', dr.btnsize ? dr.btnsize + 'px' : '');
  (dr.btncolor ? Promise.resolve(dr.btncolor) : dr.bar ? inkOf(dr.bar) : Promise.resolve('')).then(c => { u0.classList.toggle('has-ink', !!c); u0.style.setProperty('--fo-btnink', c); });
}
/** 标签：小图大小、位置（上下左右挪），下面那条线的样子和颜色（装扮里没写就用默认：和字差不多大、橙色短横线） */
const tabStyle = (el, dr) => { el.style.setProperty('--fo-tabz', (dr.tabsize || 20) + 'px'); el.style.setProperty('--fo-tabat', `${dr.tabx || 0}px ${dr.taby || 0}px`); el.style.setProperty('--fo-markc', dr.tabmarkcolor || ''); el.dataset.mark = dr.tabmark || 'bar'; };
const solid = u => u ? solids.get(u) ?? solids.set(u, loadImg(u).then(im => { const c = document.createElement('canvas'), w = c.width = Math.min(200, im.naturalWidth), H = c.height = Math.max(1, Math.round(im.naturalHeight * w / im.naturalWidth)), x = c.getContext('2d'); x.drawImage(im, 0, 0, w, H);
  const a = x.getImageData(0, 0, w, H).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 128) n++; return n > a.length / 4 * .04; }).catch(() => true)).get(u) : Promise.resolve(false);
function userView(by, host) {
  const w = E.who(by), key = keyOf(by), b = by.k === 'bot' && E.botOf(by.id), mine = by.k === 'me';
  const decorate = () => dressMenu(key, paint);
  // 点背景图：整张大图铺满看
  const track = h('div.as-fo-user__coverimg', { hidden: true }), at = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const cover = h('div.as-fo-user__cover', { onclick: () => { const u = track.children[at()]?.src; if (u) { const v = h('div.as-fo-viewer', { onclick: () => v.remove() }, h('img', { src: u, alt: '' })); host.append(v); } } }, track);
  // 背景好几张：左右滑，也每 4 秒自己往下一张；页面关掉就停
  const spin = setInterval(() => { if (!track.isConnected) return clearInterval(spin); const n = track.children.length; if (n > 1 && track.offsetParent && !track.matches(':active')) track.scrollTo({ left: (at() + 1) % n * track.clientWidth, behavior: 'smooth' }); }, 4000);
  const avaBox = h('span.as-fo-user__ava'), sticker = h('img.as-fo-user__tabimg', { alt: '' });
  // 微博 / 相册：点哪个，标签小图就跳到哪个；相册只是把没配图的帖子藏起来，不重画
  const tabOf = (txt, pics, box) => h('span', { onclick: e => { const t = e.currentTarget; if (t.classList.contains('is-on')) return;
    tabs.querySelector('.is-on')?.classList.remove('is-on'); t.classList.add('is-on'); t.prepend(sticker); sticker.classList.remove('is-hop'); void sticker.offsetWidth; sticker.classList.add('is-hop');
    list.classList.toggle('is-pics', pics); [list, ...more2.map(x => x[1])].forEach(x => { x.hidden = x !== (box || list); }); } }, txt);
  const tab = tabOf(W('forum.user.tab'), false); tab.classList.add('is-on'); tab.prepend(sticker);
  // 主页的数照真微博多留一位小数（32.3万、1.04亿）
  const n = (v, k) => h('span.as-fo-user__num', h('b', v >= 1e8 ? +(v / 1e8).toFixed(2) + '亿' : v >= 1e4 ? +(v / 1e4).toFixed(1) + '万' : String(v)), W(k));
  // 橙色小字（真微博数字下面那一两条）：我自己写的；别人的随手编一两条，同一个人每次一样
  const tagsOf = () => {
    const r = i => (seed >>> i) % 9 + 1;
    const all = [`昨日发博${r(2)}，阅读数${['1万+', '5万+', '10万+', '100万+'][seed % 4]}，互动数${r(3) * 137 + seed % 97}`, `视频累计播放量${r(4)}.${r(5)}万`, b ? `${b.topic}领域 互动数飙升` : `粉丝数创新高`];
    const o = O(), t = acc || 'tag1' in o ? [o.tag1, o.tag2].filter(Boolean) : [...new Set([all[seed % 3], all[(seed >>> 4) % 3]])];
    return t.length ? h('div.as-fo-user__tags', t.slice(0, 2).map(x => h('span', x))) : editing ? h('div.as-fo-user__tags', h('span', ph('橙色小字'))) : null;
  };
  const as = mine && (E.accOf(by.id) || {}).as;   // 查手机里用 TA 的身份看：粉丝数照你平时看 TA 主页的那个算
  const seed = hash(as || key), fans = b ? b.fans : mine && !as ? 0 : w.v ? 2e4 + seed % 5e5 : 50 + seed % 5000;   // 有 V 的粉丝多
  const list = h('div.as-fo-list.is-user');
  const more = mine || E.isYours(by) || E.isLent() ? null : jobBtn('more:' + key, () => [icon('repeat', 20, 1.9)], () => go('more:' + key, '正在刷新…', s => E.feed(b ? 'global' : 'local', {
    count: 3, only: by.k === 'bot' ? ['b:' + by.id] : by.k === 'c' ? ['c:' + by.id] : [], pick: `只由「${w.name}」发，${by.k !== 'n' ? '' : E.F().npc?.[by.name]?.who ? `TA 是剧情里的 ${E.F().npc[by.name].who}，` : '这是一个普通网友，'}${w.bio ? `TA 的简介是「${w.bio}」，` : ''}写 TA 最近会发的` }, s)).then(got => { if (got) { landed(got); toast('刷到了'); } }),
  );
  if (more) more.setAttribute('aria-label', '看看 TA 还发了什么');
  const bi = (ic, label, onclick) => h('button.as-fo-ubar__item', { onclick }, icon(ic, 20, 1.8), label);
  const fol = !mine && bi('user', h('span'), () => doFollow(key, w.name));
  if (fol) { fol.dataset.key = key; paintFol(fol); }
  const ubar = h('div.as-fo-ubar', mine ? bi('palette', h('span', '装扮'), decorate)
    : [b ? bi('edit', h('span', '投稿'), () => openDm(by)) : bi('chat', W('forum.dm'), () => openDm(by)), bi('users', h('span', '推荐'), () => recommend(by)), fol]);
  // 我的装扮里的底栏（背景、四个按钮小图、字的颜色）穿在论坛最下面那条导航上（首页 · 发现 · 消息 · 我）；别人的穿在 TA 主页底下那条（留言 · 推荐 · 关注）
  const tb = mine ? host.querySelector(':scope > .as-fo-tabbar') : null;
  // 只改图和几个开关，不重画整页
  function paint() {
    const dr = dressOf(key), img = (el, u) => { el.hidden = !u; if (u) el.src = u; };
    const cs = covers(dr);
    host.classList.toggle('is-dressed', dressed(key) || !!cs.length);   // 自己单独换了背景图（没穿套装）也照装扮过的样子排，渐变开关才有用
    cover.classList.toggle('has-img', !!cs.length); track.hidden = !cs.length;
    if (cs.join() !== [...track.children].map(i => i.src).join()) track.replaceChildren(...cs.map(u => h('img', { src: u, alt: '' })));
    host.classList.toggle('no-fade', !fade(key));
    const fx = k => (dr[k + 'fx'] || '1,1').split(',');
    [...track.children].forEach((im, i) => { const [o, b] = fx(COVERS.filter(c => dr[c])[i]); im.style.opacity = o; im.style.filter = +b !== 1 ? `brightness(${b})` : ''; });
    // 渐变往下过渡的颜色：自己挑过就用挑的，不然取背景图下沿的颜色调浅（最自然）
    if (dr.fadecolor) host.style.setProperty('--fo-tint', dr.fadecolor); else if (dr.cover) tintOf(dr.cover).then(t => host.style.setProperty('--fo-tint', t)); else host.style.removeProperty('--fo-tint');
    const wv = E.who(by).v; avaBox.replaceChildren(ava(by, 80, true), wv ? h('i.as-fo-post__badge.is-' + wv) : null);
    // 标签小图：图里几乎是空的（截图拆出来只剩几粒点）就当没有
    solid(dr.tab).then(ok => { img(sticker, ok && dr.tab); tabs.classList.toggle('has-sticker', !!ok); });
    tabStyle(tabs, dr);
    // 置顶：图标、背景、字的颜色，没换就用默认（皇冠、橙色渐变、橙字）
    for (const [k, v] of [['pinicon', dr.pinicon && `url("${dr.pinicon}")`], ['pinbg', [dr.pinbg && `url("${dr.pinbg}")`, fillCss(dr.pinbgfill)].filter(Boolean).join()], ['pinink', dr.pincolor], ['pinop', fx('pinbg')[0]], ['pinbr', fx('pinbg')[1]]]) list.style.setProperty('--fo-' + k, v || '');
    list.classList.toggle('has-pinbg', !!(dr.pinbg || dr.pinbgfill));
    [ubar, tb].forEach(u0 => u0 && paintBar(u0, dr));
  }
  // 查手机里看 TA 自己的主页：以前生成过草稿的多一栏草稿箱（现在不生成了）
  const ta = mine && state.forum.ta, more2 = ta && ta.drafts.length ? [['草稿箱', ta.drafts]].map(([t, ps]) => [t, h('div.as-fo-list.is-user', { hidden: true },
    ps.length ? ps.map(p => t === '草稿箱' ? h('article.as-fo-post.as-fo-draft', p.title ? h('div.as-fo-post__title', p.title) : null, ...tx(p, 'as-fo-post__text')) : card(p)) : empty('还没有'))]) : [];
  const tabs = h('div.as-fo-user__tabs', tab, tabOf('相册', true), ...more2.map(([t, el]) => tabOf(t, false, el))), acc = mine && E.accOf(by.id), O = () => acc || E.over(by);   // 我的号的资料 / 我给别人改过的资料
  // 上面这块（头像、名字、V、认证、简介、橙色小字、数字）：改了资料只把这一块换掉
  let editing = false;
  // 改过（哪怕改成空的）就照改的来，空就是没有；我的号没填就是没有
  // 以前程序随手挑的「某某博主」被「编辑资料」一起存了下来的：当没填（和那时挑的一字不差才算）
  const old = () => !b && (!acc || acc.as) && O().cert === ['生活', '美食', '情感', '摄影', '旅行', '游戏', '穿搭', '读书'][seed % 8] + '博主';
  const certOf = () => 'cert' in O() && !old() ? O().cert : acc ? '' : (b ? b.topic.replace(/博主$/, '') + '博主' : E.who(by).cert || '');   // 认证：营销号照它的主题；别人的是 AI 照这个人写的，没写就不显示
  const mainOf = () => { const w = E.who(by), o = O(); return h('div.as-fo-user__main', avaBox, h('div.as-fo-user__name', { style: { fontSize: nameSize(w.name) } }, trEl({ text: w.name, tr: w.zh }, h('span')), vipEl(w), w.v ? vMark() : null),
    certOf() || editing ? h('div.as-fo-user__cert', icon('shield', 16, 1.7), certOf() || ph('认证')) : null,
    w.ip || editing ? h('div.as-fo-user__cert.is-ip', w.ip ? 'IP属地：' + w.ip : ph('IP 属地')) : null,
    h('div.as-fo-user__bio', (o.bio ?? (b ? botBio(b) : w.bio || '')) || (editing ? ph('简介') : '')), tagsOf(),
    h('div.as-fo-user__nums', n(o.fans ?? fans, 'forum.fans'), n(o.follows ?? (mine ? (state.forum.follows || []).length : 20 + seed % 400), 'forum.follows'), n(o.likes ?? (b ? b.fans * 7 : 100 + seed % 90000), 'forum.likes'))); };
  let main = mainOf();
  const refresh = () => { const m = mainOf(); main.replaceWith(m); main = m; paint(); applyTexts(); };
  // 编辑模式（只有我自己的主页）：点头像、名字、简介、数字、小字、认证、IP、背景、标签，哪里点哪里改，改完马上存
  const changed = () => { accSaved(); };
  const ask = async (title, k) => { const x = await dialog({ title, input: { value: acc[k] || '' } }); if (x == null) return; acc[k] = x.trim().slice(0, 60); changed(); };
  const onEdit = async e => {
    if (!editing) return; e.stopPropagation(); e.preventDefault();
    const t = e.target, is = s => t.closest(s);
    if (is('.as-fo-user__ava')) {
      const x = await actionSheet('头像', [{ value: 'ava', label: '换头像', icon: 'image' }, { value: 'frame', label: '换头像框', icon: 'user' }]);
      if (x === 'ava') { const u = await pickImage('头像', { ratio: 1, size: 320, has: !!acc.avatar }); if (u != null) { acc.avatar = u; changed(); } }
      if (x === 'frame') { const f = await pickDeco('frames', acc.frame ?? state.me?.frame, { src: E.who(by).avatar, name: E.who(by).name }); if (f != null) { acc.frame = f === 'none' ? '' : f; changed(); } }
    } else if (is('.as-fo-user__name')) {
      const d = { v: acc.v || '', vip: acc.vip || '' }, nm = input({ value: E.who(by).name, placeholder: '网名' });
      editSheet('名字', [field('网名', nm), field('加 V', segmented([['', '不加'], ['y', '黄 V'], ['b', '蓝 V'], ['r', '橙 V']], d.v, x => { d.v = x; })), field('会员', segmented(VIPS, d.vip, x => { d.vip = x; }))],
        () => { acc.name = nm.value.trim().slice(0, 20); Object.assign(acc, d); changed(); });
    } else if (is('.as-fo-user__bio')) ask('简介', 'bio');
    else if (is('.is-ip')) { const x = await askFrom('IP 属地', acc.ip, true); if (x != null) { acc.ip = x; changed(); } }
    else if (is('.as-fo-user__cert')) ask('认证', 'cert');
    else if (is('.as-fo-user__nums')) {
      const ins = [['fans', '粉丝'], ['follows', '关注'], ['likes', '转评赞']].map(([k, l]) => [k, l, input({ value: acc[k] == null ? '' : acc[k] >= 1e8 ? acc[k] / 1e8 + '亿' : acc[k] >= 1e4 ? acc[k] / 1e4 + '万' : String(acc[k]), placeholder: l, inputmode: 'decimal' })]);
      editSheet('数字', ins.map(([, l, el]) => field(l, el)), () => {
        for (const [k, , el] of ins) { const m = /^([\d.]+)\s*(万|亿|w|W)?$/.exec(el.value.trim()); if (m) acc[k] = Math.round(m[1] * ({ 万: 1e4, w: 1e4, W: 1e4, 亿: 1e8 }[m[2]] || 1)); else delete acc[k]; }
        changed();
      });
    } else if (is('.as-fo-user__tags')) {
      const t1 = input({ value: acc.tag1 || '', placeholder: '橙色小字' }), t2 = input({ value: acc.tag2 || '', placeholder: '橙色小字' });
      editSheet('橙色小字', [field('小字 1', t1), field('小字 2', t2)], () => { acc.tag1 = t1.value.trim().slice(0, 24); acc.tag2 = t2.value.trim().slice(0, 24); changed(); });
    } else if (is('.as-fo-user__cover')) {
      const has = covers(dressOf(key)).length, x = await actionSheet('背景', [{ value: 'cover', label: '背景图（最多 9 张）', icon: 'image' }, has && { value: 'fade', label: fade(key) ? '背景不要渐变' : '背景加渐变', icon: 'image' }, has && fade(key) && { value: 'fadec', label: '渐变的颜色', icon: 'palette' },
        { value: 'set', label: '换套装', icon: 'palette' }, { value: 'more', label: '更多装扮', icon: 'box' }].filter(Boolean));
      if (x === 'cover') dressOne(key, 'cover', paint);
      if (x === 'fade') { setFade(key); paint(); }
      if (x === 'fadec') {   // 拖色盘时页面上的渐变马上跟着变；「自动」= 取背景图的颜色
        const cur = dressOf(key).fadecolor; let v = null, c = cur || getComputedStyle(host).getPropertyValue('--fo-tint').trim();
        const hex = /^#/.test(c) ? c : '#' + (c.match(/\d+/g) || [255, 255, 255]).slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('');
        const s = sheet({ title: '渐变的颜色', content: h('div', h('div.as-mu-color', colorWheel(hex, x2 => { c = x2; host.style.setProperty('--fo-tint', x2); })),
          h('div.as-lib-actions.is-two', btn('自动', 'secondary', () => { v = ''; s.close(); }), btn('确定', 'primary', () => { v = c; s.close(); }))),
          onClose: async () => { if (v != null) await setOwn(key, { fadecolor: v }); paint(); } });
      }
      if (x === 'set') sheet({ title: '装扮套装', content: setTiles() });
      if (x === 'more') dressMenu(key, paint);
    } else if (is('.as-fo-user__tabs')) {
      const x = await actionSheet('标签', [{ value: 'tab', label: '标签小图', icon: 'image' }, dressOf(key).tab && { value: 'fit', label: '小图大小、位置', icon: 'expand' }, { value: 'mark', label: '下面的线', icon: 'palette' }].filter(Boolean));
      if (x === 'tab') dressOne(key, 'tab', paint);
      if (x === 'fit' || x === 'mark') tabSheet(x);
    }
    else if (is('.as-fo-post__from')) { const x = await askFrom('来自', acc.dev); if (x != null) { acc.dev = x; changed(); demo(); } }
    else if (is('.as-fo-post__pin')) pickPiece('置顶', ['pinicon', 'pinbg'], [{ value: 'pincolor', label: '字的颜色', icon: 'palette' }]);
    else if (is('.as-fo-tabbar')) pickPiece('底栏', ['bar', 'btn'], [dressOf(key).btn && { value: 'btnfit', label: '按钮小图大小', icon: 'expand' }, { value: 'btncolor', label: '按钮的字', icon: 'palette' }].filter(Boolean));
  };
  // 挑字色时抽屉里放一份页面上那块的复制（置顶那条 / 底栏），带着现在的背景、图标，拖色盘马上看到
  const inkPv = k => {
    const app = x => h('div.as-fo-inkpv', { 'data-as-app': 'forum' }, x);
    if (k === 'pincolor') { const box = h('div.' + list.className.split(' ').join('.'), { style: list.style.cssText }, h('article.as-fo-post', list.querySelector('.as-fo-post__pin')?.cloneNode(true), h('span.as-fo-post__name' + (list.querySelector('article:has(> .as-fo-post__pin) .as-fo-post__name.is-vip') ? '.is-vip' : ''), { hidden: true })));
      return { el: app(box), live: c => box.style.setProperty('--fo-pinink', c) }; }
    if (k === 'btncolor' && tb) { const bar = tb.cloneNode(true); return { el: app(bar), live: c => { bar.classList.add('has-ink'); bar.style.setProperty('--fo-btnink', c); } }; }
  };
  // 标签的小图大小、位置（上下左右一下挪 1 像素）、下面那条线（短横线 / 三个点 / 不要，能换颜色）：抽屉顶上放一份标签的复制，拖着马上看到
  const tabSheet = mode => {
    const d = { ...dressOf(key) }, pv = tabs.cloneNode(true), set = (k, v) => { d[k] = v; tabStyle(pv, d); };
    const rows = mode === 'fit' ? [fxRow('大小', +(d.tabsize || 20), 20, { min: 12, max: 40, step: 1, fmt: v => v + '' }, v => set('tabsize', String(v))),
      nudger((dx, dy) => { const c = v => String(Math.max(-30, Math.min(30, v))); set('tabx', c(+(d.tabx || 0) + dx)); set('taby', c(+(d.taby || 0) + dy)); }, () => { set('tabx', '0'); set('taby', '0'); })]
      : [h('div.as-fo-markrow', segmented([['bar', '短横线'], ['dots', '三个点'], ['none', '不要']], d.tabmark || 'bar', v => set('tabmark', v)),
        h('button.as-deco-dot', { 'aria-label': '线的颜色', style: { background: d.tabmarkcolor || '#ff8200' }, onclick: e => { const dot = e.currentTarget; sheet({ title: '线的颜色', content: h('div.as-mu-color', colorWheel(d.tabmarkcolor || '#ff8200', c => { dot.style.background = c; set('tabmarkcolor', c); })) }); } }))];
    tabStyle(pv, d);
    const s = sheet({ title: mode === 'fit' ? '小图大小、位置' : '下面的线', content: h('div.as-fo-compose', h('div.as-fo-inkpv', { 'data-as-app': 'forum' }, pv), ...rows,
      h('div.as-lib-actions.is-two', btn('取消', 'secondary', () => s.close()), btn('确定', 'primary', async () => { s.close(); await setOwn(key, Object.fromEntries(['tabsize', 'tabx', 'taby', 'tabmark', 'tabmarkcolor'].filter(k => d[k]).map(k => [k, d[k]]))); paint(); }))) });
  };
  // 底栏按钮小图大小：不用重新传图，抽屉顶上放一份底栏的复制，拖着马上看到
  // 先选是哪个按钮，再拖它的大小；每个按钮各调各的
  const btnSheet = () => {
    const dr = dressOf(key), pv = tb.cloneNode(true), items = [...pv.querySelectorAll('.as-fo-tab')], sz = {};
    const has = BTNS.map((b, i) => [b, items[i]]).filter(([b, x]) => dr[b] && x);
    let cur = has[0][0], row = h('div');
    const rowOf = b => fxRow('大小', +(sz[b] ?? dr[b + 'size'] ?? dr.btnsize ?? 34), 34, { min: 18, max: 48, step: 1, fmt: v => v + '' }, v => { sz[b] = v; items[BTNS.indexOf(b)].style.setProperty('--fo-btnz', v + 'px'); });
    const pick = b => { cur = b; const r = rowOf(b); row.replaceWith(r); row = r; };
    row = rowOf(cur);
    const s = sheet({ title: '按钮小图大小', content: h('div.as-fo-compose', h('div.as-fo-inkpv', { 'data-as-app': 'forum' }, pv),
      has.length > 1 ? segmented(has.map(([b, x]) => [b, x.textContent.trim()]), cur, pick) : null, row,
      h('div.as-lib-actions.is-two', btn('取消', 'secondary', () => s.close()), btn('确定', 'primary', async () => { s.close(); await setOwn(key, Object.fromEntries(Object.entries(sz).map(([b, v]) => [b + 'size', String(v)]))); paint(); }))) });
  };
  const pickPiece = async (title, ks, more = []) => { const k = await actionSheet(title, [...PIECES.filter(p => ks.includes(p[0])).map(([value, label]) => ({ value, label, icon: 'image' })), ...more]); if (k === 'btnfit') btnSheet(); else if (k) dressOne(key, k, paint, inkPv(k));
  };
  const head = h('div.as-fo-user', cover, main);
  [head, tabs, tb].forEach(x => x?.addEventListener('click', onEdit, true));
  // 编辑时帖子先收起来，只放一条置顶的样例：点「置顶」换图标、字色、背景，点「来自」改我发帖默认的来自；点完成样例就没了
  const demo = () => {
    list.querySelector('.as-fo-demo')?.remove(); list.classList.toggle('is-demo', editing); if (!editing) return;
    const a = card({ id: 'demo', board: 'global', by, title: '', text: '这是一条测试微博', at: Date.now(), top: true, floors: [] }); a.classList.add('as-fo-demo');
    if (!a.querySelector('.as-fo-post__from')) a.querySelector('.as-fo-post__meta').append(h('span.as-fo-post__from', ph('来自')));
    list.prepend(a);
  };
  list.addEventListener('click', e => { if (!editing) return; if (e.target.closest('.as-fo-post__pin, .as-fo-post__from')) onEdit(e); else { e.stopPropagation(); e.preventDefault(); } }, true);
  const edit = on => { editing = on; host.classList.toggle('is-editing', on); demo(); refresh(); };
  const els = [head, tabs, list, ...more2.map(x => x[1])].filter(Boolean);
  paint();
  E.load().then(d => { const ps = d.posts.filter(p => same(p.by, by)); fill(list, [...ps.filter(p => p.top), ...ps.filter(p => !p.top)]); applyTexts(); });
  lists.add({ el: list, match: p => same(p.by, by) });
  return { els, ubar, more, paint, decorate, refresh, edit, now: () => ({ cert: certOf(), tags: [...main.querySelectorAll('.as-fo-user__tags span')].map(x => x.textContent), bio: main.querySelector('.as-fo-user__bio').textContent }) };
}

/* ---------- 小组页（豆瓣的小组 / 微博的超话、同城、树洞 / 推特的社群） ---------- */
function openBoard(id) {
  const g = E.groupOf(id); if (!g) return;
  const pg = page({ app: 'forum', id: 'forum-board', title: g.name, back: true, right: [trTog(), !E.isLent() && jobBtn('feed:' + id, () => [icon('repeat', 20, 1.9)], () => feedTo(id)), !E.isLent() && navBtn('edit', word('forum.post.new'), () => compose(id))] });
  const join = !g.base && h('button.as-fo-join' + (g.joined ? '.is-on' : ''), { onclick: () => { g.joined = !g.joined; commit('forum'); join.classList.toggle('is-on', g.joined); join.replaceChildren(W(g.joined ? 'forum.joined' : 'forum.join')); applyTexts(); } }, W(g.joined ? 'forum.joined' : 'forum.join'));
  const list = h('div');
  pg.body.append(h('div.as-fo-boardhead', h('span.as-fo-board__icon', g.name.slice(0, 1)), h('div.as-fo-boardhead__main', h('b.as-fo-boardhead__name', g.name),
    h('span.as-fo-boardhead__count', g.members ? E.fmt(g.members) + ' ' : '', W('forum.members')), g.intro ? h('span.as-fo-boardhead__intro', g.intro) : null), join || null), list);
  E.load().then(d => { list.append(liveList(p => p.board === id && !p.quiet && !p.hid, d.posts.filter(p => p.board === id && !p.quiet && !p.hid))); applyTexts(); });
  nav.push(pg.el); applyTexts();
}
/* ---------- 热搜（热榜）整页 ---------- */
function openHot() {
  const pg = page({ app: 'forum', id: 'forum-hot', title: word('forum.hot.title'), back: true, right: [!E.isLent() && jobBtn('feed:global', () => [icon('repeat', 20, 1.9)], () => feedTo('global'))] });
  pg.body.append(BLOCK.hotlist());
  nav.push(pg.el); applyTexts();
}
/* ---------- 话题页：点热搜、点正文里的 #话题# 进来。只列带这个话题的帖；想看更多点下面那个键（一次调用），刷出来的只留在这一页，不进推荐 ---------- */
function openTopic(t) {
  const has = p => !p.quiet && (p.tp === t || [p.title, p.text, p.tr].some(x => x && x.includes(t)));   // tp：在这个话题页里刷出来的（AI 漏写话题也算）
  // 右上角的刷新：看看大家怎么说（和主页、小组页的刷新一样）
  const more = !E.isLent() && jobBtn('feed:global', () => [icon('repeat', 20, 1.9)], () => feedTo('global', { topic: t, pick: `都围绕「#${t}#」这个话题，每条正文里都带上「#${t}#」（一字不差）；发的人有媒体、官方号、营销号、博主、路人，各说各的，看法不一样` }));
  if (more) more.setAttribute('aria-label', '看看大家怎么说');
  const pg = page({ app: 'forum', id: 'forum-topic', title: '话题', back: true, right: [trTog(), more] });
  const hot = [...state.forum.hot || [], ...state.forum.hotMine || []].find(x => x.topic === t), n = hot ? hot.heat : 2e4 + hash(t) % 8e4;
  pg.body.append(h('div.as-fo-topichead', h('b', '#' + t + '#'), h('span', `阅读 ${E.fmt(n * 38)}　讨论 ${E.fmt(Math.round(n / 70))}`)));
  E.load().then(d => { pg.body.append(liveList(has, d.posts.filter(has))); applyTexts(); });
  nav.push(pg.el);
}
/* ---------- 搜索：先在存着的帖子里找；「全网搜」按这个词刷一批（一次调用） ---------- */
function openSearch(q0) {
  const pg = page({ app: 'forum', id: 'forum-search', title: '搜索', back: true, right: [trTog()] });
  const q = input({ value: q0, placeholder: '搜索' }), res = h('div.as-fo-list');
  const find = async () => {
    const k = q.value.trim(), d = await E.load();
    const hit = k ? d.posts.filter(p => !p.quiet && [p.title, p.text, p.tr, E.who(p.by).name].some(x => x && x.includes(k))) : [];
    res.replaceChildren(...hit.map(p => card(p)), k && !E.isLent() ? jobBtn('feed:global', () => [`全网搜「${k}」`], () => feedTo('global', { pick: `都围绕这个话题：${k}` }).then(got => { if (got) find(); }), 'button.as-btn.as-btn--secondary.as-fo-morebtn') : null);
    applyTexts();
  };
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) find(); });
  pg.body.append(h('div.as-fo-searchbar', q, h('button.as-fo-searchbar__go', { 'aria-label': '搜索', onclick: find }, icon('search', 18, 2))), res);
  nav.push(pg.el); if (q0) find(); else setTimeout(() => q.focus(), 300);
}

/* ---------- 我：设置、我的号 ---------- */
function openSettings() {
  const F = E.F(), A = E.A();
  const pg = page({ app: 'forum', id: 'forum-settings', title: '设置', back: true });
  const where = () => F.region || '按正文定';
  // 地区在地图上选（搜地名地图就移过去）；说什么语言在手机设置 → 语言里
  const region = item({ title: '地区', value: where(), chevron: true, onClick: async () => {
    const r = await (await import('../../core/mappick.js')).pickPlace('地区'); if (!r) return;
    F.region = r.name; commit('forum');
    region.querySelector('.as-list-item__value').textContent = where();
  } });
  pg.body.append(h('div.as-fo-set', group('', [item({ icon: 'user', title: '我的号', chevron: true, onClick: openAccounts }), item({ icon: 'star', color: 'orange', title: '营销号', chevron: true, onClick: openBots }),
    item({ icon: 'users', color: 'green', title: '熟人', chevron: true, onClick: openPeople })]),
    group('', [region, toggleItem({ title: '翻译网名' }, A.nameTr !== false, v => { A.nameTr = v; commit('apps'); })]),
    group('刷新', [field('一次刷几条', segmented([4, 6, 8, 10].map(n => [n, String(n)]), A.count || 6, v => { A.count = v; commit('apps'); })), toggleItem({ title: '随剧情帮我' + word('forum.post.new') }, !!A.mePost, v => { A.mePost = v; commit('apps'); })])));
  nav.push(pg.el);
}
function openAccounts() {
  const F = E.F(), pg = page({ app: 'forum', id: 'forum-accounts', title: '我的号', back: true }), box = h('div.as-fo-set');
  const draw = () => box.replaceChildren(group('', [...F.accounts.map(a => item({ title: E.accName(a) + (a.id === 'main' ? '（大号）' : ''), right: a.id === F.cur ? icon('check', 18, 2.2) : null,
    onClick: async () => {
      const v = await actionSheet(E.accName(a), [{ value: 'use', label: '用这个号', icon: 'check' }, { value: 'edit', label: '编辑', icon: 'edit' }, a.id !== 'main' && { value: 'del', label: '删除', icon: 'trash', danger: true }].filter(Boolean));
      if (v === 'use') { F.cur = a.id; commit('forum'); draw(); document.querySelectorAll('.as-fo-who').forEach(b => b.replaceWith(accChip())); R?.meSwitch?.(); }
      if (v === 'edit') editAcc(a, draw);
      if (v === 'del' && await dialog({ title: `删除「${E.accName(a)}」？`, confirm: '删除', danger: true })) { F.accounts.splice(F.accounts.indexOf(a), 1); const was = F.cur === a.id; if (was) F.cur = 'main'; commit('forum'); draw(); if (was) R?.meSwitch?.(); }
    } })), item({ icon: 'plus', title: '新建小号', onClick: () => editAcc(null, draw) })]));
  draw(); pg.body.append(box); nav.push(pg.el);
}
/* ---------- 编辑：我的号、营销号、熟人（底下固定「取消 | 保存」） ---------- */
function editSheet(title, rows, save, extra) {
  const s = sheet({ title, content: h('div.as-fo-compose', ...rows, extra, h('div.as-lib-actions.is-two', btn('取消', 'secondary', () => s.close()), btn('保存', 'primary', () => { if (save() !== false) s.close(); }))) });
  return s;
}
function avaPick(get, set, name, frame = () => '') {
  const b = h('button.as-fo-avapick', { 'aria-label': '换头像', onclick: async () => { const u = await pickImage('头像', { ratio: 1, size: 320, has: !!get() }); if (u == null) return; set(u); b.paint(); } });
  b.paint = () => b.replaceChildren(addFrame(avatar(get(), name, 64), frame()));   // 戴着选的框给你看
  b.paint(); return b;
}
// 营销号的简介都带一句「XX博主」（以前起的没带，显示时补上）
const botBio = b => !b.topic || /博主/.test(b.bio || '') ? b.bio || '' : [b.topic.replace(/博主$/, '') + '博主', b.bio].filter(Boolean).join(' · ');
/** 改别人的资料：先填上现在看到的样子，保存后这个人的主页、帖子、评论一起换 */
function editUser(by, v) {
  const w = E.who(by), o = E.over(by), now = v.now(), c = by.k === 'c' && contact(by.id);
  const d = { name: w.name, avatar: w.avatar || '', v: w.v || '', vip: w.vip || '', cert: now.cert, bio: now.bio, tag1: now.tags[0] || '', tag2: now.tags[1] || '',
    fans: o.fans, follows: o.follows, likes: o.likes, ip: o.ip || '', frame: (c ? frameOf(c, 'forum') : o.frame) || '' }, f = accFields(d);
  // 网友的真实姓名：只给 AI 认人用（这个号是剧情里的谁），哪儿都不显示
  const isN = by.k === 'n' && !by.anon, real = isN && input({ value: E.F().npc?.[by.name]?.who || '', placeholder: '真实姓名' });
  if (real) f.rows.splice(3, 0, field('真实姓名', real));
  editSheet('编辑资料', f.rows, () => {
    if (real) { const r = real.value.trim().slice(0, 12), N = E.F().npc ||= {};
      if (r && [E.meName(), ...state.contacts.flatMap(x => [x.name, nameOf(x)])].includes(r)) { toast('这是你自己或手机里的人，TA 已经有自己的号了'); return false; }
      if (r) Object.assign(N[by.name] ||= {}, { who: r, man: 1 }); else if (N[by.name]) { delete N[by.name].who; delete N[by.name].man; } }
    f.read(); const { frame, ...rest } = d;
    if (c) { if (frame !== (frameOf(c, 'forum') || '')) { (c.appFrame ||= {}).forum = frame; commit('contacts'); }
      if (!E.isLent()) { const P = E.F().people[c.id] ||= {}, was = { name: w.name, v: w.v || '', vip: w.vip || '' };   // 改了的才记，没动的不定死
        for (const k of ['name', 'v', 'vip']) { if (rest[k] !== was[k]) { P[k] = rest[k]; if (k === 'name') P.nm = 1; } delete rest[k]; } } }   // 手机里的人：网名、V、会员和设置里「熟人」是同一份
    else rest.frame = frame;   // 换过才记在论坛自己那格，不动映像里的默认
    (E.F().over ||= {})[keyOf(by)] = rest; commit('forum');
    v.refresh(); repaintBy(keyOf(by)); toast('已保存');
  });
}
function accFields(d, onChange = () => {}) {
  const me = d.id && E.F().accounts.some(a => a.id === d.id) && E.who({ k: 'me', id: d.id });   // 大号没单独设过头像 / 网名时，用的是聊天里我的
  const name = input({ value: d.name || me?.name || '', placeholder: '网名' }), bio = input({ value: d.bio, placeholder: '简介' });
  // 粉丝 / 关注 / 转评赞：能写「3.3万」「1.04亿」，空着就照原来的算
  const num = (k, ph) => input({ value: d[k] == null ? '' : d[k] >= 1e8 ? d[k] / 1e8 + '亿' : d[k] >= 1e4 ? d[k] / 1e4 + '万' : String(d[k]), placeholder: ph, inputmode: 'decimal' }), nums = [['fans', '粉丝'], ['follows', '关注'], ['likes', '转评赞']].map(([k, ph]) => [k, num(k, ph)]);
  const cert = input({ value: d.cert || '', placeholder: '认证' }), t1 = input({ value: d.tag1 || '', placeholder: '橙色小字' }), t2 = input({ value: d.tag2 || '', placeholder: '橙色小字' });
  const fr = item({ title: '头像框', value: decoName('frames', d.frame ?? state.me?.frame) || '不戴', chevron: true, onClick: async () => {
    const v = await pickDeco('frames', d.frame ?? state.me?.frame, { src: d.avatar || E.who({ k: 'me', id: d.id }).avatar, name: d.name }); if (v == null) return;
    d.frame = v === 'none' ? '' : v; fr.querySelector('.as-list-item__value').textContent = decoName('frames', d.frame) || '不戴'; pick.paint(); onChange();
  } });
  const ip = item({ title: 'IP 属地', value: d.ip || '不显示', chevron: true, onClick: async () => {
    const x = await askFrom('IP 属地', d.ip, true); if (x == null) return;
    d.ip = x; ip.querySelector('.as-list-item__value').textContent = d.ip || '不显示'; onChange();
  } });
  const pick = avaPick(() => d.avatar || me?.avatar || '', u => { d.avatar = u; onChange(); }, d.name || '号', () => d.frame ?? (d.id ? state.me?.frame : ''));
  [name, bio, cert, t1, t2, ...nums.map(x => x[1])].forEach(x => x.addEventListener('input', onChange));
  // 资料一行一项：名字在左、要填的在右
  return { rows: [pick, fr, field('网名', name), field('简介', bio), ip,
    field('加 V', segmented([['', '不加'], ['y', '黄 V'], ['b', '蓝 V'], ['r', '橙 V']], d.v || '', v => { d.v = v; onChange(); })), field('会员', segmented(VIPS, d.vip || '', v => { d.vip = v; onChange(); })), field('认证', cert), ...nums.map(([, el], i) => field(['粉丝', '关注', '转评赞'][i], el)), field('小字 1', t1), field('小字 2', t2)],
  read: () => { d.name = name.value.trim().slice(0, 20); d.bio = bio.value.trim().slice(0, 60); d.cert = cert.value.trim().slice(0, 30); d.tag1 = t1.value.trim().slice(0, 24); d.tag2 = t2.value.trim().slice(0, 24);
    for (const [k, el] of nums) { const m = /^([\d.]+)\s*(万|亿|w|W)?$/.exec(el.value.trim()); if (m) d[k] = Math.round(m[1] * ({ 万: 1e4, w: 1e4, W: 1e4, 亿: 1e8 }[m[2]] || 1)); else delete d[k]; } } };
}
const accSaved = () => { commit('forum'); document.querySelectorAll('.as-fo-who').forEach(b => b.replaceWith(accChip())); R?.meRefresh?.(); repaintBy('me:'); };
// 改了谁的名字、头像、V、头像框：已经画出来的帖子、开着的帖子页里这个人的楼层跟着换（只换头像和名字那一块）。k 以 : 结尾就是这一类全部（我的所有号）
function repaintBy(k) {
  const isMe = by => !by.anon && (k.endsWith(':') ? keyOf(by).startsWith(k) : keyOf(by) === k), swap = (el, n, cs) => cs.forEach(c => { const o = el.querySelector(c), x = n.querySelector(c); if (o && x) o.replaceWith(x); });
  document.querySelectorAll('article.as-fo-post[data-id]').forEach(a => { const p = E.postOf(a.dataset.id); if (p && isMe(p.by)) swap(a, card(p, a.classList.contains('is-full')), ['.as-fo-post__ava', '.as-fo-post__head']); });
  for (const [id, v] of views) {
    const p = E.postOf(id); if (!p) continue;
    v.el.querySelectorAll('.as-fo-floor[data-id]').forEach(el => { const i = p.floors.findIndex(f => f.id === el.dataset.id), f = p.floors[i]; if (f && isMe(f.by.op ? p.by : f.by)) swap(el, floorEl(p, f, i), ['.as-fo-floor__ava', '.as-fo-floor__who']); });
  }
}
function editAcc(a, done) {
  const d = a ? { ...a } : { id: 'a' + Date.now().toString(36), name: '', bio: '', avatar: '' }, f = accFields(d);
  editSheet(a ? '编辑' : '新建小号', f.rows, () => {
    f.read();
    if (!a && !d.name) { toast('起个网名'); return false; }
    if (a) Object.assign(a, d); else E.F().accounts.push(d);
    accSaved(); done();
  });
}
/** 导出 / 导入我的主页：资料、戴的头像框、身上的装扮打成一个文件，换个窗口或者发给别人都能原样导进来 */
const ACC_KEYS = ['name', 'avatar', 'bio', 'v', 'vip', 'cert', 'tag1', 'tag2', 'fans', 'follows', 'likes', 'ip'];
function exportMe() {
  const a = E.curAcc(), key = 'me:' + a.id, f = a.frame && deco().frames.find(x => x.id === a.frame);
  const data = { asterphone: 'forumProfile', v: 1, acc: Object.fromEntries(ACC_KEYS.filter(k => a[k] != null && a[k] !== '').map(k => [k, a[k]])),
    frame: f ? { name: f.name, src: f.src, view: f.view, inset: f.inset, dx: f.dx, dy: f.dy, tint: f.tint, dark: f.dark, light: f.light } : null, dress: dressOf(key), fade: fade(key) };
  const el = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })), download: `AsterPhone-论坛主页-${E.who({ k: 'me', id: a.id }).name}.json` });
  document.body.appendChild(el); el.click(); el.remove(); toast('已导出');
}
async function importMe() {
  const v = await actionSheet('导入', [{ value: 'file', label: '从文件导入', icon: 'download' }, { value: 'set', label: '用存好的套装', icon: 'palette' }]);
  if (v === 'set') sheet({ title: '装扮套装', content: setTiles() });
  if (v !== 'file') return;
  const file = await pickFile('*/*'); if (!file) return;
  let d = null; try { d = JSON.parse(await file.text()); } catch (e) { /* 下面统一说 */ }
  if (!d || d.asterphone !== 'forumProfile' || typeof d.acc !== 'object') { toast('这不是 AsterPhone 的论坛主页文件'); return; }
  const a = E.curAcc(), key = 'me:' + a.id;
  for (const k of ACC_KEYS) if (k in d.acc) a[k] = d.acc[k];
  if (d.frame && /^data:image\//.test(d.frame.src || '')) { const f = { ...d.frame, id: 'f' + Date.now().toString(36), name: String(d.frame.name || '头像框').slice(0, 20) }; deco().frames.push(f); commit('deco'); a.frame = f.id; }
  const imgs = Object.fromEntries(Object.entries(d.dress || {}).filter(([k, u]) => keep(k, u)));
  if (Object.keys(imgs).length) await wearNew(key, (d.acc.name || '导入') + '的装扮', imgs);
  accSaved(); toast('导入好了');
}
function openBots() {
  const pg = page({ app: 'forum', id: 'forum-bots', title: '营销号', back: true });
  const list = h('div');
  const draw = () => list.replaceChildren(group('', [...E.F().bots.map(b => item({ icon: avatar(b.avatar, b.name, 28), color: 'transparent', title: b.name, sub: b.topic, chevron: true, onClick: () => editBot(b, draw) })),
    item({ icon: 'plus', title: '新建营销号', onClick: () => editBot(null, draw) })]));
  draw(); pg.body.append(h('div.as-fo-set', list)); nav.push(pg.el);
}
function editBot(b, done) {
  const d = b ? { ...b } : { id: 'fb' + Date.now().toString(36), name: '', topic: '', bio: '', avatar: '', fans: 1000 + Math.floor(Math.random() * 300000) };
  const name = input({ value: d.name, placeholder: '名字' }), topic = input({ value: d.topic, placeholder: '主题' }), bio = input({ value: d.bio, placeholder: '简介' });
  const s = editSheet(b ? '编辑营销号' : '新建营销号', [avaPick(() => d.avatar, u => { d.avatar = u; }, d.name || '号'), field('名字', name), field('主题', topic), field('简介', bio)], () => {
    d.name = name.value.trim().slice(0, 20); d.topic = topic.value.trim().slice(0, 12); d.bio = bio.value.trim().slice(0, 40);
    if (!d.name) { toast('起个名字'); return false; }
    if (b) Object.assign(b, d); else E.F().bots.push(d);
    commit('forum'); done();
  }, b && item({ title: '删除', danger: true, onClick: async () => {
    if (!(await dialog({ title: `删除「${b.name}」？`, text: '它发过的帖子还在。', confirm: '删除', danger: true }))) return;
    E.F().bots.splice(E.F().bots.indexOf(b), 1); commit('forum'); s.close(); done();
  } }));
}
function openPeople() {
  const pg = page({ app: 'forum', id: 'forum-people', title: '熟人', back: true });
  const F = E.F(), P = id => (F.people[id] = F.people[id] || {});
  const VS = [['', '不加'], ['y', '黄 V'], ['b', '蓝 V'], ['r', '橙 V']], label = c => P(c.id).off ? '不上论坛' : (VS.find(x => x[0] === E.who({ k: 'c', id: c.id }).v) || VS[0])[1].replace('不加', '');
  pg.body.append(h('div.as-fo-set', friends().length ? group('', friends().map(c => {
    const row = item({ icon: avatar(c.avatar, nameOf(c), 28), color: 'transparent', title: c.name || nameOf(c), value: label(c), chevron: true, onClick: () => {
      const by = { k: 'c', id: c.id }, o = E.over(by), d = { ...P(c.id), ...('v' in o && { v: o.v }), ...('vip' in o && { vip: o.vip }) }, nick = input({ value: o.name || d.name || '', placeholder: '网名' });   // 照现在论坛上显示的填（主页「编辑资料」改过的也算）
      editSheet(c.name || nameOf(c), [toggleItem({ title: '上论坛' }, !d.off, v => { d.off = !v; }), field('加 V', segmented(VS, E.who(by).v || '', v => { d.v = v; })), field('会员', segmented(VIPS, E.who({ k: 'c', id: c.id }).vip, v => { d.vip = v; })), field('网名', nick)], () => {
        const nm = nick.value.trim().slice(0, 20); if (nm !== (P(c.id).name || '')) Object.assign(d, { name: nm, nm: nm ? 1 : 0 }); Object.assign(P(c.id), d); if (!E.isLent()) { delete o.name; delete o.v; delete o.vip; }   // 网名、V、会员只存一份（在这里，主页上改的也搬过来）；名字和存着的不一样就算你亲手起的
        commit('forum'); repaintBy(keyOf(by)); row.querySelector('.as-list-item__value').textContent = label(c);
      });
    } });
    return row;
  })) : empty('还没有联系人')));
  // 论坛上认出来的剧情里的人（AI 写过「网名〔真名〕」的）：开着的刷新时会被点名出来发帖
  const npc = Object.entries(F.npc || {}).filter(([, x]) => x.who);
  if (npc.length) pg.body.append(h('div.as-fo-set', group('剧情里的人', npc.map(([n, x]) => toggleItem({ title: `${x.who}（${n}）` }, !x.off, v => { x.off = !v; commit('forum'); })))));
  nav.push(pg.el);
}
