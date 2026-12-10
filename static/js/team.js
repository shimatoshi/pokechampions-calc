// 編成ページ: 編成の一覧と詳細 (メンバー / 役割 / メモ)
import { DATA, ja, esc, spriteImg, typeBadge, showdownHTML, teamToShowdownText } from './data.js';
import { makePokemonState, currentTeam, setCurrentTeam } from './state.js';
import { DB } from './db.js';
import { buildKey, syncMembersToBox } from './box-sync.js';
import { openShowdownImport } from './showdown-import.js';
import { showToast, buildMiniEditor, openEditorModal } from './ui.js';
import { openDexPicker } from './dex-picker.js';
import { persistCurrentTeam, syncCurrentTeamToBox, openTeam } from './team-store.js';
import { loadThreats, threatName, threatIcon } from './threat-data.js';
import { renderRoleBoard, wireRoleBoard, coverage, renderTypeChart, openSheet, openMemberTargetsSheet } from './roles.js';

let teamView = 'list';
let tab = 'members';
let roleFilter = 'all';

export function initTeamPage() { renderTeamList(); }
export async function renderTeamPage() {
  if (teamView === 'detail') return renderTeamDetail();
  return renderTeamList();
}

const page = () => document.getElementById('page-team');

// ===== 一覧 =====
async function renderTeamList() {
  teamView = 'list';
  openCards.clear();
  const teams = (await DB.getAll('teams')).reverse();
  const { list } = await loadThreats();
  const threats = list.filter(t => !t.hidden);
  const el = page();
  el.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">編成</h1>
        <p class="page-sub">${teams.length ? `${teams.length}件` : '6匹を組んで、仮想敵ごとに役割を決めていきます'}</p>
      </div>
      <button type="button" class="btn btn-sm" id="tl-new">+ 新しい編成</button>
    </header>
    ${teams.length ? `<ul class="team-list">${teams.map(t => {
      const cov = coverage(threats, t).covered.size;
      return `
        <li class="team-card" data-id="${t.id}">
          <button type="button" class="team-card-open">
            <span class="team-card-name">${esc(t.name)}${t.kind === 'opponent' ? ' <span class="pill">相手</span>' : ''}</span>
            <span class="team-card-sprites">${[0, 1, 2, 3, 4, 5].map(i => t.members[i] ? spriteImg(t.members[i].name, 40) : '<span class="slot-empty"></span>').join('')}</span>
            ${threats.length && t.members.length ? `<span class="team-card-cov"><span class="meter-bar sm"><span style="width:${cov / threats.length * 100}%"></span></span>仮想敵 ${cov}/${threats.length}</span>` : ''}
          </button>
          <button type="button" class="icon-btn tl-menu" aria-label="${esc(t.name)}のメニュー">⋯</button>
        </li>`;
    }).join('')}</ul>` : `
      <div class="empty-hero">
        <p>まだ編成がありません</p>
        <button type="button" class="btn" id="tl-new2">最初の編成を作る</button>
      </div>`}
    <div class="list-tools">
      <button type="button" class="link-btn" id="tl-import">JSONから読み込む</button>
      <input type="file" id="tl-import-file" accept=".json" class="hidden">
    </div>`;

  const create = () => {
    setCurrentTeam({ id: null, name: '新しい編成', kind: 'mine', members: [], notes: '' });
    tab = 'members';
    renderTeamDetail();
  };
  el.querySelector('#tl-new').addEventListener('click', create);
  el.querySelector('#tl-new2')?.addEventListener('click', create);
  el.querySelector('#tl-import').addEventListener('click', () => el.querySelector('#tl-import-file').click());
  el.querySelector('#tl-import-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.name || !Array.isArray(data.members)) throw new Error('編成データではありません');
      delete data.id;
      await syncMembersToBox(data.members);
      await DB.add('teams', data);
      showToast(`「${data.name}」を読み込みました`);
      renderTeamList();
    } catch (err) { showToast('読み込み失敗: ' + err.message, 'error'); }
    e.target.value = '';
  });

  el.querySelectorAll('.team-card').forEach(card => {
    const id = parseInt(card.dataset.id);
    card.querySelector('.team-card-open').addEventListener('click', async () => {
      await openTeam(id);
      tab = 'members';
      renderTeamDetail();
    });
    card.querySelector('.tl-menu').addEventListener('click', () => openTeamMenu(teams.find(t => t.id === id)));
  });
}

function openTeamMenu(team) {
  const { body, close } = openSheet(team.name);
  body.innerHTML = `
    <div class="menu-list">
      <button type="button" class="menu-item" data-act="dup">複製する</button>
      <button type="button" class="menu-item" data-act="export">JSONで書き出す</button>
      <button type="button" class="menu-item danger" data-act="del">削除する</button>
    </div>`;
  body.addEventListener('click', async e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'dup') {
      const copy = JSON.parse(JSON.stringify(team));
      delete copy.id; copy.name = `${team.name} のコピー`; copy.updatedAt = Date.now();
      await DB.add('teams', copy);
      showToast('複製しました');
    } else if (act === 'export') {
      const url = URL.createObjectURL(new Blob([JSON.stringify(team, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = `team_${team.name}.json`; a.click();
      URL.revokeObjectURL(url);
    } else if (act === 'del') {
      if (!confirm(`「${team.name}」を削除しますか？`)) return;
      await DB.del('teams', team.id);
      if (currentTeam.id === team.id) setCurrentTeam({ id: null, name: '新しい編成', kind: 'mine', members: [], notes: '' });
      showToast('削除しました');
    }
    close();
    renderTeamList();
  });
}

// ===== 詳細 =====
async function renderTeamDetail() {
  teamView = 'detail';
  const boxByUid = new Map((await DB.getAll('box')).filter(b => b.uid).map(b => [b.uid, b]));
  const { list } = await loadThreats();
  const threats = list.filter(t => !t.hidden);
  const cov = coverage(threats, currentTeam);
  const el = page();
  const n = currentTeam.members.length;

  el.innerHTML = `
    <div class="detail-bar">
      <button type="button" class="icon-btn" id="td-back" aria-label="編成一覧に戻る">←</button>
      <input type="text" id="team-name" class="title-input" value="${esc(currentTeam.name)}" aria-label="編成名">
    </div>
    <div class="team-strip">
      ${[0, 1, 2, 3, 4, 5].map(i => {
        const m = currentTeam.members[i];
        return m ? `<button type="button" class="strip-slot" data-idx="${i}" aria-label="${esc(ja('pokemon', m.name))}へ移動">${spriteImg(m.name, 44)}</button>`
                 : `<button type="button" class="strip-slot empty" data-add aria-label="メンバーを追加">＋</button>`;
      }).join('')}
    </div>
    <div class="seg" role="tablist" aria-label="編成の表示">
      ${[['members', `メンバー ${n}/6`], ['roles', `役割 ${cov.covered.size}/${threats.length}`], ['memo', 'メモ']]
        .map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}
    </div>
    <div id="td-body"></div>`;

  el.querySelector('#td-back').addEventListener('click', async () => {
    const added = await syncCurrentTeamToBox();
    if (added) showToast(`BOXに${added}匹を登録しました`);
    renderTeamList();
  });
  el.querySelector('#team-name').addEventListener('input', e => { currentTeam.name = e.target.value; persistCurrentTeam(); });
  el.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; renderTeamDetail(); }));
  el.querySelectorAll('.strip-slot[data-idx]').forEach(s => s.addEventListener('click', async () => {
    const i = parseInt(s.dataset.idx);
    if (tab !== 'members' || !openCards.has(i)) { tab = 'members'; openCards.add(i); await renderTeamDetail(); }
    scrollToMember(i);
  }));
  el.querySelectorAll('.strip-slot[data-add]').forEach(s => s.addEventListener('click', openAddMenu));

  const body = el.querySelector('#td-body');
  if (tab === 'members') renderMembersTab(body, boxByUid, threats);
  else if (tab === 'roles') renderRolesTab(body, threats, cov);
  else renderMemoTab(body);
}

function scrollToMember(idx) {
  page().querySelector(`.member[data-idx="${idx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function changed() { persistCurrentTeam(); renderTeamDetail(); }

// ----- メンバー -----
// 開いているメンバーカード (index)。編成を開き直すと全部閉じる
const openCards = new Set();

function renderMembersTab(body, boxByUid, threats) {
  body.innerHTML = `
    ${currentTeam.members.map((m, i) => renderMember(m, i, boxByUid.get(m.uid))).join('')}
    ${currentTeam.members.length < 6 ? `
      <div class="add-row">
        <button type="button" class="btn" id="add-dex">図鑑から追加</button>
        <button type="button" class="btn btn-outline" id="add-more">その他の方法</button>
      </div>` : ''}`;
  body.querySelector('#add-dex')?.addEventListener('click', openDexAdd);
  body.querySelector('#add-more')?.addEventListener('click', openAddMenu);

  const debounce = fn => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), 500); }; };
  body.querySelectorAll('.member').forEach(card => {
    const idx = parseInt(card.dataset.idx);
    const m = currentTeam.members[idx];
    card.querySelector('.member-toggle').addEventListener('click', () => {
      const open = !openCards.has(idx);
      if (open) openCards.add(idx); else openCards.delete(idx);
      card.classList.toggle('open', open);
      card.querySelector('.member-toggle').setAttribute('aria-expanded', open);
    });
    card.querySelector('.m-edit').addEventListener('click', () => openMemberEditor(idx));
    card.querySelector('.m-remove').addEventListener('click', () => removeMember(idx));
    card.querySelector('.m-targets-edit').addEventListener('click', () =>
      openMemberTargetsSheet(m, threats, { onChange: changed }));
    card.querySelector('.m-role').addEventListener('input', e => { m.roleNote = e.target.value; persistCurrentTeam(); });
    card.querySelector('.m-indiv').addEventListener('input', debounce(async e => {
      const b = m.uid ? boxByUid.get(m.uid) : null;
      if (b) { b.notes = e.target.value; await DB.put('box', b); }
      else { m.notes = e.target.value; persistCurrentTeam(); } // BOX未登録: 登録時にBOX個体のメモへ引き継ぐ
    }));
  });
}

