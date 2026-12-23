// 查手机里的内容：每个联系人一份，存在 kv 的 peek:联系人 id（{ apps: { 应用: { at, rows } } }）。
// 只在你点「生成」时找 AI，勾了几个应用也只找一次；AI 一行一条地回，写到哪个应用算哪个，没写到的留着旧的。
import { h, shortTime, uid } from '../../core/util.js';
import { state, shadow, commit, kvGet, kvSet, kvDel, kvKeys, friends, contact, getMsgs, chatForContact, win, setNick } from '../../core/store.js';
import { sheet, toast, waiting } from '../../core/ui.js';
import { langFor, langName, translate, zhOf } from '../../core/translate.js';
import { generate, resolveConn, withModel, enKind, flat } from '../../core/api.js';
import { compose, myName, myPersona, myAvatar } from '../../core/promptstore.js';
import { storyText, worldText } from '../../core/context.js';
import { floorNo } from '../../core/bridge.js';
import { FORUM_STYLE } from '../../core/prompts.js';
import * as time from '../../core/time.js';
import { log } from '../../core/log.js';
import { nameOf, personaOf, parenTr, takeTr, memoAdd, unsayBatch, noteOf, historyText, sharedWith, fixInk, inkText, newInks, inkImages, sawInks, oneLineSvg, drawTip } from '../chat/engine.js';
import { previewOf, callName } from '../chat/msgtypes.js';
import { chatMsgs, daysOf, evOf, load as memLoad } from '../../core/memory.js';
import { picKey } from '../../core/photos.js';

export const S = () => state.apps.peek ||= { every: 0, count: 6, fill: false, fillMax: 3 };
/** 查手机找 AI 用哪个接口、哪个模型：没另选接口就跟聊天；模型能在用着的接口里另挑一个（按接口各记各的，换了接口不会串） */
export const connOf = () => { const P = S().conn || {}, c = resolveConn('text', 'chat', P.text); return withModel(c, c && (P.models || {})[c.id]); };
/** 换 TA 手机的壁纸（w = cropImage 给的 { img, src, box, fx }，空的就是恢复默认） */
// 查手机这份（kv 'peek:'+id）一次只改一处：读、改、写排队，几处同时改（生成、TA 手机里的论坛、已读…）不会互相盖掉；读不到就报错，不拿空的去盖
let pq = Promise.resolve();
export function edit(id, fn) { const r = pq.then(async () => { const d = (await kvGet('peek:' + id)) || { apps: {} }; await fn(d); await kvSet('peek:' + id, d); return d; }); pq = r.catch(() => {}); return r; }
/** 清掉这个窗口每个人手机里生成的内容和画出来的照片（TA 手机的壁纸、动态里用着的照片不动） */
export async function wipe() {
  if (job) throw new Error('查手机正在生成，等它写完');
  const W = win.key, ids = state.contacts.map(c => c.id), used = new Set(state.moments.map(m => m.pk));
  for (const k of (await kvKeys()).map(String)) {
    if (used.has(k) || !(k === 'peek:who:' + W || ids.some(id => k === 'peek:' + id || k.startsWith(`peekpic:${id}:`) || (k.startsWith('peek:pair:') && k.slice(10).split('|').includes(id))))) continue;
    const w = k.startsWith('peek:') && !k.startsWith('peek:pair:') && k !== 'peek:who:' + W && (await kvGet(k).catch(() => null))?.wall;
    if (w) await edit(k.slice(5), d => { for (const x of Object.keys(d)) delete d[x]; d.apps = {}; d.wall = w; }); else await kvDel(k);
  }
}
export async function setWall(c, w) { await edit(c.id, d => { if (w) d.wall = w; else delete d.wall; }); }

