// 用 TA 的身份打开你手机里的论坛、音乐：把数据临时换成「TA 是我、你是别人」的一份给那两个应用看，退出就换回来。
// 换的那份只在内存里：存盘存的一直是真的（store.shadow）。论坛里 TA 刷的、点的赞、关注、私信另存在查手机里（fo）；删帖、TA 在你帖子底下的评论、跟你的私信写回你的论坛；音乐什么都不存。
import { state, shadow, commit, nickOf } from '../../core/store.js';
import * as nav from '../../core/nav.js';
import { log } from '../../core/log.js';
import { toast } from '../../core/ui.js';
import { myAvatar, myName } from '../../core/promptstore.js';
import { charLists } from '../../core/music.js';
import { nameOf, takeTr } from '../chat/engine.js';
import { word } from '../forum/looks.js';

// 打开借了数据的应用；它的首页退掉时把真的换回来
function show(el, back) { const old = el._onLeave; el._onLeave = () => { old && old(); back(); }; nav.push(el); }

/** 论坛：TA 的号是「我」，你的每个号变成一个普通网友（名字、头像、装扮照旧），你们互相关注；你发给 TA 的私信在 TA 的消息里 */
export async function forumAs(c) {
  if (shadow.forum) return;
  const E = await import('../forum/engine.js'), { open, stopJobs } = await import('../forum/forum.js'), G = await import('./gen.js');
  // TA 手机里点刷新：只重新写 TA 的论坛这一块（一次 AI），写好了照新的再借一次，新页画好再换上去。
  // mine：这次刷新发起的那次生成（再点一下只取消它）；gone：已经退出了；swapping：正换着数据，这时退出等换完再收尾
  let mine = null, gone = false, swapping = false;
  async function regen() {
    const j = G.running(); if (j) { if (j === mine) j.ac.abort(); else toast('正在生成，等它写完'); return; }
    let ok = false; try { await cur.persist(); } catch (e) { log('error', '查手机', '论坛没存上：' + e.message, e); toast('没存上，这次不刷新'); return; }
    const run = G.make(c, ['论坛'], () => { ok = true; }); mine = G.running(); await run; mine = null;
    if (!ok || gone) return;
    while (nav.top()?.el !== home && nav.depth() > 1) nav.pop();   // 开着的帖子页拿的是旧那份的帖：先回首页
    const old = cur, fake = state.forum; swapping = true;
    try {
      await old.persist();   // 等 AI 的时候点的关注、改的资料
      stopJobs(); state.forum = shadow.forum; delete shadow.forum; E.lend(null);
      cur = await lend();
    } catch (e) { if (!shadow.forum) shadow.forum = state.forum; state.forum = fake; cur = old; E.lend(old); log('error', '查手机', '刷新后没换上：' + e.message, e); toast('刷新后没换上'); }
    finally { swapping = false; }
    if (gone) { quit(); return; }
    if (cur === old) return;
    const el = open(); await E.load(); await new Promise(r => setTimeout(r)); await Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    nav.swap(home, el); home = el;
  }
  function quit() { stopJobs(); const l = cur, p = l.persist(); state.forum = shadow.forum; delete shadow.forum; E.lend(null); commit('forum');
    p.catch(() => new Promise(r => setTimeout(r, 2000)).then(l.persist)).catch(e => log('error', '查手机', '论坛没存上：' + e.message, e)); }   // 退出时存不上：隔一会儿再试一次
  let cur = await lend(), home = open();
  show(home, () => { gone = true; if (!swapping) quit(); });

  async function lend() {
    const real = state.forum, D = await E.load(), w = E.who({ k: 'c', id: c.id });
    // 生成时 AI 写的：TA 评论、转发过的别人的帖（推荐）、草稿、关注的号、和网友的私信（只在这里看得到，不存进你的论坛；在这里删掉的记下，以后不再显示）
    // TA 公开发的帖生成时已经发进你的论坛了，下面 D.posts 里就有。TA 在这里刷出来的、点的赞、关注、私信存在查手机里（fo）；重新生成过（at 不一样）推荐那些换新
    const P0 = await (await import('./gen.js')).load(c), L = P0.apps.论坛 || {}, fo = P0.fo, same = !!fo && fo.at === L.at, hide = new Set(L.hide || []), rows = (L.rows || []).map((r, i) => [r, i]).filter(([r, i]) => r.slice(1).some(Boolean) && !hide.has(i));
    const of = k => rows.filter(([r]) => r[0] === k);
    const nt = word('forum.title.need') === 'no', post = ([, i], j, by, title, body, likes, dev, cmts, reposts) => { const [text, tr] = takeTr(body || ''); return { id: 'pk' + i, board: 'global', by, title: nt ? '' : takeTr(title || '')[0].slice(0, 40), text, tr, img: '', pic: '', rp: '', dev: String(dev || '').trim().slice(0, 16), likes: parseInt(likes) || 3 + (text.length * 7) % 90, cmts: parseInt(cmts) || 0, reposts: parseInt(reposts) || 0, floors: [], at: Date.now() - (j + 1) * 9e6 }; };
    const taMe = b => b.k === 'c' && b.id === c.id ? { k: 'me', id: 'ta' } : b;
    const net = (x, j) => post(x, j, taMe(E.nameBy(x[0][1] = E.nameZh(x[0][1] || '网友'), 'global') || { k: 'n', name: E.noNpc(x[0][1]).trim() || '网友' }), x[0][2], x[0][3], x[0][4], ...x[0].length < 8 ? [x[0][5]] : [x[0][7], x[0][5], x[0][6]]);   // 以前生成的少两格：第 6 格是来自   // 网名对得上手机里的人就是那个人
    const tree = of('树洞').map((x, j) => post(x, j, { k: 'me', id: 'ta', anon: true, no: 0 }, '', x[0][1]));
    const cut = t => t.split(/[、,，]/).map(x => x.trim()).filter(Boolean);
    const ta = { drafts: of('草稿').map((x, j) => post(x, j, { k: 'me', id: 'ta' }, x[0][1], x[0][2])), names: [c.name, c.nick, c.remark, nameOf(c)].filter(Boolean) };   // 有人 @ TA 的真名、备注也算 @ 到
    // 两个没起名的小号都叫「小号」：后面的加个数字，别认成一个人
    const dup = {}, mine = Object.fromEntries(real.accounts.map(a => { const n = E.accName(a); dup[n] = (dup[n] || 0) + 1; return [a.id, dup[n] > 1 ? n + dup[n] : n]; })), you = id => ({ k: 'n', name: mine[id] || mine.main }), back = Object.fromEntries(Object.entries(mine).map(([id, n]) => [n, id]));
    const unswap = by => by.k === 'me' && by.id === 'ta2' ? { k: 'n', name: real.people[c.id]?.alt, ...(by.op && { op: true }) } : by.k === 'me' && by.id === 'ta' ? { ...by, k: 'c', id: c.id } : by.k === 'n' && back[by.name] ? { ...by, k: 'me', id: back[by.name], name: undefined } : by;
    // TA 关注的：生成时 AI 写的（手机里的人只写 TA 认识的）；以前生成的没写，就只关注你的大号
    const fr = of('关注')[0], follows = same ? fo.follows : [...new Set([...fo?.follows || [], ...fr ? cut(takeTr(fr[0][1] || '')[0]).map(n => E.byName(n, 'global')).filter(b => !(b.k === 'c' && b.id === c.id)).map(b => b.k === 'n' && back[b.name] ? 'n:' + b.name : E.keyOf(b)) : ['n:' + mine.main]])];   // 重新生成过：AI 写的加上 TA 在这里自己点的
    const alt = real.people[c.id]?.alt;   // TA 的小号：在你的论坛里是个不认识的网友，在 TA 手机里是「我」的第二个号
    const swap = by => by && by.k === 'c' && by.id === c.id ? { ...by, k: 'me', id: 'ta' } : by && alt && by.k === 'n' && by.name === alt ? { k: 'me', id: 'ta2', ...(by.op && { op: true }) } : by && by.k === 'me' ? { ...by, id: undefined, ...you(by.id) } : by;
    const fix = o => ({ ...o, by: swap(o.by), ...(o.likers ? { likers: o.likers.map(swap) } : {}) });
    const dms = {}, yours = new Map();   // yours：TA 和你哪个号的私信（TA 这边新说的话写回你的论坛）
    // yours 的值：[你的号, 已经写回去几句, 你论坛里对方是谁（TA 的大号 c:id / 小号 n:小号名）]
    const tas = [['ta', 'c:' + c.id, { k: 'c', id: c.id }], ...alt ? [['ta2', 'n:' + alt, { k: 'n', name: alt }]] : []];
    real.accounts.forEach(a => tas.forEach(([t, w, by]) => yours.set(t + '>n:' + mine[a.id], [a.id, 0, w, by])));   // 你还没和 TA 私信过的号，TA 先发的也要写回去
    for (const [k, d] of Object.entries(D.dms || {})) { const [acc, who] = k.split('>'), t = tas.find(x => x[1] === who); if (t && mine[acc] && d.list.length) { const key = t[0] + '>n:' + mine[acc]; dms[key] = { by: you(acc), list: d.list.map(m => ({ ...m, me: !m.me })), sub: d.list.length }; yours.get(key)[1] = d.list.length; } }
    const own = (x, soft) => Object.entries(x || {}).forEach(([k, v]) => { if (!yours.has(k) && !(soft && dms[k])) dms[k] = v; });   // 和你的私信只认你论坛里那份，查手机存的、AI 编的都不能盖；soft：已经有的对话不换
    if (same) own(fo.dms);
    const pm = {};
    for (const [r] of of('私信')) { const [text, tr] = takeTr(r[3] || ''); const b0 = r[1] && E.byName(r[1], 'global'), by = b0?.anon ? { k: 'n', name: r[1].slice(0, 20) } : b0; if (text && by && !(by.k === 'c' && by.id === c.id)) (pm['ta>' + E.keyOf(by)] ||= { by, list: [] }).list.push({ me: /自己/.test(r[2]), text, tr }); }
    if (!same) { own(fo?.dms); Object.entries(pm).forEach(([k, d], j) => { d.list.forEach((m, i) => { m.at = Date.now() - (j * 3 + 1) * 36e5 - (d.list.length - i) * 6e4; }); }); own(Object.fromEntries(Object.entries(pm).map(([k, d]) => [k, { ...d, sub: d.list.length }])), true); }
    const over = { ...real.over }, decos = { ...real.decos, 'me:ta': real.decos['c:' + c.id], 'me:ta2': real.decos['n:' + alt] };
    real.accounts.forEach(a => { const k = 'n:' + mine[a.id]; over[k] = { avatar: a.avatar || (a.id === 'main' ? myAvatar() : ''), v: a.v || '', vip: a.vip || '', ip: a.ip }; decos[k] = real.decos['me:' + a.id]; });
    shadow.forum = real;
    state.forum = { ...real, accounts: [{ ...real.people[c.id], ...(real.over || {})['c:' + c.id], id: 'ta', as: 'c:' + c.id, name: w.name, avatar: w.avatar || '', v: w.v, vip: w.vip, ip: w.ip }, ...alt ? [{ id: 'ta2', name: alt, avatar: '', ...(real.over || {})['n:' + alt] }] : []], cur: 'ta', over, decos, seen: {}, ta, follows, npc: real.npc ||= {}, nzh: real.nzh ||= {},   // 剧情里的人的号是同一个世界的，记在你那份里
      bots: [...real.bots || [], ...(fo?.bots || []).filter(b => !(real.bots || []).some(x => x.id === b.id))], groups: [...real.groups || [], ...(fo?.groups || []).filter(g => !(real.groups || []).some(x => x.id === g.id))] };   // TA 那边刷出来的营销号、小组只记在 TA 这份
    // 你论坛里的帖，TA 这边只看得到：手机里的人发的、你发的（仅自己可见的除外）、TA 评论过的、@ 了 TA 的；你刷出来的网友帖不算 TA 的推荐
    const liked = new Set(fo?.liked || []), at = [...ta.names, w.name].map(n => '@' + n), me = f => f.by.k === 'c' && f.by.id === c.id;
    const rps = new Set([...fo?.posts || [], ...D.posts.filter(p => p.quiet && p.by.k === 'c' && p.by.id === c.id)].map(p => p.rp).filter(Boolean));   // TA 转发过的原帖
    const rel = p => p.by.k === 'c' || (p.by.k === 'me' && p.vis !== 'self') || (p.floors || []).some(me) || at.some(n => p.text.includes(n)) || rps.has(p.id) || (!!alt && p.by.k === 'n' && p.by.name === alt);
    const fx = p => ({ ...fix(p), floors: (p.floors || []).map(fix), liked: liked.has(p.id), likes: (p.likes || 0) + (liked.has(p.id) ? 1 : 0) });
    const keep = p => !(p.rp && /^pk\d/.test(p.rp)) && (p.liked || (p.by.k === 'me' && !p.by.anon) || (p.floors || []).some(f => f.by.k === 'me' && !f.g));   // 重新生成过：TA 自己发的、赞过的、评论过的留着（树洞是生成的，换新）
    // 推荐的帖：生成时写在它底下的评论、转发挂上去（你的号不能被替写）
    // 「推2」是生成时第 2 条推荐（删掉、空着的那几条占着位置，编号不错开）
    const recs = same ? [] : of('推荐').map(net), byId = new Map(recs.map(p => [p.id, p])), order = (L.rows || []).map((r, i) => r[0] === '推荐' ? byId.get('pk' + i) || null : undefined).filter(x => x !== undefined);
    if (!same) (await import('./gen.js')).hang(rows.map(x => x[0]), '推', order, E, new Set([myName(), ...Object.values(mine)]), taMe);
    const rp2 = recs.flatMap(p => { const r = (p.rps || []).map(f => E.rpPost(p, f)); delete p.rps; return r; });
    const mineP = same ? fo.posts : [...tree, ...recs, ...rp2, ...(fo?.posts || []).filter(keep).map(p => /^pk\d/.test(p.id) ? { ...p, id: 'kp' + p.id.slice(2) + '-' + fo.at } : p)];   // 旧的推荐帖换个 id，别和新生成的撞
    // 转发这些帖的也带上
    const s0 = D.posts.filter(rel), sid = new Set(s0.map(p => p.id)), shared = D.posts.filter(p => sid.has(p.id) || (p.quiet && sid.has(p.rp))), realIds = new Set(shared.map(p => p.id)), had = new Map(shared.map(p => [p.id, new Set((p.floors || []).map(f => f.id))]));
    // 在这里编辑了 TA 的主页：改了的写回你论坛里 TA 那个号（名字、简介、头像、认证、装扮…），两边是同一份
    const J = JSON.stringify, taAcc = state.forum.accounts, was = taAcc.map(a => ({ ...a })), deco0 = [J(decos['me:ta']), J(decos['me:ta2'])];
    const syncMe = () => { const F = shadow.forum ? state.forum : null; if (!F) return;
      taAcc.forEach((a, i) => { const key = i ? 'n:' + alt : 'c:' + c.id;
        for (const k of Object.keys(a)) if (k !== 'id' && k !== 'as' && J(a[k]) !== J(was[i][k])) { was[i][k] = a[k];
          if (k === 'name') { if (!i) (real.people[c.id] ||= {}).name = a[k]; } else ((real.over ||= {})[key] ||= {})[k] = a[k]; }   // 小号改名不跟（帖子上的名字对不上）
        const d = F.decos['me:' + a.id]; if (J(d) !== deco0[i]) { deco0[i] = J(d); real.decos[key] = d; } }); };
    let pq = Promise.resolve();
    const lent = { posts: [...mineP, ...shared.map(fx)], dms, fix: fx, real: realIds, meName: c.name || nameOf(c), meId: c.id, yours: Object.values(mine),
      // 存 TA 这份：先把要存的都拿好（退出时 state.forum 马上换回去），再写
      persist: () => {
        syncMe();
        const snap = { at: L.at, posts: lent.posts.filter(p => !realIds.has(p.id)), liked: lent.posts.filter(p => p.liked && realIds.has(p.id)).map(p => p.id), follows: [...state.forum.follows || []], bots: state.forum.bots, groups: state.forum.groups,
          dms: Object.fromEntries(Object.entries(lent.dms).filter(([k]) => !yours.has(k))) };
        return (pq = pq.catch(() => {}).then(async () => {   // 一次存一回：点赞、退出接连存时，同一句私信、同一层评论不写两遍
        const fl = {}, hd = id => had.get(id) || had.set(id, new Set()).get(id);
        for (const p of lent.posts) if (realIds.has(p.id)) { const add = (p.floors || []).filter(f => !hd(p.id).has(f.id)); if (add.length) fl[p.id] = add; }
        const say = [...yours].map(([k, v]) => [v, lent.dms[k]?.list || []]).filter(([v, l]) => l.length > v[1]).map(([v, l]) => [v, l.length, l.slice(v[1]).map(m => ({ ...m, me: !m.me }))]);
        await (await import('./gen.js')).edit(c.id, d => { d.fo = snap; });
        // TA 这边在你论坛的帖底下新出的评论、和你的私信里 TA 新说的：写回去（写成了才记下，失败了下次再写）
        if (Object.keys(fl).length) { await E.addFloors(Object.fromEntries(Object.entries(fl).map(([id, l]) => [id, l.map(f => ({ ...f, by: unswap(f.by) }))]))); for (const [id, l] of Object.entries(fl)) l.forEach(f => hd(id).add(f.id)); }
        for (const [v, n, l] of say) { await E.addDm(v[0] + '>' + v[2], v[3], l); v[1] = n; }
        }));
      },
      drop: async id => { if (/^pk\d+$/.test(id)) await (await import('./gen.js')).edit(c.id, d => { if (d.apps?.论坛?.at === L.at) (d.apps.论坛.hide ||= []).push(+id.slice(2)); }); }, regen };   // 进来以后又生成过：下标对不上新的那份，不记
    E.lend(lent);
    return lent;
  }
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