function removeMember(idx) {
  const teamRef = currentTeam.id;
  const [m] = currentTeam.members.splice(idx, 1);
  const wasOpen = openCards.has(idx);
  const shifted = [...openCards].filter(i => i !== idx).map(i => i > idx ? i - 1 : i);
  openCards.clear(); shifted.forEach(i => openCards.add(i));
  changed();
  showToast(`${ja('pokemon', m.name)} を外しました`, 'info', {
    label: '元に戻す',
    handler: () => {
      if (currentTeam.id !== teamRef) return; // 別の編成に切り替えた後は戻さない
      if (currentTeam.members.length >= 6) { showToast('編成は6匹までです'); return; }
      currentTeam.members.splice(idx, 0, m);
      const back = [...openCards].map(i => i >= idx ? i + 1 : i);
      openCards.clear(); back.forEach(i => openCards.add(i));
      if (wasOpen) openCards.add(idx);
      changed();
    },
  });
}

function renderMember(m, idx, boxEntry) {
  const p = DATA.pokemon[m.name];
  const targets = m.roleTargets || [];
  const indiv = boxEntry ? (boxEntry.notes || '') : (m.notes || '');
  const hasBuild = m.item || m.ability || (m.moves || []).some(Boolean);
  const open = openCards.has(idx);
  const name = esc(m.nickname || ja('pokemon', m.name));
  const preview = (m.roleNote || indiv || '').split('\n')[0];
  return `
    <article class="member${open ? ' open' : ''}" data-idx="${idx}">
      <button type="button" class="member-toggle" aria-expanded="${open}">
        ${spriteImg(m.name, 48)}
        <span class="member-id">
          <span class="member-name">${name}</span>
          <span class="member-meta">${p ? p.types.map(typeBadge).join('') : ''}${m.item ? ` <span class="member-item">${esc(ja('items', m.item))}</span>` : ''}</span>
          ${preview ? `<span class="member-preview">${esc(preview)}</span>` : ''}
        </span>
        <span class="member-targets" aria-label="役割対象 ${targets.length}体">${targets.slice(0, 3).map(k => threatIcon(k, 24)).join('')}${targets.length > 3 ? `<span class="more">+${targets.length - 3}</span>` : ''}</span>
        <span class="member-caret" aria-hidden="true">▾</span>
      </button>
      <div class="member-body">
        <div class="member-section">
          <div class="member-label">役割対象 <button type="button" class="link-btn m-targets-edit">選ぶ</button></div>
          <div class="chips">${targets.length ? targets.map(k => `<span class="chip">${threatIcon(k, 24)}${esc(threatName(k))}</span>`).join('') : '<span class="hint">未設定</span>'}</div>
        </div>
        <div class="member-section">
          <label class="member-label" for="m-role-${idx}">この編成での役割</label>
          <textarea id="m-role-${idx}" class="m-role" rows="1" placeholder="例: 初手で展開、ガブリアスには引く">${esc(m.roleNote || '')}</textarea>
        </div>
        <div class="member-section">
          <label class="member-label" for="m-indiv-${idx}">個体の説明 <span class="hint">${boxEntry ? 'BOXの個体と共通' : 'BOX登録時に引き継ぎ'}</span></label>
          <textarea id="m-indiv-${idx}" class="m-indiv" rows="1" placeholder="例: HB特化、A特化地震を確定耐え">${esc(indiv)}</textarea>
        </div>
        ${hasBuild ? `<details class="member-build"><summary>型の詳細</summary>${showdownHTML(m)}</details>` : '<p class="hint member-section">型（技・持ち物・特性）は未入力です</p>'}
        <div class="member-actions">
          <button type="button" class="btn btn-sm btn-outline m-remove">編成から外す</button>
          <button type="button" class="btn btn-sm m-edit">型を編集</button>
        </div>
      </div>
    </article>`;
}

