// 用 TA 的身份打开你手机里的论坛、音乐：把数据临时换成「TA 是我、你是别人」的一份给那两个应用看，退出就换回来。
// 换的那份只在内存里：存盘存的一直是真的（store.shadow）。论坛里 TA 私下的（刷到的路人帖、点的赞、关注、仅自己可见的帖、陌生人私信）另存在查手机里（fo）；TA 用大号公开做的、剧情里的人发的放进你的论坛，两边是同一份；音乐什么都不存。
import { state, shadow, commit, nickOf } from '../../core/store.js';
import * as nav from '../../core/nav.js';
import { log } from '../../core/log.js';
import { myAvatar, myName } from '../../core/promptstore.js';
import { charLists } from '../../core/music.js';
import { nameOf, takeTr } from '../chat/engine.js';
import { word } from '../forum/looks.js';

// 打开借了数据的应用；它的首页退掉时把真的换回来
function show(el, back) { const old = el._onLeave; el._onLeave = () => { old && old(); back(); }; nav.push(el); }

/** 论坛：TA 的号是「我」，你的每个号变成一个普通网友（名字、头像、装扮照旧），你们互相关注；你发给 TA 的私信在 TA 的消息里 */
let queue = Promise.resolve();   // 一次只跑一个：刚生成完悄悄放帖的那次没跑完，点「论坛」的排在后面
export function forumAs(c, silent) { const r = queue.then(() => forumAs1(c, silent)); queue = r.catch(() => {}); return r; }
// silent：刚生成完，不打开，只把该放进你论坛的放过去。这时不把帖子借给论坛（E.lend）：你自己的论坛可能正开着、正在刷，不能动它手里那份
async function forumAs1(c, silent) {
  if (shadow.forum) return;
  const E = await import('../forum/engine.js'), { open, stopJobs } = await import('../forum/forum.js'), G = await import('./gen.js');
  const back = () => { state.forum = shadow.forum; delete shadow.forum; };
  function quit() { stopJobs(); const p = cur.persist(); back(); E.lend(null); commit('forum');
    p.catch(e => log('error', '查手机', '论坛没存上：' + e.message, e)); }
  const cur = await lend().catch(e => { if (shadow.forum) back(); throw e; });   // 半路出错：身份换回来
  if (!silent) return show(open(), quit);
  const p = cur.persist(); back(); if (cur.dirty) await E.save(); await p;

  async function lend() {
    const real = state.forum, D = await E.load(), w = E.who({ k: 'c', id: c.id });
    // 生成时 AI 写的：仅自己可见的帖、TA 刷到的别人的帖（推荐）、赞过哪几条、关注的号、和网友的私信
    // TA 大号发的、和你有关的（评论、私信）每次打开都直接读你论坛里的（D.posts / D.dms），两边一样。你在这里替 TA 点的赞、关注存在查手机里（fo）；重新生成过（at 不一样）推荐那些换新
    const P0 = await (await import('./gen.js')).load(c), L = P0.apps.论坛 || {}, fo = P0.fo, same = !!fo && fo.at === L.at, hide = new Set(L.hide || []), rows = (L.rows || []).map((r, i) => [r, i]).filter(([r, i]) => r.slice(1).some(Boolean) && !hide.has(i));
    // 以前的小号（ta2）：发的帖算成大号仅自己可见的；小号的评论、私信不要了
    if (fo) { fo.posts = (fo.posts || []).map(p => ({ ...p, ...(p.by.id === 'ta2' && { by: { k: 'me', id: 'ta' }, vis: 'self' }), floors: (p.floors || []).filter(f => f.by.id !== 'ta2') }));
      fo.dms = Object.fromEntries(Object.entries(fo.dms || {}).filter(([k]) => !k.startsWith('ta2>'))); }
    const of = k => rows.filter(([r]) => r[0] === k);
    const nt = word('forum.title.need') === 'no', post = ([, i], j, by, title, body, likes, dev, cmts, reposts) => { const [text, tr] = takeTr(body || ''); return { id: 'pk' + i, board: 'global', by, title: nt ? '' : takeTr(title || '')[0].slice(0, 40), text, tr, img: '', pic: '', rp: '', dev: String(dev || '').trim().slice(0, 16), likes: parseInt(likes) || 3 + (text.length * 7) % 90, cmts: parseInt(cmts) || 0, reposts: parseInt(reposts) || 0, floors: [], at: Date.now() - (j + 1) * 9e6, ...(L.fl && { fl: L.fl }) }; };   // fl：正文第几楼时写的
    const taMe = b => b.k === 'c' && b.id === c.id ? { k: 'me', id: 'ta' } : b;
    const net = (x, j) => post(x, j, taMe(E.nameBy(x[0][1] = E.nameZh(x[0][1] || '网友'), 'global') || { k: 'n', name: E.noNpc(x[0][1]).trim() || '网友' }), x[0][2], x[0][3], x[0][4], ...x[0].length < 8 ? [x[0][5]] : [x[0][7], x[0][5], x[0][6]]);   // 以前生成的少两格：第 6 格是来自   // 网名对得上手机里的人就是那个人
    const tree = of('树洞').map((x, j) => post(x, j, { k: 'me', id: 'ta', anon: true, no: 0 }, '', x[0][1]));
    const cut = t => t.split(/[、,，]/).map(x => x.trim()).filter(Boolean);
    const ta = { drafts: of('草稿').map((x, j) => post(x, j, { k: 'me', id: 'ta' }, x[0][1], x[0][2])), names: [c.name, c.nick, c.remark, nameOf(c)].filter(Boolean) };   // 有人 @ TA 的真名、备注也算 @ 到
    // 两个没起名的小号都叫「小号」：后面的加个数字，别认成一个人
    const dup = {}, mine = Object.fromEntries(real.accounts.map(a => { const n = E.accName(a); dup[n] = (dup[n] || 0) + 1; return [a.id, dup[n] > 1 ? n + dup[n] : n]; })), you = id => ({ k: 'n', name: mine[id] || mine.main }), back = Object.fromEntries(Object.entries(mine).map(([id, n]) => [n, id]));
    // TA 关注的：生成时 AI 写的（手机里的人只写 TA 认识的）；以前生成的没写，就只关注你的大号
    const fr = of('关注')[0], follows = same ? fo.follows : [...new Set([...fo?.follows || [], ...fr ? cut(takeTr(fr[0][1] || '')[0]).map(n => E.nameBy(E.nameZh(n), 'global') || { k: 'n', name: mine.main }).filter(b => !(b.k === 'c' && b.id === c.id)).map(b => b.k === 'n' && back[b.name] ? 'n:' + b.name : E.keyOf(b)) : ['n:' + mine.main]])];   // 重新生成过：AI 写的加上 TA 在这里自己点的
    const swap = by => by && by.k === 'c' && by.id === c.id ? { ...by, k: 'me', id: 'ta' } : by && by.k === 'me' ? { ...by, id: undefined, ...you(by.id) } : by;
    const myDev = by => by?.k === 'me' && !by.anon && real.accounts.find(x => x.id === by.id)?.dev;
    const fix = o => ({ ...o, by: swap(o.by), ...(!o.dev && myDev(o.by) && { dev: myDev(o.by) }), ...(o.likers ? { likers: o.likers.map(swap) } : {}) });
    const dms = {}, yours = new Set();   // yours：TA 和你哪个号的私信（只认你论坛里那份）
    const tas = [['ta', 'c:' + c.id]];
    real.accounts.forEach(a => tas.forEach(([t]) => yours.add(t + '>n:' + mine[a.id])));
    for (const [k, d] of Object.entries(D.dms || {})) { const [acc, who] = k.split('>'), t = tas.find(x => x[1] === who); if (t && mine[acc] && d.list.length) dms[t[0] + '>n:' + mine[acc]] = { by: you(acc), list: d.list.map(m => ({ ...m, me: !m.me })), sub: d.list.length }; }
    // 以前存的私信：对方名字里混着「[翻译：…]」「〔真名〕」的，换成干净的名字，和同一个人的那段并成一段
    // 匿名的不动；清完是你本人、是 TA 自己的那段不要了（v 为空）
    const clean = ([k, v]) => { if (v.by?.k !== 'n' || v.by.anon || /^匿名/.test(v.by.name || '')) return null; const b = E.nameBy(E.nameZh(v.by.name).replace(/\s*[\[【]\s*翻译[^\]】]*$/, ''), 'global');   // 以前存名字截过 20 个字：没合上的「[翻译：…」也去掉
      return !b || (b.k === 'c' && b.id === c.id) ? [k, null] : E.keyOf(b) !== E.keyOf(v.by) ? [k.split('>')[0] + '>' + E.keyOf(b), { ...v, by: b }] : null; };
    const own = (x, soft) => { const L = Object.entries(x || {}); L.forEach(([k, v]) => { if (!clean([k, v]) && !yours.has(k) && !(soft && dms[k])) dms[k] = v; });
      L.map(clean).filter(x => x && x[1]).forEach(([k, v]) => { if (yours.has(k)) return; if (!dms[k]) dms[k] = v; else if (!soft) dms[k] = { ...dms[k], list: [...dms[k].list, ...v.list].sort((a, b) => (a.at || 0) - (b.at || 0)) }; }); };   // 和你的私信只认你论坛里那份，查手机存的、AI 编的都不能盖；soft：已经有的对话不换
    if (same) own(fo.dms);
    const pm = {};
    for (const [r] of of('私信')) { const [text, tr] = takeTr(r[3] || ''); const b0 = r[1] && E.nameBy(E.nameZh(r[1]), 'global'), by = b0?.anon ? { k: 'n', name: r[1].slice(0, 20) } : b0; if (text && by && !(by.k === 'c' && by.id === c.id)) (pm['ta>' + E.keyOf(by)] ||= { by, list: [] }).list.push({ me: /自己/.test(r[2]), text, tr }); }
    if (!same) { own(fo?.dms); Object.entries(pm).forEach(([k, d], j) => { d.list.forEach((m, i) => { m.at = Date.now() - (j * 3 + 1) * 36e5 - (d.list.length - i) * 6e4; }); }); own(Object.fromEntries(Object.entries(pm).map(([k, d]) => [k, { ...d, sub: d.list.length }])), true); }
    const over = { ...real.over }, decos = { ...real.decos, 'me:ta': real.decos['c:' + c.id] };
    real.accounts.forEach(a => { const k = 'n:' + mine[a.id]; over[k] = { avatar: a.avatar || (a.id === 'main' ? myAvatar() : ''), v: a.v || '', vip: a.vip || '', ip: a.ip }; decos[k] = real.decos['me:' + a.id]; });
    // 熟人回你的帖（生成时列给 AI 的「我1」「我2」）：直接写在你论坛里那几条底下（趁身份还没换：认得出哪个是你、哪个是 TA）；同一楼只挂一次（pk）；只要评论，不要转发
    const mark = L.fl || L.at, mp = same ? [] : (L.my || []).map(id => D.posts.find(p => p.id === id && p.pk !== mark));
    if (mp.some(Boolean)) { G.hang(rows.map(x => x[0]).filter(r => r[0] === '评论'), '我', mp, E, new Set([myName(), ...Object.values(mine)])); mp.forEach(p => { if (p) p.pk = mark; }); }
    shadow.forum = real;
    state.forum = { ...real, accounts: [{ ...real.people[c.id], ...(real.over || {})['c:' + c.id], id: 'ta', as: 'c:' + c.id, name: w.name, avatar: w.avatar || '', v: w.v, vip: w.vip, ip: w.ip }], cur: 'ta', over, decos, seen: {}, ta, follows, npc: real.npc ||= {}, nzh: real.nzh ||= {},   // 剧情里的人的号是同一个世界的，记在你那份里
      bots: [...real.bots || [], ...(fo?.bots || []).filter(b => !(real.bots || []).some(x => x.id === b.id))], groups: [...real.groups || [], ...(fo?.groups || []).filter(g => !(real.groups || []).some(x => x.id === g.id))] };   // TA 那边刷出来的营销号、小组只记在 TA 这份
    // 推荐的帖：生成时写在它底下的评论、转发挂上去（你的号不能被替写）
    // 「推2」是生成时第 2 条推荐（删掉、空着的那几条占着位置，编号不错开）
    const recs = same ? [] : of('推荐').map(net).filter(p => !(p.by.k === 'n' && Object.values(mine).includes(p.by.name))).map(p => ({ ...p, dev: E.devFor(p.by, p.dev) })),   // AI 替你的号写的帖不要（你发的帖 TA 这边看的是你论坛里真的）；「来自」和这个人别处的一样
       byId = new Map(recs.map(p => [p.id, p])), order = (L.rows || []).map((r, i) => r[0] === '推荐' ? byId.get('pk' + i) || null : undefined).filter(x => x !== undefined);
    if (!same) (await import('./gen.js')).hang(rows.map(x => x[0]), '推', order, E, new Set([myName(), ...Object.values(mine)]), taMe);
    for (const n of of('点赞').flatMap(([r]) => String(r[1] || '').match(/\d+/g) || [])) { const p = order[n - 1]; if (p && !p.liked) Object.assign(p, { liked: true, lg: 1, likes: p.likes + 1 }); }   // 生成时写的 TA 赞过哪几条
    const rp2 = recs.flatMap(p => { const r = (p.rps || []).map((f, k) => ({ ...E.rpPost(p, f), id: p.id + 'r' + k, ...(p.fl && { fl: p.fl }) })); delete p.rps; return r; });   // 号码定死：放进你论坛时认得出是不是同一条
    const alts = rows.filter(([r]) => r[0] === '私密' || r[0] === '小号').map((x, j) => ({ ...post(x, j, { k: 'me', id: 'ta' }, '', x[0][1], x[0][3]), at: x[0][2], ...(x[0][4] && { st: x[0][4] }), likes: 0, vis: 'self', hid: 1 }));   // 仅自己可见（以前的小号帖也算）；hid：TA 自己发的不进推荐，在「我」里看
    // 重新生成过：正文还在同一楼，上一批换掉（赞过、TA 评论过的留着）；楼变了旧的都留着。留下的换个 id，别和新生成的撞（转发跟着原帖走）
    const reid = id => /^pk\d/.test(id) ? 'kp' + id.slice(2) + '-' + fo.at : id, olds = same ? [] : (fo?.posts || []).filter(p => G.stays(p, L.fl)), oid = new Set(olds.map(p => p.id));
    const mine0 = same ? fo.posts : [...tree, ...alts, ...recs, ...rp2, ...olds.filter(p => !/^pk\d/.test(p.rp || '') || oid.has(p.rp)).map(p => ({ ...p, id: reid(p.id), ...(p.rp && { rp: reid(p.rp) }) }))].slice(0, 200);   // 最多留 200 条，旧的先掉
    // 放进你的论坛（不进你的推荐，点那个人的主页看得到）：剧情里的人发的帖、TA 用大号转发 / 评论过的帖连着那条转发；以前生成的打开时补放
    const pre = 'px' + c.id + '_', rid = id => pre + (/^pk\d/.test(id) ? L.at + '_' : '') + id, unTa = b => b.k === 'me' && b.id === 'ta' && !b.anon ? { ...b, k: 'c', id: c.id } : b.k === 'bot' && !(real.bots || []).some(x => x.id === b.id) ? { k: 'n', name: E.who(b).name } : b;   // 只在 TA 那份里的营销号：放过去当普通网友
    const story = b => b.k === 'c' || (b.k === 'n' && !!real.npc?.[b.name]?.who), M = new Set(mine0.filter(p => !p.by.anon && p.vis !== 'self' && (story(unTa(p.by)) || (p.floors || []).some(f => f.by.k === 'me' && !f.by.anon))).map(p => p.id));
    const has = new Set(mine0.map(p => p.id)); mine0.forEach(p => { if (M.has(p.id) && has.has(p.rp)) M.add(p.rp); }); mine0.forEach(p => { if (p.rp && M.has(p.rp)) M.add(p.id); });
    // 正文还在同一楼又生成了一遍：上一批放过去的换掉（你赞过、评论过的，在 TA 手机里亲手赞过、评论过的，还被留下的帖转发着的留着；lg：生成时写的赞，不算亲手）
    const hand = new Set((fo?.liked || []).filter(id => !(fo.lg || []).includes(id))), kept = p => p.liked || hand.has(p.id) || (p.floors || []).some(f => f.by.k === 'me' || (f.by.k === 'c' && f.by.id === c.id && !f.g));
    const gone = new Set(same || !L.fl ? [] : D.posts.filter(p => p.id.startsWith(pre) && p.pfl === L.fl && !kept(p)).map(p => p.id));
    D.posts.forEach(p => { if (!gone.has(p.id) && p.rp) gone.delete(p.rp); });
    if (gone.size) D.posts = D.posts.filter(p => !gone.has(p.id));
    const liked0 = [], lg0 = [...fo?.lg || []], out = mine0.filter(p => M.has(p.id)).map(({ liked: lk, lg, fl, ...p }) => { if (lk) liked0.push(rid(p.id)); if (lk && lg) lg0.push(rid(p.id));
      return { ...p, id: rid(p.id), ...(p.rp && M.has(p.rp) && { rp: rid(p.rp) }), by: unTa(p.by), floors: (p.floors || []).map(f => ({ ...f, by: unTa(f.by) })), likes: p.likes - (lk ? 1 : 0), hid: 1, ...(fl && { pfl: fl }) }; }).filter(p => !D.posts.some(x => x.id === p.id));
    const dirty = !!(out.length || gone.size || mp.some(Boolean));
    if (dirty) { D.posts.unshift(...out); if (!silent) await E.save(); }   // 悄悄放的那次等身份换回来再存（forumAs1）
    const mineP = mine0.filter(p => !M.has(p.id));
    // 你论坛里的帖，TA 这边只看得到：手机里的人发的、你发的（仅自己可见的除外）、TA 评论过的、@ 了 TA 的、从 TA 这边放过去的（px 开头）；你刷出来的网友帖不算 TA 的推荐
    const liked = new Set([...fo?.liked || [], ...liked0]), at = [...ta.names, w.name].map(n => '@' + n), me = f => f.by.k === 'c' && f.by.id === c.id;
    const rps = new Set([...fo?.posts || [], ...D.posts.filter(p => p.quiet && p.by.k === 'c' && p.by.id === c.id)].map(p => p.rp).filter(Boolean));   // TA 转发过的原帖
    const rel = p => p.by.k === 'c' || (p.by.k === 'me' && p.vis !== 'self') || (p.floors || []).some(me) || at.some(n => p.text.includes(n)) || rps.has(p.id) || p.id.startsWith(pre);
    const fx = p => ({ ...fix(p), floors: (p.floors || []).map(fix), liked: liked.has(p.id), likes: (p.likes || 0) + (liked.has(p.id) ? 1 : 0), ...(swap(p.by).k === 'me' ? { hid: 1 } : p.id.startsWith(pre) && { hid: 0 }) });   // 放过去时标了不进你的推荐，TA 这边照常刷得到
    // 转发这些帖的也带上
    const s0 = D.posts.filter(rel), sid = new Set(s0.map(p => p.id)), shared = D.posts.filter(p => sid.has(p.id) || (p.quiet && sid.has(p.rp))), realIds = new Set(shared.map(p => p.id));
    // 在这里编辑了 TA 的主页：改了的写回你论坛里 TA 那个号（名字、简介、头像、认证、装扮…），两边是同一份
    const J = JSON.stringify, taAcc = state.forum.accounts, was = taAcc.map(a => ({ ...a })), deco0 = [J(decos['me:ta'])];
    const syncMe = () => { const F = shadow.forum ? state.forum : null; if (!F) return;
      taAcc.forEach((a, i) => { const key = 'c:' + c.id;
        for (const k of Object.keys(a)) if (k !== 'id' && k !== 'as' && J(a[k]) !== J(was[i][k])) { was[i][k] = a[k];
          if (k === 'name') (real.people[c.id] ||= {}).name = a[k]; else ((real.over ||= {})[key] ||= {})[k] = a[k]; }
        const d = F.decos['me:' + a.id]; if (J(d) !== deco0[i]) { deco0[i] = J(d); real.decos[key] = d; } }); };
    const lent = { dirty, posts: [...mineP, ...shared.map(fx)], dms, real: realIds, meName: c.name || nameOf(c), meId: c.id, yours: Object.values(mine),
      // 存 TA 这份：先把要存的都拿好（退出时 state.forum 马上换回去），再写
      persist: () => {
        syncMe();
        const snap = { at: L.at, posts: lent.posts.filter(p => !realIds.has(p.id)), liked: lent.posts.filter(p => p.liked && realIds.has(p.id)).map(p => p.id), lg: lg0, follows: [...state.forum.follows || []], bots: state.forum.bots, groups: state.forum.groups,
          dms: Object.fromEntries(Object.entries(lent.dms).filter(([k]) => !yours.has(k))) };
        const w = () => G.edit(c.id, d => { d.fo = snap; });
        return w().catch(() => new Promise(r => setTimeout(r, 2000)).then(w));   // 存不上：隔一会儿拿同一份再试一次（退出后 state.forum 已经换回你的，不能重新取）
      } };
    if (!silent) E.lend(lent);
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
  const recent = [...new Set(R.filter(r => r[0] === '最近').map(r => song(r[1])).filter(Boolean))], history = ((R.find(r => r[0] === '搜索') || [])[1] || '').replace(/\s*[[［【]翻译[:：][\s\S]*$/, '').split(/[、,，]/).map(x => x.trim()).filter(Boolean).slice(0, 10);
  const plays = Object.fromEntries((c.rank || []).map(x => [x.s.id, { n: x.n, s: x.s, t: Array(x.w).fill(c.rankAt) }]));
  const own = { profile: { nick: nickOf(c, 'music') || c.name || nameOf(c), avatar: c.avatar || '', sign: '', bg: '', fans: parseInt(info[1]) || 0, lv: parseInt(info[2]) || 1 }, liked: fav ? [...fav.songs] : [], lists: L.filter(l => l !== fav).map(l => ({ ...l, songs: [...l.songs] })),
    asId: c.id, likedInfo: null, recent, history, local: [], plays, follows: [...c.follows || fol.split(/[、,，/]/).map(x => x.trim()).filter(Boolean)], heard: (parseFloat(info[3]) || 0) * 3600, storySongs: false };
  shadow.music = real;
  state.music = new Proxy(real, { get: (t, k) => k in own ? own[k] : t[k], set: (t, k, v) => { (k in own ? own : t)[k] = v; return true; }, has: (t, k) => k in own || k in t });
  show(open(), () => { state.music = shadow.music; delete shadow.music; commit('music'); });
}
