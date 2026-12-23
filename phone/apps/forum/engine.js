// 论坛的数据和找 AI。号、bot、地区这些小的放 state.forum（跟着窗口走）；帖子大，放 kv 的 forum:窗口。
// 两种调用：刷一批帖（forumFeed）、出楼层（forumThread），点一下只调一次
import { uid } from '../../core/util.js';
import { state, shadow, win, kvGet, kvSet, commit, contact, chatForContact, friends, nickOf } from '../../core/store.js';
import { generate, resolveConn, splitEn, imgEnRule } from '../../core/api.js';
import { photoBook, urlOf } from '../../core/photos.js';
import { compose, myName, myNick, myAvatar } from '../../core/promptstore.js';
import { storyText, C } from '../../core/context.js';
import { floorNo } from '../../core/bridge.js';
import { langName, langFor, fillZh } from '../../core/translate.js';
import { word, hasGroups } from './looks.js';
import { log } from '../../core/log.js';
import * as time from '../../core/time.js';
import { nameOf, personaOf, worldBlock, takeTr, trHow } from '../chat/engine.js';
import { loadSets } from './dress.js';

export const F = () => state.forum;
export const A = () => state.apps.forum;
export const BOARDS = ['follow', 'local', 'global'];   // 匿名区去掉了（作者定的：想匿名就用小号）；以前的匿名帖挪到全球，还是显示匿名

/* ---------- 帖子存在 kv ---------- */
let D = null, Dkey = null, unread = false;   // unread：这次没读出来，手里是一份空的——能看能点，但不存回去（不然把原来的盖掉），下次再读
export async function load() {
  await loadSets();   // 列表画出来就要用到装扮（头像框、卡片背景）
  if (D && Dkey === win.key && !unread) return D;
  const k = win.key; let d = null;
  try { d = await kvGet('forum:' + k); unread = false; } catch (e) { log('warn', '论坛', '读不到帖子：' + e.message); unread = true; }
  Dkey = k; D = d || { posts: [], dms: {} };
  D.posts.forEach(p => { if (p.board === 'anon') p.board = 'global'; });
  return D;
}
let lent = false;
/** 查手机：借一份换了身份的帖子给论坛看（d 空 = 还回去，下次重新读真的）；借着的时候不存盘 */
export function lend(d) { lent = !!d; D = d || null; unread = false; if (d) Dkey = win.key; }
export const isLent = () => lent;
export async function save() { if (!D || unread) return;   // 查手机里出评论、生图还没回来就退出了：借的那份已经还了，别拿空的去存
  if (!lent) await kvSet('forum:' + Dkey, D); else await D.persist?.().catch(e => log('error', '查手机', '论坛没存上：' + e.message, e)); commit('forum'); }   // 借着时：TA 那份存到查手机里（as.js）
export const isReal = id => lent && !!D.real?.has(id);   // 查手机里：这条是你论坛里本来就有的
// 查手机里「我」是 TA：提示词里说「我」的地方换成 TA；你的号是别人，不能替你写
const meN = () => (lent && D.meName) || myName(), yours = () => (lent && D.yours) || [];
export const meName = meN, isYours = by => !!by && by.k === 'n' && yours().includes(by.name);
export const postOf = id => D && D.posts.find(p => p.id === id);
// 论坛上真有的号的网名（@ 翻译时对照用）：我的号、手机里的人、营销号、见过的网友
export const knownNames = () => D ? [...new Set([...F().accounts.map(accName), ...onForum().map(x => who({ k: 'c', id: x.id }).name), ...(F().bots || []).map(b => b.name), ...Object.keys(F().npc || {}),
  ...D.posts.flatMap(p => [p.by, ...(p.floors || []).map(f => f.by)]).filter(b => b.k === 'n' && !b.anon && b.name).map(b => b.name)])].filter(Boolean) : [];
/** 别人转发了这条：就是那个人主页上的一条帖（quiet：不进推荐，只在 TA 主页、关注、这条帖的「转发」里看得到） */
export const rpPost = (p, f) => { const { op, ...by } = f.by.op ? p.by : f.by; return { id: uid('fp'), board: p.board === 'anon' ? 'global' : p.board, by, title: '', text: f.text, tr: f.tr || '', img: '', pic: '', rp: p.id, dev: '', likes: f.likes || 0, cmts: 0, reposts: 0, floors: null, at: f.at, ...(f.st && { st: f.st }), quiet: 1 }; };
const rpOut = p => { const r = (p.rps || []).map(f => rpPost(p, f)); delete p.rps; p.reposts = Math.max(p.reposts || 0, r.length); return r; };
export const repostsOf = id => D ? D.posts.filter(p => p.rp === id) : [];
/** 清掉这个窗口的帖子、私信、热搜、剧情里的人记下的网名（我的号、装扮、关注、营销号不动） */
export async function wipe() { if (lent) throw new Error('先退出 TA 的手机'); await load(); D.posts = []; D.dms = {}; F().hot = []; F().hotMine = []; F().npc = {}; await save(); }
/** 删帖（TA 的手机里不能删） */
export async function removePost(id) { D.posts = D.posts.filter(p => p.id !== id); orphan(D); return save(); }
// 最多留 300 条：超了删最旧的。我发的、投的稿、赞过的、评论过的、转发过的、关注的人发的，手机里的人评论、转发过的不删（这些加起来超了也都留着）
function prune() {
  const fol = new Set(F().follows || []), rp = new Set(D.posts.filter(p => p.by.k === 'me' || (p.quiet && p.by.k === 'c')).map(p => p.rp).filter(Boolean));   // 我转发的、手机里的人转发的
  const keep = p => p.by.k === 'me' || p.sub || p.liked || rp.has(p.id) || fol.has(keyOf(p.by)) || (p.floors || []).some(f => f.by.k === 'me' || f.by.k === 'c');
  while (D.posts.length > 300) { const i = D.posts.findLastIndex(p => !keep(p)); if (i < 0) break; D.posts.splice(i, 1); }
  orphan(D);
}
// 原帖没了（删了、挤掉了），别人转发它的那几条也不留；我自己转发的留着（显示原帖已删除）
const orphan = d => { const ids = new Set(d.posts.map(p => p.id)); d.posts = d.posts.filter(p => !p.quiet || ids.has(p.rp)); };

const platform = () => `这是一个像「${word('forum.platform')}」的平台，照那里的人说话的方式写，像真网友那样时不时带表情（直接写 emoji）。` + ({ yes: '每条帖子都要有标题。', no: '不用写标题。' }[word('forum.title.need')] || '');

/* ---------- 小组：本地、全球、匿名区三个版块各有个按世界观起的名字；另外还有 AI 起的小组（微博叫超话、推特叫社群） ---------- */
const BASE = { local: '本地', global: '全球', anon: '匿名' };
export function groupOf(id) {
  const g = F().groups.find(x => x.id === id);
  return BASE[id] ? { id, name: word('forum.tab.' + id), intro: '', ...g, base: true } : g || null;
}
export const boards = () => [...['local', 'global'].map(groupOf), ...F().groups.filter(g => !BASE[g.id])];
export const groupName = id => (groupOf(id) || {}).name || '';