function openDexAdd() {
  let added = 0;
  openDexPicker(page(), {
    title: '図鑑から編成に追加',
    mode: 'add',
    remaining: () => 6 - currentTeam.members.length,
    onPick: name => {
      if (currentTeam.members.length >= 6) { showToast('編成は6匹までです'); return false; }
      const m = makePokemonState(); m.name = name;
      const abil = DATA.pokemon[name]?.abilities || [];
      if (abil.length === 1) m.ability = abil[0];
      currentTeam.members.push(m);
      added++;
      showToast(`${ja('pokemon', name)} を追加`);
    },
    // 追加ごとに再描画するとモーダルの裏で画面が跳ねるので、閉じた時にまとめて反映
    onClose: () => { if (added) changed(); },
  });
}

function openAddMenu() {
  if (currentTeam.members.length >= 6) { showToast('編成は6匹までです'); return; }
  const { body, close } = openSheet('メンバーを追加');
  body.innerHTML = `
    <div class="menu-list">
      <button type="button" class="menu-item" data-act="dex">図鑑から選ぶ<span class="hint">種族だけ先に決める</span></button>
      <button type="button" class="menu-item" data-act="box">BOXから選ぶ<span class="hint">育成済みの個体を入れる</span></button>
      <button type="button" class="menu-item" data-act="text">テキストを貼り付け<span class="hint">Showdown形式の構築テキスト</span></button>
      <button type="button" class="menu-item" data-act="edit">型を入力して追加</button>
    </div>`;
  body.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    close();
    if (act === 'dex') openDexAdd();
    else if (act === 'box') openAddFromBox();
    else if (act === 'edit') openMemberEditor(-1);
    else if (act === 'text') openShowdownImport(page(), imported => {
      imported.forEach(m => { if (currentTeam.members.length < 6) currentTeam.members.push(m); });
      changed();
    }, '編成に取り込む');
  });
}