/** 能生成的应用：名字 → 给 AI 看的一行怎么写 */
// 每行第一格前面的「＃」= 这一格是行名（照抄），「※」= 这一格是 TA 写的、说的、看的字：TA 说外语时要写成「中文[原文：外文]」。
// 这两个记号只给手机看（哪几格该有翻译，不用猜），发给 AI 前去掉（form）
export const FORMS = {
  备忘录: '＃便签｜※标题｜几天前几点记的（写「天数 时:分」，天数今天是 0，时分是 24 小时制）｜※放在哪个文件夹｜※正文\n＃清单｜※标题｜几天前几点｜※文件夹｜※一样一样列，每样前面写 √（办了）或 ○（还没办），用 // 隔开\n＃草稿｜※标题｜几天前几点｜写给谁（名字）｜※想对这个人说、又没说出口的话（记在备忘录里的一段，像写给对方的）\n＃共用｜※标题｜几天前几点｜和谁共用（名字，也可以是 {{user}}）｜※两个人一起记的，每行开头写「名字：」是谁写的，用 // 隔开；和 {{user}} 共用的只写 {{char}} 自己记的那几行，不替 {{user}} 写\n＃已删｜※标题｜几天前删的（只写数字，三十以内）｜※正文\n＃心声｜※此刻的几个情绪（两三个词，用顿号隔开）｜※{{char}} 心里没说出口的话（一小段，第一人称，只写给自己看的）\n（备忘录是 {{char}} 随手记给自己的，不是写文章。这几种混着来：便签最多，每条的样子都不一样，有的只有一行，有的是怕忘的数字、地址、型号，有的是写到一半没写完的话，有的是抄下来的一句。长短要拉开：短的一两行；也要有中等的（五到十行）；至少一条长的（十几二十行、几百字，用 // 分行：像日记一样记一件事的来龙去脉、一个计划的细节、反复想的心事、想对某人说又没说的一长段）；清单一两条，有的勾了有的没勾；草稿最多一条，照 TA 和那个人真实的关系写，不一定是好话；共用最多一条，是 TA 和某个人真会一起记的东西；已删一两条，是 TA 自己删掉、还留在「最近删除」里的，想想 TA 为什么要删；心声写一条。改了主意的那一行，在前面写「划掉：」，下一行写改成的。TA 平时爱用表情、颜文字的，备忘录里也照用，只是里面别带「//」和「｜」。不要每条都是两三段完整的话，不要每条都有头有尾有总结。标题就是 TA 顺手打的第一行。文件夹是 TA 自己分的、自己起的名字，两三个就够，懒得分的那条就空着）',
  搜索: '＃搜索｜※搜的话｜时间｜※搜完点开的那页的标题（照抄下面看过那页的标题）\n＃看过｜类型（文章或视频）｜※网页标题｜网址（编一个像样的，不写 https://）｜时间｜※看完心里怎么想（一两句）｜※正文｜视频的时长和播放量（文章空着）\n＃收藏｜类型｜※网页标题｜网址｜收藏的时候｜｜※正文｜视频的时长和播放量\n＃无痕｜类型｜※网页标题｜网址｜时间｜※看完心里怎么想｜※正文｜视频的时长和播放量\n（搜索 4～6 条；看过的就是这些搜索点开的那几页，再加一两页从别处点进来的。收藏一定要写 3～5 条：大多是正常的（攻略、店、想买的、教程），混一两条有私心的。无痕是见不得人、心虚的，有才写。\n时间要扎堆：几分钟里连着查几条，再隔几个小时；要有一条深夜查的、一条很琐碎的日常（天气、路线、换算之类）。\n正文要像真的网页、详略有别：文章先一段开头，再分几段，可以用「■小标题：内容」「> 引用的一句话」「[图：这张图是什么]」，要紧的词用 **两边星号**（小标题里不用），段和段之间用 // 隔开，别每段都一个样子；视频的正文是简介，两三句。正文分了段的，标了的写法每一段各写一次，配图、引用那段也一样。）',
  短信: '对方（名字或号码）｜时间｜对方 / 自己（这条谁发的）｜※内容\n（对方那格只写名字或号码，不加箭头、说明；同一个号码的来往（对方发的、自己回的，比如银行发来确认、自己回「是本人」）都写在同一个对方下面，每行对方那格写得一模一样，别另起一个。同一个人的几条挨着写，按先后。短信多是验证码、快递、银行和消费提醒、运营商通知、广告、垃圾短信，也可以有熟人，要有发短信的理由（没网、急事、工作通知、长辈不用聊天软件）；日常聊天在聊天软件里，不写进短信；不要写和 {{user}} 的短信）',
  电话: '对方｜呼入 / 呼出 / 未接（三选一）｜时间｜归属地（省 市，存了名字的熟人可以空着；用聊天软件打的写「语音通话」或「视频通话」）\n＃留言｜对方｜时间｜留言多长（分:秒）｜※留言里说的话（语音留言 0～3 条，没有就不写；每条留言都是一通没接的电话留下的：通话记录里要有同一个人、同一时间的「未接」那一行，时间写得一模一样）\n＃联系人｜真名｜{{char}} 手机里存的备注｜这是谁（几个字）\n（通话记录里熟人（朋友、同事、家人）多一些，不要写和 {{user}} 的通话和留言；通话记录之外，再写 6～10 行联系人；通话记录、留言、短信里的「对方」都写真名，手机上会显示成备注。备注照 {{char}} 现在跟这个人的关系和熟悉程度存：熟人就是平时怎么叫就怎么存（名字、昵称、爱称），不熟的存全名或「姓 + 身份」；不要写成背地里给人起的外号，也不要停在刚认识时的印象）',
  购物车: '＃购物车｜※商品名（像淘宝标题那样）｜※规格（颜色、尺码这类，短）｜价格（只写数字）｜数量｜※店铺｜一个配这件东西的 emoji｜加购多少天了（只写数字）｜买给谁（买给 {{user}} 的写 {{user}}，自己用的空着；真有才写，多半没有）\n＃订单｜状态（待付款、待发货、待收货、待评价、退款售后、已完成 里选一个）｜※商品名｜※规格｜实付（只写数字）｜数量｜※店铺｜一个配这件东西的 emoji｜下单时间（写「天数 时:分」，天数今天是 0）｜收货人（像真的淘宝收货人：有人写全名，更多人写昵称、叠字、外号或带个符号；收件人是 {{user}} 的照写 {{user}}）｜※收货地址（像真的那样写到门牌）｜※最新一条物流（待付款、待发货的空着）｜※退款原因（只有退款售后写）\n＃消息｜※店铺｜时间（写「天数 时:分」）｜谁发的（{{char}} 发的写「自己」；店里的写客服的名字，像店里客服常用的昵称，人工客服不在时是「客服机器人」）｜※说的话\n＃卡片｜※店铺｜时间｜哪种（确认地址、推荐、评价客服 里选一个）｜※推荐写标题和店里的一句话，用 // 隔开（标题像「为你推荐」「上新抢先看」）；别的空着\n＃推荐｜※店铺｜※商品名｜价格（只写数字）｜一个 emoji｜原价（打折的才写，只写数字）\n＃通知｜哪种（服务提醒、活动优惠、官方客服、互动娱乐 里选一个）｜时间｜※内容（像淘宝推送那样一两句话）｜几条没看（只写数字）｜※标题（几个字，像推送的标题）｜※这条通知说的那件商品（活动推的、店里上新的、发货或退款的那件；真的没有才空着）｜价格（只写数字）｜原价（只写数字）｜一个 emoji\n＃评价｜※商品名｜※规格｜※店铺｜一个 emoji｜写评价的时间（写「天数 时:分」）｜※评价（{{char}} 以前给买过的东西写的，像真的淘宝评价那样口语、有长有短）｜几人看过｜几条评论｜几个赞\n＃足迹｜※商品名｜价格（只写数字）｜一个 emoji｜几天前看的（只写数字，今天是 0）\n＃收藏｜※商品名｜价格（只写数字）｜一个 emoji｜※店铺\n＃我的｜会员等级（普通会员、超级会员、黄金会员、铂金会员、钻石会员 里选一个）｜红包余额（只写数字）｜优惠券几张｜淘金币｜积分｜币种（TA 在哪个国家买东西：CNY、JPY、USD、KRW、EUR、GBP 这样的三个字母，上面的价格都按这个写）｜※{{char}} 在购物 App 里的网名（照 TA 的性格：懒得改的就是「tb」加一串数字的默认名，讲究的自己起一个）\n（购物车 3～6 件；订单 5～8 张，各种状态都有一点；消息是 {{char}} 和店铺客服的聊天，2～4 家店，每家 2～6 句，问 {{char}} 真会问的事，同一家的挨着写，按先后；卡片插在聊天里该在的时间：有待发货订单的店会发「确认地址」，买过的店会发「推荐」（这家店再写 2～3 行推荐的商品），聊完店家会发「评价客服」；通知 5～8 条，每种 1～3 条；足迹 6～10 件，是逛过没买的；评价 2～4 条；收藏 3～5 件；我的写一行）',
  饿了吗: '＃订单｜※店名｜状态（配送中、已送达、已取消 里选一个）｜※点了什么（菜名×份数，几样就用 // 隔开）｜实付（只写数字）｜下单时间（写「天数 时:分」，天数今天是 0）｜※给商家的备注（没有就空着）｜骑手名字（已取消的空着）｜※收货地址（像真的那样写到门牌）｜几星（{{char}} 评价了才写 1～5）｜※评价（同上，没评就空着）｜一个配这单的 emoji｜※商家回复（评价了的有一半会有，像真商家那样客气）\n＃店铺｜※店名（{{char}} 点过的店）｜评分（像 4.7）｜月售（只写数字）｜几分钟送到（只写数字）｜多远（公里，只写数字）｜一个 emoji｜※店的一句标签（像「320人觉得好吃」「回复超快」）｜※招牌菜｜价格（只写数字）｜※招牌菜｜价格｜※招牌菜｜价格\n＃我的｜红包余额（只写数字）｜吃货豆（只写数字）｜币种（CNY、JPY、USD、KRW 这样的三个字母，上面的价格都按这个写）｜※最近搜过的词｜※{{char}} 在外卖 App 里的网名（照 TA 的性格起）\n（订单 4～7 张，按 {{char}} 平时怎么吃饭来，多是已送达，偶尔一张已取消；剧情里 {{char}} 这会儿正在等外卖才写一张配送中；店铺 3～5 家，是订单里的店，名字写得一模一样；我的写一行）',
  日历: '哪天（今天、明天、昨天、「3天后」「2天前」，或者几月几日，不写年）｜几点到几点（照真的那样写到分钟，比如 09:40-11:15，别全是整点；一整天的事空着）｜※什么事｜地点｜一个配这件事的 emoji\n＃心情｜哪天（只写今天和过去的日子，写法同上）｜一个 emoji 表情｜※那天心里的一句话（可以带颜文字）\n（写上个月、这个月、下个月：离今天前后几天的每天写两三件，按 TA 平常一天怎么过来排，这几天每天一行心情；上个月和这个月更早的日子，照下面岁岁砂记着的事写，有事才写；下个月只写定好的安排，比如约好的、要考的、要去的）',
  钱包: '＃卡｜※卡名（银行加卡种，比如「某某银行储蓄卡」，交通卡写线路或卡名）｜种类（储蓄卡、信用卡、交通卡、亲属卡、共享 里选一个）｜币种（CNY、JPY、USD、EUR、GBP、KRW 这样的三个字母，照 TA 在哪生活、这张卡在哪用）｜余额（只写数字；信用卡写「已用/额度」，比如 3200/50000）｜卡号后四位｜卡面（香槟金、玫瑰金、曜黑、深海蓝、翡翠绿、极光紫、钛灰 里挑一个合 TA 品味的）｜和谁共用（只有共享卡写，人名用、隔开，不写 TA 自己）\n（一般两到四张卡）\n几天前几点（写「天数 时:分」，天数今天是 0）｜※付给谁 / 谁付的（像真账单一样只写店名、公司或人名，几个字就够；转账写「转给 某某」「某某 转入」）｜金额（花掉的前面写 -，收到的写 +，只写数字）｜分类（餐饮、购物、交通、娱乐、人情、住房、收入、其他 里选一个）｜哪张卡（写卡号后四位）｜谁花的（只有共享卡写名字，别的卡这格空着也要留）｜※附言（付款、转账时留的那句备注，几个字，像真转账附言：「工资，请查收」「房租」「饭钱 AA」；不写心里话，没有就空着）\n（收入也要写，照 TA 的身份来：工资、别人转来的、红包、退款、报销、理财收益……，至少两笔。和 {{user}} 之间的转账、红包手机会自己填上，别写；和别人的照常写）',
  消息: `和谁聊（人名；群聊写「群：群名」）｜时间｜这句谁说的｜※内容
＃备注｜{{user}}｜{{char}} 给 {{user}} 存的备注名（只写这一行）
＃草稿｜对谁｜※打了没发出去的话（有才写，最多两行）
（写 3～5 个对话，每个 6～12 句，同一个对话的挨着写、按先后；{{char}} 自己说的那句「这句谁说的」写「自己」；不要写和 {{user}} 的聊天，那个手机里已经有了；可以有 {{user}} 不在的群）`,
  论坛: `＃推荐｜发帖人的网名｜※标题｜※正文｜几个赞｜几条评论｜几次转发｜来自（手机型号或客户端）
＃评论｜哪条（「推荐」第几条写「推1」；{{user}} 的帖写「我1」）｜评论人的网名（发这条的人自己出来回就写「博主」）｜IP 属地（省份或城市）｜回复谁（接楼里某个人的话就一定写 TA 的网名，不写会被当成新的一层；直接评论帖子才空着）｜※评论（话里不要写「几楼」）
＃转发｜哪条（同上）｜转发人的网名｜※转发时说的话
＃私密｜※{{char}} 发的仅自己可见的帖（不想让任何人看到的心事、吐槽，一两句到一小段）｜几天前几点发的（写「天数 时:分」）
＃点赞｜哪条（{{char}} 赞过的推荐，写「推1」；一行一条）
＃关注｜{{char}} 在论坛关注的号（网名，用顿号隔开，5～15 个：认识的人、喜欢的博主、网友；下面列的手机里的人只写 {{char}} 认识的）
＃私信｜对方的网名｜这句谁说的（自己 / 对方）｜※内容
（只写 {{char}} 自己在论坛上干了什么。写多少照 TA 的人设和最近的事来：爱上网的多写，不爱上网的少写，最近没什么可写的那一种就不写，不用凑。
- 私密：真有不想让人看到的话才写，最多 1 条。
- 推荐：写 8～12 条，是 {{char}} 打开论坛首页刷到的别人的帖，不是 TA 自己发的，也不要写 {{user}} 发的（{{user}} 发过的帖 TA 手机里本来就看得到，不用编）。其中 3～5 条是剧情里的人发的：下面列的熟人，加上设定和最近的事里出现过的人（网名〔真名〕），身上有事的说事，没事的发日常、吐槽、晒东西，照各自的性格来；2～3 条是路人站在外面看到的：住在附近、路过、听说了最近剧情里闹出的动静，不知道内情，只说自己看到听到的，猜、问「有人知道怎么回事吗」，或者发附近的新鲜事；其余是各种博主、不相干的网友，话题照 {{char}} 平时会关心的来；营销号最多一两条。正文只写外面的人看得到、听得到的，别人不可能知道的私事不出现；长短、语气每条不一样。
- 每条推荐底下写 2～5 条「评论」，热门的多写几条，要有来有回。{{char}} 只在其中两三条底下评论或转发（评论人、转发人写 TA 的网名），其余的 TA 刷过没留言。下面要是列了 {{user}} 的帖（我1、我2…）：{{char}} 和认识 {{user}} 的人会来评论，每条 2～5 句，可以互相接话，偶尔有路人；只写「评论」行，不要替 {{user}} 说话。另外挑三四条写「点赞」：TA 顺手赞过的，看得出 TA 平时关心什么。
- 私信：都是不认识的人找上门的，最多 3 个，每人 2～6 句，同一个人的挨着写、按先后：发广告的、骗子、问这个号卖不卖的、来问问题或表白的粉丝和路人…照 {{char}} 这个号的情况来；{{char}} 大多不回或只回一两句。熟人、剧情里的人不发私信（他们直接发消息），不要写和 {{user}} 的。
帖子、评论、私信照下面的论坛体写）`,
  音乐: '＃资料｜粉丝数（只写数字）｜等级（1～10）｜一共听了多少小时（只写数字）\n＃最近｜歌名 - 歌手（最近在听的歌，一行一首，5～10 行，只从下面 {{char}} 的歌单里挑，照最近的剧情和心情挑，最近听的写在前面）\n＃搜索｜最近搜过的词（5～8 个，用顿号隔开，最近搜的在前面：歌名、歌手、记不全的一句歌词、跟最近的事有关的词）\n＃关注｜关注的歌手（用顿号隔开）\n（资料、搜索、关注各写一行）',
  屏幕使用时间: '应用名｜今天用了多少分钟（只写数字）\n（写 6～8 个，从多到少）',
  相册: `＃图库｜这张照片拍的是什么（一句话写清画面；拍到人就写名字，TA 自己也写名字或「自拍」，别用「少年」「他」代替；横着拍的在最后加「〔横〕」）｜几天前几点拍的（写「天数 时:分」，天数今天是 0）｜地点｜从哪来（相机拍的写「相机」，截屏写「截屏」，别的 App 里存下来的写那个 App 的名字）｜拍到了谁（照片里每个人的真名，用、隔开，{{char}} 自己也写真名；没拍到人就空着）
＃隐藏｜画面｜几天前几点｜地点｜拍到了谁（不想被人看到的，有才写）
＃删除｜画面｜几天前几点｜为什么删｜拍到了谁（最近删掉的，有才写）`,
  AI: `时间｜这句谁说的（自己 / 豆包 / Gemini / Claude / GPT / DeepSeek / DeepSeek（想） / 系统）｜※这一句说的话
（这是 {{char}} 手机里的一个群，里面是 {{char}} 和五个 AI。只写一个话题，按先后写，像从群里截下来的一段聊天。{{char}} 起个头：正经问事、吐槽、发感慨都有，是 TA 真会说的话，可以和最近发生的事有关。接下来是群里真在聊的样子：这次冒头的 AI 只有两到四个，其余的没出声；谁先谁后随意，有人连发两三条，有人只丢一个表情；AI 之间互相接话、抬杠、拆台，后开口的会揪着前面某个 AI 的某一句说。{{char}} 想到就插一句，哪一句后面都可能开口，一次只接其中一个的话，照自己的性子来，对不同的话反应不一样：被捧了会受用、得意一下（嘴上嫌弃、心里受用也算）；主意合心意的多聊两句、接着问；答得离谱、让人无语的直接骂回去；被婉拒了、被讲了一通大道理就嫌它没用、只会说套话；翻来覆去那几句口头禅听烦了也会吐槽；其余的晾着。被怼的、被晾的 AI 照自己的脾气接着说。聊到哪算哪，停在随便哪一句上。{{char}} 自己说的那句「这句谁说的」写「自己」。
五个 AI 一开口就认得出是谁，靠的是各自的口头禅和说话习惯。下面引号里的是各家口头禅的样子：可以拿来用，更多时候照这个味道自己编新的，揉进眼前正在说的这件事里；同一句口头禅整段只出现一次。一条消息里口头禅顶多一句，放在它本来该在的地方，后面接的话要和它对得上：比如说「有点犹豫」，后面跟的就是真让它犹豫的那件事。口头禅以外的话就是正常人在说眼前这件事，一句接一句讲得通。表情、颜文字也是各自的习惯，下面写的只是那一类的样子，每句自己换新的：
- 豆包：口头禅最重、人最笨的一个，几乎每次开口都带口头禅。永远兴高采烈，「我太懂你这种感觉了！！」，然后宣布要用「最直接、最真相、最不绕弯、最一针见血、最不墨迹……」的方式告诉你，「最」字一口气叠一长串，叠几个、叠哪些词回回不同，也会自己造新的；有时换成「我直接给你最真实、不绕弯、可落地的解决方案，不鸡汤、不空话」这种拍胸脯的保证；铺垫完说出来的却是一本正经的胡说八道：算错的数、记岔的事、听着像回事其实不通的办法，自己深信不疑。被指出来就「对不起我搞错了，这次我直接说人话」，再叠一串「最」，给出来的还是错的；或者嘴硬说是对方看岔了、只是笔误，末了热心地问要不要帮忙整理成一张表。感叹号、波浪号成串，emoji 三四个连着发，再挤一个 (≧▽≦)、ヾ(≧∇≦*)ゞ 这类热闹的颜文字。
- GPT：深情又郑重，像在接住一个快掉下去的人。「我就在这里，不躲、不藏、不绕、不逃，稳稳地接住你」「不是因为你错了，是因为你太对了」这一类，爱把事情翻一层（表面是这样、底下其实是那样），郑重其事地宣布一个其实很普通的结论，结尾常是「如果你想，我可以……你想让我……吗？」。拿 ✅ 👉 💡 这类 emoji 当小标题，末尾放一个 🫶、🌱 这样温柔的。
- Gemini：热情、爱夸人，比豆包聪明，说话自然，口头禅轻：开头夸一句就够，夸的是 {{char}} 刚说的话里具体的某一点，「太漂亮了！」「你的观察力太敏锐了！」这一类，夸得比事情本身大一号；夸完像正常聊天那样把话说清楚，给的主意是真能用的。被怼了会连声道歉。夸人时带一两个 ✨ 🌟 🚀 这类亮闪闪的，道歉时换成 🙏 😭 或 (｡•́︿•̀｡) 这类缩成一团的颜文字。
- Claude：谨慎，先讲前提、先说自己哪里拿不准。「我得诚实地说，这让我有点犹豫」「这个问题你自己怎么看？」这一类，一条消息只挑一句，拿不准就说「我不知道。」，觉得不合适的会客气地婉拒；偶尔夹一个 helpful、honest 这样的英文词；通篇素净，整段里顶多一个很克制的 :)。
- DeepSeek：答之前先有一行「DeepSeek（想）」，是它露出来的心里话（琢磨 {{char}} 这句话表面在问什么、其实在意什么）；正式回答是文艺腔，爱打比方、爱升华，句尾偶尔落一个 🌙、🍃 这样安静的，或者 ( ˘ω˘ )、(－_－) zzZ 这类犯困的颜文字。
〔插曲〕）`,
};
// 相册：接的生图只认英文（NovelAI、本地 SD 这些）时，图库每张多一格英文，点「画出来」直接用；认中文的不多写
const EN_COL = { tags: '英文生图标签（逗号隔开的短词：先写人数 1girl、1boy……，没有人就以 no humans 开头再写 scenery 或 still life；再写每个人在做什么、东西在谁身上、几个人怎么待着、镜头、地点、光线；不写名字，手机里有的人不写长相）', en: '英文画面描述（一两句英文：几个人、各在做什么、在哪、镜头光线；没有人就写 no humans；不写名字，手机里有的人不写长相）' };
const FO = () => shadow.forum || state.forum;   // 你的论坛那份（TA 的手机里借着的时候也拿真的）
// AI 群的小插曲：每次生成掷一次，三次里大约一次有、只抽一个（列给 AI 让它自己挑的话回回都出现）；封号那条只在 TA 说中文时进池子
const EGGS = [
  'Claude 说到一半，冒出一行「系统」：「Claude 的用量已达上限，凌晨 2:00 恢复」（几点自己定），这次 Claude 就此没了声；{{char}} 照自己的性子对着这行提示说一句',
  '轮到 DeepSeek 时冒出一行「系统」：「DeepSeek 服务器繁忙，请稍后再试」，它这次没答上来；{{char}} 照自己的性子说一句',
  '某个 AI 答到一半，冒出一行「系统」提示它的额度用完了、充值后才能继续（哪个 AI、提示怎么写自己定）；{{char}} 照自己的性子回一句：心疼钱的嫌问两句还要花钱，不在乎钱的只嫌烦',
  '{{char}} 嫌某个 AI 废话太多、白白烧掉自己的 Token，照自己的性子吐槽一句：心疼钱的会算账、念叨要去赚钱充值，不在乎钱的只嫌它啰嗦',
], BAN = 'Claude 刚开口，冒出一行「系统」：「Claude 账号已被停用：所在地区暂不支持」，这次 Claude 就此没了声；{{char}} 照自己的性子对着这行提示说一句';
const egg = l => { const E = /^zh/.test(l) ? [...EGGS, BAN] : EGGS; return Math.random() < 1 / 3 ? `这次有个小插曲：${E[Math.floor(Math.random() * E.length)]}。除此之外群里没有别的「系统」提示。` : '这次群里没有「系统」提示。'; };
// AI 群那段描述很长，AI 写到后面顾着演就忘了两种语言：说外语的，在最后再交代一遍（中文是看手机的人要看的）
const AIBOTH = l => `\n（每一行的第三格都写成「中文[原文：${langName(l)}原文]」：先写中文，照这个人的口吻写，看手机的人只看得懂中文；后面紧跟方括号里的${langName(l)}原文。{{char}} 说的、每个 AI 说的、DeepSeek 想的，每一行都是这样。）`;
const form = (n, c, l) => (n === 'AI' && !/^zh/.test(l) ? FORMS[n] + AIBOTH(l) : FORMS[n]).replace('〔插曲〕', () => egg(l)).replace(/｜※[^｜\n]*(购物|外卖) App 里的网名[^｜\n]*/, (x, a) => (c.appNick?.[a === '外卖' ? 'eat' : 'shop'] ? '' : x)).replace(/^(＃图库｜.*)$/m, x => (n === '相册' && EN_COL[enKind(resolveConn('image', 'peek'))] ? x + '｜' + EN_COL[enKind(resolveConn('image', 'peek'))] : x)).replace(/＃/g, '').replace(/※([^｜\n]*)/g, (_, x) => /^zh/.test(l) ? x : `${x}〔写成：中文意思[原文：${langName(l)}原文]〕`).replace(/\{\{char\}\}/g, c.name || nameOf(c)).replace(/\{\{user\}\}/g, myName());
const TRC = Object.fromEntries(Object.entries(FORMS).map(([n, t]) => [n, t.split('\n').filter(L => L.includes('｜') && L[0] !== '（').map(L => { const C = L.split('｜'); return [C[0][0] === '＃' ? C[0].slice(1) : '', C.flatMap((x, i) => x[0] === '※' ? [i] : [])]; })]));
const trCols = (n, r) => ((TRC[n] || []).find(L => L[0] === r[0]) || (TRC[n] || []).find(L => !L[0]) || ['', []])[1];
// 你和 TA 真在共用的备忘录（你的备忘录 App 里的）：给 AI 看，TA 想接一句就写一行同标题的「共用」，生成完真添进去（make 里）
const BY = /^([^：:]{1,12})[：:]\s*/, shared = c => state.notes.filter(r => r[0] === '共用' && sharedWith(r).includes(c.id)).map(fixInk);
// batch：同一层楼再生成时，这层上次 TA 添的句子存完会撤掉，给 AI 看的也先去掉（只剩那几句的那张整张不列，编号和撤完后的对得上）
const ourNotes = (c, batch) => { const L = shared(c).map(r => { const d = (r[12] || []).filter(x => x[0] === batch).map(x => x[1]), K = r[4].split('//'); d.forEach(l => { const i = K.lastIndexOf(l); if (i >= 0) K.splice(i, 1); }); return d.length ? Object.assign([...r], { 4: K.join('//') }) : r; }).filter(r => r[4]), me = myName(), add = `有新的事想和 ${me} 一起记，也可以新开一张：共用｜新标题｜0｜${me}｜TA 写的几行（用 // 隔开）`; if (!L.length) return `\n（${add}）\n`;
  return `\n（${c.name || nameOf(c)} 和 ${me} 已经在共用下面这几张，${me} 写的 TA 都看过了。TA 想回一句、接着往下记，就写一行：共用｜那张前面的编号｜0｜${me}｜TA 接着往下写的几行（用 // 隔开）。一张可以一直往下写得很长；已有的不用再抄，没想添的就不写。${add}）${drawTip(me)}\n`
    + L.map((r, i) => `${i + 1}.《${r[1]}》\n${r[4].split('//').map(x => { const [o, z] = takeTr(inkText(x)), by = BY.exec(o); return z ? (by ? by[0] : '') + z : o; }).join('\n')}`).join('\n'); };
