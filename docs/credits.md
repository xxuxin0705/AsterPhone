# 来源记录（发布前看这里）

代码里不写「借鉴了谁」，都记在这个文件。以后加了别人的代码、字体、图片，或照着别人的项目做了什么，都往这里添一条。

## 一、照搬进来的代码（发布时必须标注）

`phone/lib/three.min.js`、`phone/lib/three-gtao.min.js`（后一个是它自带的接触阴影 GTAOPass；日记开屏的 3D 书桌用）：three.js 0.170.0，MIT，https://github.com/mrdoob/three.js ，协议在旁边的 `three.LICENSE.txt`。

（别的没有照搬进来的代码。以前的 `server-plugin/qrcode.js`（qrcode-generator，MIT）在 v0.8.6 删掉了。）

**装插件时下载的开源库**（不在我们仓库里，`npm install` 时下载；发布时在说明里写一句用到了它）：

| 用在哪 | 是什么 | 许可 |
|---|---|---|
| `server-plugin`（扫码 / 手机号登录、搜歌、歌单、歌词、播放地址…） | NeteaseCloudMusicApi 4.32.0，https://www.npmjs.com/package/NeteaseCloudMusicApi | MIT |
| `server-plugin`（QQ 音乐扫码登录、自己的歌单、会员播放地址） | @sansenjian/qq-music-api 2.6.0，https://www.npmjs.com/package/@sansenjian/qq-music-api | MIT |

## 二、只参考了思路、代码是自己写的（不强制，标上更礼貌）

| 用在哪 | 参考了什么 | 来源 | 许可 |
|---|---|---|---|
| `server-plugin/index.js`（改用 NeteaseCloudMusicApi 这个主意、二维码用 web 方式；QQ 登录用 qq-music-api、凭证存文件、从 cookie 里取 uin） | 作者发的「你自己的音乐源」插件，https://github.com/libertyseeyou/yourownmusicapiforST | MIT | 只参考思路 |
| `server-plugin/index.js`（早先的网易云接口地址、扫码登录的流程） | 哪些网易云接口不用加密就能调、扫码登录各个状态码的意思 | Anko3o/music-mcp-netease，https://github.com/Anko3o/music-mcp-netease | CC BY-NC-SA 4.0（不能商用；**如果以后照搬它的代码**，整个项目也得用同样的许可、不能商用，所以只学思路） |
| `core/preset.js`、`apps/settings/presets.js`（设置 → 预设：读酒馆的对话补全预设、照 prompt_order 排顺序、角色专用的先用、条目开关按预设分开存、只认几个安全的宏、「聊天记录」那条当分界） | 小剧场插件读预设、拼请求的做法（`preset-layout.js` 的 extractPresetEntries、`preset-compat.js`、`theater-materials.js` 的 loadPresetNameList / fetchPresetByName） | koichole213-ui/st-theater，https://github.com/koichole213-ui/st-theater | MIT |
| 电台（哄睡）页面的 2.5D 画风 | 小红书 Toska 的前端（窗台 / 书桌，three.js，AGPL-3.0） | 只参考画风，不用它的代码和图 |
| `server-plugin/index.js`（B 站：先拿 buvid3 再搜、`search/type` 搜视频、`view` 拿 cid、`playurl` 取地址，要带 Referer） | 弦 Xian（拿 B 站当曲库的安卓播放器） | 作者发的小红书笔记，https://github.com/TIUCSIB/Xian | 仓库没写许可；只参考思路，代码自己写 |
| `phone/core/music.js`（`qqFull` / `kuwoFull` / `jooxFull`：QQ 公共接口 tang.api.s01s.cn 按编号要整首、酷我接口 oiapi.net 按歌名搜再按序号要、JOOX 接口 apicx.asia 的用法和它页面里写死的 token） | musicsquare（纯网页的音乐播放器） | 作者发的小红书笔记，https://github.com/CharlesPikachu/musicsquare | Apache-2.0；只参考接口用法，代码自己写 |
| 播放页「碎语 / 群唱」 | 全屏动态歌词的几种样子 | Folia（辞曲新境），AGPL-3.0 | 只参考样子，代码自己写，没用它的代码和图 |
| 音乐「一起听」 | 头像挨着、外侧耳机线的排法；头像上方白底气泡的样子 | 作者发的网易云「一起听」截图、一张带气泡的截图（来源未知） | 只参考样子，没用它们的图 |
| 共用备忘录：TA 用 svg 画画（`apps/chat/engine.js` 的 `drawTip` / `cleanSvg`）、模型看不了图时把你的画压成 # . 格子发过去（`apps/memo/draw.js` 的 `inkGrid`） | 「让非多模态 AI 也能玩你画我猜」：AI 用线条数据画、前端画出来；人画的压成 SVG + ASCII 格子给文字模型看 | 小红书 小空气狗「和AI玩你画我猜的完整教程」https://xhslink.cn/o/3ztRxl2KdXc | 只参考思路，代码自己写（没接 MCP） |