async function openAddFromBox() {
  const boxAll = await DB.getAll('box');
  if (!boxAll.length) { showToast('BOXが空です'); return; }
  const { body, close } = openSheet('BOXから追加');
  body.innerHTML = `
    <input type="search" id="bp-q" placeholder="名前で検索" autocomplete="off" aria-label="BOXを検索">
    <ul class="pick-list">
      ${boxAll.map(b => `
        <li><button type="button" class="pick-row" data-id="${b.id}" data-q="${esc((b.name + ' ' + ja('pokemon', b.name) + ' ' + (b.nickname || '')).toLowerCase())}">
          ${spriteImg(b.name, 36)}
          <span class="pick-main"><span class="pick-name">${esc(b.nickname || ja('pokemon', b.name))}</span>
          <span class="hint">${esc([b.item && ja('items', b.item), (b.notes || '').split('\n')[0]].filter(Boolean).join(' ・ '))}</span></span>
        </button></li>`).join('')}
    </ul>`;
  body.querySelector('#bp-q').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    body.querySelectorAll('.pick-row').forEach(r => { r.parentElement.hidden = q && !r.dataset.q.includes(q); });
  });
  body.querySelectorAll('.pick-row').forEach(r => r.addEventListener('click', () => {
    const b = boxAll.find(x => x.id === parseInt(r.dataset.id));
    if (b.uid && currentTeam.members.some(m => m.uid === b.uid)) { showToast('同じ個体が既に編成にいます'); return; }
    const copy = JSON.parse(JSON.stringify(b));
    delete copy.id; delete copy.savedCalcs; delete copy.notes; // 個体メモはBOX側が正
    currentTeam.members.push(copy);
    close();
    changed();
    showToast(`${ja('pokemon', b.name)} を追加`);
  }));
}