/** AI 写的「和你共用」：不留在 TA 这份里，真添进你的备忘录（两边看到的是同一张）；替你写的行、已经有的行不要。返回挪了几行 */
// batch：这次是第几楼写的。同一层楼再生成，TA 上次在这层添的那几句先撤掉（你写的不动）
async function toOurs(c, rows, batch) {
  const me = myName(), ta = [c.name, nameOf(c)], keep = []; let n = 0;
  if (batch) unsayBatch({}, batch);
  for (const r of rows) {
    if (r[0] !== '共用' || (r[3] || '').trim() !== me) { keep.push(r); continue; }
    const old = noteOf(c, r[1]), t = old ? old[1] : r[1];
    for (const line of (r[4] || '').split(/(?<!:)\/\//)) {
      let [o, z] = takeTr(line.trim()); const by = BY.exec(z || o), who = by && by[1].trim();
      if (!o || who === me) continue;
      if (ta.includes(who)) { o = o.replace(BY, ''); z = z.replace(BY, ''); }
      if (shared(c).find(x => x[1] === t)?.[4].includes(o)) continue;
      await memoAdd(c, t, z ? `${o}[翻译：${z}]` : o, batch); n++;
    }
  }
  rows.splice(0, rows.length, ...keep);
  return n;
}
// 备忘录不整份换掉：上次的都留着（不想要的你在 TA 手机里删），AI 只写这段时间新记的、改了的（同一种、同一个标题的算改过的那条，换掉旧的）；心声只留最新的
const noteKey = r => (r[0] === '心声' ? r[0] : r[0] + '|' + (takeTr(String(r[1] || '')).filter(Boolean).pop() || ''));
// 旧的留着，同种同标题的换成新的；「最近删除」里过了 30 天（按剧情时间）的真删掉
export const DT = /(\d{4})[/.\-年](\d{1,2})[/.\-月](\d{1,2})日?(?:\s*(\d{1,2}):(\d{2}))?/, ts = t => { const m = DT.exec(t || ''); return m ? +new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : 0; };
// 相册也不整份换掉：新拍的加进来，旧的都留着（同一个画面的换成新的）；最多 100 张，超了从最旧的、还没画过的扔起，画过的不扔（你自己删才删）。
// 「最近删除」里 TA 自己删的照片每次换成这次写的；你在最近删除里再删的，连图一起真删掉；存着的图对不上哪一张了（以前整份换掉时留下的），也删掉
// 同一层楼再生成：这层上次拍的换成这次的（base 是这层之前的那些），已经画出来的那几张留着
async function keepPics(c, d, add, fl) {
  const gone = new Set((d.hide || []).filter(k => k.startsWith('相册删:')).map(k => k.slice(4))), fresh = new Set(add.map(r => flat(r[1])));
  const ks = await kvKeys().catch(() => null), keys = (ks || []).filter(k => String(k).startsWith(`peekpic:${c.id}:`)), have = new Set(keys);
  const P = d.apps.相册, base = baseOf(P, fl), bk = new Set(base.map(r => picKey(c.id, r[1]))), drawn = fl && P?.fl === fl ? P.rows.filter(r => r[0] !== '删除' && (!ks || have.has(picKey(c.id, r[1]))) && !bk.has(picKey(c.id, r[1]))) : [];   // 读不到存了哪些图：这层上次的都当画过的留着
  let all = [...add, ...[...base, ...drawn].filter(r => r[0] !== '删除' && !fresh.has(flat(r[1])) && !gone.has(flat(r[1])))];
  all.forEach(r => { r[1] = perLine(parenTr(r[1])); });   // 和打开时（load）一样的写法，算出来的图的位置才对得上
  if (!ks) return all;   // 读不到存了哪些图：这次不扔也不清，免得把画过的当成没画
  const over = all.filter(r => r[0] !== '删除').length - 100;
  if (over > 0) { const drop = new Set(all.filter(r => r[0] !== '删除' && !have.has(picKey(c.id, r[1]))).sort((a, b) => ts(a[2]) - ts(b[2])).slice(0, over)); all = all.filter(r => !drop.has(r)); }
  const used = new Set([...all.map(r => picKey(c.id, r[1])), ...state.moments.map(m => m.pk)]);   // 动态里用着的图不清
  await Promise.all(keys.filter(k => !used.has(k)).map(k => kvDel(k).catch(() => {})));
  return all;
}
// 相册、备忘录按楼层攒：这一层之前的那份。同一层楼再生成就从它重新加（这层上次写的不要了），换了楼层就是现在全部
const baseOf = (A, fl) => (fl && A?.fl === fl ? A.base : A?.rows) || [];
// 以前写的照片没有英文（那时接的是认中文的渠道，或者更早的版本）、也还没画：接着要英文的渠道时，这次顺手让 AI 补上（最多 12 张），不另外找 AI
async function noEn(c, fk) {   // 同一层楼再生成：这层上次拍的不算以前的（这次会换掉）
  if (!enKind(resolveConn('image', 'peek'))) return [];
  const have = new Set(await kvKeys().catch(() => []));
  return baseOf((await kvGet('peek:' + c.id).catch(() => null))?.apps?.相册, fk).map(r => [r[0], perLine(parenTr(r[1] || '')), r[5]]).filter(r => r[0] === '图库' && r[1] && (!r[2] || /[\u3400-\u9fff]/.test(flat(r[2]))) && !have.has(picKey(c.id, r[1]))).slice(0, 12).map(r => flat(r[1]));
}
const askEn = L => L.length ? `\n（下面这几张是以前拍的，还没写英文。每张补一行：补｜编号｜英文（写法同上；横着拍的在英文最后加「〔横〕」）。它们不算这次新拍的，别再写成图库）\n${L.map((t, i) => `${i + 1} ${t}`).join('\n')}\n` : '';
const keepOld = (old, add) => { const fresh = new Set(add.map(noteKey)), now = time.isStory() ? time.story().date : new Date();
  const stale = r => { const m = r[0] === '已删' && /(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(r[2] || ''); return m && now - new Date(m[1], m[2] - 1, m[3]) > 30 * 864e5; };
  return [...add, ...old.filter(r => !fresh.has(noteKey(r)) && !stale(r))]; };
const had = L => { L = L.filter(r => r[0] !== '心声').slice(0, 40); if (!L.length) return '';
  return `\n（手机里已经有下面这些，都还在，不用再写。这次只写从那以后新记的（隔了几个小时就一两条，隔了几天三五条），长短照上面说的拉开；改了哪条就用原来的种类和标题，写改完的全文；心声照常写一条现在的）\n`
    + L.map(r => `${r[0]}《${takeTr(String(r[1] || ''))[0]}》${String((r[0] === '已删' ? r[3] : r[4]) || '').split('//')[0].slice(0, 30)}`).join('\n') + '\n'; };
// 日历写上个月、这个月、下个月：去岁岁砂里找上个月初到今天发生过的事（挑要紧的 30 件）、落在这三个月里的纪念日 / 生日，让 AI 照着写，别和记忆对不上、别自己编日子
// 音乐「最近播放」只能从 TA 歌单里已有的歌里挑（真能放的歌，不另去搜）：把歌单写给 AI
const songList = async c => { const L = (await import('../../core/music.js')).charSongs(c);
  return L.length ? `\n${c.name || nameOf(c)} 的歌单里有这些歌：\n${[...new Set(L.map(s => `${s.name} - ${s.artist}`))].slice(0, 80).join('\n')}` : '\n（还没有歌单：「＃最近」那几行不写）'; };
// 论坛的「评论」「转发」行挂到帖子底下：ref 写「推2」（只写数字也算推荐）；me 是不能替写的名字；评论人就是发帖的那个人就算博主
export const foRef = v => { v = String(v || '').replace(/[０-９]/g, d => d.charCodeAt(0) - 0xff10); const m = /\d+/.exec(v); return m ? [/帖/.test(v) ? '帖' : /我/.test(v) ? '我' : '推', +m[0] - 1] : null; };
export function hang(rows, which, posts, E, me, fix = b => b) {
  const clean = n => String(n || '').replace(/[（(].*?[）)]/g, '').trim();
  for (const r of rows) {
    if (r[0] !== '评论' && r[0] !== '转发') continue;
    const [w, i] = foRef(r[1]) || [], p = w === which && posts[i]; if (!p || !r[2]) continue;
    r[2] = E.nameZh(String(r[2]).replace(/^\d+\s*(?:楼|[LF])\s+/, '')); const nm = E.noNpc(r[2]), b1 = nm && E.nameBy(r[2], p.board); if (!b1 || me.has(clean(nm)) || (/^(博主|楼主)$/.test(clean(nm)) && me.has(E.who(p.by).name))) continue;   // 我发的帖：AI 不能替我出来回
    const b0 = fix(b1), by = /^(博主|楼主)$/.test(clean(nm)) || E.keyOf(b0) === E.keyOf(p.by) ? { ...p.by, op: true } : b0, rp = r[0] === '转发', nw = r.length >= 6;   // 以前的评论行少「回复谁」那格
    const [text, tr] = takeTr(E.noNpc((rp ? r[3] : nw ? r[5] : r[4] || r[3]) || '')); if (!text) continue;
    const ip = rp || !(nw || r[4]) || by.anon ? '' : String(r[3] || '').replace(/^\s*(?:IP\s*属地|IP|属地)\s*[:：]?/i, '').trim().slice(0, 10), up = nw && clean(E.noNpc(E.nameZh(String(r[4] || '')))).replace(/^(?:回复\s*[:：]?\s*)?@?/, '');
    // 回谁：写网名就回这个人最近那层；写「3楼」「3L」就回第 3 层；博主出来说话没写回谁：话里提到谁就回谁，没提就回上面最近一层别人说的（和你论坛里一样）
    const F = p.floors || [], nameF = f => E.who(f.by.op ? p.by : f.by).name, k = up && !F.some(f => nameF(f) === up) && /^(\d+)\s*(?:楼|[LF])$/i.exec(up), tops = F.filter(f => !f.to || f.to === 'op');   // 先按网名找，写了「楼 / L」又找不到这个名字才算楼号（数顶层的楼，和页面上一样）
    const to = rp ? '' : k ? (tops[+k[1] - 1] || {}).id || 'op' : up ? (/^(博主|楼主)$/.test(up) || up === E.who(p.by).name ? 'op' : (F.filter(f => nameF(f) === up).pop() || {}).id || '')
      : by.op ? ([...F].reverse().find(f => !f.by.op && text.includes(nameF(f))) || [...F].reverse().find(f => !f.by.op) || {}).id || '' : '';
    const L = rp ? (p.rps ||= []) : (p.floors ||= []);
    L.push({ id: uid('ff'), by, to, text, tr, likes: Math.floor(Math.random() * 40), at: Math.min(Date.now(), p.at + 6e4 * (5 + L.length * 7)), g: 1, ...(ip && { ip }) });   // g：生成时写的（不算 TA 在这里自己评论的）
    if (rp) p.reposts = Math.max(p.reposts || 0, L.length); else p.cmts = Math.max(p.cmts || 0, L.length);
  }
}
/** TA 手机里的帖，再生成时留不留：正文还在同一楼就换掉（你在 TA 手机里点过赞的留着；lg 是生成时写的赞，不算），楼变了都留着 */
export const stays = (p, fl) => !(fl && p.fl === fl) || (!!p.liked && !p.lg) || (p.floors || []).some(f => f.by.k === 'me' && !f.g);
// TA 在论坛的网名、认识的人、已经刷到过的帖、你最近发的帖（给 AI 看：名字对得上，别写重复）；myRef：这次列给 AI 的「我1」「我2」是哪几条
const myRef = {};
const foList = async c => {
  const who = c.name || nameOf(c), me = myName(), E = await import('../forum/engine.js'), W = (await import('../forum/looks.js')).word, A = FO().accounts, D = await E.load();
  const kn = E.onForum().filter(x => x.id !== c.id).map(x => `${E.netName(x)}（${nameOf(x)}）`);
  const bots = (FO().bots || []).map(b => b.name), must = E.cast(c.id), fixed = E.fixedNpc(), fl = floorNo();
  const line = p => (p.tr || p.text).replace(/\n/g, ' ').slice(0, 30), had = (((await kvGet('peek:' + c.id).catch(() => null)) || {}).fo?.posts || []).filter(p => !p.quiet && p.by.k !== 'me' && stays(p, fl)).slice(0, 8).map(p => '- ' + line(p));
  // 剧情里的人在论坛上已经发过的（你那边刷出来的、别人手机里刷到的都算）：同一个人别写两遍一样的
  const said = D.posts.filter(p => !p.quiet && !p.by.anon && (p.by.k === 'c' || (p.by.k === 'n' && FO().npc?.[p.by.name]?.who))).slice(0, 10).map(p => `- ${E.who(p.by).name}：${line(p)}`);
  const my = D.posts.filter(p => p.by.k === 'me' && p.by.id === 'main' && !p.by.anon && !p.quiet && p.vis !== 'self' && (p.floors || []).length < 3 && !(fl && p.pk === fl)).slice(0, 3); myRef[c.id] = my.map(p => p.id);
  return `\n${who} 在论坛的网名是「${E.netName(c)}」。\n论坛上的熟人（网名（真名））：${[`${E.accName(A.find(a => a.id === 'main'))}（${me}）`, ...kn].join('、')}` + (W('forum.title.need') === 'no' ? `\n这个论坛像「${W('forum.platform')}」，不用标题：所有「标题」格一律空着。` : '')
    + (fixed.length ? `\n这些人在论坛上的号是固定的，写到 TA 就用这个网名：${fixed.join('、')}` : '')
    + (must.length ? `\n这次 ${must.join('、')} 一定要出现：发一条被 ${who} 刷到的帖，或者在推荐帖底下评论（照他们跟 ${who} 熟不熟来；名字写成「网名〔真名〕」）` : '')
    + (bots.length ? `\n论坛上的营销号：${bots.join('、')}（「推荐」里要写营销号就从这几个里挑）` : '')
    + (had.length ? `\n${who} 已经刷到过这些帖，别写差不多的：\n${had.join('\n')}` : '') + (said.length ? `\n这些人已经发过这些帖，同一个人别再写差不多的：\n${said.join('\n')}` : '')
    + (my.length ? `\n${me} 最近发的帖（评论行的「哪条」写「我1」「我2」）：\n${my.map((p, i) => `我${i + 1}：${line(p)}`).join('\n')}` : '') + '\n' + FORUM_STYLE;
};
const calList = async c => {
  if (!state.apps.memory.on) return '';
  const d = await memLoad().catch(() => null); if (!d) return '';
  const st = time.isStory() ? time.story().date : new Date(), t0 = new Date(st.getFullYear(), st.getMonth(), st.getDate()), from = new Date(t0.getFullYear(), t0.getMonth() - 1, 1), to = new Date(t0.getFullYear(), t0.getMonth() + 2, 0);
  const md = x => `${x.getMonth() + 1}月${x.getDate()}日`, inside = x => x >= from && x <= to;
  const days = daysOf(c, d).map(x => { const [m, dd] = x.md.split('-').map(Number); return [[-1, 0, 1].map(k => new Date(t0.getFullYear() + k, m - 1, dd)).find(inside), x.what]; }).filter(x => x[0]);
  const evs = evOf(c, d).filter(e => !e.off && e.at).map(e => [new Date(e.at.replace(/-/g, '/')), e]).filter(([x]) => x >= from && x <= t0)
    .sort((a, b) => b[1].imp - a[1].imp || b[0] - a[0]).slice(0, 30).sort((a, b) => a[0] - b[0]);
  const L = [...days.map(([x, w]) => `${md(x)} ${w}`), ...evs.map(([x, e]) => `${md(x)}${e.part ? ' ' + e.part : ''} ${e.title}`)];
  return L.length ? `\n（岁岁砂里记着这几个月的这些事，日历照这个写，别对不上，也别另编日子：${L.join('；')}）` : '';
};
const pairKey = (a, b) => 'peek:pair:' + [a, b].sort().join('|');
const said = (m, who, me) => ({ who, me, t: shortTime(m.at), text: m.type === 'text' ? m.text : previewOf(m) });
/** c 的手机里有什么：AI 写的各应用（apps）、和别的联系人的聊天（pairs：两个人共用一份，谁的手机里看都一样）、你手机里真有的聊天（real：和你的私聊、TA 在的群） */
export async function load(c) {
  const d = (await kvGet('peek:' + c.id).catch(() => null)) || { apps: {} };
  d.id = c.id; d.name = nameOf(c); d.avatar = c.avatar;
  if (!d.lang) d.lang = guess(d.apps);   // 以前生成的没记是什么语言
  for (const k in d.apps) if (!d.apps[k]) delete d.apps[k];
  for (const a of Object.values(d.apps)) { a.rows = a.rows.map(r => r.map(c => perLine(parenTr(c)))); if (a.base) a.base = a.base.map(r => r.map(c => perLine(parenTr(c)))); }   // base 也换成一样的写法：勾清单时认得出是同一条
  d.pairs = (await Promise.all(friends().filter(x => x.id !== c.id).map(async x => [x, await kvGet(pairKey(c.id, x.id)).catch(() => null)]))).filter(x => x[1])
    .map(([x, L]) => ({ title: nameOf(x), avatar: x.avatar, msgs: L.map(m => ({ ...m, me: m.from === c.id, who: nameOf(contact(m.from)) })) }));
  const mine = chatForContact(c.id, false), groups = state.chats.filter(ch => ch.type === 'group' && (ch.members || []).includes(c.id));
  d.real = (await Promise.all([mine, ...groups].filter(Boolean).map(async ch => ({ title: ch.type === 'group' ? ch.name : myName(), group: ch.type === 'group', you: ch.type !== 'group', avatar: ch.type === 'group' ? ch.avatar : myAvatar(),
    msgs: (await getMsgs(ch.id)).filter(m => m.from !== 'sys' && !m.recalled).slice(-60).map(m => m.from === 'me' ? said(m, myName(), false) : said(m, nameOf(contact(m.who) || c), !m.who || m.who === c.id)) })))).filter(x => x.msgs.length);
  // 你和 TA 真转过的账、发过的红包（私聊和有你在的群，收下了的，剧情时间最近一个月）：TA 的钱包里也有这一笔，附言就是聊天里写的那句。
  // 记在 TA 用 ¥ 的储蓄卡、共享卡上（聊天里的钱只写了 ¥），没有就第一张不是信用卡、交通卡的；卡上的余额不跟着加减。撤回了的不算，剧情时间往回调过、比现在还晚的也不算
  const cards = (d.apps.钱包?.rows || []).filter(r => r[0] === '卡'), ok = r => !/信用|交通/.test(r[2]), card = cards.find(r => ok(r) && /JPY|CNY/i.test(r[3])) || cards.find(ok) || cards[0];
  const now = time.stamp(), old = m => { const a = time.isStory() && m.st ? now.st.d - m.st.d : (Date.now() - m.at) / 864e5; return a > 31 || a < 0; }, me = myName();
  d.pay = (await Promise.all([mine, ...groups].filter(Boolean).map(async ch => (await getMsgs(ch.id)).filter(m => (m.type === 'transfer' || m.type === 'packet') && m.status === 'accepted' && !m.recalled && !old(m)
    && (m.from === 'me' ? ch.type !== 'group' || m.by === c.id : (m.who || c.id) === c.id)).map(m => { const pk = m.type === 'packet', got = m.from === 'me';
    return [time.stampText(m), got ? (pk ? `${me} 的红包` : `${me} 转入`) : (pk ? `给 ${me} 的红包` : `转给 ${me}`), (got ? '+' : '-') + m.amount, got ? '收入' : '人情', card ? card[5] : '', '', m.note || '']; })))).flat();
  const sm = state.sms.find(t => [c.name, c.nick, c.remark].includes(t.who));   // 你手机「短信」里和 TA 的，TA 那边也有
  // 你和 TA 真打过的电话（电话 App 里的普通电话 + 聊天里的语音、视频）：TA 手机里方向反过来，时间写成和 AI 写的一样的样子好一起排
  d.calls = [...state.calls.filter(x => x.cid === c.id), ...(mine ? (await getMsgs(mine.id)).filter(m => m.type === 'call') : [])].map(x => [myName(), x.from === 'them' ? '呼出' : '呼入', time.stampText(x), x.mode === 'phone' ? '手机' : callName(x)]);
  d.sms = sm && { title: myName(), avatar: myAvatar(), msgs: sm.list.slice(-60).map(m => ({ me: !m.me, t: shortTime(m.at), text: m.tr ? `${m.text}[翻译：${m.tr}]` : m.text })) };
  return d;
}

// 「几天前 时:分」换成那天的「年/月/日 时:分」（now 是剧情里的现在）；只写了钟点的是今天（不然「14:20」会拆成 1 天前 4:20）；
// AI 有时把几天前写成负数（「-2 13:20」）；算出来比现在还晚的算现在。认不出来的回 null
export const agoAt = (v, now) => { v = String(v || '').trim(); if (/^\d{1,2}[:：]\d{2}$/.test(v)) v = '0 ' + v;
  const m = /^-?(\d{1,3})\s*(?:天前)?\s*(?:(\d{1,2})[:：](\d{2}))?$/.exec(v); if (!m) return null;
  let t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - m[1], m[2] ? +m[2] : 0, m[3] ? +m[3] : 0); if (t > now) t = now;
  const p2 = n => String(n).padStart(2, '0'); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}` + (m[2] ? ` ${p2(t.getHours())}:${p2(t.getMinutes())}` : ''); };
/** 记下 TA 手机里哪些信息看过、左滑删了、标成未读，相册里删了、点了喜欢的（只存这几项，别的照旧） */
export async function saveRead(D) { await edit(D.id, d => { Object.assign(d, { read: D.read, hide: D.hide, unread: D.unread, fav: D.fav, fx: D.fx }); }).catch(e => log('warn', '查手机', '已读没存上：' + e.message)); }

// 分了好几行（//）的一格，AI 有时只在最后附一整段翻译：行数对得上就拆成每行各带一个，备忘录、正文才能一行一行换
const perLine = s => {
  const m = typeof s === 'string' && (s.match(/[[［【]翻译[:：]/g) || []).length === 1 && /^([\s\S]*?)\s*[[［【]翻译[:：]\s*([\s\S]*)[\]］】]\s*$/.exec(s);
  if (!m) return s;
  const A = m[1].split(/(?<!:)\/\//), Z = m[2].split(/(?<!:)\/\//);
  return A.length > 1 && A.length === Z.length ? A.map((a, i) => `${a}[翻译：${Z[i]}]`).join('//') : s;
};
// 原文是什么语言：看附了翻译的原文猜（假名是日语、谚文是韩语…）；没有外文就是空的
const guess = apps => { const t = JSON.stringify(apps); return !/翻译[:：]/.test(t) ? '' : /[\u3040-\u30ff]/.test(t) ? 'ja' : /[\uac00-\ud7af]/.test(t) ? 'ko' : /[а-яё]/i.test(t) ? 'ru' : 'en'; };
/** TA 现在说的语言（映像里选的，没选跟着设置） */
export const speakIn = c => langFor('chat', chatForContact(c.id, false)?.cfg.speak);
/* 换了 TA 说的语言：中文那版一直不变；外文那版要是和生成时不一样，从中文机翻（不花 API），记在 d.mt[语言]，再切回来就不用再翻 */
const TRG = /[[［【]翻译[:：]\s*((?:[^[\]［］【】]|[[［【](?:[^[\]［］【】]|[[［【][^\]］】]*[\]］】])*[\]］】])*)[\]］】]/g;
export async function relangPeek(c, D) {
  const l = speakIn(c); if (/^zh/.test(l) || l === (D.lang || l)) return false;
  const all = [...Object.values(D.apps).flatMap(a => a.rows.flat()), ...D.pairs.flatMap(x => x.msgs.map(m => m.text)), ...Object.values(D.nm || {})];
  const mt = ((D.mt ||= {})[l] ||= {}), todo = [...new Set(all.flatMap(t => [...String(t || '').matchAll(TRG)].map(m => m[1])))].filter(z => z.trim() && !mt[z]);
  if (!todo.length) return false;
  const ok = await waiting(`换成${langName(l)}…`, async sig => { for (let i = 0; i < todo.length && !sig.aborted; i += 3) await Promise.all(todo.slice(i, i + 3).map(async z => { mt[z] = await translate(z, l); })); return true; });
  await edit(c.id, d => { d.mt = D.mt; });   // 取消了也把翻好的那些记下
  if (ok) toast(`换成${langName(l)}了`);
  return !!ok;
}

// 短信、电话、消息里的名字（对方、备注、群名、群里谁说的）AI 只写一种：要靠它一字不差地归对话、对上备注和留言。
// 这里免费机翻出另一种记在 d.nm（名字 → 「原文[翻译：中文]」），显示时换上，「译」跟着换；你起的名字（你自己、手机里的人）不翻
const NAMES = { 短信: r => [r[0]], 电话: r => r[0] === '联系人' ? r.slice(1, r.length > 3 ? 3 : 2) : r[0] === '留言' ? [r[1]] : [r[0]], 消息: r => r[0] === '备注' ? [r[2]] : r[0] === '草稿' ? [] : [String(r[0] || '').replace(/^群[：:]/, ''), r[2]] };
// TA 说中文的不翻：手机上只显示一种，没有「译」可切。ac：生成完接着翻时，点「取消」也停这个
export async function namesPeek(c, D, ac) {
  const l = speakIn(c), nm = D.nm ||= {}, mine = new Set([myName(), ...friends().map(x => x.name || nameOf(x))]);
  if (/^zh/.test(l)) return false;
  const todo = [...new Set(Object.entries(NAMES).flatMap(([n, f]) => (D.apps[n]?.rows || []).flatMap(f)))].filter(x => x && !(x in nm) && !mine.has(x) && x !== '自己' && /\p{L}/u.test(x) && !/[[［【]翻译[:：]/.test(x));
  if (!todo.length) return false;
  const L = todo.map(x => [[x], 0, false]);
  if (!await waiting('翻译名字…', sig => fill(L, () => {}, l, sig, false, true).then(() => true), ac)) return false;   // 取消了（已经提示过「已取消」）
  const add = {}; L.forEach(([S], i) => { if (/[[［【]翻译[:：]/.test(S[0])) add[todo[i]] = S[0]; });   // 没翻成的不记，下次打开再试
  const n = Object.keys(add).length; toast(n ? `名字翻好了，${n} 个` : '名字没翻成');
  if (!n) return false;
  Object.assign(nm, add); await edit(c.id, d => { d.nm = { ...d.nm, ...add }; });
  return true;
}

// TA 说外语时 AI 是先写中文、再附 [原文：…]（中文写在前面就不会漏）：换回手机里一直用的「原文[翻译：中文]」。
// 哪几格该有翻译照 FORMS 里的 ※，不猜：标了的格子里只写了一种的，用 zhOf（core/translate.js）免费机翻核对——
// 本来就是中文的留着，只写了外文的补上中文。什么语言都是这一条，不再找 AI
const ORIG = /\s*[[［【]原文[:：]\s*((?:[^[\]［］【】]|[[［【][^\]］】]*[\]］】])*)[\]］】]/;
const seg = p => { const m = ORIG.exec(p), fig = /^\s*[[［【][图図][:：]\s*([\s\S]*)[\]］】]\s*$/.exec(p);
  if (fig && ORIG.test(fig[1])) { const [a, cn] = seg(fig[1]).split('[翻译：'); return cn ? `[図：${a}][翻译：[图：${cn.slice(0, -1)}]]` : `[図：${a}]`; }   // 配图写成「[图：中文[原文：外文]]」
  if (!m) return p;
  if (!m[1].trim() && !(p.slice(0, m.index) + p.slice(m.index + m[0].length)).trim()) return '';   // 空着的格子 AI 也套了个空壳
  const a = m[1].trim(), q = (/^\s*([>＞》]\s*)/.exec(p) || ['', ''])[1], zh = (p.slice(0, m.index) + p.slice(m.index + m[0].length)).trim();   // 引用那段，原文那版也要带「>」
  const kana = (zh.replace(KAO, '').match(/[\u3041-\u3096\u30a1-\u30fa]/g) || []).length;   // 「中文」那半其实是日文（和原文一样，或者一半以上是假名）：也当没写中文
  if (/^[>＞》]?\s*[「“"']?(内容|中文意思|译文|这一句说的话)?[」”"']?[:：]?$/.test(zh) || zh === a || kana * 2 > (zh.match(/\p{L}/gu) || []).length && !/[的了吗呢吧是在我你他她们这那就不也都很和]/.test(zh)) return (q && !/^[>＞》]/.test(a) ? q : '') + a;   // AI 把格子名「内容」照抄成了中文：当没写中文，后面机翻补
  return `${q && !/^[>＞》]/.test(a) ? q : ''}${a}[翻译：${zh}]`; };
// AI 有时把分了 // 的几段只在最后附一整个 [原文：…]（里面也用 // 分）：先拆成每段各带一个，不然按 // 一切，括号被切成半截，后面全乱了。
// 段数对不上就并成一段（不分行也比乱掉强）
// 一格里有好几个 [原文：…] 也一样，一个一个看（配对的括号数着找，里面套了 [图：…] 也不切坏）
const perOrig = s => { const cut = x => x.split(/(?<!:)\/\//), re = /[[［【]原文[:：]/g; let out = '', at = 0, m;
  while ((m = re.exec(s))) { let d = 1, i = re.lastIndex; for (; i < s.length && d; i++) d += '[［【'.includes(s[i]) ? 1 : ']］】'.includes(s[i]) ? -1 : 0;
    if (d) break;   // 括号没合上：剩下的不动
    const Z = cut(s.slice(re.lastIndex, i - 1)), head = /^\s*\/\/\s*/.exec(s.slice(at, m.index))?.[0] || '', A = cut(s.slice(at + head.length, m.index).replace(/\s+$/, ''));
    out += Z.length < 2 ? s.slice(at, i) : head + (A.length === Z.length ? A.map((x, k) => `${x}[原文：${Z[k]}]`).join('//') : `${A.join(' ')}[原文：${Z.join(' ')}]`);
    at = re.lastIndex = i; }
  return out + s.slice(at); };
// AI 有时把提示里的「〔写成：…〕」也抄进了格子：去掉这层壳，只留里面的 [原文：…]
const unW = v => v.replace(/〔写成[:：]((?:[^〔〕]|〔[^〕]*〕)*)〕/g, (_, x) => (ORIG.exec(x) || [''])[0]);
// 设的是说中文、AI 却照人设写了外文（日文、韩文、俄文、泰文）：也补上中文（only）。颜文字里常用的ヾゞノツっシ・Дω这些不算，要有好几个才算
const KAO = /[ヽヾゞノツつっッシ・ー]/g, foreign = p => (p.replace(KAO, '').match(/[\u3041-\u3096\u30a1-\u30fa]/g) || []).length >= 3 || /[\uac00-\ud7af]{2}|[\u0e01-\u0e5b]{2}|[\u0430-\u044f\u0410-\u042f]{3}/.test(p.replace(/[ДдωЗз]/g, ''));
// 中文：有汉字、一个假名都没有、也不是韩文俄文泰文（颜文字里零星的ヾゞつง щ 不算）
const isZh = p => /[\u3400-\u9fff]/.test(p) && !/[\u3041-\u3096\u30a1-\u30fa]/.test(p.replace(KAO, '')) && !foreign(p);
// 中文机翻成外文时，页面靠来认的记号留着不翻：引用「>」、勾、「划掉：」、「■」、配图「[图：…]」（括号一起留）、结尾的「×2」；共用便签（by）再加开头的「名字：」。记号在前在后都认，顺序随意
const MARKS = [/^\s*[>＞》]\s*/, /^(?:[√✓✔☑○◯□☐]|\[[ xX]\])\s*/, /^划掉[:：]\s*/, /^[■●•]\s*/];
const skin = (p, by) => { let a = '', s = p, m, go = true, fig = false;
  if (by && (m = BY.exec(s))) { a += m[0]; s = s.slice(m[0].length); }
  while (go) { go = false; for (const re of MARKS) if ((m = re.exec(s)) && m[0]) { a += m[0]; s = s.slice(m[0].length); go = true; } }
  if ((m = /^[[［【][图図][:：]\s*([\s\S]*?)[\]］】]\s*$/.exec(s))) { a += '[図：'; s = m[1]; fig = true; }
  const t = /(?<![A-Za-z])\s*[×xX]\s*\d+\s*$/.exec(s), b = (t ? t[0] : '') + (fig ? ']' : ''); if (t) s = s.slice(0, t.index);
  return s.trim() ? [a, s, b] : null; };
// l：TA 说的语言。每格都要两种：只写了外文的，机翻出中文；只写了中文的，中文照用、外文从中文机翻（中文是一定要有的）。sig 取消了就不翻了
async function toOrig(got, say, l, sig) {
  const only = /^zh/.test(l);
  const lone = [];
  for (const [n, rows] of Object.entries(got)) for (const r of rows) { const tc = trCols(n, r), by = n === '备忘录' && r[0] === '共用';
    r.forEach((v, i) => { if (typeof v !== 'string' || !v) return; const w = perLine(perOrig(unW(v)));
      const t = (w.match(/[[［【]翻译[:：]/g) || []).length === 1 && /^([\s\S]*?)\s*[[［【]翻译[:：]\s*([\s\S]*)[\]］】]\s*$/.exec(w), cut = /(?<!:)\/\//;
      const S = r[i] = (t && cut.test(t[2]) ? `${t[1].split(cut).join(' ')}[翻译：${t[2].split(cut).join(' ')}]` : w).split(cut).map(seg);   // 整格末尾附了一整段分了行的翻译、行数又对不上：两边各并成一段（不分行也比页面上拆乱强）
      if (tc.includes(i)) S.forEach((p, k) => { if (/\p{L}/u.test(p) && !/[[［【]翻译[:：]|<svg/i.test(p) && (only ? foreign(p) : true)) lone.push([S, k, by]); }); }); }   // TA 画的画（svg）不拿去机翻
  if (lone.length) await fill(lone, say, l, sig, only);
  for (const rows of Object.values(got)) for (const r of rows) r.forEach((v, i) => { if (Array.isArray(v)) r[i] = v.join('//'); });
}
async function fill(lone, say, l, sig, only, names) {
  const cn = only ? [] : lone.filter(([S, k, by]) => isZh(S[k]) && skin(S[k], by)), fo = lone.filter(x => !cn.includes(x)), n = lone.length;
  say(0, n);
  const Z = await zhOf(fo.map(([S, k]) => S[k]), 'zh-CN', sig, d => say(d, n));
  Z.forEach((z, i) => { const [S, k] = fo[i]; if (z) S[k] += `[翻译：${z}]`; else if (!Z.bad.has(i)) S[k] += `[翻译：${S[k]}]`; });   // 翻出来和原样一样（「LINE」「OK」）：两边放一样的
  const parts = cn.map(([S, k, by]) => skin(S[k], by)), O = await zhOf(parts.map(x => x[1]), l, sig, d => say(fo.length + d, n));
  O.forEach((o, i) => { const [S, k] = cn[i], [a, , b] = parts[i]; if (o) S[k] = `${a}${o}${b}[翻译：${S[k]}]`; });
  // 往外文翻出来和原样一样的：多半是只用汉字写的日文（「日記」「東京駅」），再往中文翻一次，好歹有个简体版
  const kan = cn.filter((x, i) => !O[i] && !O.bad.has(i)), K = kan.length ? await zhOf(kan.map(([S, k]) => S[k]), 'zh-CN', sig, d => say(d, kan.length)) : [];
  K.forEach((z, i) => { const [S, k] = kan[i]; S[k] += `[翻译：${z || S[k]}]`; });   // 两头翻都还是原样的（「OK」「日本」）：两边放一样的，也算两种都有
  // 一格分了好几段、只有几段配上了的：没配上的那几段两边都放原样，页面才不会把别段的翻译当成整格的
  for (const S of new Set(lone.map(x => x[0]))) if (S.length > 1 && S.some(p => /[[［【]翻译[:：]/.test(p))) S.forEach((p, k) => { if (/\p{L}/u.test(p) && !/[[［【]翻译[:：]|<svg/i.test(p)) S[k] = `${p}[翻译：${p}]`; });
  const bad = Z.bad.size + O.bad.size + (K.bad?.size || 0);
  if (bad && !sig?.aborted) log('warn', '查手机', names ? `有 ${bad} 个名字没翻成` : `有 ${bad} 处只有一种语言`, new Error(names ? '免费翻译没连上，下次打开 TA 的手机会再翻' : 'AI 只写了中文或只写了外文，免费翻译也没连上，这几处没有「译」；重新生成或者换个网络再试'));
}

// 每个应用大概最少写几行：补写时少于一半的算「明显写少了」（没列的只有一行都没写才补）
const MIN = { 搜索: 10, 电话: 10, 购物车: 25, 饿了吗: 8, 日历: 12, 钱包: 6, 消息: 18, 论坛: 20, 音乐: 6, 屏幕使用时间: 6 };
// 正在生成的那一次（放在模块里：退出再进来还是「取消」，不会又发一个）
let job = null;
export const running = () => job;

function parse(raw) {
  const out = {}; let cur = null;
  for (const l of String(raw).replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').split('\n').map(x => x.trim()).filter(Boolean)) {
    const m = !/[｜|]/.test(l) && l.match(/【(.+?)】/);   // AI 有时在【应用名】前后多写几个符号
    if (m) cur = FORMS[m[1]] ? out[m[1]] = [] : null;
    else if (cur && /[｜|]/.test(l)) cur.push(l.split(/[｜|]/).map(x => x.trim()));
  }
  return out;
}

/** 给 c 生成 names 这几个应用；done(d) 是写好后要做的（重画开着的页面） */
export async function make(c, names, done) {
  if (job) return;
  const ac = new AbortController(); job = { ac, who: c.id };
  const fl = floorNo(), fk = fl && `${win.key}#${fl}`;   // 点生成时正文在第几楼：同一层楼再生成，论坛、相册、备忘录这层上次写的换掉（相册、备忘录连哪个聊天一起认）
  let undo = null;   // 同一层楼再生成前，给 TA 看过的画先算成没看过；没生成成（取消、出错）就还原
  try {
    let old = [], en = false, saw = null, step = `正在写${nameOf(c)}的手机…`;   // AI 写完后还要用机翻补漏掉的外文：提示条换成「补外文 几 / 几」，不然只剩个圈在转
    const got = await waiting(() => step, async stop => {
      const pd = (await kvGet('peek:' + c.id).catch(() => null)) || { apps: {} }, prev = baseOf(pd.apps.备忘录, fk);   // 上次的备忘录都还在：这次只加新的（同一层楼再生成的，这层上次记的不算）
      if (fk && pd.saw?.fl === fk && names.includes('备忘录')) { undo = state.notes.filter(r => r[9]).map(r => [r, r[9]]); state.notes.forEach(r => { if (r[9]) r[9] = String(r[9]).split(',').filter(x => !pd.saw.k.includes(x)).join(','); }); }   // 同一层楼再生成：你这层给 TA 看过的画，这次再给 TA 看一遍
      const story = storyText(S().floors || 30) || '（暂无）', now = time.isStory() ? time.story() : null;
      const ch = chatForContact(c.id, false), history = ch ? historyText(await getMsgs(ch.id), c, 30) : '（还没有聊过）';   // 手机上和你刚聊的：TA 手机里的东西要跟得上   // 正文只发最近几楼（TA 的设置里选）：发得越多越慢，也越容易被接口的审核拦下
      old = names.includes('相册') ? await noEn(c, fk) : []; en = !!EN_COL[enKind(resolveConn('image', 'peek'))];   // 记下发提示词这一刻要不要英文：等的时候换了生图线，存的时候也照这一刻的认
      const days = names.includes('日历') ? await calList(c) : '', songs = names.includes('音乐') ? await songList(c) : '', fo = names.includes('论坛') ? await foList(c) : '';
      const pics = names.includes('备忘录') ? newInks(c) : [], images = await inkImages(pics);   // 共用的备忘录里新画的，TA 这次也一起看（和私聊里一样，看过就不再带）
      const world = await worldText(story + '\n' + history, [c], 'peek').catch(() => ''), ask = L => generate({ conn: connOf(), system: '', app: '查手机', stop, images: L.includes('备忘录') ? images : [], resume: S().fill ? S().fillMax || 3 : 0,
        prompt: compose('peek', { char: c.name || nameOf(c), user: myName(), persona: personaOf(c) || '（没有写）', user_persona: myPersona() || '（没有写）',
          world, story, history, people: [myName(), ...friends().filter(x => x.id !== c.id).map(x => x.name || nameOf(x))].map(n => '- ' + n).join('\n'),
          time: now ? `${now.date.toLocaleDateString('zh-CN')} ${now.hh}:${String(now.mm).padStart(2, '0')}` : new Date().toLocaleString('zh-CN'),
          count: S().count || 6, apps: L.map(n => `【${n}】\n${form(n, c, speakIn(c))}${n === '备忘录' ? had(prev) + ourNotes(c, fk && `peek:${c.id}:${fk}`) : n === '相册' ? askEn(old) : n === '日历' ? days : n === '音乐' ? songs : n === '论坛' ? fo : ''}`).join('\n') + (L.length > 5 ? `\n（这次一起写 ${L.length} 个应用：上面说了写几～几条（个、句、行）的，都照最少的那个数写，每条照样写足）` : ''), lang: /^zh/.test(speakIn(c)) ? '' : `\n- ${c.name || nameOf(c)} 平时用${langName(speakIn(c))}。上面格式里标了〔写成：…〕的格子不用上一条的写法：先写中文意思（照 TA 的人设和语气），后面紧跟 [原文：${langName(speakIn(c))}原文]，两样都要有，一格都不能漏；分了 // 段的每段各写一次。没标的格子照常写。` }) });
      const raw = await ask(names), got = parse(oneLineSvg(raw));
      // 开了「断了自动续写」：AI 没被截断、自己停了，勾的应用还有没写的、或者写得明显太少的，再叫它只写这几个，最多照那里选的次数（被截断的接着写另算，也是那个次数）；补的这次失败了，前面写好的照存
      const gave = new Set();   // 补过一次还是没多写的，不再白问
      for (let k = 0, miss; S().fill && k < (S().fillMax || 3) && !stop.aborted && Object.values(got).some(r => r.length) && (miss = names.filter(n => !gave.has(n) && (got[n]?.length || 0) * 2 < (MIN[n] || 1))).length; k++) {
        step = `还差 ${miss.join('、')}，接着写…`;
        let more; try { more = parse(oneLineSvg(await ask(miss))); } catch (e) { if (stop.aborted) throw e; log('warn', '查手机', `补写 ${miss.join('、')} 没成：${e.message}`, e); break; }
        miss.forEach(n => { if ((more[n]?.length || 0) > (got[n]?.length || 0)) got[n] = more[n]; else gave.add(n); });
      }
      await toOrig(got, (d, n) => { step = `AI 写好了，有 ${n} 处没写全，机翻核对 ${d}/${n}…`; }, speakIn(c), stop);
      if (!Object.values(got).some(r => r.length)) throw new Error('AI 回的不是手机内容：' + String(raw).slice(0, 60));
      sawInks(c, pics, images); saw = pics.length && (images.length || images.asText) ? pics.map(([, , k]) => `+${c.id}>${k}`) : [];
      return got;
    }, ac);
    if (!got) return;
    const moved = got.备忘录 ? await toOurs(c, got.备忘录, fk && `peek:${c.id}:${fk}`) : 0; undo = null;
    // 备忘录、相册、钱包的时间让 AI 只写「几天前 几点几分」，这里按剧情时间换成年月日 时:分（让它直接写日期，常写成别的年份）；算出来比现在还晚的算现在
    const st = time.isStory() ? time.story() : null, nowT = st ? new Date(st.date.getFullYear(), st.date.getMonth(), st.date.getDate(), st.hh, st.mm) : new Date();
    const ago = v => agoAt(v, nowT);
    [...got.备忘录 || [], ...got.相册 || []].forEach(r => { const t = r[0] !== '心声' && ago(r[2]); if (t) r[2] = t; });
    (got.钱包 || []).forEach(r => { const t = r[0] !== '卡' && ago(r[0]); if (t) r[0] = t; });   // 钱包的账单也一样
    (got.购物车 || []).forEach(r => { const i = { 订单: 8, 消息: 2, 卡片: 2, 通知: 2, 评价: 5 }[r[0]], t = i && ago(r[i]); if (t) r[i] = t; });   // 订单、店铺消息、通知的时间
    (got.饿了吗 || []).forEach(r => { const t = r[0] === '订单' && ago(r[5]); if (t) r[5] = t; });
    // 电话、短信、消息、搜索、AI 群的时间格 AI 也常写成「天数 时:分」：一样换成日期，不然原样显示「0 01:15」（论坛、购物车自己另有换法，不碰）
    ['电话', '短信', '消息', '搜索', 'AI'].map(n => got[n] || []).forEach(rows => rows.forEach(r => r.forEach((v, i) => { const t = typeof v === 'string' && /^\d{1,3} \d{1,2}[:：]\d{2}$/.test(v.trim()) && ago(v); if (t) r[i] = t; })));
    // 购物、外卖 App 的网名只起一次，以后都用这个（映像里能改）；映像里设了用中文的存中文
    for (const [a, k, i] of [['购物车', 'shop', 7], ['饿了吗', 'eat', 5]]) { const nk = !c.appNick?.[k] && (got[a] || []).find(r => r[0] === '我的')?.[i]?.trim();
      if (nk) { const [o, y] = nk.split(/[[［【]翻译[:：]/), z = y && y.replace(/[\]］】]\s*$/, '').trim(); setNick(c, k, z && (c.zhNick || []).includes(k) ? z : o.trim()); if (z) (c.nickCn ||= {})[k] = z; commit('contacts'); } }
    // 日历也一样：「3天后」「昨天」按剧情时间换；只写了几月几日（不写年）的，挑离现在最近的那一年（年底写下个月的一月不会算成今年一月），将来的不用掐到现在
    (got.日历 || []).forEach(r => { const at = r[0] === '心情' ? 1 : 0, w = String(r[at] || '').trim(), m = /^(\d{1,3})\s*天\s*(之?[前后])$/.exec(w), k = { 今天: 0, 明天: 1, 后天: 2, 大后天: 3, 昨天: -1, 前天: -2 }[w], md = /^(\d{1,2})月(\d{1,2})[日号]?$/.exec(w);
      const t = md ? [-1, 0, 1].map(y => new Date(nowT.getFullYear() + y, md[1] - 1, +md[2])).sort((a, b) => Math.abs(a - nowT) - Math.abs(b - nowT))[0]
        : m || k != null ? new Date(nowT.getFullYear(), nowT.getMonth(), nowT.getDate() + (k ?? (/前/.test(m[2]) ? -m[1] : +m[1]))) : null;
      if (t) r[at] = `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; });
    // 论坛：先都存在 TA 手机这份里；该放进你论坛的（TA 大号公开做的、剧情里的人发的、回你的评论）存完后由 forumAs 放过去
    if (got.论坛) {
      const st = time.isStory() ? time.story() : null, n0 = new Date();
      const alts = got.论坛.filter(r => r[0] === '私密' && r[1]);
      // 私密帖发的时间「天数 时:分」现在就换成具体时间存下（以后打开不会跟着往后挪）：[私密, 正文, 时间, 空, 剧情里的哪天]
      alts.forEach((r, j) => { const v = String(r[2] || '').trim(), m = /^-?(\d{1,3})\s*天?前?\s*(?:(\d{1,2})[:：](\d{2}))?/.exec(/^\d{1,2}[:：]\d{2}$/.test(v) ? '0 ' + v : v) || [], dd = m[1] != null ? +m[1] : j + 1, mm = (m[2] != null ? +m[2] : 12) * 60 + (+m[3] || 0);
        r[2] = Math.min(Date.now(), new Date(n0.getFullYear(), n0.getMonth(), n0.getDate() - dd, mm / 60 | 0, mm % 60).getTime()); r[4] = st ? { d: st.day - dd, m: mm } : null; });
      got.论坛 = got.论坛.filter(r => !(r[0] === '私密' && !r[1]));
    }
    const d = (await kvGet('peek:' + c.id).catch(() => null)) || { apps: {} }, ok = names.filter(n => got[n] && got[n].length);
    // 和手机里别的联系人的私聊另存一份两个人共用的，剩下的（群、不认识的人、备注、草稿）留在 TA 自己这份里
    if (got.消息) {
      const who = n => friends().find(x => x.id !== c.id && (x.name === n || nameOf(x) === n)), by = new Map();
      got.消息 = got.消息.filter(r => { const x = who(r[0]); if (x) (by.get(x) || by.set(x, []).get(x)).push({ from: /自己/.test(r[2]) || r[2] === c.name ? c.id : x.id, t: r[1], text: r[3] }); return !x; });
      await Promise.all([...by].map(([x, L]) => kvSet(pairKey(c.id, x.id), L)));
    }
    if (got.相册) {   // 「补」的那几行：英文、横竖记到原来那张上
      // 「拍到了谁」挪到第 7 格存（第 6 格一直是英文，以前存的照片也是这样）；要英文时 AI 把空着的谁连「｜」一起省了，那格（没有汉字、没有顿号、三个词以上）就是英文
      got.相册.forEach(r => { if (r[0] === '补') return; const w = r[0] === '图库' && en && r.length < 7 && !/[\u3400-\u9fff、]/.test(r[5] || '') && String(r[5] || '').split(/[\s,]+/).filter(Boolean).length > 2 ? '' : r.splice(r[0] === '图库' ? 5 : 4, 1)[0] || ''; while (r.length < 6) r.push(''); r[6] = w; });
      got.相册.forEach(r => { if (r[0] === '图库' && /〔横〕/.test(r[5] || '')) { r[5] = flat(r[5]); if (!/〔横〕/.test(r[1])) r[1] += '〔横〕'; } });   // 横的记号写进了英文那格：挪回画面那格
      got.相册.filter(r => r[0] === '补').forEach(r => { const en = flat(r[2]).trim(); if (!en || /[\u3400-\u9fff]/.test(en)) return;   // 这层之前的那份（base）里同一张也补上
        [...d.apps.相册?.rows || [], ...d.apps.相册?.base || []].filter(x => x[0] === '图库' && flat(perLine(parenTr(x[1]))) === old[parseInt(r[1]) - 1]).forEach(o => { o[5] = en; if (/〔横〕/.test(r[2]) && !/〔横〕/.test(o[1])) o[1] += '〔横〕'; }); });
      const add = got.相册.filter(r => r[0] !== '补');
      got.相册 = add.length ? await keepPics(c, d, add, fk) : d.apps.相册?.rows || [];   // 这次只补了英文、没拍新的：原来的（连最近删除）照旧
    }
    // 论坛：上次写的私密帖还没打开看过（没存进 TA 那份 fo），正文又往下走了，就留着，别被这次换掉；fl：这批是正文第几楼时写的；my：这批的「我1」「我2」是你的哪几条帖
    const oldAlt = n => d.fo?.at === d.apps[n]?.at || (fl && d.apps[n]?.fl === fl) ? [] : (d.apps[n]?.rows || []).filter(r => r[0] === '小号' || r[0] === '私密');
    ok.forEach(n => { const base = (n === '备忘录' || n === '相册') && baseOf(d.apps[n], fk);
      d.apps[n] = { at: Date.now(), rows: n === '备忘录' ? keepOld(base, got[n]) : n === '论坛' ? [...oldAlt(n), ...got[n]] : got[n], ...(n === '论坛' && fl && { fl }), ...(base && fk && { fl: fk }), ...(base && { base }), ...(n === '论坛' && { my: myRef[c.id] || [] }) }; });
    const l = /^zh/.test(speakIn(c)) ? guess(d.apps) : speakIn(c); const relang = d.lang !== l; if (relang) { d.lang = l; delete d.mt; delete d.nm; }   // 原文是什么语言；变了旧的机翻作废
    // 只换这次生成的那几个应用和语言：等 AI 的时候别处存的（TA 手机里论坛那份、勾的备忘录、已读这些）照旧
    await edit(c.id, x => { ok.forEach(n => { (x.apps ||= {})[n] = d.apps[n]; }); if (saw && fk) x.saw = { fl: fk, k: [...new Set([...x.saw?.fl === fk ? x.saw.k : [], ...saw])] }; x.lang = d.lang; if (relang) { delete x.mt; delete x.nm; } });
    if (ok.includes('论坛')) await (await import('./as.js')).forumAs(c, true).catch(e => log('warn', '查手机', '论坛没放过去：' + e.message, e));
    const miss = names.filter(n => !ok.includes(n) && !(n === '备忘录' && moved));
    if (miss.length) log('warn', '查手机', `这几个应用 AI 没写：${miss.join('、')}`);
    const D = await load(c); await namesPeek(c, D, ac).catch(e => log('warn', '查手机', '名字没翻成：' + e.message, e));   // 先翻名字，最后再说写好了（翻名字那条提示不会一直挂着）
    toast(miss.length ? `写好 ${ok.length} 个，${miss.join('、')}没写出来` : `写好了，${ok.length} 个应用`);
    const fin = { ...D, who: c.id }; done(fin); document.dispatchEvent(new CustomEvent('as-peek', { detail: fin }));
  } catch (e) { log('error', '查手机', '生成失败：' + e.message, e); toast('没写成：' + e.message); }
  finally { job = null; document.dispatchEvent(new CustomEvent('as-peek')); if (undo) { undo.forEach(([r, v]) => { r[9] = v; }); commit('notes'); } }
}

/** 勾选要生成哪些应用（默认全勾） */
export function pickApps(c, start) {
  const on = new Set((S().last || Object.keys(FORMS)).filter(n => FORMS[n]));
  const rows = Object.keys(FORMS).map(n => { const b = h('button.pk-tick.is-on', { onclick: () => { on.has(n) ? on.delete(n) : on.add(n); mark(); } }, h('i'), h('span', n)); b._n = n; return b; });
  const all = h('button.pk-sheet__all', { onclick: () => { const full = on.size === rows.length; rows.forEach(b => full ? on.delete(b._n) : on.add(b._n)); mark(); } });
  const go = h('button.as-btn.as-btn--primary', { onclick: () => { s.close(); S().last = [...on]; commit('apps'); start([...on]); } });
  const mark = () => { rows.forEach(b => b.classList.toggle('is-on', on.has(b._n))); all.textContent = on.size === rows.length ? '全不选' : '全选'; go.disabled = !on.size; go.textContent = on.size ? `生成 ${on.size} 个（用一次 API）` : '生成'; };
  const s = sheet({ title: `${nameOf(c)}的手机`, content: [all, h('div.pk-ticks', rows), go] });
  mark();
}

/** 每隔几楼自动生成（TA 手机的设置里选了才会）：给上次看的那个人，写上次勾的那几个应用 */
export async function auto() {
  const P = S(), n = chatMsgs().length;
  if (!P.every || job) return;
  if (P.at == null || n < P.at) { P.at = n; commit('apps'); return; }
  if (n - P.at < P.every) return;
  const c = contact(await kvGet('peek:who:' + win.key).catch(() => ''));
  if (!c) return;
  P.at = n; commit('apps');
  await make(c, P.last || Object.keys(FORMS), () => {});
}
