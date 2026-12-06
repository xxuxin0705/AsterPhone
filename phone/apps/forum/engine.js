// 论坛的数据和找 AI。号、bot、地区这些小的放 state.forum（跟着窗口走）；帖子大，放 kv 的 forum:窗口。
// 两种调用：刷一批帖（forumFeed）、出楼层（forumThread），点一下只调一次
import { uid } from '../../core/util.js';
import { state, shadow, win, kvGet, kvSet, commit, contact, chatForContact, friends, nickOf } from '../../core/store.js';
import { generate, resolveConn, splitEn, imgEnRule } from '../../core/api.js';
import { photoBook, urlOf } from '../../core/photos.js';
import { compose, myName, myNick, myAvatar } from '../../core/promptstore.js';
import { storyText, C } from '../../core/context.js';
import { langName, langFor, fillZh } from '../../core/translate.js';
import { word } from './looks.js';
import { log } from '../../core/log.js';
import * as time from '../../core/time.js';
import { nameOf, personaOf, worldBlock, takeTr, trHow } from '../chat/engine.js';
import { loadSets } from './dress.js';

export const F = () => state.forum;
export const A = () => state.apps.forum;
export const BOARDS = ['follow', 'local', 'global'];   // 匿名区去掉了（作者定的：想匿名就用小号）；以前的匿名帖挪到全球，还是显示匿名