## 三、字体和图片

| 文件 | 是什么 | 来源 / 风险 |
|---|---|---|
| `phone/assets/fonts/SFProDisplay-Bold.woff2` | 苹果 SF Pro Display Bold（锁屏时钟） | 苹果的字体，许可只让在苹果设备上用，**不允许拿去分发**。作者决定放进来、自己承担风险（`design-system.md` 里也记了）。公开发布前最好换成免费可商用的字体 |
| `phone/assets/fonts/mz-rain-300.woff2`、`mz-rain-500.woff2` | 思源宋体（Noto Serif CJK SC）Light / Medium，只抠了映像「雨天玻璃」用的 14 个字 | SIL OFL 1.1，可以嵌进来、可以分发；改字要重新抠（字见 apps/mirror/mirror.js 的 SH 和「装扮」）。Adobe / Google |
| `phone/assets/mirror/glare.webp` | 映像「雨天玻璃」上那层窗户反光 | 作者用生图模型生成的 |
| `phone/assets/music/rain-day.webp`、`rain-night.webp` | 下雨天皮肤的背景 | 作者给的图（v0.8.98 换成新的日间 / 夜间两张）。发布前确认是谁画的、能不能用 |
| `phone/assets/music/together-l.webp`、`together-r.webp` | 一起听的有线耳机 | 作者让 GPT 画的，去掉了黑底、切成两半 |
| `phone/assets/wallpapers/*` | 壁纸 | 作者给的图（照 `gpt-image-brief*.md` 让画图模型画的）。发布前确认一遍 |
| `phone/assets/fab/*` | 悬浮按钮 | 作者自己旧插件 X_XPhone 的 `assets/ball/*`（抠得干净的那套），名字对应：palace→ancient、sprout→forest、witch→magic、steam→steampunk、sunny→sunflower、jade→xianxia |

| 音乐播放页的 MV（QQ 的 m3u8 视频；看 MV 时才从 jsDelivr 下载，不放进仓库） | hls.js 1.5.20，https://github.com/video-dev/hls.js | Apache-2.0 |
| 歌词的内置字体（歌词设置、悬浮窗、一起听共用；从 jsDelivr 按需下载，不放进仓库） | 思源黑体 / 思源宋体、站酷快乐体 / 站酷小薇 / 站酷庆科黄油体、马善政楷书、龙藏体、志莽行书（@fontsource，都是 OFL）；霞鹜文楷、得意黑、汇文明朝体、朱雀仿宋（@chinese-fonts 中文网字计划打包，字体本身 OFL / 免费商用） | 可以免费商用 |

## 四、用到的外部服务（不是代码，写在说明里比较好）

- 搜歌 / 歌词：vkeys（https://api.vkeys.cn）
- 播放链接 / 歌单：Meting（默认 https://api.qijieya.cn/meting/）
- 装了服务器插件后：网易云音乐自己的接口
- 逐字歌词：AMLL TTML DB（https://github.com/amll-dev/amll-ttml-db，CC0，社区打轴），从 raw.githubusercontent.com 读
- 悬浮窗字体：jsDelivr（https://cdn.jsdelivr.net）
- 没装插件时解析歌单分享短链接：allorigins（https://api.allorigins.win）、corsproxy.io（https://corsproxy.io）、codetabs（https://api.codetabs.com），挨个试

## 念念树的图（phone/assets/memory/）
- 白天 / 夜里底图（sky-*）、风铃纸签（bell-* / tag-* / knot / chime-tube）：作者用豆包生成；底图右下角的「豆包 AI 生成」水印已抹掉，挂件从假的透明格子底上抠出来。
- 花瓣、雪花、枫叶（petal* / snow* / leaf*）：作者用 GPT 生成（黑底，转成了透明底）。