/* ---------- 谁是谁 ---------- */
const P = id => F().people[id] || {};
export const onForum = () => friends().filter(c => !P(c.id).off);
export const netName = c => P(c.id).name || nickOf(c, 'forum') || c.name || nameOf(c);
export const isV = c => P(c.id).v === true ? 'y' : P(c.id).v || '';
export const botOf = id => F().bots.find(b => b.id === id);
/* 我的号：main 是大号；name 空着就用手机里我的网名 */
export const accOf = id => F().accounts.find(a => a.id === id);
export const curAcc = () => accOf(F().cur) || F().accounts[0];
export const accName = a => (a && a.name) || (a && a.id === 'main' ? myNick() : '小号');
/** 我现在发东西用的 by；匿名区里发的是匿名 */
export const meBy = anon => ({ k: 'me', id: curAcc().id, ...(anon ? { anon: true, no: 0 } : {}) });
/** 帖子、楼层上的 by → 显示用的 { name, avatar, v } */
// 会员：自己选过的照选的；没选过的有认证的号多半是 VIP / SVIP（同一个号每次一样），没认证的没有
const club = (x, id, v) => x?.vip ?? (v ? ['vip', 'svip', 'vip'][[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3] : '');
/** 「来自」哪个设备：手机里的人、认出来的剧情里的人，第一次写了就记在 TA 身上，以后每条都一样（路人各写各的） */
export const devFor = (by, dev = '') => { const r = by.k === 'c' ? F().people[by.id] ||= {} : by.k === 'n' && F().npc?.[by.name]?.who ? F().npc[by.name] : null; return r ? r.dev ||= dev : dev; };
export const keyOf = by => by.k === 'me' ? 'me:' + by.id : by.k === 'n' ? 'n:' + by.name : (by.k === 'bot' ? 'b:' : 'c:') + by.id;
/** 我在主页上给别人改过的资料（名字、头像、V、会员、简介、认证、小字、数字、IP 属地、头像框）；没改过是空的 */
export const over = by => (F().over ||= {})[keyOf(by)] || {};
// 不是中文的网名：AI 第一次写成「网名[翻译：中文意思]」，记下中文（右上角「译」切到中文时名字也换；@ 的还是原名）
export function nameZh(s) {
  const m = /^((?:\d+\s*楼\s*)?[^:：\[【]{1,40}?)\s*[\[【]\s*翻译\s*[:：]\s*([^\]】:：]{1,30})[\]】]/.exec(s || ''); if (!m) return s;
  const n = strip(noNpc(m[1].replace(/^\d+\s*楼\s*/, ''))), z = m[2].trim(); if (n && z && z !== n) (F().nzh ||= {})[n] = z;
  return m[1] + s.slice(m[0].length);
}
export function who(by) {
  const w = who0(by), o = !by.anon && by.k !== 'me' ? over(by) : {};
  const zc = by.k === 'c' && contact(by.id)?.nickCn?.forum, zh = by.anon || o.name || A().nameTr === false || (by.k === 'c' && P(by.id).nm) ? '' : zc && zc !== w.name ? zc : F().nzh?.[w.name] || '';
  return { ...w, zh, name: o.name || w.name, avatar: o.avatar || w.avatar, v: by.k === 'bot' ? o.v || w.v : o.v ?? w.v, vip: o.vip ?? w.vip, ip: o.ip ?? w.ip };
}
function who0(by) {
  if (by.anon) return { name: by.no ? `匿名 ${by.no} 号` : '匿名', anon: true };
  if (by.k === 'bot') { const b = botOf(by.id); const v = b && (b.v || (b.fans >= 2e5 ? 'r' : 'y')); return b ? { name: b.name, avatar: b.avatar, v, vip: club(b, b.id, v), sub: b.topic } : { name: by.name || '已删除的号' }; }
  if (by.k === 'me') { const a = accOf(by.id); return a ? { name: accName(a), avatar: a.avatar || (a.id === 'main' ? myAvatar() : ''), me: true, v: a.v || '', vip: a.vip || '', ip: a.ip || '', dev: a.dev || '' } : { name: '已注销', me: true }; }
  if (by.k === 'c') { const c = contact(by.id); return c ? { name: netName(c), avatar: c.avatar, v: isV(c), vip: club(P(c.id), c.id, isV(c)), bio: P(c.id).bio || '', cert: P(c.id).cert || '' } : { name: by.name || '用户' }; }
  return { name: by.name || '网友', ...netV(by.name || ''), bio: F().npc?.[by.name]?.bio || '', cert: F().npc?.[by.name]?.cert || '' };
}
// 网友：同一个名字每次一样，三成左右有认证（黄 V 多，蓝 V、橙 V 少），有认证的多半是会员，没认证的也有两成多是会员
const netV = n => { const s = [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), v = ['y', 'y', 'y', 'b', 'r'][s % 16] || ''; return { v, vip: v ? club(null, n, v) : ['vip', 'svip'][(s >>> 4) % 8] || '' }; };
const strip = n => String(n || '').replace(/[（(][^）)]*[）)]/g, '').trim();
// 剧情里的人在论坛的号：AI 写成「网名〔真名〕」，记下这个号是谁（第一次出现就定下来，以后你的论坛、TA 手机里都用这个号，见 atMe）
export const noNpc = s => String(s || '').replace(/〔[^〕]{1,12}〕/g, '');   // 正文里混进来的〔真名〕不显示
// 名字带〔真名〕：真名是手机里的人 → 就是 TA 那个号（不另开号）；是你 → 不要（不替你写）；别的剧情里的人 → 记下这个网名是谁
export function nameBy(raw, board) {
  const m = /〔([^〕]{1,12})〕/.exec(raw || ''), s = m ? raw.replace(m[0], '') : raw, real = m && m[1].trim();
  if (real) {
    if ([myName(), ...(shadow.forum || state.forum).accounts.map(accName)].includes(real)) return null;
    if (board === 'anon' || /^匿名/.test(strip(s))) return byName(s, board);   // 匿名就是匿名，不认出是谁
    const c = onForum().find(x => [x.name, x.nick, x.remark, nameOf(x)].filter(Boolean).includes(real));
    if (c) { const a = F().accounts.find(x => x.as === 'c:' + c.id); return a ? { k: 'me', id: a.id } : { k: 'c', id: c.id }; }   // 查手机里 TA 就是「我」
    const had = nicks().find(([k, x]) => x.who === real && (x.man || okNick(k, real)));   // 以前出现过：还用第一次的网名
    if (had) return byName(had[0], board);
    const n = strip(s); if (n && board !== 'anon') ((F().npc ||= {})[n] ||= {}).who = real;
  }
  return byName(s, board);
}
// 拿真名里的字、「网友」「路人」这种当网名的不算数，等起了像样的再定
const okNick = (n, real) => !real.includes(n) && !/^(网友|路人|匿名|用户)/.test(n);
// 剧情里的人记下的号：你在「编辑资料」里亲手认的（man）排前面、一定算数
const nicks = () => Object.entries(F().npc || {}).sort((a, b) => !!b[1].man - !!a[1].man);
export const fixedNpc = () => { const m = new Map(); for (const [n, x] of nicks()) if (x.who && (x.man || okNick(n, x.who)) && !m.has(x.who)) m.set(x.who, n); return [...m].slice(-40).map(([w, n]) => `${w} → ${n}`); };
export function byName(raw, board) {
  const n = strip(raw);
  if (board === 'anon' || /^匿名/.test(n)) return { k: 'n', anon: true, no: +((/(\d+)/.exec(n) || [])[1]) || 0 };
  const b = F().bots.find(x => x.name === n); if (b) return { k: 'bot', id: b.id };
  const c = state.contacts.find(x => [x.name, x.nick, x.remark, netName(x), nameOf(x)].filter(Boolean).includes(n)); if (c) return { k: 'c', id: c.id };
  return { k: 'n', name: n.slice(0, 20) || '网友' };
}

