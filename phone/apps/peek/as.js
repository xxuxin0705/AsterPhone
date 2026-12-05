// 用 TA 的身份打开你手机里的论坛、音乐：把数据临时换成「TA 是我、你是别人」的一份给那两个应用看，退出就换回来。
// 换的那份只在内存里：存盘存的一直是真的（store.shadow），借出去的帖子也不存（论坛 engine 的 lend），所以在里面点赞、关注都不会留下，也不找 AI（删帖例外：删的和你论坛里是同一条）。
import { state, shadow, commit, nickOf, kvGet, kvSet } from '../../core/store.js';
import * as nav from '../../core/nav.js';
import { myAvatar } from '../../core/promptstore.js';
import { charLists } from '../../core/music.js';
import { nameOf, takeTr } from '../chat/engine.js';
import { word } from '../forum/looks.js';

// 打开借了数据的应用；它的首页退掉时把真的换回来
function show(el, back) { const old = el._onLeave; el._onLeave = () => { old && old(); back(); }; nav.push(el); }

/** 论坛：TA 的号是「我」，你的每个号变成一个普通网友（名字、头像、装扮照旧），你们互相关注；你发给 TA 的私信在 TA 的消息里 */
export async function forumAs(c) {
  if (shadow.forum) return;
  const E = await import('../forum/engine.js'), { open } = await import('../forum/forum.js');
  const real = state.forum, D = await E.load(), w = E.who({ k: 'c', id: c.id });
  // 生成时 AI 写的：树洞、推给 TA 的、TA 收藏的、赞过的、草稿、搜过的词、和网友的私信（只在这里看得到，不存进你的论坛；在这里删掉的记下，以后不再显示）
  // TA 公开发的帖生成时已经发进你的论坛了，下面 D.posts 里就有
  const L = (await (await import('./gen.js')).load(c)).apps.论坛 || {}, hide = new Set(L.hide || []), rows = (L.rows || []).map((r, i) => [r, i]).filter(([r, i]) => r.slice(1).some(Boolean) && !hide.has(i));
  const of = k => rows.filter(([r]) => r[0] === k);
  const nt = word('forum.title.need') === 'no', post = ([, i], j, by, title, body, likes, dev, cmts, reposts) => { const [text, tr] = takeTr(body || ''); return { id: 'pk' + i, board: by.anon ? 'anon' : 'global', by, title: nt ? '' : takeTr(title || '')[0].slice(0, 40), text, tr, img: '', pic: '', rp: '', dev: String(dev || '').trim().slice(0, 16), likes: parseInt(likes) || 3 + (text.length * 7) % 90, cmts: parseInt(cmts) || 0, reposts: parseInt(reposts) || 0, floors: [], at: Date.now() - (j + 1) * 9e6 }; };
  const net = (x, j) => { const by = E.byName(x[0][1] || '网友', 'global'); return post(x, j, by.k === 'c' && by.id === c.id ? { k: 'me', id: 'ta' } : by, x[0][2], x[0][3], x[0][4], ...x[0].length < 8 ? [x[0][5]] : [x[0][7], x[0][5], x[0][6]]); };   // 以前生成的少两格：第 6 格是来自   // 网名对得上手机里的人就是那个人
  const tree = of('树洞').map((x, j) => post(x, j, { k: 'me', id: 'ta', anon: true, no: 0 }, '', x[0][1]));
  const [so, sz] = takeTr((of('搜索')[0] || [[]])[0][1] || ''), cut = t => t.split(/[、,，]/).map(x => x.trim()).filter(Boolean), A = cut(so), Z = cut(sz);
  const ta = { favs: of('收藏').map(net), liked: of('赞过').map((x, j) => ({ ...net(x, j), liked: true })), drafts: of('草稿').map((x, j) => post(x, j, { k: 'me', id: 'ta' }, x[0][1], x[0][2])),
    search: A.map((x, i) => A.length === Z.length && Z[i] !== x ? `${x} · ${Z[i]}` : x), names: [c.name, c.nick, c.remark, nameOf(c)].filter(Boolean) };   // 有人 @ TA 的真名、备注也算 @ 到
  const mine = Object.fromEntries(real.accounts.map(a => [a.id, E.accName(a)])), you = id => ({ k: 'n', name: mine[id] || mine.main });
  const swap = by => by && by.k === 'c' && by.id === c.id ? { ...by, k: 'me', id: 'ta' } : by && by.k === 'me' ? { ...by, id: undefined, ...you(by.id) } : by;
  const fix = o => ({ ...o, by: swap(o.by), ...(o.likers ? { likers: o.likers.map(swap) } : {}) });
  const dms = {};
  for (const [k, d] of Object.entries(D.dms || {})) { const [acc, who] = k.split('>'); if (who === 'c:' + c.id && d.list.length) dms['ta>n:' + mine[acc]] = { by: you(acc), list: d.list.map(m => ({ ...m, me: !m.me })), sub: d.list.length }; }
  const pm = {};
  for (const [r] of of('私信')) { const [text, tr] = takeTr(r[3] || ''); const b0 = r[1] && E.byName(r[1], 'global'), by = b0?.anon ? { k: 'n', name: r[1].slice(0, 20) } : b0; if (text && by && !(by.k === 'c' && by.id === c.id)) (pm['ta>' + E.keyOf(by)] ||= { by, list: [] }).list.push({ me: /自己/.test(r[2]), text, tr }); }
  Object.entries(pm).forEach(([k, d], j) => { d.list.forEach((m, i) => { m.at = Date.now() - (j * 3 + 1) * 36e5 - (d.list.length - i) * 6e4; }); dms[k] ||= { ...d, sub: d.list.length }; });
  const over = { ...real.over }, decos = { ...real.decos, 'me:ta': real.decos['c:' + c.id] };
  real.accounts.forEach(a => { const k = 'n:' + mine[a.id]; over[k] = { avatar: a.avatar || (a.id === 'main' ? myAvatar() : ''), v: a.v || '', vip: a.vip || '', ip: a.ip }; decos[k] = real.decos['me:' + a.id]; });
  shadow.forum = real;
  state.forum = { ...real, accounts: [{ ...real.people[c.id], ...(real.over || {})['c:' + c.id], id: 'ta', as: 'c:' + c.id, name: w.name, avatar: w.avatar || '', v: w.v, vip: w.vip, ip: w.ip }], cur: 'ta', over, decos, seen: {}, ta,
    follows: [...real.accounts.map(a => 'n:' + mine[a.id]), ...E.onForum().filter(x => x.id !== c.id).map(x => 'c:' + x.id)] };
  const fx = p => ({ ...fix(p), floors: (p.floors || []).map(fix) });
  E.lend({ posts: [...tree, ...of('推荐').map(net), ...D.posts.filter(p => p.vis !== 'self' || p.by.k !== 'me').map(fx)], dms, fix: fx,
    drop: async id => { if (!/^pk\d+$/.test(id)) return; const d = await kvGet('peek:' + c.id); if (d?.apps?.论坛?.at !== L.at) return; (d.apps.论坛.hide ||= []).push(+id.slice(2)); await kvSet('peek:' + c.id, d); } });   // 进来以后又生成过：下标对不上新的那份，不记
  show(open(), () => { state.forum = shadow.forum; delete shadow.forum; E.lend(null); commit('forum'); });
}