## 日记的图（phone/assets/diary/）
- 山雀表情贴纸（`tit-*.webp`，12 张）：作者用 GPT 生成的素材，抠成透明图。
- 照片拆贴纸用的（不在仓库里，用到时才从 jsDelivr 下）：模型 u2netp（[U-2-Net](https://github.com/xuebinqin/U-2-Net)，Apache-2.0，走 npm 包 `@rmbg/model-u2netp`）；运行库 [onnxruntime-web](https://github.com/microsoft/onnxruntime)（MIT）。
- 邮票框（stamp*）、和纸胶带（tape* / tape-pink* / strip*）、纸片小物（paper*）、干花（flower*）、蜡笔天气（weather-*）、三种纸（paper-*，从作者给的截图里裁出来，横线纸只留了线）、蕾丝（lace* / wlace*）、白蕾丝小物（wl*）、雪花 / 枫叶 / 樱花瓣（snow* / leaf* / petal*）：作者用 AI 生成或提供；黑底 / 白底的抠成了透明底（白蕾丝 wl* / wlace* 换成作者重给的黑底版，按亮度抠，越亮越不透明，留住半透明的网纱），一张多个的拆成单个。

## 日记的主题色（core/diary.js 的 THEMES）
- 作者挑的：「中国传统色 · 春季篇」（二十四节气配色，照抄色号和名字）、Vainny 的四组色卡（从截图上取色，名字是我按颜色起的：珊瑚、晚霞、海雾…）。

## 日记的字体（apps/diary/diary.js 的 FONTS，从 jsDelivr 上「中文网字计划」@chinese-fonts 按需下载）
- 小赖字体（xiaolai）、悠哉字体（yozai，SIL OFL）、猫啃珠圆体（mkzyt，基于 RocknRoll，OFL）、霞鹜文楷（lxgwwenkai，OFL）
- 上面四款的常用字裁成 `phone/assets/diary/hand-*.woff2` 放进了仓库，都是 OFL，授权全文和作者在同一个文件夹的 `hand-OFL.txt`
- 千图笔锋手写体（qtbfsxt）：千图网出的，声明免费商用；包里没有正式的授权文件，所以没放进仓库，只按需下载

## 电台的图和故事（phone/assets/radio/、apps/music/radiolib.js）
- 书店白天 / 夜里（bg-*）、摊开的书（book）、怀表（watch，表盘挖空放头像）、「喝我」小瓶子（bottle*）、飘落的小东西（prop*）、书脊（spine*）：作者用 GPT 生成，抠成了透明底。
- 书店自带的老故事：田螺姑娘（《搜神后记》）、宋定伯卖鬼（《列异传》）、叶限（《酉阳杂俎》）、鶴の恩返し、浦島太郎、かぐや姫（『竹取物語』）、伊索《龟兔赛跑》、格林《小精灵和鞋匠》、安徒生《卖火柴的小女孩》：故事本身早过了版权期；文字是我们照故事重新讲的，不是抄哪个译本（这里下载不到青空文库、古腾堡的原文）。
- 白噪音：雨、篝火、海浪、风、虫鸣、白 / 粉 / 棕噪音都是程序现算的，没有用录音。
- 读书页字幕气泡的液态玻璃（phone/core/glass.js）：照作者给的 PDF《液态玻璃》技术指南（小红书 @whereyanlands）的做法和基准参数写的，边缘高光公式照抄指南里的 EDGE GLINT。
- 电台的语气（phone/core/act.js）：照作者自己的「正文朗读」插件（github.com/xxuxin0705/reading 的 tts-adapt.js、deep-editor.js）——标签写法、各语音接口的换写法、一键演法、标签分类、张力 / 语速，和「调这一段的语气」面板（照 deep-editor.js 的单句演法：大标签切换、叠字结巴、试听对比）都是从那边改过来的。

## 幕间的图、字体和规则（phone/assets/interlude/、apps/interlude/）
- 2.5D 书桌白天 / 夜里（desk-*）、开屏背景（splash-bg，通天塔和桌上的书）、羊皮卷（scroll）、档案纸（sheet）、两颗十面骰的翻滚图（dice-t* / dice-u*）和每一面朝上的图（dice-ft* / dice-fu*）、火漆印章（seal）、乌鸦羽毛笔（quill）、KP 剪影（kp）、图标（icon）、十八张老照片场景（scene-*）：作者用 GPT 生成（交接单在 docs/gpt-image-brief-interlude.md），黑底的按亮度抠成透明底、转成 webp。
- 开屏的字（assets/interlude/fonts/）：玄冬楷书（xdks）、千图笔锋手写体（qtbf），从「中文网字计划」（github.com/KonghaYao/chinese-free-web-font-storage）的字体包里取的，只裁了开屏语用到的一百来个字。作者从小红书「苍劲有力！8 款国风书法字体」里挑的；网字计划标的是免费字体，具体授权条款发布前再去原作者那里核对一遍。之前放的 8 款英文花体（Great Vibes 等）作者看了不要，去掉了。
- 开屏语：我们自己写的七句（作者挑的）。
- 书桌的玩法（左右拖着看、点东西镜头推过去、浮出玻璃标签、东西上钉着小标注）：参考小红书 Toska 的「赴约 · 窗台」（github.com/TangfanOVO/qiaosi，AGPL-3.0）。只学了交互的样子，代码是自己写的（她用 three.js 真 3D，我们是一张图 + CSS 平移缩放），没有用她的代码和图。
- 车卡的格式（基础信息、九项属性带半值和五分之一值、职业点 = 教育×4、兴趣点 = 智力×2、天命五选一、背景四项）：参考小红书上几篇 COC 车卡教程（布莱瑞 帕尔「COC车卡教程Excel版」、读书啃本的推土机「跑团入门，怎么车卡」、普渡鹿「COC跑团车卡基础教程003」、太空虫子「存档一下车卡小教程」）。
- 开屏烧纸、落地的「嗒」、盖章的闷响：程序现算的，没用素材。
- 规则（apps/interlude/rules.js）：用的是《克苏鲁的呼唤》第七版公开的基本规则（属性掷法、1D100 检定、困难 / 极难、对抗、理智检定、临时疯狂的 1D10 症状表），不含任何官方模组或书里的文字；三个内置本（雪夜第七病房、末班车不停、灯塔的信）是我们自己写的。

## 商业街、照相馆（apps/street/、core/portrait.js）
- 商业街的画（v0.8.847 起）：自己用 Blender（bpy）建模渲的，脚本在 prototype/street；招牌字用 Pacifico（OFL）和思源黑体（OFL）。
- 两声猫叫（`phone/assets/street/meow-*.mp3`）：npm 包 game-sound-effects 里的 opengameart/cat-1、cat-2，CC0。
- 立绘拆表情的思路（先画一张标准立绘，再让生图「只改一处」画变体，比对两张图抠出变了的那块）：参考 live2d-halfbody-skill（MIT）。只学了思路和提示词的写法，比对、抠图、播放的代码是自己写的。
- NAI 角色参考、局部重绘的请求字段（director_reference_*、infill、-inpainting 模型名、mask 白色重画）：对照 novelai-sdk（caru-ini/novelai-sdk，MIT）的源码写的，代码是自己写的。
- 照相馆「手机里画」表情（先抹平再画闭眼线 / 嘴型，嘴的大小比例、颜色）：照 RuiC-2D（HRuiCcc/RuiC-2D，MIT）的 tools/art.py 本地绘制改写成网页版。
- 照相馆「手机里画」用原画睫毛 / 嘴线变形出闭眼、张嘴的思路：参考 Mesh Avatar Studio（shinshin86/mesh-avatar-studio，MIT）不生图时靠网格变形眨眼说话的做法；代码是自己写的。
- 照相馆的贴纸（闭眼、脸红、哭、大哭、> <、汗，`phone/assets/portrait/`）：作者用 GPT 生成的素材，抠成透明图。

## 念念铃（记忆）参考的想法（apps/memory/、core/memory.js）

都是只学了想法，代码自己写的，没用他们的代码和图。纯情卢关大帝在 Reverie 那篇里写了「借用思路需要标注来源」，其他几位没写，发布前最好都问一声。「问过没有」那一栏，问过了就改掉。

| 用在哪 | 参考了什么想法 | 谁 | 来源 | 问过没有 |
|---|---|---|---|---|
| 想起哪几件（recall：人、地点、标签、关键词当成星，说到的星亮起来，顺着一起出现过的星漫开；被想起过的更容易再想起） | 星络：扩散激活 + ACT-R 的激活打分 | 小红书 小羽（拉磨版） | 「让 AI 学会触景生情」https://xhslink.cn/o/7FuSPQfl9Xg | 还没问 |
| 忽然想起的（沾边但不够格的里面偶尔抽一件）；想起的事、忽然想起的、只记得个大概的分三块带 | 自然浮现 | 玄参 | 「自然浮现式 AI 记忆网关」PDF（作者发给我的文件，原链接待补） | 还没问 |
| 同上（「宁缺毋滥」：不够格的不带） | 召回链路 | 小红书 チリヌルヲワカ（Scarlett） | 「记忆系统召回分享」https://xhslink.cn/o/5qhvAfDf2XU （https://xhslink.cn/o/3UjGmOc6zbB 是同一篇） | 还没问 |
| 了解（画像：关于人的长期的事每次都带，事件按需找） | 画像全量 + 事实检索 | 不知道 | 《AI 记忆体系设计手册》（作者发给我的文件，原链接待补） | 还没问 |
| 整体的分法（一直带的 / 按需想起的 / 没完的事）；只记发生过的、不编；不按时间变淡；记错了能撤回 | Latent 的三层记忆和几条原则 | 小红书 Oliscat | 「Latent·告别换窗焦虑」https://xhslink.cn/o/2UV4z5vzMhT 、「Latent：前端不换窗」https://xhslink.cn/o/3MbDgavQLCB ，开源仓库 oliscatt/Latent-memory | 还没问 |
| 故事线（同一件还在往下发展的事，几次串成一条线，想起一件时把这条线一行带过；时间线页能按线看） | 「族」：几张记忆卡按时间串成一条线、分几个阶段 | 小红书 香脆小圆 | 「记录一下记忆库基于新形态的前端更新」https://xhslink.cn/o/5fF2VvQ7rSD | 还没问 |
| 同上（把有关系的记忆归成一组，而不是一条条孤立的） | 记忆家族 | 小红书 チリヌルヲワカ（Scarlett） | 「一种新的记忆系统构想」https://xhslink.cn/o/4Lf1RyAN6jj | 还没问 |
| 高光 / 噪声（高光更容易想起，噪声留着但不会自己想起来） | 记忆卡上的「高光」「噪声」两个按钮 | 小红书 香脆小圆 | 同上 https://xhslink.cn/o/5fF2VvQ7rSD | 还没问 |
| 刚才想起了什么（每次想起了哪几件、为什么） | 透视区：直观看见每一条记忆是怎么进入上下文的 | 小红书 纯情卢关大帝 | 「InternalBeyondV3.0 更新：新记忆系统与 Map」https://xhslink.cn/o/4OyshTDC9iO （GitHub Sui-IB/InternalBeyond） | 还没问 |
| 同上 + 「不该想起」（想错了的记下来，那几个词以后不再让 TA 想起这件） | 路由日志 + RAG 错题集 | 小红书 チリヌルヲワカ（Scarlett） | 「再也不想做记忆系统」https://xhslink.cn/o/1JNN8qiOJay （在她自己的评论里） | 还没问 |
| 等你看（自动记下的先放着，点「留下」才算数） | 严进严出：把整理的功夫换成审核；记忆卡上的「已审 · 过目盖章」 | チリヌルヲワカ（Scarlett）；香脆小圆 | https://xhslink.cn/o/1JNN8qiOJay ；https://xhslink.cn/o/5fF2VvQ7rSD | 还没问 |
| 缓存（聊天提示词里不常变的放前面、每次都变的「这会儿想起的」和时间放最后；Claude 渠道开了缓存时，前面那段打上缓存标记） | 共享缓存架构：只服务这一轮的（当前时间、刚找到的记忆）拼在缓存断点之后，不动前面的缓存 | 小红书 香脆小圆 | 「自用唤起和缓存联动机制分享」https://xhslink.cn/o/7sHdOPr3xDp | 还没问 |
| 同上；等你看；不该想起 | 「记忆管线」01～06 几张图（待审隔离区、纠错 / 决策日志、注入块放最后） | 作者待确认（图上水印：小红书号 299234890） | 作者发给我的截图，原帖链接待补 | 还没问 |

看过、这次没用上的：纯情卢关大帝「Reverie：无后端的 AI 自探索唤醒系统线路总图」https://xhslink.cn/o/ABDxU1tXY9H （小红书号 3628686381）；香脆小圆「新记忆系统稳定跑起来了」https://xhslink.cn/o/8BitrzJyNun 。以后用上了再挪到上面的表里。

## 映像「雨天玻璃」（apps/mirror/rain.js）
- 雨滴、雾、擦雾、玻璃字的代码都是自己写的。做法是常见的那一种（一张记着水面朝向的图交给着色器去折射后面的画面），没有抄现成的库。
- 样子参考了作者发来的几条小红书（只学手法，没用它们的图、字、代码）：赏味期🔚「用我家窗户当底图做出了玻璃倒影一般的效果」、愿安「爱笔思画｜玻璃雨」（yc@北雁南飞）的玻璃字叠法（字形里透出后面的图 + 右下一道影子 + 亮边）、江不凝「极简字体排版关键词分享」的每个字大小错落。