/* ---------- 语言 ---------- */
const isZh = l => !l || l === 'zh-CN' || l === 'zh-TW';
// 这个版会不会有不是中文的帖（全球版混着英文；别的版看论坛选的语言）：会的话 AI 漏了中文的用免费机翻补（fillZh）
const mayForeign = board => board !== 'anon';
// 每个人说自己的话（照世界观和 TA 是哪国人），不是中文的一定带中文；tr：外语的怎么写（帖子另起一行，楼层同一行）
function langRule(board, tr) {
  if (board === 'anon') return '';
  const l = langFor('forum');   // 设置 → 语言：论坛选的，没选跟着总的
  return `\n- 每个人用自己的母语发帖、说话：照这个世界在哪、TA 是哪国人来（故事在日本，日本人就说日语；外国人说自己国家的话）${isZh(l) ? '' : `；这里大多数人说${langName(l)}`}；这个世界里没有的语言不用。一条帖、一层评论只用一种语言。不是用中文说的，${tr}：中文意思每一条都要有，一律翻成中文。`;
}

/* ---------- 刷帖 ---------- */
function boardText(id) {
  const g = groupOf(id), nm = g && g.intro ? `「${g.name}」（${g.intro}）` : '';
  if (id === 'local') return `${F().region || '故事发生的地方'}本地版${nm}：当地人聊当地的事，剧情里的熟人也可能出现`;
  if (id === 'global') return `全球版${nm}：各地的人都在看的大事、热门话题`;
  if (id === 'anon') return `匿名区${nm}：没人知道谁是谁，爆料、吐槽、怪事、不敢实名说的话；作者一律写「匿名」`;
  if (id === 'follow') return '关注：只由下面「可以发的号」里的人发';
  if (id === 'all') return `各个小组里的帖子：每条都发在下面这些小组之一，用「小组：名字」写明\n${boards().filter(x => x.id !== 'anon').map(x => `- ${x.name}${x.intro ? '：' + x.intro : ''}`).join('\n')}`;
  return `「${g.name}」${word('forum.group')}${g.intro ? '：' + g.intro : ''}；发帖的是对这个感兴趣的人`;
}
const BOT_RULES = `
营销号的名字要这样起：
- 是一句话，不是一个词；像无意中听到的一句心里话，或者半句没说完的故事；多用「我」「你」「她」「他」，有个说话的人。
- 不直接说主题，绕着说，看了内容才明白为什么叫这个。
- 两种味道都要有：一种轻轻的、有点酸有点怅然；一种好笑的：嘴硬、委屈、认怂、撒娇。
- 6～14 个字，不带「bot」「君」「酱」「小助手」这种后缀；用这个世界里的东西写，不用现实里的品牌、名人、真实账号名。
- 主题跟着这个世界走（现代都市可以有恋爱、打工、美食；古风、奇幻世界换成那个世界里会有的）。`;
function setup(board, plain = true) {   // plain：普通刷新（点名话题、只让谁发的那种不顺带换热搜、来私信）
  const f = F(), out = [], rules = [];
  if (!f.region) out.push('地区：地名（按正文判断故事发生在哪）');
  if (f.bots.length < 6 && board !== 'anon') { out.push(`号｜名字｜主题｜一句简介（带上「XX博主」，XX 是它的主题）（再起 ${6 - f.bots.length} 个营销号，一行一个）`); rules.push(BOT_RULES); }
  if (board === 'global' && plain) out.push('热榜｜话题｜热度数字｜标（最多 10 行，从热到冷。六七条是最近的事里外面的人真能知道的那部分引出来的话题：公共场合发生的、传开了的、官方通报的，路人怎么叫就怎么写；夹三四条不相干的日常话题：吃的、天气、流行的梗、广告。热搜是所有人都看得到的大榜：这个世界里普通人不知道的东西（超自然的力量和怪物、秘密组织、圈内才懂的词和称号）不能出现在话题里，普通人只会把它当成地震、爆炸、事故、失踪、怪谈来议论，话题照他们看到的样子写。「标」只给其中四五条写，一个字：爆 / 热 / 新 / 荐，别的空着。下面写的帖子里，热搜前三条各至少有一条正文带上「#话题#」，话题一字不差照抄）');
  // 手机里的人还没有论坛网名的（现在显示的是真名）：让 AI 各起一个，记到 TA 身上
  const bare = board === 'anon' || lent ? [] : crowd().filter(noNick);
  if (bare.length) out.push(`网名｜真名｜网名（给 ${bare.map(c => c.name || nameOf(c)).join('、')} 各起一个论坛网名，一行一个，照下面论坛体里起网名的规矩；起了以后帖子、评论里 TA 就用这个网名）`);
  if (board === 'global' && plain) out.push(`圈内榜｜话题｜热度数字｜标（最多 8 行：${meN()} 自己那个圈子里（照世界观和 TA 的身份：同行、同好、内部的人）正在议论的事，可以用圈内才懂的词，外人看不懂也没关系；不和上面的热榜重复；「标」同上）`);
  if (board === 'global' && plain && !lent) { const mineP = D.posts.filter(p => p.by.k === 'me' && p.by.id === curAcc().id && !p.by.anon && !p.quiet && p.vis !== 'self' && !VISN[p.vis] && p.text.trim()).slice(0, 2).map(p => (p.tr || p.text).replace(/\n/g, ' ').slice(0, 40));
    out.push(`私信｜对方的网名｜这个号的简介（一句话，和 TA 找上门的事对得上）｜TA 主页上最近发的一条帖（也对得上：招人的发招聘、卖东西的发广告、粉丝发追星日常…）｜私信内容（0～3 行，一行一个人：不认识的人主动发给 ${meN()} 的第一句私信，发广告推销的、骗子、问号卖不卖的、路过想搭讪的…${mineP.length ? `，也可以是看了 ${meN()} 发的帖找上门的（TA 最近发过：${mineP.join('；')}）` : ''}；熟人、剧情里的人不发私信；不是每次都有，没有就不写${F().cur !== 'main' ? `。例外：熟人里要是有谁从小号「${accName(curAcc())}」最近发的帖、评论里看出来像 ${meN()}，可以发一行私信来问这是不是 TA 的小号（最多一个人，对方的网名写上面列的那个）` : ''}）`); }
  const need = hasGroups() ? ['local', 'global'].filter(id => !f.groups.some(g => g.id === id)) : [], more = hasGroups() && f.groups.filter(g => !BASE[g.id]).length < 3;
  if (need.length || more) out.push(`小组｜${need.map(id => BASE[id]).concat(more ? ['新'] : []).join('/')}｜名字｜一句简介｜人数（${need.length ? `给${need.map(id => BASE[id] + '版').join('、')}各起一个这个世界里的名字` : ''}${need.length && more ? '；' : ''}${more ? '再按这个世界起 3～5 个大家会去的兴趣小组，写「小组｜新｜…」' : ''}）`);
  return out.length ? `\n\n先写下面这些行，写完单独一行 === 再写帖子：\n${out.join('\n')}${rules.join('')}` : '';
}
function posters(board, only, book) {
  if (board === 'anon') return '（匿名区：不写名字）';
  const fol = new Set(F().follows || []);
  const bots = F().bots.filter(b => !only || only.includes('b:' + b.id) || (board === 'follow' && fol.has('b:' + b.id)));
  // 查手机里「我」就是 TA：不把 TA 列成可以发帖的号（列了 AI 就替 TA 发，发了又得丢掉，白占名额）
  const cs = onForum().filter(c => !(lent && c.id === D.meId) && (!only || only.includes('c:' + c.id) || (board === 'follow' && fol.has('c:' + c.id))));
  return [...bots.map(b => `- ${b.name}｜营销号（有认证），主题：${b.topic}`),
    ...cs.map(c => `- ${netName(c)}｜真名：${c.name || nameOf(c)}${isV(c) ? '｜有认证' : ''}${personaOf(c) ? '｜' + personaOf(c).slice(0, 200).replace(/\n/g, ' ') : ''}${book && book.line(c.id) ? `\n  TA 的照片：${book.line(c.id)}` : ''}`),
    ...only ? [] : ['- 没列在上面、但设定和最近的事里有的人（同学、同事、前后辈、家人、对头…）也都有自己的号，照样发帖、评论：名字写成「网名〔真名〕」']].join('\n') || '（没有）';
}
/** 这次点名出场的剧情里的人（2～3 个）：上论坛的熟人 + 论坛认出来的人（熟人页里能关掉）；skip：不点这个联系人 */
export function cast(skip) {
  const m = new Map([...onForum().filter(c => c.id !== skip).map(c => [c.name || nameOf(c), netName(c)]), ...Object.entries(F().npc || {}).filter(([, x]) => x.who && !x.off).map(([n, x]) => [x.who, n])]);
  const L = [...m].map(([r, n]) => `${r}（网名「${n}」）`);
  for (let i = L.length - 1; i > 0; i--) { const j = rnd(i + 1); [L[i], L[j]] = [L[j], L[i]]; }
  return L.slice(0, 2 + rnd(2));
}
const num = s => { const m = /([\d.]+)\s*([万wWkK])?/.exec(s || ''); if (!m) return 0; const v = parseFloat(m[1]) * ({ 万: 1e4, w: 1e4, W: 1e4, k: 1e3, K: 1e3 }[m[2]] || 1); return Math.round(v); };
const rnd = n => Math.floor(Math.random() * n);
const clean = raw => String(raw).replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '');
const story = () => storyText(Math.min(4, C().count)) || '（暂无）';
const crowd = () => onForum().slice(0, 15);
// 还没有像样的论坛网名：没单独起过（聊天里的昵称不算），或者现在的名字就是真名里的字
const noNick = c => { const n = P(c.id).name || c.appNick?.forum; return !P(c.id).nm && (!n || !okNick(n, c.name || nameOf(c))); };   // nm：你亲手起的网名，AI 不改
export const myNames = () => F().accounts.map(accName);
const myAcc = n => { const a = F().accounts.find(x => accName(x) === strip(n)); return a && { k: 'me', id: a.id }; };
/** 告诉 AI 我的网名、可以 @ 我（匿名区不 @） */
const badNpc = () => Object.entries(F().npc || {}).filter(([n, x]) => x.who && !x.off && !x.man && !okNick(n, x.who) && !Object.entries(F().npc).some(([k, y]) => y.who === x.who && (y.man || okNick(k, x.who)))).map(([n, x]) => `${x.who}（现在叫「${n}」）`).slice(0, 12);
const atMe = (board, post = false) => (badNpc().length ? `【要换网名】这些人现在的网名只是真名里的字，这次给 TA 换一个像样的（写成「新网名〔真名〕」，不能再用原来的）：${badNpc().join('、')}\n` : '') + (fixedNpc().length ? `【固定的号】这些人在论坛上的号是固定的，写到 TA 就用这个网名：${fixedNpc().join('、')}\n` : '') + (yours().length ? `【别人】${yours().join('、')} 是 ${myName()} 的号：不要替 TA 发帖、写评论，TA 是楼主的帖也别写「楼主」那层。\n` : '') + (board === 'anon' ? '' : `【${meN()} 在论坛的号】大号「${myNames()[0]}」：剧情里认识 ${meN()} 的人都知道这个号就是 TA，对它就像对 TA 本人；路人只认得网名。${myNames().length > 1 ? `小号「${myNames().slice(1).join('、')}」：没有人知道是 TA，熟人也把它当陌生网友；要是它说话的口气、提到的事让熟人起了疑，熟人会在评论里试探。` : ''}\n- ${A().mePost ? post ? `这一批里一定要有 1 条是 ${meN()} 自己发的（作者写 TA 的大号网名）：照最近剧情里 TA 会公开发的东西写，口气照 TA 平时说话；只能用上面这几个网名，不另编号` : `${meN()} 本人这次不发帖` : `${meN()} 本人不发帖，别替 TA 编号发帖`}。\n- 帖子、评论里可以 @ 人，写成「@网名」；剧情里和 ${meN()} 有关的人偶尔会 @ TA 的网名，一次最多一两处。\n`);