/* ---------- 帖子存在 kv ---------- */
let D = null, Dkey = null;
export async function load() {
  await loadSets();   // 列表画出来就要用到装扮（头像框、卡片背景）
  if (D && Dkey === win.key) return D;
  const k = win.key; let d = null;
  try { d = await kvGet('forum:' + k); } catch (e) { log('warn', '论坛', '读不到帖子：' + e.message); }
  Dkey = k; D = d || { posts: [], dms: {} };
  D.posts.forEach(p => { if (p.board === 'anon') p.board = 'global'; });
  return D;
}
let lent = false;
/** 查手机：借一份换了身份的帖子给论坛看（d 空 = 还回去，下次重新读真的）；借着的时候不存盘 */
export function lend(d) { lent = !!d; D = d || null; if (d) Dkey = win.key; }
export const isLent = () => lent;
export const regen = () => D.regen();   // 查手机里点刷新：重新写 TA 的论坛
export async function save() { if (!D) return;   // 查手机里出评论、生图还没回来就退出了：借的那份已经还了，别拿空的去存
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
// 查手机借着的时候：删的、TA 新发的都改到真的那份里（读不到就别写，免得把你的论坛盖成空的）
// 一次只改一处（生成完放帖和你删帖同时来，先后读写会互相盖掉）
let q = Promise.resolve();
function toReal(fn) { const r = q.then(() => real(fn)); q = r.catch(() => {}); return r; }
async function real(fn) {
  if (!lent) {   // 还没读过：先试读一次，读不到就报错（load 读不到会当成空的）；读的时候刚好借出去了，就照借着的改真的那份
    if (!D || Dkey !== win.key) await kvGet('forum:' + win.key);
    const d = await load(); if (!lent) { fn(d); prune(); return save(); }
  }
  const d = (await kvGet('forum:' + Dkey)) || { posts: [], dms: {} }; fn(d); await kvSet('forum:' + Dkey, d); commit('forum');
}
/** 删帖：在 TA 手机里删的，你的论坛里也删掉（同一条）；只在 TA 手机里有的（树洞、推荐、收藏这些）记下以后不再显示 */
export async function removePost(id) {
  D.posts = D.posts.filter(p => p.id !== id); orphan(D);
  if (!lent) return save();
  await D.drop?.(id).catch(e => log('warn', '论坛', '没记下删掉的那条：' + e.message)); await toReal(d => { d.posts = d.posts.filter(p => p.id !== id); orphan(d); }); await save();
}
/** 查手机里 TA 新发的帖：放进你的论坛（一样的正文不再放）；返回放了几条 */
export async function addPosts(ps) {
  let add = []; await toReal(d => { const had = new Set(d.posts.map(p => p.text)); add = ps.filter(p => !p.quiet && !had.has(p.text));
    const ids = new Set([...d.posts, ...add].map(p => p.id)); add.push(...ps.filter(p => p.quiet && ids.has(p.rp) && !d.posts.some(x => x.rp === p.rp && x.text === p.text))); d.posts.unshift(...add); });   // 转发的跟着原帖：原帖在（这次放进去的、本来就有的）才放
  if (lent && D.fix) { add = add.map(D.fix); D.posts.unshift(...add); add.forEach(p => D.real.add(p.id)); }   // 正借着看 TA 的论坛：换成 TA 的身份，马上插进开着的列表
  if (add.length) land?.(add);
  return add.filter(p => !p.quiet).length;
}
/** 查手机里 TA 回了你的帖：{ 帖子 id: [楼层] } 接到你论坛那条帖底下 */
export async function addFloors(by) {
  await toReal(d => { for (const p of d.posts) if (by[p.id]) { const had = new Set((p.floors || []).map(f => f.id)); p.floors = [...p.floors || [], ...by[p.id].filter(f => !had.has(f.id))]; p.cmts = Math.max(p.cmts || 0, p.floors.length); } });
}
/** 查手机里你和 TA 的私信，TA 那边新说的话写回你的论坛（key：你的号>c:TA） */
export async function addDm(key, by, list) { await toReal(d => { ((d.dms ||= {})[key] ||= { by, list: [] }).list.push(...list); }); }
let land = null;
export const onLand = f => { land = f; };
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
  const zc = by.k === 'c' && contact(by.id)?.nickCn?.forum, zh = by.anon || o.name ? '' : zc && zc !== w.name ? zc : F().nzh?.[w.name] || '';
  return { ...w, zh, name: o.name || w.name, avatar: o.avatar || w.avatar, v: by.k === 'bot' ? o.v || w.v : o.v ?? w.v, vip: o.vip ?? w.vip, ip: o.ip ?? w.ip };
}
function who0(by) {
  if (by.anon) return { name: by.no ? `匿名 ${by.no} 号` : '匿名', anon: true };
  if (by.k === 'bot') { const b = botOf(by.id); const v = b && (b.v || (b.fans >= 2e5 ? 'r' : 'y')); return b ? { name: b.name, avatar: b.avatar, v, vip: club(b, b.id, v), sub: b.topic } : { name: by.name || '已删除的号' }; }
  if (by.k === 'me') { const a = accOf(by.id); return a ? { name: accName(a), avatar: a.avatar || (a.id === 'main' ? myAvatar() : ''), me: true, v: a.v || '', vip: a.vip || '', ip: a.ip || '' } : { name: '已注销', me: true }; }
  if (by.k === 'c') { const c = contact(by.id); return c ? { name: netName(c), avatar: c.avatar, v: isV(c), vip: club(P(c.id), c.id, isV(c)) } : { name: by.name || '用户' }; }
  return { name: by.name || '网友', ...netV(by.name || ''), bio: F().npc?.[by.name]?.bio || '' };
}
// 网友：同一个名字每次一样，三成左右有认证（黄 V 多，蓝 V、橙 V 少），有认证的多半是会员，没认证的也有两成多是会员
const netV = n => { const s = [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), v = ['y', 'y', 'y', 'b', 'r'][s % 16] || ''; return { v, vip: v ? club(null, n, v) : ['vip', 'svip'][(s >>> 4) % 8] || '' }; };
const strip = n => String(n || '').replace(/[（(][^）)]*[）)]/g, '').trim();
// 剧情里的人在论坛的号：AI 写成「网名〔真名〕」，记下这个号是谁（你或 TA 关注了，这个人以后就固定用这个号，见 atMe）
export const noNpc = s => String(s || '').replace(/〔[^〕]{1,12}〕/g, '');   // 正文里混进来的〔真名〕不显示
// 名字带〔真名〕：真名是手机里的人 → 就是 TA 那个号（不另开号）；是你 → 不要（不替你写）；别的剧情里的人 → 记下这个网名是谁
export function nameBy(raw, board) {
  const m = /〔([^〕]{1,12})〕/.exec(raw || ''), s = m ? raw.replace(m[0], '') : raw, real = m && m[1].trim();
  if (real) {
    if ([myName(), ...(shadow.forum || state.forum).accounts.map(accName)].includes(real)) return null;
    if (board === 'anon' || /^匿名/.test(strip(s))) return byName(s, board);   // 匿名就是匿名，不认出是谁
    const c = onForum().find(x => [x.name, x.nick, x.remark, nameOf(x)].filter(Boolean).includes(real));
    if (c) { const a = F().accounts.find(x => x.as === 'c:' + c.id); return a ? { k: 'me', id: a.id } : { k: 'c', id: c.id }; }   // 查手机里 TA 就是「我」
    const n = strip(s); if (n && board !== 'anon') ((F().npc ||= {})[n] ||= {}).who = real;
  }
  return byName(s, board);
}
const fixedNpc = () => { const fol = new Set([...F().follows || [], ...shadow.forum?.follows || []]); return Object.entries(F().npc || {}).filter(([n, x]) => x.who && fol.has('n:' + n)).map(([n, x]) => `${x.who} → ${n}`); };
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
const mayForeign = board => board !== 'anon' && (board === 'global' || !isZh(langFor('forum')));
// tr：外语的怎么写（帖子另起一行，楼层同一行）；what：一条里怎么用语言
function langRule(board, tr, what) {
  if (board === 'anon') return '';
  const l = langFor('forum');   // 设置 → 语言：论坛选的，没选跟着总的
  if (board !== 'global') return isZh(l) ? '' : `\n- 这里的人用${langName(l)}发帖、说话：${tr}。`;
  const mix = isZh(l) ? '大约六成中文、四成英文' : l === 'en' ? '大约三成中文、七成英文' : `大约三成中文、四成英文、三成${langName(l)}`;
  return `\n- 语言混着来：${mix}，${what}；这个世界里没有的语言（比如古代、架空的世界没有英文）就不用，只用这个世界里有的。不是用中文发的，${tr}。`;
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
function setup(board) {
  const f = F(), out = [], rules = [];
  if (!f.region) out.push('地区：地名（按正文判断故事发生在哪）');
  if (f.bots.length < 6 && board !== 'anon') { out.push(`号｜名字｜主题｜一句简介（带上「XX博主」，XX 是它的主题）（再起 ${6 - f.bots.length} 个营销号，一行一个）`); rules.push(BOT_RULES); }
  if (board === 'global') out.push('热榜｜话题｜热度数字（最多 10 行，这个世界里现在大家在议论的事）');
  const need = ['local', 'global'].filter(id => !f.groups.some(g => g.id === id)), more = f.groups.filter(g => !BASE[g.id]).length < 3;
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
export const myNames = () => F().accounts.map(accName);
const myAcc = n => { const a = F().accounts.find(x => accName(x) === strip(n)); return a && { k: 'me', id: a.id }; };
/** 告诉 AI 我的网名、可以 @ 我（匿名区不 @） */
const atMe = board => (fixedNpc().length ? `【固定的号】这些人在论坛上的号是固定的，写到 TA 就用这个网名：${fixedNpc().join('、')}\n` : '') + (yours().length ? `【别人】${yours().join('、')} 是 ${myName()} 的号：不要替 TA 发帖、写评论，TA 是楼主的帖也别写「楼主」那层。\n` : '') + (board === 'anon' ? '' : `【${meN()} 在论坛的网名】${myNames().join('、')}（别人只认得网名）\n- ${A().mePost ? `${meN()} 也可以发帖，但只能用上面这几个网名，不另编号` : `${meN()} 本人不发帖，别替 TA 编号发帖`}。\n- 帖子、评论里可以 @ 人，写成「@网名」；剧情里和 ${meN()} 有关的人偶尔会 @ TA 的网名，一次最多一两处。\n`);

/** 刷一批帖。opts.pick：额外要求（话题、只让谁发）；opts.only：只能由这些号发（'b:id' / 'c:id'） */
export async function feed(board, { pick = '', only = null, count = A().count || 6, open = new Set() } = {}, stop) {
  const d0 = await load(); if (board === 'anon') board = 'global';   // 匿名区没了：以前存的样子里还留着那一栏的，当全球刷
  const st = story(), book = board === 'anon' ? null : await photoBook(onForum()), must = pick || only || board === 'follow' ? [] : cast(lent ? D.meId : '');
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumFeed', { imgen: imgEnRule('forum'), board: boardText(board), platform: platform(), count, story: st, time: time.forPrompt(),
      world: (await worldBlock(st, board === 'anon' ? [] : crowd(), '', '', false, 'forum')).world, posters: posters(board, only, book), pick: (pick ? `\n【这次】${pick}` : '') + (must.length ? `\n【这次一定要有】${must.join('、')} 各发一条（照各自的性格和最近的事；名字写成「网名〔真名〕」）` : ''), atme: atMe(board),
      lang: langRule(board, '正文先写中文意思，下面另起一行写 [原文：原文]，两样都要有', '一条帖只用一种语言'), setup: setup(board) }) });
  if (D !== d0) throw new Error('刷的时候进出了查手机，这次没放进去');   // 等 AI 的时候换了一份论坛（借出去 / 换回来），别放错地方
  const f = F(), got = [], hot = [], mine = new Set([...myNames(), ...yours()]); let cur = null, inFloors = false, inRp = false;
  const end = () => { inFloors = inRp = false; if (cur) { cur.text = noNpc(cur.text); cur.tr = noNpc(cur.tr); } if (cur && cur.text.trim() && (cur.by.k !== 'me' || A().mePost)) { const [t, tr] = cur.tr ? [cur.text, cur.tr] : takeTr(cur.text.trim()); cur.text = t.trim(); cur.tr = tr === cur.text ? '' : tr; got.push(cur); } cur = null; };
  for (const l of clean(raw).split('\n').map(x => x.trim())) {
    let m;
    if (/^={3,}$/.test(l)) { end(); continue; }
    if (!l) { if (cur) cur.text += '\n'; continue; }
    if ((m = /^地区[:：]\s*([^|｜]+)/.exec(l))) {
      if (!f.region) f.region = m[1].trim().slice(0, 20);
      continue;
    }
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
    if ((m = /^热榜\s*[|｜]\s*(.+?)(?:\s*[|｜]\s*(.+))?$/.exec(l))) { if (hot.length < 10) hot.push({ topic: m[1].slice(0, 30), heat: num(m[2]) || 1e4 + rnd(9e5) }); continue; }
    if ((m = /^作者[:：]\s*(.+)$/.exec(l))) {
      end(); m[1] = nameZh(m[1]); const nm = noNpc(m[1]), by = myAcc(nm) || nameBy(m[1], board);
      if (!by || yours().includes(strip(nm))) { cur = null; continue; }   // 查手机里：AI 替你的号发的帖不要
      cur = { id: uid('fp'), board: board === 'follow' || board === 'all' ? 'global' : board, by, title: '', text: '', tr: '', img: '', likes: 0, cmts: 0, reposts: 0, floors: null, ...time.stamp() };
      if (cur.by.anon) cur.by.no = 0;
      continue;
    }
    if (!cur) continue;
    if (/^评论[:：]\s*$/.test(l)) { inFloors = true; inRp = false; cur.floors = []; continue; }
    if (/^转发[:：]\s*(（.*）)?$/.test(l)) { inFloors = false; inRp = true; continue; }
    if ((m = /^简介[:：]\s*(.+)$/.exec(l))) { if (cur.by.k === 'n' && cur.by.name && !cur.by.anon) ((f.npc ||= {})[cur.by.name] ||= {}).bio ||= m[1].slice(0, 40); continue; }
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
  if (hot.length) f.hot = hot;
  // 点刷新（不是搜词、不是只要某人的）：刷的那一栏以前刷出来的全部换掉。留着：我发的、我投的稿、关注的、手机里的人发的、
  // 我赞过 / 评论过 / 转发过的、手机里的人评论 / 转发过的、@ 了我的、正开着的。查手机里刷：「我」就是 TA，按 TA 的关注、赞过算；你论坛里本来就有的帖不动（D.real）
  const fol = new Set(f.follows || []), rp = new Set(D.posts.filter(p => !p.quiet || p.by.k === 'c').map(p => p.rp).filter(Boolean)), my = [...mine].map(n => '@' + n);
  const hit = p => board === 'all' ? p.board !== 'anon' : p.board === board;
  const alts = new Set(Object.values((shadow.forum || F()).people || {}).map(x => x.alt).filter(Boolean));   // 手机里的人的小号发的也留着
  if (!pick && !only && board !== 'follow') D.posts = D.posts.filter(p => !hit(p) || p.quiet || D.real?.has(p.id) || p.by.k === 'me' || (p.by.k === 'n' && alts.has(p.by.name)) || p.by.k === 'c' || p.sub || fol.has(keyOf(p.by)) || p.liked || rp.has(p.id) || open.has(p.id)
    || (p.floors || []).some(x => x.by.k === 'me' || x.by.k === 'c') || my.some(n => p.text.includes(n)));
  const fresh = got.slice(0, count + 2); D.posts.unshift(...fresh, ...fresh.flatMap(rpOut));
  prune();   // 里面顺手把原帖换掉了的转发清掉
  await save();
  return got.slice(0, count + 2);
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
  l = nameZh(l).replace(/([（(])\s*(?:IP\s*属地|IP|属地)\s*[:：]?\s*/i, '$1');   // AI 照抄成「（IP属地：广东）」：去掉这几个字，不然在冒号那里切错
  const m = /^(?:\d+\s*楼\s*)?(.+?)(?:\s*回复\s*(楼主|博主|\d+)\s*楼?)?\s*[:：]\s*(.+)$/.exec(l), raw = m && m[1]; if (m) m[1] = noNpc(m[1]); if (!m || strip(m[1]).length > 24 || /^回复?\s*(?:楼主|博主|\d+\s*楼?)?$/.test(strip(m[1]))) return null;   // 「回楼主：…」没写是谁说的：不要
  const [text, t2] = takeTr(noNpc(m[3])), tr = t2 === text ? '' : t2, op = ['楼主', '博主'].includes(strip(m[1]));
  if ((op && (p.by.k === 'me' || isYours(p.by))) || mine.has(strip(m[1]))) return null;
  const b1 = op ? { ...p.by, op: true } : nameBy(raw, p.board); if (!b1 || (!op && b1.k === 'me')) return null;   // 「我」的话不替写
  const by = !op && b1.k === p.by.k && b1.id === p.by.id && b1.k === 'c' ? { ...p.by, op: true } : b1;   // 博主写成了自己的名字也算博主
  const to = m[2] === '楼主' || m[2] === '博主' ? 'op' : m[2] ? (all[+m[2] - 1] || {}).id || 'op' : '';
  const ip = !by.op && !by.anon && (/[（(]([^）)]{1,10})[）)]/.exec(m[1]) || [])[1];   // 名字后面括号里写的 IP 属地
  return { id: uid('ff'), by, to, text, tr, likes: rnd(40), ...time.stamp(), ...(ip && { ip }) };
}
// 我发的帖谁能看（发帖时选；仅自己可见的不出评论）
const VISN = { fans: '这条只有关注了楼主的人看得到，来评论的只会是楼主的粉丝。', friends: '这条发在好友圈：只有和楼主互相关注的熟人看得到，路人看不到、不会来评论。' };
/** 给这条帖出几层楼（自己发的帖、以前没带评论的帖第一次点开，或者「再来一些」） */
export async function thread(p, stop, { focus = '', count } = {}) {
  await load();
  const st = story(), anon = p.board === 'anon' || !!p.by.anon, first = !(p.floors || []).length;
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumThread', { thread: threadText(p), platform: platform(), story: st, time: time.forPrompt(), count: count || (first ? '10～15' : '5～8'),
      world: (await worldBlock(st, anon ? [] : crowd(), '', '', false, 'forum')).world, people: anon ? '（匿名区：名字都写「匿名 几号」，同一个人编号不变，楼主写「楼主」）' : posters('local'),
      lang: langRule(p.board, trHow(''), '每个人用自己的语言'), focus: [mineNote(p), VISN[p.vis], focus].filter(Boolean).join('\n'),
      atme: atMe(p.board), likes: anon ? '' : likesAsk(p) }) });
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
  const w = who(d.by), c = d.by.k === 'c' && contact(d.by.id), st = story();
  const l = langFor('forum', c && chatForContact(c.id, false)?.cfg.speak);
  const raw = await generate({ conn: resolveConn('text', 'forum'), system: '', app: '论坛', stop,
    prompt: compose('forumDm', { who: c ? `${netName(c)}（真名：${c.name || nameOf(c)}）${personaOf(c) ? '\n' + personaOf(c).slice(0, 800) : ''}` : d.by.k === 'bot' ? `营销号「${w.name}」，主题：${w.sub || ''}` : `${w.name}（一个普通网友）`,
      me: accName(curAcc()), platform: platform(), story: st, time: time.forPrompt(), world: (await worldBlock(st, c ? [c] : [], '', '', false, 'forum')).world,
      history: d.list.slice(-30).map(m => `${m.me ? accName(curAcc()) : w.name}：${m.text || '[图片]'}`).join('\n'),
      lang: isZh(l) ? '' : `\n- TA 用${langName(l)}发，每条${trHow(langName(l))}。` }) });
  const got = clean(raw).split('\n').map(x => x.trim()).map(x => [w.name + '：', w.name + ':'].some(n => x.startsWith(n)) ? x.slice(w.name.length + 1).trim() : x).filter(x => x && !/^[（(]?不回[）)]?$/.test(x)).slice(0, 6);
  const L = got.map(x => { const [text, tr] = takeTr(x); return { text, tr }; }); if (!isZh(l)) await fillZh(L);
  L.forEach(x => say(d, x.text, { tr: x.tr }));
  await save();
  return got.length;
}
export const fmt = n => (n >= 1e4 ? (n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + '万' : String(n || 0));
