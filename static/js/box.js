// BOX: 育成済みの個体の保管庫 (編成に入れた個体は自動でここに登録される)
import {
  DATA, ja, esc, spriteImg, typeBadge, showdownHTML,
} from './data.js';
import { makePokemonState, generateUid } from './state.js';
import { teamsUsingUid } from './box-sync.js';
import { DB } from './db.js';
import { DMG } from './damage.js';
import { showToast, buildMiniEditor, openEditorModal, showPokemonDetailModal } from './ui.js';
import { addToCurrentTeam, ensureCurrentTeam } from './team-store.js';

async function toTeam(b) {
  await ensureCurrentTeam();
  const copy = JSON.parse(JSON.stringify(b));
  delete copy.id; delete copy.savedCalcs; delete copy.notes; // 個体メモはBOX側が正
  const err = addToCurrentTeam(copy);
  showToast(err || `${ja('pokemon', b.name)} を編成に追加`);
}

// 表示モード: 'list' | 'grid' (実際のゲームのボックス風 6列×5行)
const BOX_VIEW_KEY = 'pokechamp_box_view';

export async function renderBoxPage() {
  const boxAll = await DB.getAll('box');
  let view = 'list';
  try { view = localStorage.getItem(BOX_VIEW_KEY) || 'list'; } catch (_) {}
  const page = document.getElementById('page-box');
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">BOX</h1>
        <p class="page-sub">${boxAll.length}匹 ・ 編成に入れた個体は自動で登録されます</p>
      </div>
      <button type="button" class="btn btn-sm btn-outline" id="box-view-toggle">${view === 'grid' ? 'リスト表示' : 'ボックス表示'}</button>
      <button type="button" class="btn btn-sm" id="box-add-new">+ 追加</button>
    </header>
    <div id="box-list">
      ${boxAll.length === 0 ? '<div class="empty-hero"><p>BOXは空です</p><p class="hint">「+ 追加」で個体を登録するか、編成に入れたポケモンが自動で入ります</p></div>' : ''}
      ${view === 'grid' ? renderBoxGrid(boxAll) : `<div class="box-list">${boxAll.map(b => renderBoxSlot(b)).join('')}</div>`}
    </div>
    <details class="panel data-tools">
      <summary>バックアップ・共有</summary>
      <div class="tool-actions">
        <button type="button" class="btn btn-sm btn-outline" id="box-export">書き出す</button>
        <button type="button" class="btn btn-sm btn-outline" id="box-import">読み込む</button>
        <input type="file" id="box-import-file" accept=".json" class="hidden">
      </div>
      <p class="hint">みんなの共有データ</p>
      <div class="tool-actions">
        <button type="button" class="btn btn-sm btn-outline" id="box-publish">サーバーへ公開</button>
        <button type="button" class="btn btn-sm btn-outline" id="box-fetch">サーバーから取得</button>
      </div>
    </details>
  `;

  document.getElementById('box-view-toggle').addEventListener('click', () => {
    try { localStorage.setItem(BOX_VIEW_KEY, view === 'grid' ? 'list' : 'grid'); } catch (_) {}
    renderBoxPage();
  });
  document.getElementById('box-add-new').addEventListener('click', () => openBoxEditor());
  document.getElementById('box-export').addEventListener('click', exportData);
  document.getElementById('box-import').addEventListener('click', () => document.getElementById('box-import-file').click());
  document.getElementById('box-import-file').addEventListener('change', importData);
  document.getElementById('box-publish').addEventListener('click', openPublishModal);
  document.getElementById('box-fetch').addEventListener('click', openServerBrowseModal);

  if (view === 'grid') {
    page.querySelectorAll('.box-grid-cell').forEach(cell => {
      cell.addEventListener('click', () => {
        const b = boxAll.find(x => x.id === parseInt(cell.dataset.id));
        if (!b) return;
        showPokemonDetailModal(b, null, [
          { label: '✏ 編集', handler: (p, close) => { close(); openBoxEditor(b); } },
          { label: '＋ 編成に入れる', handler: (p, close) => { close(); toTeam(b); } },
        ]);
      });
    });
    return; // グリッド表示ではリスト用の配線は不要
  }

  page.querySelectorAll('.box-entry').forEach(entry => {
    const id = parseInt(entry.dataset.id);
    // メガ前後の実数値切替タブ
    entry.querySelectorAll('.box-forme-tab').forEach(tab => {
      tab.addEventListener('click', e => {
        e.stopPropagation();
        const b = boxAll.find(x => x.id === id);
        if (!b) return;
        const st = DMG.getStats({ ...b, name: tab.dataset.forme }) || {};
        const L = [['hp','H'],['at','A'],['df','B'],['sa','C'],['sd','D'],['sp','S']];
        const line = entry.querySelector('.box-forme-stats');
        if (line) line.innerHTML = L.map(([k, l]) => `<span class="u-nowrap"><span class="u-muted">${l}</span>${st[k] ?? '-'}</span>`).join(' ');
        entry.querySelectorAll('.box-forme-tab').forEach(t => { t.style.background = 'var(--bg)'; t.style.color = 'var(--fg2)'; });
        tab.style.background = 'var(--accent2)';
        tab.style.color = '#fff';
      });
    });
    entry.querySelector('.box-edit')?.addEventListener('click', async e => {
      e.stopPropagation();
      // 描画後に入力したメモ等が反映済みの最新データで編集する(古いboxAllだと保存時にメモが巻き戻る)
      const b = await DB.get('box', id) || boxAll.find(x => x.id === id);
      if (b) openBoxEditor(b);
    });
    entry.querySelector('.box-del')?.addEventListener('click', async e => {
      e.stopPropagation();
      const target = await DB.get('box', id);
      const used = await teamsUsingUid(target?.uid);
      if (used.length) { showToast(`編成「${used[0]}」${used.length > 1 ? `ほか${used.length - 1}件` : ''}で使用中のため削除できません`, 'error'); return; }
      await DB.del('box', id);
      renderBoxPage();
    });
    entry.querySelector('.box-to-team')?.addEventListener('click', e => {
      e.stopPropagation();
      const b = boxAll.find(x => x.id === id);
      if (b) toTeam(b);
    });
    const notesEl = entry.querySelector('.box-notes');
    if (notesEl) {
      let saveTimer;
      notesEl.addEventListener('input', () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(async () => {
          const b = await DB.get('box', id);
          if (b) { b.notes = notesEl.value; await DB.put('box', b); }
        }, 500);
      });
    }
  });
}

// ===== グリッド表示 (実ゲームのボックス風: 1ボックス=6列×5行=30匹) =====
function renderBoxGrid(boxAll) {
  if (boxAll.length === 0) return '';
  const chunks = [];
  for (let i = 0; i < boxAll.length; i += 30) chunks.push(boxAll.slice(i, i + 30));
  return chunks.map((chunk, ci) => `
    <div class="card" style="padding:6px">
      <div style="font-size:.75rem;font-weight:700;color:var(--fg2);margin-bottom:4px">ボックス ${ci + 1}</div>
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:3px">
        ${chunk.map(b => `
          <div class="box-grid-cell" data-id="${b.id}" style="text-align:center;background:var(--bg);border:1px solid var(--bg3);border-radius:6px;padding:3px 1px;cursor:pointer">
            ${spriteImg(b.name, 40)}
            <div style="font-size:.72rem;color:var(--fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(b.nickname || ja('pokemon', b.name))}</div>
          </div>`).join('')}
        ${Array.from({ length: 30 - chunk.length }, () => '<div style="background:var(--bg);border:1px dashed var(--bg3);border-radius:6px;min-height:52px;opacity:.4"></div>').join('')}
      </div>
    </div>`).join('');
}

// 実数値行: メガ前後をタブで切替できる
function renderStatLine(b) {
  const data = DATA.pokemon[b.name];
  if (!data) return '';
  const formes = (data.formes || []).length > 1 ? data.formes : [b.name];
  const statsFor = name => DMG.getStats({ ...b, name }) || {};
  const STAT_LABELS = [['hp','H'],['at','A'],['df','B'],['sa','C'],['sd','D'],['sp','S']];
  const row = name => {
    const st = statsFor(name);
    return STAT_LABELS.map(([k, l]) => `<span class="u-nowrap"><span class="u-muted">${l}</span>${st[k] ?? '-'}</span>`).join(' ');
  };
  if (formes.length === 1) {
    return `<div class="box-statline" style="font-size:.7rem;font-family:monospace;margin-top:2px">${row(b.name)}</div>`;
  }
  return `
    <div class="box-statline" style="margin-top:2px" data-id="${b.id}">
      <div style="display:flex;gap:2px;margin-bottom:1px">
        ${formes.map((f, i) => `<button class="box-forme-tab" data-forme="${esc(f)}" style="font-size:.72rem;padding:1px 6px;border-radius:3px;border:1px solid var(--bg3);background:${i === 0 ? 'var(--accent2)' : 'var(--bg)'};color:${i === 0 ? '#fff' : 'var(--fg2)'}">${esc(ja('pokemon', f))}</button>`).join('')}
      </div>
      <div class="box-forme-stats" style="font-size:.7rem;font-family:monospace">${row(formes[0])}</div>
    </div>`;
}

function renderBoxSlot(b) {
  const p = DATA.pokemon[b.name];
  const types = p ? p.types.map(t => typeBadge(t)).join('') : '';
  const firstLine = (b.notes || '').split('\n')[0];
  return `
    <article class="box-entry" data-id="${b.id}">
      <div class="member-head">
        ${spriteImg(b.name, 48)}
        <div class="member-id">
          <div class="member-name">${esc(b.nickname || ja('pokemon', b.name))}</div>
          <div>${types}${b.item ? ` <span class="member-item">${esc(ja('items', b.item))}</span>` : ''}</div>
        </div>
        <button type="button" class="btn btn-sm btn-outline box-to-team">編成へ</button>
        <button type="button" class="btn btn-sm btn-outline box-edit">編集</button>
      </div>
      <details class="member-build">
        <summary>${firstLine ? esc(firstLine) : '型・メモ'}</summary>
        ${showdownHTML(b)}
        ${renderStatLine(b)}
        <label class="member-label" for="box-notes-${b.id}">個体の説明</label>
        <textarea id="box-notes-${b.id}" class="box-notes" data-id="${b.id}" rows="3" placeholder="例: HB特化。A特化ガブリアスの地震を確定耐え">${esc(b.notes || '')}</textarea>
        <div class="row-end"><button type="button" class="btn btn-sm btn-danger box-del">削除</button></div>
      </details>
    </article>`;
}

// ===== BOX EDITOR MODAL (共通エディタ buildMiniEditor を使用) =====
function openBoxEditor(existingEntry) {
  const page = document.getElementById('page-box');
  const isEdit = !!existingEntry;
  const state = isEdit ? JSON.parse(JSON.stringify(existingEntry)) : makePokemonState();
  const { modal, inner } = openEditorModal('box-editor-modal', page);

  buildMiniEditor(inner, state, 'bed', {
    title: isEdit ? 'ポケモン編集' : 'BOXに追加',
    saveLabel: isEdit ? '保存' : 'BOXに追加',
    onSave: async (s) => {
      delete s._moveEntries;
      if (isEdit) {
        // 既存エントリ更新 (cloneにsavedCalcs/notes/idが含まれるのでput=更新)
        await DB.put('box', { ...s });
        showToast(`${ja('pokemon', s.name)} を更新`);
      } else {
        const entry = JSON.parse(JSON.stringify(s));
        delete entry.id;
        if (!entry.uid) entry.uid = generateUid();
        entry.savedCalcs = [];
        entry.notes = s.notes || '';
        await DB.add('box', entry);
        showToast(`${ja('pokemon', s.name)} をBOXに追加`);
      }
      modal.remove();
      renderBoxPage();
    },
    onCancel: () => modal.remove(),
  });
}

// ===== JSON IMPORT / EXPORT =====
async function exportData() {
  const data = await DB.exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pokechamp_backup_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('エクスポート完了');
}

async function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const stats = await DB.importAll(data);
    showToast(`インポート完了: ${stats.added}件追加${stats.skipped ? `, ${stats.skipped}件スキップ(重複)` : ''}`);
    renderBoxPage();
  } catch (err) {
    showToast('インポート失敗: ' + err.message);
  }
  e.target.value = '';
}

// ===== コミュニティ共有 (pixel5 backend / url-board の固定URLで解決) =====
// url-board が project-urls/urls.json を見て、現在の動的エンドポイント(Cloudflare Tunnel)へ誘導する。
// クライアントは固定の resolve URL だけ知っていればよい。
const RESOLVE_URL = 'https://url-board.vercel.app/api/resolve/pokechamp';
let _shareBase = null;
async function shareBase() {
  if (_shareBase) return _shareBase;
  const res = await fetch(RESOLVE_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error('サーバーURL解決に失敗 (' + res.status + ')');
  const j = await res.json();
  if (!j.url) throw new Error('サーバーが起動していません');
  _shareBase = j.url.replace(/\/+$/, '');
  return _shareBase;
}

// 投稿: タイトル/説明を入力 → exportAll() を {backend}/shares へ POST
function openPublishModal() {
  const page = document.getElementById('page-box');
  const { modal, inner } = openEditorModal('box-publish-modal', page);
  inner.innerHTML = `
    <div class="card" style="margin-top:20px">
      <h3 style="margin:0 0 8px">📤 サーバーへ公開</h3>
      <p style="font-size:.7rem;color:var(--fg2);margin:0 0 10px">
        現在のBOX・編成・仮想敵をまとめて公開します。公開先は誰でも閲覧・取得できます。
      </p>
      <label style="display:block;font-size:.7rem;color:var(--fg2);margin-bottom:2px">タイトル（必須・80字まで）</label>
      <input id="pub-title" maxlength="80" placeholder="例: 〇〇杯 上位構築まとめ"
        style="width:100%;background:var(--bg);color:var(--fg);border:1px solid var(--bg3);border-radius:4px;padding:8px;font-size:.9rem;margin-bottom:8px">
      <label style="display:block;font-size:.7rem;color:var(--fg2);margin-bottom:2px">説明（任意）</label>
      <textarea id="pub-desc" maxlength="500" rows="3" placeholder="構築の狙いや出典など"
        style="width:100%;background:var(--bg);color:var(--fg);border:1px solid var(--bg3);border-radius:4px;padding:8px;font-size:.85rem;resize:vertical;margin-bottom:10px"></textarea>
      <div id="pub-summary" style="font-size:.7rem;color:var(--fg2);margin-bottom:10px"></div>
      <div style="display:flex;gap:6px;justify-content:flex-end">
        <button class="btn btn-sm btn-outline" id="pub-cancel">キャンセル</button>
        <button class="btn btn-sm" id="pub-go" style="background:var(--accent)">公開する</button>
      </div>
    </div>`;

  DB.exportAll().then(d => {
    const total = ['box','teams','threats','records'].reduce((n,s)=>n+((d[s]||[]).length),0);
    const el = inner.querySelector('#pub-summary');
    el.textContent = `公開内容: BOX ${d.box?.length||0} / 編成 ${d.teams?.length||0} / 脅威 ${d.threats?.length||0} / 記録 ${d.records?.length||0}（計${total}件）`;
  });

  inner.querySelector('#pub-cancel').addEventListener('click', () => modal.remove());
  inner.querySelector('#pub-go').addEventListener('click', async () => {
    const title = inner.querySelector('#pub-title').value.trim();
    const description = inner.querySelector('#pub-desc').value.trim();
    if (!title) { showToast('タイトルを入力してください'); return; }
    const data = await DB.exportAll();
    const total = ['box','teams','threats','records'].reduce((n,s)=>n+((data[s]||[]).length),0);
    if (total === 0) { showToast('公開できるデータがありません'); return; }
    const btn = inner.querySelector('#pub-go');
    btn.disabled = true; btn.textContent = '公開中...';
    try {
      const base = await shareBase();
      const res = await fetch(`${base}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, data }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        showToast('公開しました 🎉');
        modal.remove();
      } else {
        showToast('公開失敗: ' + (j.error || res.status));
        btn.disabled = false; btn.textContent = '公開する';
      }
    } catch (err) {
      _shareBase = null; // トンネルURLが変わった場合に備え次回は再解決
      showToast('公開失敗: ' + err.message);
      btn.disabled = false; btn.textContent = '公開する';
    }
  });
}