async function openMemberEditor(idx) {
  const isNew = idx === -1;
  const member = isNew ? makePokemonState() : JSON.parse(JSON.stringify(currentTeam.members[idx]));
  // 個体メモはBOX登録済みならBOX側が正
  const boxEntry = member.uid ? (await DB.getAll('box')).find(b => b.uid === member.uid) : null;
  if (boxEntry) member.notes = boxEntry.notes || '';
  if (!member.natureMods) member.natureMods = { plus: '', minus: '' };
  if (!member.moves) member.moves = ['', '', '', ''];
  const { modal, inner } = openEditorModal('team-editor-modal', page());
  buildMiniEditor(inner, member, 'te', {
    title: isNew ? 'メンバーを追加' : '型を編集',
    onSave: async m => {
      delete m._moveEntries;
      if (isNew) { m.uid = null; currentTeam.members.push(m); }
      else {
        const prev = currentTeam.members[idx];
        m.roleNote = prev.roleNote || '';
        m.roleTargets = prev.roleTargets || [];
        // 構成が変わったら別個体: 紐付けを外し、BOX登録時に再検索/新規登録する (メモは新個体へ引き継ぐ)
        if (buildKey(m) !== buildKey(prev)) m.uid = null;
        else {
          m.uid = prev.uid;
          if (boxEntry) { boxEntry.notes = m.notes; await DB.put('box', boxEntry); delete m.notes; }
        }
        currentTeam.members[idx] = m;
      }
      modal.remove();
      changed();
    },
    onCancel: () => modal.remove(),
  });
}

// ----- 役割 -----
function renderRolesTab(body, threats, cov) {
  if (!currentTeam.members.length) {
    body.innerHTML = '<p class="empty">先にメンバーを追加してください</p>';
    return;
  }
  const open = threats.filter(t => !cov.covered.has(t.key));
  const shown = roleFilter === 'open' ? open : threats;
  body.innerHTML = `
    <section class="panel">
      <div class="meter" role="img" aria-label="仮想敵${threats.length}体のうち${cov.covered.size}体に役割対象あり">
        <div class="meter-bar"><span style="width:${threats.length ? cov.covered.size / threats.length * 100 : 0}%"></span></div>
        <div class="meter-text"><strong>${cov.covered.size}</strong> / ${threats.length}体に役割対象あり</div>
      </div>
      <p class="hint">仮想敵をタップして、見るメンバーを選びます。仮想敵の追加・非表示は「仮想敵」タブで。</p>
    </section>
    ${renderTypeChart(currentTeam)}
    <div class="seg seg-sm" role="tablist" aria-label="絞り込み">
      <button type="button" role="tab" data-f="all" aria-selected="${roleFilter === 'all'}">すべて ${threats.length}</button>
      <button type="button" role="tab" data-f="open" aria-selected="${roleFilter === 'open'}">未対策 ${open.length}</button>
    </div>
    <div id="role-board">${shown.length ? renderRoleBoard(shown, currentTeam) : '<p class="empty">未対策の仮想敵はいません</p>'}</div>`;
  body.querySelectorAll('.seg-sm button').forEach(b => b.addEventListener('click', () => { roleFilter = b.dataset.f; renderTeamDetail(); }));
  wireRoleBoard(body.querySelector('#role-board'), shown, currentTeam, { onChange: changed });
}

// ----- メモ -----
function renderMemoTab(body) {
  body.innerHTML = `
    <section class="panel">
      <label class="panel-title" for="team-notes">コンセプト・選出メモ</label>
      <textarea id="team-notes" rows="6" placeholder="編成の狙い、基本選出、苦手な相手と立ち回り…">${esc(currentTeam.notes || '')}</textarea>
    </section>
    <section class="panel">
      <div class="panel-row"><h2 class="panel-title">構築テキスト</h2><button type="button" class="btn btn-sm btn-outline" id="team-copy" ${currentTeam.members.length ? '' : 'disabled'}>コピー</button></div>
      <pre class="sd-text">${currentTeam.members.length ? esc(teamToShowdownText(currentTeam)) : '（メンバーを追加してください）'}</pre>
    </section>`;
  body.querySelector('#team-notes').addEventListener('input', e => { currentTeam.notes = e.target.value; persistCurrentTeam(); });
  body.querySelector('#team-copy').addEventListener('click', () => {
    const text = teamToShowdownText(currentTeam);
    navigator.clipboard.writeText(text).then(() => showToast('コピーしました')).catch(() => showToast('コピーできませんでした', 'error'));
  });
}
