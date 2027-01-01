// 日记：一本手帐，大家轮流写，每篇用那个人自己的口吻（方案见 docs/pages-diary.md）。
// 设置在 state.diary（跟着窗口走）；一篇篇日记带着图，存在 kv 的 diary:窗口 里：who 是联系人的 id（我是 'me'，不在联系人里的是空的），by 是名字。
// 日记从两处来：① 正文里的 <asterdiary> 暗号（core/sync.js 读到交给 fromStory，不另外花钱）；② 手动「写一篇」（write）。
import { state, win, kvGet, kvSet, commit, contact, chatForContact, getMsgs, friends } from './store.js';
import { uid, pad } from './util.js';
import { generate, generateImage, resolveConn, lookOf } from './api.js';
import { compose, myName, myAvatar, myPersona } from './promptstore.js';
import { personaOf, nameOf, avatarOf } from '../apps/chat/engine.js';
import { C as ctxCfg, storyText, worldText } from './context.js';
import { memoryFor, floorsText, chatMsgs, namesOf, load as loadMem } from './memory.js';
import { log } from './log.js';
import * as time from './time.js';

let D = null, Dkey = null;
export let ver = 0;   // 改过一次加一：页面返回时看它变没变，没变就不重画
export async function load() {
  if (D && Dkey === win.key) return D;
  const k = win.key; await loadMem().catch(() => {});   // 认人要用岁岁砂里记的别名
  const d = await kvGet('diary:' + k);
  if (k !== win.key) return load();
  D = Object.assign({ pages: [] }, d); Dkey = k; ver++;
  const old = D.pages.filter(p => !p.by && contact(p.who)); old.forEach(p => { p.by = contact(p.who).name; }); if (old.length) kvSet('diary:' + k, D);   // 以前的只记了是哪个联系人
  recent();
  return D;
}
export const save = async () => { ver++; recent(); await kvSet('diary:' + Dkey, D); commit('diary'); };
// 最近几篇是谁写的：送进正文的提示词要用，那会儿不一定读过日记，所以记在 state 里
const recent = () => { if (Dkey === win.key) state.diary.last = [...D.pages].sort((a, b) => b.ts - a.ts).slice(0, 4).map(p => p.by).filter(Boolean); };
// 等 AI 的时候酒馆换了聊天窗口：存回当初那个窗口，不存进现在这个
// 等 AI 的时候可能换走了聊天窗口、又换回来：写进那个窗口现在的那份
const fresh = async (d, k) => { if (k === Dkey) return D; const n = await kvGet('diary:' + k); return k === Dkey ? D : n && n.pages ? n : d; };
const saveTo = (d, k) => k === Dkey ? save() : kvSet('diary:' + k, d);
/** 清掉这个窗口写过的日记（设置、字迹不动） */
export async function wipe() { await load(); D.pages = []; await save(); }
// 主题色：作者挑的淡色（中国传统色 · 春季篇 + Vainny 的色卡，见 docs/credits.md）。AI 写日记时按剧情挑一个，胶带、蕾丝、邮票框、便签都换成它的淡色
export const THEMES = {
  立春: '#e8f4e5', 雨水: '#d6ebd2', 惊蛰: '#c1e2c1', 春分: '#a8d5b2', 清明: '#7ebe9b', 谷雨: '#5aae86', 东风解冻: '#f3e7ef', 蛰虫始振: '#f1d6e1', 鱼陟负冰: '#e8bfd1',
  桃始华: '#f5afc4', 仓庚鸣: '#fab7a6', 鹰化为鸠: '#f7c9a8', 玄鸟至: '#cdecc7', 雷乃发声: '#b7e0b0', 始电: '#a1d99b', 微雨水: '#8bcf93', 木笔发芽: '#74bf85', 绵草生: '#9ccfa6',
  莺始鸣: '#dfedc2', 戴胜降于桑: '#c8e1a7', 蚕始生: '#b4d69d', 桐始华: '#a8cca0', 田鼠化为鴽: '#dfebc9', 虹始见: '#e7f2e1', 萍始生: '#d6e8f5', 鸣鸠拂其羽: '#bbd9f2',
  草木蔓发: '#a2c7eb', 春山可望: '#86b3da', 浮云如絮: '#bfe3d4', 桐始花: '#d9efd6', 麦起身: '#e9f5c8', 夏始生: '#f3e9b2', 香椿萌动: '#ebc99a', 枇杷黄: '#f6c68c', 柳眼青: '#c9d89f', 春水生: '#a6cbaa',
  珊瑚: '#d6584e', 晚霞: '#fb9aa1', 海雾: '#a0c7db', 薄荷: '#b8e1d3', 樱粉: '#f4acb8', 晴空: '#89b9e9', 云絮: '#d0e1f1', 薰衣草: '#bdacd6', 雾蓝: '#b4c4dd', 奶杏: '#f8e1c2',
  莓红: '#ef7c89', 嫩芽: '#eae484', 苔绿: '#8ba26e',
};
export const themeNames = () => Object.keys(THEMES).join('、');
/** 这一篇的主题色：AI 挑的名字、自己调的颜色（#xxxxxx），都没有就按这一篇定一个 */
export const themeOf = p => THEMES[p.pal] || (/^#[0-9a-f]{6}$/i.test(p.pal || '') ? p.pal : Object.values(THEMES)[[...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % Object.keys(THEMES).length]);
/** 这篇是谁写的：同一个人的都一样 */
export const keyOf = p => p.who === 'me' || contact(p.who) ? p.who : idOf(p.by || '') || 'n:' + p.by;
const whoIs = k => k === 'me' ? { name: myName(), pic: myAvatar() } : contact(k) ? { name: nameOf(contact(k)), pic: avatarOf(contact(k)) } : { name: ((D.pages.find(p => keyOf(p) === k) || {}).by) || '不知道是谁', pic: '' };
/** 按日子排好的一篇篇；k：只要这个人写的 */
export const list = k => D.pages.filter(p => !k || keyOf(p) === k).sort((a, b) => (a.at + a.hm).localeCompare(b.at + b.hm) || a.ts - b.ts);
/** 写过的人，最近写的在前面：[{ key, name, pic, fresh 有没看过的 }] */
export const authors = () => [...new Set([...D.pages].sort((a, b) => b.ts - a.ts).map(keyOf))].map(key => ({ key, ...whoIs(key), fresh: D.pages.some(p => p.fresh && keyOf(p) === key) }));
export const author = k => ({ key: k, ...whoIs(k) });
/** 让 AI 挑谁来写的那段规矩 */
export const pickText = () => compose('diaryPick', { recent: state.diary.last.length ? `最近几篇是这些人写的：${state.diary.last.join('、')}。这次换一个人。` : '', notme: state.diary.me ? '' : `不要挑 ${myName()}。` });

/** 带上「谁来写」的提示词。以前自己复制的方案里没有 {{writer}}：接在后面，不然 AI 不知道该谁写 */
export function withWriter(cat, writer, vars) {
  const t = compose(cat, { people: '由你挑的一个人', ...vars, writer });
  return !t || t.includes(writer) ? t : `${t}\n${writer}\n${cat === 'diaryWrite' ? '第一行先写「写的人：名字」。' : '只写一篇。'}`;
}

/** 一段日记 → 天气、正文、配图的画面、生图提示词；排版用的标题、重点、小票、每段几点（times 和正文的段一一对应） */
export function parse(body) {
  const o = { by: '', weather: '', desc: '', prompt: '', pal: '', title: '', hl: '', slip: '' };
  const take = (re, k) => s => s.replace(re, (_, v) => { o[k] = v.trim(); return ''; });
  // 标题只认正文前面的，重点、小票只认正文后面的：正文里自己写了「重点：」的那种句子不抽走；冒号后面空着也不吃下一行
  const slip = take(/(?:^|\n)[^\S\n]*小票[:：]([^\n]*(?:\n[^\n]*[=＝][^\n]*)*)\s*$/, 'slip');
  const text = [take(/^\s*写的人[:：][^\S\n]*(.*)$/m, 'by'), take(/^\s*天气[:：][^\S\n]*(.*)$/m, 'weather'), take(/^\s*\[图片(?:\]|[:：])\s*(.+?)\]?\s*$/m, 'desc'), take(/^\s*\[生图(?:\]|[:：])\s*(.+?)\]?\s*$/m, 'prompt'), take(/^\s*(?:主题色|配色)[:：][^\S\n]*(.*)$/m, 'pal'),
    take(/^\s*标题[:：]([^\n]*)/, 'title'), slip, t => o.title || o.slip ? take(/(?:^|\n)[^\S\n]*重点[:：]([^\n]*)\s*$/, 'hl')(t) : t, t => o.slip ? t : slip(t)]
    .reduce((s, f) => f(s), String(body)).trim();
  if (!THEMES[o.pal]) o.pal = Object.keys(THEMES).find(k => o.pal.includes(k)) || '';
  o.slip = o.slip.split(/[；;|｜\n]/).map(v => v.split(/[=＝]/).map(t => t.trim())).filter(v => v[0]).slice(0, 6).map(([a, b]) => [a, b || '']);
  let t = ''; const times = [], out = [];
  for (const l of text.split(/\n+/)) { const m = /^\s*[[【(（]\s*(\d{1,2})[:：](\d{2})\s*[\]】)）]\s*(.*)$/.exec(l); if (m) t = `${pad(m[1])}:${m[2]}`; const v = m ? m[3] : l; if (v.trim()) { times.push(t); out.push(v); t = ''; } }
  return { ...o, times, text: times.some(Boolean) ? out.join('\n\n') : text };
}
const nowAt = () => { const s = time.isStory() ? time.story() : null, d = s ? s.date : new Date();
  return { at: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hm: s ? `${pad(s.hh)}:${pad(s.mm)}` : `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };
const isMe = n => ['我', '{{user}}', myName(), state.me.nick].includes(n);
const idOf = n => !n ? '' : isMe(n) ? 'me' : (state.contacts.find(c => namesOf(c).has(n)) || {}).id || '';
const bare = n => n.replace(/[（(【\[].*$|\*/g, '').trim();   // 名字后面带的（身份）、星号
const page = (by, src, raw) => ({ id: uid('dy'), src, raw, ...parse(raw), by, who: idOf(by), ...nowAt(), pic: '', mix: 1, ts: Date.now(), fresh: 1 });

/** 正文第 floor 层里的 <asterdiary>：[[名字, 内容]…]。没变就不动；换了 swipe、改了内容就换成新的（没变的那篇连图一起留着） */
export async function fromStory(floor, found) {
  const d = await load(), src = 'story:' + floor, old = d.pages.filter(p => p.src === src);
  const next = found.map(([name, raw]) => {
    const n = bare(name) || name, had = old.find(p => p.raw === raw && (p.by === n || p.who && p.who === idOf(n)));
    if (had || !isMe(n) || state.diary.me) return had || page(n, src, raw);
    log('warn', '日记', 'AI 挑了你来写，这篇没收（日记的设置里可以改成能挑中你）'); return null;
  }).filter(Boolean);
  if (old.length === next.length && old.every(p => next.includes(p))) return;
  d.pages = d.pages.filter(p => p.src !== src).concat(next);
  await save();
}

/** 手动写一篇。c：谁来写（联系人 / { me, name } / { name }），null 是让 AI 挑。挑了岁岁砂里的事就写那几件；挑了楼层就写那几层正文；都没挑就按最近的正文和手机聊天写。photos：自己放的照片（放了就不生图）；cuts：照片拆出来的贴纸 [{ src, w }] */
export async function write(c, { events = [], floors = null, photos = [], cuts = [] }, stop) {
  const name = c && (c.name || c.nick || c.remark), story = storyText() || '（暂无）';
  let about;
  if (floors) about = '【这篇写这几层正文里的事】\n' + floorsText(chatMsgs(), { from: floors[0], to: floors[1] }).join('\n\n').slice(-12000);
  else if (events.length) about = '【这篇写这几件事】\n' + events.map(e => `${e.at || ''} ${e.part || ''} ${e.place || ''}：${e.title}。${e.text}${e.quote ? `（原话：${e.quote}）` : ''}`).join('\n');
  else {
    const chat = c && c.id ? chatForContact(c.id, false) : null, msgs = chat ? (await getMsgs(chat.id)).filter(m => !m.recalled && m.text).slice(-20) : [];
    about = `【最近的事】\n${story}` + (msgs.length ? `\n\n【手机里最近的聊天】\n${msgs.map(m => `${m.from === 'me' ? myName() : m.from === 'them' ? name : ''}：${m.text}`).join('\n')}` : '');
  }
  const scan = floors || events.length ? about : story, d = await load(), dk = Dkey;
  const cast = c ? [c] : friends().filter(x => [...namesOf(x)].some(n => scan.includes(n)));   // AI 挑的时候：把剧情里提到的联系人都带上
  const who = x => x.me ? myPersona() : x.id && ctxCfg().charPersona ? personaOf(x) : '';
  const persona = c ? who(c) : cast.map(x => who(x) && `${x.name}：${who(x).slice(0, 600)}`).filter(Boolean).join('\n\n');
  const w = await worldText(scan, cast.filter(x => x.id), 'diary').catch(() => ''), mem = await memoryFor(cast, scan).then(x => x.join(''), () => '');
  const at = nowAt();   // 等的时候可能换了聊天窗口：时间按现在的算
  const writer = c ? `写日记的人：${name}` : pickText();
  const raw = await generate({ conn: resolveConn('text', 'diary'), system: '', app: '日记', stop,
    prompt: withWriter('diaryWrite', writer, { palettes: themeNames(), char: name || '你挑的那个人', persona: persona || '（没有更多资料，照剧情和世界书里的 TA 来写）', world: (w ? `\n【世界书】\n${w}\n` : '') + mem, about, time: time.forPrompt() }) });
  const body = String(raw).replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').trim();
  if (!body) throw new Error('AI 回了空的');
  const by = name || bare(parse(body).by) || '不知道是谁';
  const p = Object.assign(page(by, 'hand', body), at, { who: c ? (c.me ? 'me' : c.id || '') : dk === win.key ? idOf(by) : '' }, photos.length ? { pic: photos[0], more: photos.slice(1) } : {}, cuts.length ? { cuts } : {});
  const to = await fresh(d, dk); to.pages.push(p); await saveTo(to, dk);
  return p;
}

/** 给一篇配图：用它的生图提示词（没有就用画面描述） */
export async function draw(p, stop) {
  const conn = resolveConn('image', 'diary'), [pr, ref, cn] = lookOf(p.who === 'me' ? state.me : contact(p.who), p.desc || p.text.slice(0, 80), p.prompt, conn);
  const d = await load(), dk = Dkey, src = await generateImage(pr, '日记', cn, stop, ref);
  const to = await fresh(d, dk), q = to.pages.find(y => y.id === p.id); if (!q) return;
  if (q.pic && !q.ai) q.own = q.pic;   // 这一格原来是自己放的照片：挪到正文里，不丢
  q.pic = src; q.ai = 1; await saveTo(to, dk);
}