/** 音乐：「我的」是 TA 的资料和歌单，喜欢的歌是 TA 的「喜欢的音乐」；正在放的歌、播放器、皮肤还是你手机那一份（没有电台，角色歌单里不列 TA 自己：asId） */
export async function musicAs(c) {
  if (shadow.music) return;
  const { open } = await import('../music/music.js'), { load } = await import('./gen.js');
  const real = state.music, L = charLists(c), fav = L.find(l => l.name === '喜欢的音乐');
  const R = ((await load(c)).apps.音乐 || {}).rows || [], info = R.find(r => r[0] === '资料') || [], fol = (R.find(r => r[0] === '关注') || [])[1] || '';   // 关注、粉丝、等级、听歌时长：生成时 AI 写的
  // 最近播放、搜过的词：查手机生成时写的；听歌排行、关注的歌手：音乐 App 里生成 TA 歌单时写的（以前生成的关注还在查手机那份里；关注复制一份，在 TA 这里点关注不改 TA 身上存的）
  const all = charLists(c).flatMap(l => l.songs), song = q => { const n = String(q).split(/\s[-–—]\s/)[0].trim().toLowerCase(); return all.find(s => s.name.toLowerCase() === n); };
  const recent = [...new Set(R.filter(r => r[0] === '最近').map(r => song(r[1])).filter(Boolean))], history = ((R.find(r => r[0] === '搜索') || [])[1] || '').split(/[、,，]/).map(x => x.trim()).filter(Boolean).slice(0, 10);
  const plays = Object.fromEntries((c.rank || []).map(x => [x.s.id, { n: x.n, s: x.s, t: Array(x.w).fill(c.rankAt) }]));
  const own = { profile: { nick: nickOf(c, 'music') || c.name || nameOf(c), avatar: c.avatar || '', sign: '', bg: '', fans: parseInt(info[1]) || 0, lv: parseInt(info[2]) || 1 }, liked: fav ? [...fav.songs] : [], lists: L.filter(l => l !== fav).map(l => ({ ...l, songs: [...l.songs] })),
    asId: c.id, likedInfo: null, recent, history, local: [], plays, follows: [...c.follows || fol.split(/[、,，/]/).map(x => x.trim()).filter(Boolean)], heard: (parseFloat(info[3]) || 0) * 3600, storySongs: false };
  shadow.music = real;
  state.music = new Proxy(real, { get: (t, k) => k in own ? own[k] : t[k], set: (t, k, v) => { (k in own ? own : t)[k] = v; return true; }, has: (t, k) => k in own || k in t });
  show(open(), () => { state.music = shadow.music; delete shadow.music; commit('music'); });
}
