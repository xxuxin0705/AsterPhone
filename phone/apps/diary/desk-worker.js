// 书桌的 3D 在这里搭、在这里画，和界面不在同一条线上，搭得再久界面也不会顿。话都是 [做什么, ...参数]
import { mountDesk } from './desk.js';
const tell = (...m) => postMessage(m);
let desk = null;
onmessage = async ({ data: [what, ...a] }) => {
  if (what === 'mount') { try { desk = await mountDesk(...a, tell); tell('ready'); } catch (e) { tell('fail', e.message); } }
  else if (what === 'tap') tell('tap', desk.tap(...a));
  else desk[what](...a);
};
tell('hi');