/** 刷一批帖。opts.pick：额外要求（话题、只让谁发）；opts.only：只能由这些号发（'b:id' / 'c:id'）；opts.hold(id)：这条帖正开着、正在出评论，别换掉；opts.topic：这批是在这个话题页里刷的（记在帖子的 tp 上），只在话题页、搜索、发帖人主页里看得到，不进推荐 */
export async function feed(board, { pick = '', only = null, count = A().count || 6, hold = () => false, topic = '' } = {}, stop) {
  const d0 = await load(); if (board === 'anon') board = 'global';   // 匿名区没了：以前存的样子里还留着那一栏的，当全球刷
  const st = story(), book = board === 'anon' ? null : await photoBook(onForum()), must = pick || only || board === 'follow' ? [] : cast(lent ? D.meId : '');
  // 普通刷新记下正文在第几楼：还在同一楼又刷，这一楼上次刷的换掉（我发的、赞过、评论过、转发过的、正开着的留着）；楼变了旧帖都留着。TA 的手机里不换（里面混着你论坛的真帖）
  const fl = !lent && !pick && !only && floorNo() ? board + ':' + floorNo() : '', stay = p => p.fl !== fl || p.by.k === 'me' || p.sub || p.liked || hold(p.id) || (p.floors || []).some(f => f.by.k === 'me') || D.posts.some(x => x.rp === p.id && x.by.k === 'me');
  const old = d0.posts.filter(p => (!fl || stay(p)) && !p.quiet && (!p.hid || p.id.startsWith('px')) && (board === 'all' || board === 'follow' || p.board === board)).slice(0, 8).map(p => '- ' + (p.tr || p.text).replace(/\n/g, ' ').slice(0, 30));   // 旧帖都留着：最近几条给 AI 看，别写重复
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumFeed', { imgen: imgEnRule('forum'), board: boardText(board), platform: platform(), count, story: st, time: time.forPrompt(),
      world: (await worldBlock(st, board === 'anon' ? [] : crowd(), '', '', false, 'forum')).world, posters: posters(board, only, book), pick: (pick ? `\n【这次】${pick}` : '') + (old.length ? `\n【论坛上已经有这些帖，别写差不多的】\n${old.join('\n')}` : '') + (must.length ? `\n【这次一定要有】${must.join('、')} 各发一条（照各自的性格和最近的事；名字写成「网名〔真名〕」）` : ''), atme: atMe(board, A().mePost && !pick && !only && !lent),
      lang: langRule(board, '正文先写中文意思，下面另起一行写 [原文：原文]，两样都要有'), setup: setup(board, !pick && !only) }) });
  if (D !== d0) throw new Error('刷的时候进出了查手机，这次没放进去');   // 等 AI 的时候换了一份论坛（借出去 / 换回来），别放错地方
  const f = F(), got = [], hotA = [], hot2 = [], pm = new Map(), mine = new Set([...myNames(), ...yours()]); let cur = null, inFloors = false, inRp = false;
  const end = () => { inFloors = inRp = false; if (cur) { cur.text = noNpc(cur.text); cur.tr = noNpc(cur.tr); } if (cur && cur.text.trim() && (cur.by.k !== 'me' || A().mePost)) { const [t, tr] = cur.tr ? [cur.text, cur.tr] : takeTr(cur.text.trim()); cur.text = t.trim(); cur.tr = tr === cur.text ? '' : tr; if (cur.by.k !== 'me') cur.dev = devFor(cur.by, cur.dev); got.push(cur); } cur = null; };
  for (const l of clean(raw).split('\n').map(x => x.trim())) {
    let m;
    if (/^={3,}$/.test(l)) { end(); continue; }
    if (!l) { if (cur) cur.text += '\n'; continue; }
    if ((m = /^地区[:：]\s*([^|｜]+)/.exec(l))) {
      if (!f.region) f.region = m[1].trim().slice(0, 20);
      continue;
    }
    if (!cur && (m = /^网名\s*[|｜]\s*([^|｜]+)[|｜]\s*([^|｜]+)/.exec(l))) {
      const c = crowd().find(x => (x.name || nameOf(x)) === m[1].trim() && noNick(x)), n = strip(takeTr(nameZh(m[2]))[0]).slice(0, 20);
      if (c && n && okNick(n, m[1].trim()) && (!knownNames().includes(n) || f.npc?.[n]?.who === m[1].trim())) (f.people[c.id] ||= {}).name = n;
      continue;
    }
    if (!cur && !lent && (m = /^私信\s*[|｜]\s*([^|｜]+)[|｜]\s*(.+)$/.exec(l))) {
      const cells = m[2].replace(/[|｜\s]+$/, '').split(/[|｜]/).map(x => x.trim()), n = cells.length, bio = n >= 2 ? cells[0] : '', post = n >= 3 ? cells[1] : '';   // 格子写少了：有几格认几格，最后的是内容（内容里带「｜」的拼回去）
      const by = byName(noNpc(nameZh(m[1])), board), [text, tr] = takeTr(cells.slice(Math.min(n - 1, 2)).join('｜'));
      const ask = by.k === 'c' && f.cur !== 'main' && onForum().some(c => c.id === by.id) && ![...pm.values()].some(x => x.by.k === 'c');   // 熟人来问「这是不是你的小号」：只在用着小号时、最多一个人
      if ((ask || (by.k === 'n' && !by.anon && !mine.has(by.name) && !f.npc?.[by.name])) && text && pm.size < 3) pm.set(keyOf(by), { by, text, tr: tr === text ? '' : tr, bio: takeTr(bio)[0], post: post && (([t, z]) => ({ text: t, tr: z === t ? '' : z }))(takeTr(post)) });
      continue;
    }
    if (/^(私信|网名)\s*[|｜]/.test(l)) continue;   // 写到帖子里面去了：不要，别混进正文、评论
    if ((m = /^号\s*[|｜](.+)$/.exec(l))) {
      const [name, topic = '', bio = ''] = nameZh(m[1]).split(/[|｜]/).map(x => x.trim());
      if (name && f.bots.length < 12 && !f.bots.some(b => b.name === name)) f.bots.push({ id: uid('fb'), name: name.slice(0, 20), topic: topic.slice(0, 12), bio: bio.slice(0, 40), fans: 2000 + rnd(400000) });
      continue;
    }
    if ((m = /^小组\s*[|｜](.+)$/.exec(l))) {
      const [kind, name, intro = '', n = ''] = m[1].split(/[|｜]/).map(x => x.trim()), id = Object.keys(BASE).find(k => kind.includes(BASE[k]));
      if (name && (id ? !f.groups.some(g => g.id === id) : f.groups.filter(g => !BASE[g.id]).length < 8 && !f.groups.some(g => g.name === name)))
        f.groups.push({ id: id || uid('fg'), name: name.slice(0, 16), intro: intro.slice(0, 40), members: num(n) || 500 + rnd(200000) });
      continue;
    }
    if ((m = /^(热榜|圈内榜)\s*[|｜](.+)$/.exec(l))) { const [topic, heat, tag = ''] = m[2].split(/[|｜]/).map(x => x.trim()), hot = m[1] === '热榜' ? hotA : hot2; if (topic && hot.length < 10) hot.push({ topic: topic.replace(/^#|#$/g, '').slice(0, 30), heat: num(heat) || 1e4 + rnd(9e5), tag: (/[爆沸热新荐]/.exec(tag) || [''])[0] }); continue; }
    if ((m = /^作者[:：]\s*(.+)$/.exec(l))) {
      end(); m[1] = nameZh(m[1].split(/[|｜]/)[0].trim()); const nm = noNpc(m[1]), by = myAcc(nm) || nameBy(m[1], board);
      if (!by || yours().includes(strip(nm))) { cur = null; continue; }   // 查手机里：AI 替你的号发的帖不要
      cur = { id: uid('fp'), board: board === 'follow' || board === 'all' ? 'global' : board, by, title: '', text: '', tr: '', img: '', likes: 0, cmts: 0, reposts: 0, floors: null, ...time.stamp() };
      if (cur.by.anon) cur.by.no = 0;
      continue;
    }
    if (!cur) continue;
    if (/^评论[:：]\s*$/.test(l)) { inFloors = true; inRp = false; cur.floors = []; continue; }
    if (/^转发[:：]\s*(（.*）)?$/.test(l)) { inFloors = false; inRp = true; continue; }
    if ((m = /^(简介|认证)[:：]\s*(.+)$/.exec(l))) {   // 这个号的简介、认证：AI 照这个人写的，第一次写了就记下（手机里的人记在 TA 身上，别的记在这个网名上）
      const r = cur.by.anon ? null : cur.by.k === 'c' ? f.people[cur.by.id] ||= {} : cur.by.k === 'n' && cur.by.name ? (f.npc ||= {})[cur.by.name] ||= {} : null;
      if (r) r[m[1] === '简介' ? 'bio' : 'cert'] ||= takeTr(m[2])[0].slice(0, m[1] === '简介' ? 40 : 16); continue; }
    if (inRp) { const r = floorOf(l, cur, [], mine); if (r) (cur.rps ||= []).push(r); continue; }
    if ((m = /^标题[:：]\s*(.*)$/.exec(l))) { if (word('forum.title.need') !== 'no') cur.title = m[1].slice(0, 40); continue; }   // 不用标题的平台 AI 还写了：丢掉
    if ((m = /^小组[:：]\s*(.+)$/.exec(l))) { const g = boards().find(x => x.name === strip(m[1])); if (g && board === 'all') cur.board = g.id; continue; }
    if ((m = /^来自[:：]\s*(.+)$/.exec(l))) { cur.dev = m[1].slice(0, 16); continue; }
    if ((m = /^[[【]\s*图片[:：]\s*(.+?)[\]】]$/.exec(l))) { [cur.img, cur.imgEn] = splitEn(m[1]); continue; }
    if ((m = /^[[【]\s*翻译[:：]\s*(.+?)[\]】]$/.exec(l))) { cur.tr = m[1]; continue; }
    if ((m = /^[[【]\s*原文[:：]\s*(.+?)[\]】]$/.exec(l))) { cur.tr = cur.text.trim(); cur.text = m[1]; continue; }   // 正文写的是中文，这一行才是发出来的原文
    if ((m = /^数据[:：](.*)$/.exec(l))) { cur.likes = num((/赞\s*([\d.]+\s*[万wWkK]?)/.exec(m[1]) || [])[1]); cur.cmts = num((/评\s*([\d.]+\s*[万wWkK]?)/.exec(m[1]) || [])[1]); cur.reposts = num((/转\s*([\d.]+\s*[万wWkK]?)/.exec(m[1]) || [])[1]); continue; }
    if (inFloors) { const fl = floorOf(l, cur, cur.floors, mine); if (fl) cur.floors.push(fl); continue; }
    cur.text += (cur.text && !cur.text.endsWith('\n') ? '\n' : '') + (cur.text ? l : l.replace(/^正文[:：]\s*/, ''));   // 格式里写着「正文」，AI 常照抄成「正文：」
  }
  end();
  for (const p of got) if (/^#/.test(p.img)) {   // 用的是发帖那个人照片库里的旧照片
    const x = book && book.pick(p.img); if (!x || p.by.k !== 'c' || x.cid !== p.by.id) { p.img = ''; continue; }
    Object.assign(p, { img: x.what, imgEn: x.en, pic: await urlOf(x) }, x.key && { pk: x.key });
  }
  if (!got.length) { log('error', '论坛', 'AI 没有按格式写帖子', raw); throw new Error('AI 没有按格式写帖子'); }
  if (mayForeign(board)) await fillZh(got.flatMap(x => [x, ...(x.floors || []), ...(x.rps || [])]));
  got.forEach(p => { if (!p.likes) p.likes = rnd(300); p.cmts = Math.max(p.cmts || rnd(60), (p.floors || []).length); if (p.floors && !p.floors.length) p.floors = null; });
  let newPm = 0; if (pm.size && mayForeign(board)) await fillZh([...pm.values()].flatMap(x => [x, x.post]).filter(Boolean));
  for (const { by, text, tr, bio, post } of pm.values()) { const d = (D.dms ||= {})[dmKey(by)] ||= { by, list: [], sub: 0 }; if (d.list.length) continue;
    say(d, text, { tr }); newPm = 1; if (by.k !== 'n') continue;
    // 这个陌生人的主页：简介和一条对得上的帖（只在 TA 主页里看得到）
    if (bio) ((f.npc ||= {})[by.name] ||= {}).bio ||= bio.slice(0, 40);
    if (post) { D.posts.unshift({ id: uid('fp'), board: 'global', by, title: '', text: post.text, tr: post.tr, img: '', likes: rnd(60), cmts: rnd(12), reposts: 0, floors: null, hid: 1, ...time.stamp() }); } }   // 陌生人找上门的私信（以前聊过的人不重复来）
  if (hotA.length) f.hot = hotA; if (hot2.length) f.hotMine = hot2;   // hot：大家都看得到的热搜；hotMine：我那个圈子里的
  // 点刷新：新帖加在最上面（满了 prune 只删没碰过的路人帖）
  const fresh = got.slice(0, count + 2); if (topic) fresh.forEach(p => { p.hid = 1; p.tp = topic; }); if (fl) { D.posts = D.posts.filter(stay); fresh.forEach(p => { p.fl = fl; }); }
  D.posts.unshift(...fresh, ...fresh.flatMap(rpOut));
  prune();   // 里面顺手把原帖换掉了的转发清掉
  await save();
  return Object.assign(got.slice(0, count + 2), { pm: newPm });   // pm：这次有陌生人发来私信
}

/* ---------- 楼层 ---------- */
export const floorWho = (p, f) => (f.by.op ? '楼主' : who(f.by).name);
function threadText(p) {
  const op = p.by.anon ? '匿名' : who(p.by).name;
  return [`楼主（${op}）：${p.title ? p.title + '\n' : ''}${p.text}${p.img ? `\n（配图：${p.img}）` : ''}`,
    ...(p.floors || []).map((f, i) => `${i + 1} 楼 ${floorWho(p, f)}${f.to ? ` 回复 ${f.to === 'op' ? '楼主' : (p.floors.findIndex(x => x.id === f.to) + 1) + ' 楼'}` : ''}：${f.text}`)].join('\n');
}
/** 楼主或楼里有我的号时告诉 AI：那是 {{user}}，但别人只看得到网名 */
function mineNote(p) {
  const mine = [p.by, ...(p.floors || []).map(f => f.by)].filter(b => b.k === 'me');
  if (!mine.length) return '';
  const names = [...new Set(mine.map(b => b.anon ? '' : accName(accOf(b.id))).filter(Boolean))];
  return `【注意】${p.by.k === 'me' ? '楼主' : '有几层'}是 ${meN()} 发的${names.length ? `（用的网名：${names.join('、')}）` : '（匿名的）'}；别人只看得到网名，不知道是 TA，不能叫出 TA 的真名。不要替 TA 写${p.by.k === 'me' ? '，不要出现「楼主」的楼层' : ''}。`;
}
const isMine = (p, o) => o.by.k === 'me' || (o.by.op && p.by.k === 'me');
/** 我的帖子、我的楼层：让 AI 顺便写谁点了赞 */
function likesAsk(p) {
  const fl = (p.floors || []).map((f, i) => isMine(p, f) ? i + 1 : 0).filter(Boolean).slice(-5), out = [];
  if (p.by.k === 'me') out.push('赞：名字、名字（这次给楼主帖子点赞的人，0～5 个）');
  if (fl.length) out.push(`赞 楼号：名字、名字（${fl.join('、')} 楼是 ${meN()} 的，有人给这几层点赞就写，一层一行）`);
  return out.length ? `\n另外，${out.join('\n')}\n剧情里的熟人按人设和最近的事决定会不会点，路人也可以。` : '';
}
/** 一行「赞：…」：记下是谁点的，赞数跟着加 */
function addLikers(p, o, names) {
  const L = o.likers = o.likers || [], key = b => b.k + ':' + (b.id || b.name), mine = new Set(myNames());
  for (const n of names.split(/[、,，\s]+/).map(strip).filter(Boolean).slice(0, 8)) {
    const by = byName(n, p.board);
    if (by.anon || mine.has(n) || L.some(x => key(x.by) === key(by))) continue;
    L.push({ by, ...time.stamp() }); o.likes = (o.likes || 0) + 1;
  }
}
/** 一行楼层「名字：话」「名字 回复 3：话」→ 一层；all = 这条帖已经有的楼（算回的是哪一楼）。不替我写，认不出来就 null */
function floorOf(l, p, all, mine) {
  l = nameZh(l.replace(/^\d+[LlFf]\s+/, '')).replace(/([（(])\s*(?:IP\s*属地|IP|属地)\s*[:：]?\s*/i, '$1');   // 名字前面写了「6L 」：去掉   // AI 照抄成「（IP属地：广东）」：去掉这几个字，不然在冒号那里切错
  const m = /^(?:\d+\s*楼\s*)?(.+?)(?:\s*回复\s*@?(楼主|博主|\d+)\s*(?:楼|[LlFf])?)?\s*[:：]\s*(.+)$/.exec(l);
  const nameOfF = f => who(f.by.op ? p.by : f.by).name, last = n => (all.filter(f => nameOfF(f) === n).pop() || {}).id;
  // 「甲 回复 乙：」写的是名字不是楼号：乙真是楼里的人（或楼主）才算，回乙最近说的那一层（名字里本来就带「回复」两个字的不拆）
  let rn = m && !m[2] && /^(.+?)\s+回复\s*@?(.+)$/.exec(m[1]); const toName = rn ? strip(noNpc(rn[2])) : '', toOp = /^(楼主|博主)$/.test(toName) || toName === who(p.by).name;
  if (rn && (last(toName) || toOp)) m[1] = rn[1]; else rn = null;
  if (m) m[1] = m[1].split(/[|｜]/)[0].trim();   // 名字后面照抄了「｜营销号，主题」：不要
  const raw = m && m[1]; if (m) m[1] = noNpc(m[1]); if (!m || strip(m[1]).length > 24 || /^回复?\s*@?(?:楼主|博主|\d+\s*(?:楼|[LlFf])?)?$/.test(strip(m[1]))) return null;   // 「回楼主：…」没写是谁说的：不要
  const [text, t2] = takeTr(noNpc(m[3])), tr = t2 === text ? '' : t2, op = ['楼主', '博主'].includes(strip(m[1]));
  if ((op && (p.by.k === 'me' || isYours(p.by))) || mine.has(strip(m[1]))) return null;
  const b1 = op ? { ...p.by, op: true } : nameBy(raw, p.board); if (!b1 || (!op && b1.k === 'me')) return null;   // 「我」的话不替写
  const by = !op && b1.k === p.by.k && b1.id === p.by.id && b1.k === 'c' ? { ...p.by, op: true } : b1;   // 博主写成了自己的名字也算博主
  // 博主出来说话没写回谁：话里提到谁就回谁，没提就回上面最近那一层别人说的（博主不会在自己帖下另起一层）
  const opTo = () => { const f = [...all].reverse().find(f => !f.by.op && text.includes(nameOfF(f))) || [...all].reverse().find(f => !f.by.op); return f ? f.id : ''; };
  const to = m[2] === '楼主' || m[2] === '博主' ? 'op' : m[2] ? (all[+m[2] - 1] || {}).id || 'op' : rn ? last(toName) || 'op' : by.op ? opTo() : '';
  const ip = !by.op && !by.anon && (/[（(]([^）)]{1,10})[）)]/.exec(m[1]) || [])[1];   // 名字后面括号里写的 IP 属地
  return { id: uid('ff'), by, to, text, tr, likes: rnd(40), ...time.stamp(), ...(ip && { ip }) };
}
// 我发的帖谁能看（发帖时选；仅自己可见的不出评论）
const VISN = { fans: '这条只有关注了楼主的人看得到，来评论的只会是楼主的粉丝。', friends: '这条发在好友圈：只有和楼主互相关注的熟人看得到，路人看不到、不会来评论。' };
/** 给这条帖出几层楼（自己发的帖、以前没带评论的帖第一次点开，或者「再来一些」） */
export async function thread(p, stop, { focus = '', count } = {}) {
  const d0 = await load();
  const st = story(), anon = p.board === 'anon' || !!p.by.anon, first = !(p.floors || []).length;
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumThread', { thread: threadText(p), platform: platform(), story: st, time: time.forPrompt(), count: count || (first ? '10～15' : '5～8'),
      world: (await worldBlock(st, anon ? [] : crowd(), '', '', false, 'forum')).world, people: anon ? '（匿名区：名字都写「匿名 几号」，同一个人编号不变，楼主写「楼主」）' : posters('local'),
      lang: langRule(p.board, trHow('')), focus: [mineNote(p), VISN[p.vis], focus].filter(Boolean).join('\n'),
      atme: atMe(p.board), likes: anon ? '' : likesAsk(p) }) });
  if (D !== d0) throw new Error('等的时候进出了查手机，这次没放进去');
  const list = p.floors || [], add = [], rps = [], mine = new Set([...myNames(), ...yours()]), likes = [];
  for (const l of clean(raw).split('\n').map(x => x.trim()).filter(Boolean)) {
    const lk = /^赞\s*(\d*)\s*楼?\s*[:：]\s*(.+)$/.exec(l);
    if (lk) { likes.push(lk); continue; }
    const rp = !/^转发[:：]?\s*$/.test(l) && /^转发\s*[:：]?\s*(.+[:：].+)$/.exec(l);   // 「转发 名字：话」，AI 也会写成「转发：名字：话」
    if (rp) { const r = floorOf(rp[1].trim(), p, [], mine); if (r) rps.push(r); continue; }
    const f = floorOf(l, p, list.concat(add), mine); if (f) add.push(f);
  }
  if (!add.length && !rps.length) { log('error', '论坛', 'AI 没有按格式写评论', raw); throw new Error('AI 没有按格式写评论'); }
  if (mayForeign(p.board)) await fillZh([...add, ...rps]);
  p.floors = list.concat(add); p.cmts = Math.max(p.cmts, p.floors.length);
  if (rps.length) { D.posts.unshift(...rps.map(f => rpPost(p, f))); p.reposts = Math.max(p.reposts || 0, repostsOf(p.id).length + (p.rps || []).length); }
  for (const [, no, names] of likes) { const o = no ? p.floors[no - 1] : p; if (o && isMine(p, o)) addLikers(p, o, names); }
  if (p.by.k === 'me') p.likes += rnd(add.length * 5);   // 我的帖子有人来看，也有人点赞（消息 → 赞）
  await save();
  return add;
}
/** 我发帖：马上存好、返回这条（别人的回复由页面接着找 AI） */
export async function post({ board, title = '', text, tr = '', pic = '', rp = '', dev = '', vis = '' }) {
  await load();
  const p = { id: uid('fp'), board, by: meBy(board === 'anon'), title: title.slice(0, 40), text, tr, img: '', pic, rp, dev, likes: 0, cmts: 0, reposts: 0, floors: [], ...time.stamp(), ...(vis && { vis }) };
  D.posts.unshift(p); prune(); await save();
  return p;
}
/** 我回一层：to = 回哪一楼（'op' 楼主）；在自己的帖里回就是楼主 */
export async function reply(p, text, to = '', tr = '') {
  const by = p.by.k === 'me' && p.by.id === curAcc().id ? { ...p.by, op: true } : meBy(p.board === 'anon' || !!p.by.anon);   // 以前的匿名帖（挪到全球了）底下还是匿名回
  if (by.anon && !by.op) by.no = p.myNo || (p.myNo = Math.max(0, ...(p.floors || []).map(f => f.by.no || 0)) + 1);
  const f = { id: uid('ff'), by, to, text, tr, likes: 0, ...time.stamp() };
  (p.floors = p.floors || []).push(f); p.cmts++;
  await save();
  return f;
}
/* ---------- 私信：我的一个号和一个人一串（照真微博）。{ by, list: [{ id, me, text, tr, pic, at }], sub: 上次投稿投到第几条 } ---------- */
const dmKey = by => curAcc().id + '>' + keyOf(by);
export async function dmOf(by) { await load(); const k = dmKey(by); return (D.dms ||= {})[k] || (D.dms[k] = { by, list: [], sub: 0 }); }
export async function dmList() { await load(); const me = curAcc().id + '>'; return Object.entries(D.dms || {}).filter(([k, d]) => k.startsWith(me) && d.list.length).map(([, d]) => d).sort((a, b) => b.list.at(-1).at - a.list.at(-1).at); }
// TA 回过一次就能一直发；之前只能发 2 条文字（照真微博）。营销号一般开着自动回复，第一条发过去就回
export const dmOpen = d => d.list.some(m => !m.me);
const say = (d, text, more) => d.list.push({ id: uid('fd'), me: false, text, tr: '', ...more, ...time.stamp() });
const AUTO = ['【自动回复】感谢投稿～内容直接发这里，小编看到会第一时间处理！', '【自动回复】您好，投稿请直接发文字或图片，不保证每条都发哦～', '【自动回复】收到私信啦，小编不定时上线，耐心等等～'];
export async function dmSend(d, m) {
  d.list.push({ id: uid('fd'), me: true, text: '', tr: '', pic: '', ...m, ...time.stamp() });
  if (d.by.k === 'bot' && !dmOpen(d)) say(d, AUTO[rnd(AUTO.length)]);
  await save();
}
/** 给营销号投稿：上次投完以后发的都合成一篇，营销号回一句「收到」就发出来（不写是谁投的）；不找 AI */
export async function dmSubmit(d) {
  const ms = d.list.slice(d.sub).filter(m => m.me);
  if (!ms.length) throw new Error('先把要投的内容发给 TA');
  say(d, ['1', '收到', '已收到', '收到啦', '好的宝'][rnd(5)]); d.sub = d.list.length;
  const p = { id: uid('fp'), board: 'global', by: d.by, sub: true, title: '', text: '【投稿】' + ms.map(m => m.text).filter(Boolean).join('\n'), tr: '', img: '', pic: (ms.find(m => m.pic) || {}).pic || '', likes: 0, cmts: 0, reposts: 0, floors: [], ...time.stamp() };
  D.posts.unshift(p); prune(); await save();
  return p;
}
/** 让 TA 回私信：只在我点了才找 AI，点一下调一次 */
export async function dmReply(d, stop) {
  const d0 = D;
  const w = who(d.by), c = d.by.k === 'c' && contact(d.by.id), st = story();
  const l = langFor('forum', c && chatForContact(c.id, false)?.cfg.speak);
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumDm', { who: c ? `${netName(c)}（真名：${c.name || nameOf(c)}）${personaOf(c) ? '\n' + personaOf(c).slice(0, 800) : ''}` : d.by.k === 'bot' ? `营销号「${w.name}」，主题：${w.sub || ''}` : `${w.name}（一个普通网友）`,
      me: accName(curAcc()), platform: platform(), story: st, time: time.forPrompt(), world: (await worldBlock(st, c ? [c] : [], '', '', false, 'forum')).world,
      history: d.list.slice(-30).map(m => `${m.me ? accName(curAcc()) : w.name}：${m.text || '[图片]'}`).join('\n'),
      lang: (F().cur !== 'main' && d.by.k !== 'bot' ? `\n- 「${accName(curAcc())}」是个小号：TA 并不知道这个号背后是谁，只把对方当网友；就算起了疑也只是猜，要对方在私信里自己认了才算知道。` : '') + (isZh(l) ? '' : `\n- TA 用${langName(l)}发，每条${trHow(langName(l))}。`) }) });
  if (D !== d0) throw new Error('等的时候进出了查手机，这次没放进去');
  const got = clean(raw).split('\n').map(x => x.trim()).map(x => [w.name + '：', w.name + ':'].some(n => x.startsWith(n)) ? x.slice(w.name.length + 1).trim() : x).filter(x => x && !/^[（(]?不回[）)]?$/.test(x)).slice(0, 6);
  const L = got.map(x => { const [text, tr] = takeTr(x); return { text, tr }; }); if (!isZh(l)) await fillZh(L);
  L.forEach(x => say(d, x.text, { tr: x.tr }));
  await save();
  return got.length;
}
export const fmt = n => (n >= 1e4 ? (n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + '万' : String(n || 0));