// 取得: {backend}/shares 一覧を取得して選択 → {backend}/shares/<id> を importAll()
async function openServerBrowseModal() {
  const page = document.getElementById('page-box');
  const { modal, inner } = openEditorModal('box-browse-modal', page);
  inner.innerHTML = `
    <div class="card" style="margin-top:20px">
      <div class="row" style="align-items:center;margin-bottom:8px">
        <h3 style="flex:1;margin:0">📥 サーバーから取得</h3>
        <button class="btn btn-sm btn-outline" id="brw-close">閉じる</button>
      </div>
      <div id="brw-list"><p class="empty-state">読み込み中...</p></div>
    </div>`;
  inner.querySelector('#brw-close').addEventListener('click', () => modal.remove());
  const list = inner.querySelector('#brw-list');

  let items;
  try {
    const base = await shareBase();
    const res = await fetch(`${base}/shares`, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    items = await res.json();
  } catch (err) {
    _shareBase = null;
    list.innerHTML = `<p style="text-align:center;color:var(--danger,#e5484d)">取得失敗: ${esc(err.message)}</p>`;
    return;
  }

  if (!Array.isArray(items) || items.length === 0) {
    list.innerHTML = '<p class="empty-state">まだ公開データがありません</p>';
    return;
  }

  list.innerHTML = items.map((it, i) => {
    const date = (it.created_at || '').slice(0, 10);
    const c = it.counts || {};
    const summary = `BOX ${c.box||0} / 編成 ${c.teams||0} / 脅威 ${c.threats||0} / 記録 ${c.records||0}`;
    return `
      <div class="card" data-i="${i}" style="padding:8px;margin-bottom:6px">
        <div style="font-weight:700;font-size:.9rem">${esc(it.title || '(無題)')}</div>
        <div style="font-size:.72rem;color:var(--fg2);margin:2px 0">${esc(date)}　${esc(summary)}</div>
        ${it.description ? `<div style="font-size:.7rem;color:var(--fg2);white-space:pre-wrap;margin-bottom:4px">${esc(it.description)}</div>` : ''}
        <div style="display:flex;justify-content:flex-end">
          <button class="btn btn-sm brw-import" data-i="${i}" style="font-size:.7rem">取り込む</button>
        </div>
      </div>`;
  }).join('');

  list.querySelectorAll('.brw-import').forEach(btn => {
    btn.addEventListener('click', async () => {
      const it = items[parseInt(btn.dataset.i)];
      btn.disabled = true; btn.textContent = '取込中...';
      try {
        const base = await shareBase();
        const res = await fetch(`${base}/shares/${it.id}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        const stats = await DB.importAll(j.data || {});
        showToast(`取り込み完了: ${stats.added}件追加${stats.skipped ? `, ${stats.skipped}件スキップ(重複)` : ''}`);
        renderBoxPage();
      } catch (err) {
        showToast('取り込み失敗: ' + err.message);
        btn.disabled = false; btn.textContent = '取り込む';
      }
    });
  });
}
