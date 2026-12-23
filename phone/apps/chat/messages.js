// 消息页：会话列表（置顶在上、按最近排序）、搜索、筛选、长按菜单、右上角「+」。
import { h, onLongPress } from '../../core/util.js';
import { state, commit, contact, chatForContact, clearMsgs, subscribe, friends } from '../../core/store.js';
import { avatar, icon, badge, segmented, navBtn, actionSheet, dialog, toast, empty, btn } from '../../core/ui.js';
import * as time from '../../core/time.js';
import { nameOf, avatarOf, groupTitle } from './engine.js';
import { groupAvatar, createGroupFlow } from './group.js';
import { openRoom } from './room.js';
import { pickContact, openContactForm } from './people.js';

let filter = 'all', query = '';
export function renderMessages(ctx) {
  // 以前加的人没有私聊：补一次（只补一次，之后自己删掉的聊天不会再冒出来）
  if (!state.apps.chat.dmBackfill) { friends().forEach(c => { const ch = chatForContact(c.id, true); ch.lastAt = ch.lastAt || c.createdAt || Date.now(); }); state.apps.chat.dmBackfill = true; commit('apps'); }
  ctx.setRight(navBtn('plus', '新建', plusMenu));
  const search = h('input', { placeholder: '搜索聊天', value: query, oninput: e => { query = e.target.value.trim(); draw(); } });
  const listBox = h('div');
  ctx.body.append(h('div.as-chat-search', icon('search', 17, 2), search),
    h('div.as-chat-filter', segmented([['all', '全部'], ['dm', '单聊'], ['group', '群聊']], filter, v => { filter = v; draw(); })), listBox);

  async function plusMenu() {
    const v = await actionSheet('', [
      { value: 'dm', label: '发起单聊', icon: 'chat' }, { value: 'group', label: '发起群聊', icon: 'users' },
      { value: 'add', label: '添加好友', icon: 'user' },
      { value: 'select', label: '多选', icon: 'check' }, { value: 'import', label: '导入聊天', icon: 'box' },
    ]);
    if (v === 'select') setSelecting(true);
    if (v === 'import') import('./transfer.js').then(m => m.importChats(draw));
    if (v === 'dm') { const c = await pickContact('发起单聊'); if (c) openRoom(chatForContact(c.id, true)); }
    if (v === 'group') newGroup();
    if (v === 'add') openContactForm();
  }
  async function newGroup() { const g = await createGroupFlow(); if (g) openRoom(g); }
  function draw() {
    listBox.innerHTML = '';
    const titleOf = c => c.type === 'group' ? c.name : nameOf(contact(c.contactId));
    const list = state.chats.filter(c => (c.type === 'group' || contact(c.contactId) && (c.lastAt || contact(c.contactId).friend !== false)) && (filter === 'all' || (filter === 'dm' ? c.type === 'dm' : c.type === 'group')))
      .filter(c => !query || titleOf(c).includes(query) || (c.lastText || '').includes(query))
      .sort((a, b) => (b.pinned - a.pinned) || (b.lastAt - a.lastAt));
    listBox._shown = list;   // 多选的「全选」只选现在筛出来的这些
    if (!list.length && filter === 'group') { listBox.appendChild(empty('还没有群聊', btn('发起群聊', 'primary', newGroup))); return; }
    if (!list.length) {
      listBox.appendChild(query ? empty('没有找到相关的聊天') : empty('还没有聊天', h('div', { style: { display: 'grid', gap: '10px' } },
        btn('去添加联系人', 'primary', () => ctx.switchTab('contacts')),
        btn('AI 智能加载', 'secondary', () => import('./aiload.js').then(m => m.openAiLoad(() => ctx.switchTab('contacts')))),
        btn('导入聊天', 'text', () => import('./transfer.js').then(m => m.importChats(draw))))));
      return;
    }
    // 分组：置顶一组，联系人分组各一组，剩下的一组；每组可以折叠
    const fold = state.apps.chat.folded || (state.apps.chat.folded = {});
    const sections = [];
    const pinned = list.filter(c => c.pinned);
    if (pinned.length) sections.push(['__pin', '置顶', pinned]);
    const rest = list.filter(c => !c.pinned);
    const grp = c => c.type === 'group' ? '__groupchat' : contact(c.contactId).group;
    state.groups.forEach(g => { const xs = rest.filter(c => grp(c) === g); if (xs.length) sections.push([g, g, xs]); });
    const others = rest.filter(c => !state.groups.includes(grp(c)));
    if (others.length) sections.push(['__rest', sections.length ? '其他' : '', others]);
    sections.forEach(([key, label, xs]) => {
      const sec = h('section.as-chat-sec' + (fold[key] ? '.is-folded' : ''));
      if (label) sec.appendChild(h('button.as-chat-sec__head', { onclick: () => { fold[key] = !fold[key]; commit('chats'); sec.classList.toggle('is-folded', !!fold[key]); } },
        key === '__pin' ? icon('bookmark', 13, 2) : null, h('span', label), h('span.as-chat-sec__n', String(xs.length)), h('span.as-chat-sec__chev', icon('chevron', 14, 2))));
      sec.appendChild(h('div.as-chat-convs', xs.map(row)));
      listBox.appendChild(sec);
    });
  }
  function row(chat) {
    const isG = chat.type === 'group';
    const c = isG ? { name: chat.name } : contact(chat.contactId), name = isG ? groupTitle(chat) : nameOf(c);
    const ava = h('span.as-chat-conv__ava', isG ? groupAvatar(chat, 48) : (() => { const a = avatar(avatarOf(c, chat), name, 48); a.style.borderRadius = (chat.cfg.avatarRadius ?? (chat.cfg.avatarShape === 'square' ? 24 : 50)) + '%'; return a; })(),
      chat.muted ? (chat.unread ? h('span.as-chat-dot') : null) : badge(chat.unread || 0));
    const icons = h('span.as-chat-conv__icons',
      chat.cfg.streak && chat.streak && chat.streak.days >= 2 ? h('span.is-flame', icon('flame', 13, 2), chat.streak.days) : null,
      chat.muted ? icon('bell', 13, 2) : null);
    const lastText = chat.unread > 1 && chat.muted ? `[${chat.unread}条] ${chat.lastText}` : chat.lastText;
    const ck = h('span.as-chat-check.as-chat-conv__check' + (sel.has(chat) ? '.is-active' : ''), icon('check', 14, 2.6));
    const el = h('div.as-chat-conv' + (chat.pinned ? '.is-pinned' : ''), { role: 'button', tabindex: 0, onclick: () => {
      if (!selecting) return openRoom(chat);
      sel.has(chat) ? sel.delete(chat) : sel.add(chat); ck.classList.toggle('is-active', sel.has(chat)); syncBar();
    } }, ck, ava,
      h('div.as-chat-conv__main',
        h('div.as-chat-conv__top', h('span.as-chat-conv__name', name), h('span.as-chat-conv__time', time.shortLabel({ at: chat.lastAt, st: chat.lastSt }))),
        h('div.as-chat-conv__bottom', chat.draft ? h('span.as-chat-draft', '[草稿]') : null, h('span.as-chat-conv__text', chat.draft || lastText || ' '), icons)));
    onLongPress(el, () => { if (!selecting) menu(chat); });
    return el;
  }
  async function menu(chat) {
    const v = await actionSheet(chat.type === 'group' ? chat.name : nameOf(contact(chat.contactId)), [
      { value: 'pin', label: chat.pinned ? '取消置顶' : '置顶', icon: 'bookmark' },
      { value: 'unread', label: chat.unread ? '标为已读' : '标为未读', icon: 'chat' },
      { value: 'mute', label: chat.muted ? '取消免打扰' : '消息免打扰', icon: 'bell' },
      { value: 'del', label: '删除聊天', icon: 'trash', danger: true },
    ]);
    if (v === 'pin') chat.pinned = !chat.pinned;
    if (v === 'unread') chat.unread = chat.unread ? 0 : 1;
    if (v === 'mute') chat.muted = !chat.muted;
    if (v === 'del') {
      if (!(await dialog({ title: '删除这个聊天？', text: '聊天记录会一起删掉，联系人还在。', confirm: '删除', danger: true }))) return;
      await clearMsgs(chat.id); state.chats.splice(state.chats.indexOf(chat), 1);
    }
    if (v) { commit('chats'); draw(); }
  }
  /* ---------- 多选：导出 / 删除 ---------- */
  let selecting = false;
  const sel = new Set(), tabbar = ctx.el.querySelector('.as-chat-tabbar');
  const allBtn = h('button', { onclick: () => {   // 全选 / 全不选：只改勾，不重画
    const shown = listBox._shown || [], all = sel.size < shown.length; sel.clear(); if (all) shown.forEach(c => sel.add(c));
    listBox.querySelectorAll('.as-chat-conv__check').forEach(x => x.classList.toggle('is-active', all)); syncBar();
  } }, icon('check', 22, 1.7), h('span', '全选'));
  const bar = h('div.as-chat-selectbar', { hidden: true }, allBtn,
    h('button', { onclick: () => import('./transfer.js').then(m => m.exportChats([...sel])).then(() => setSelecting(false)) }, icon('box', 22, 1.7), '导出'),
    h('button.is-danger', { onclick: delSelected }, icon('trash', 22, 1.7), '删除'),
    h('button', { onclick: () => setSelecting(false) }, icon('close', 22, 1.7), '取消'));
  ctx.el.appendChild(bar);
  function setSelecting(on) {
    selecting = on; sel.clear(); ctx.el.classList.toggle('is-selecting', on);
    bar.hidden = !on; tabbar.hidden = on;
    listBox.querySelectorAll('.as-chat-conv__check.is-active').forEach(x => x.classList.remove('is-active')); syncBar();
  }
  function syncBar() { [...bar.children].slice(1, 3).forEach(b => { b.disabled = !sel.size; }); allBtn.lastChild.textContent = sel.size && sel.size === (listBox._shown || []).length ? '全不选' : '全选'; }
  async function delSelected() {
    if (!(await dialog({ title: `删除 ${sel.size} 个聊天？`, text: '聊天记录会一起删掉，联系人还在。', confirm: '删除', danger: true }))) return;
    for (const c of sel) { await clearMsgs(c.id); state.chats.splice(state.chats.indexOf(c), 1); }
    setSelecting(false); commit('chats');
  }
  draw();
  const unsub = subscribe(what => { if (what === 'chats' || what === 'all' || what === 'time') draw(); });
  return () => { unsub(); bar.remove(); tabbar.hidden = false; ctx.el.classList.remove('is-selecting'); };
}
