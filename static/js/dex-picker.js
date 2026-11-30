// 図鑑ピッカー: 全種族からスプライト一覧で選ぶモーダル (編成への追加 / 役割対象の割り当てで共用)
import { DATA, ja, esc, spriteImg, typeBadge } from './data.js';
import { TYPE_JA } from './poke-data.js';
import { openEditorModal } from './ui.js';

// 戦闘中フォルムは選出できる姿ではないので編成モードでは出さない
const BATTLE_FORMS = new Set(['Aegislash-Blade', 'Aegislash-Shield', 'Morpeko-Hangry', 'Palafin-Hero', 'Maushold-Four']);

// ひらがな→カタカナ (「がぶ」で「ガブリアス」を引けるように)
const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));

/**
 * @param {HTMLElement} parentEl
 * @param {object} opt
 *   title, mode: 'add' | 'select'
 *   add:    onPick(name) → falseを返すと追加失敗扱い。remaining() で残り枠, onClose()
 *   select: selected: string[] 初期選択, onDone(names)
 *   groups: [{label, names}] 先頭に優先表示する候補 (仮想敵など)
 */
export function openDexPicker(parentEl, opt) {
  const { modal, inner } = openEditorModal('dex-picker-modal', parentEl);
  inner.style.maxWidth = '560px';
  const isSelect = opt.mode === 'select';
  const selected = new Set(opt.selected || []);
  const all = Object.keys(DATA.pokemon)
    .filter(n => isSelect || (!n.startsWith('Mega ') && !BATTLE_FORMS.has(n))); // データ順=図鑑順
  const groups = (opt.groups || []).map(g => ({ ...g, names: [...new Set(g.names)].filter(n => DATA.pokemon[n]) })).filter(g => g.names.length);

  const tile = n => `
    <button type="button" class="dp-tile${selected.has(n) ? ' dp-on' : ''}" data-name="${esc(n)}"
      data-q="${esc((n + ' ' + toKata(ja('pokemon', n))).toLowerCase())}" data-types="${esc(DATA.pokemon[n].types.join(' '))}"
      aria-pressed="${selected.has(n)}">
      ${spriteImg(n, 40).replace('<img ', '<img loading="lazy" ')}
      <span class="dp-name">${esc(ja('pokemon', n))}</span>
    </button>`;
  const section = (label, names) => `
    <div class="dp-section"><div class="u-hint dp-label">${esc(label)}</div>
      <div class="dp-grid">${names.map(tile).join('')}</div></div>`;

  inner.innerHTML = `<div class="card dp-card">
    <div class="row" style="align-items:center;gap:6px">
      <h3 style="flex:1;margin:0">${esc(opt.title || '図鑑から選ぶ')}</h3>
      <span class="u-hint" id="dp-status"></span>
      <button type="button" class="btn btn-sm" id="dp-close">${isSelect ? '決定' : '閉じる'}</button>
    </div>
    <div class="row" style="gap:6px;margin:8px 0">
      <input type="search" id="dp-q" class="u-flex1" placeholder="名前で検索（ひらがな可）" autocomplete="off" aria-label="ポケモン名で検索">
      <select id="dp-type" aria-label="タイプで絞り込み">
        <option value="">全タイプ</option>
        ${Object.keys(TYPE_JA).filter(t => t !== 'Stellar').map(t => `<option value="${t}">${TYPE_JA[t]}</option>`).join('')}
      </select>
    </div>
    <div id="dp-body">
      ${groups.map(g => section(g.label, g.names)).join('')}
      ${section(groups.length ? 'すべて' : `全${all.length}種`, all)}
    </div>
  </div>`;

  const status = inner.querySelector('#dp-status');
  const updateStatus = () => {
    status.textContent = isSelect ? `${selected.size}匹選択中` : `残り${opt.remaining()}枠`;
  };
  updateStatus();

  const filter = () => {
    const q = toKata(inner.querySelector('#dp-q').value.trim().toLowerCase());
    const type = inner.querySelector('#dp-type').value;
    inner.querySelectorAll('.dp-tile').forEach(el => {
      el.hidden = (q && !el.dataset.q.includes(q)) || (type && !el.dataset.types.split(' ').includes(type));
    });
    inner.querySelectorAll('.dp-section').forEach(s => { s.hidden = !s.querySelector('.dp-tile:not([hidden])'); });
  };
  inner.querySelector('#dp-q').addEventListener('input', filter);
  inner.querySelector('#dp-type').addEventListener('change', filter);

  const close = () => { modal.remove(); if (isSelect) opt.onDone([...selected]); else opt.onClose?.(); };
  inner.querySelector('#dp-close').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  inner.querySelector('#dp-body').addEventListener('click', e => {
    const el = e.target.closest('.dp-tile');
    if (!el) return;
    const name = el.dataset.name;
    if (isSelect) {
      if (selected.has(name)) selected.delete(name); else selected.add(name);
      const on = selected.has(name);
      inner.querySelectorAll(`.dp-tile[data-name="${CSS.escape(name)}"]`).forEach(t => {
        t.classList.toggle('dp-on', on); t.setAttribute('aria-pressed', on);
      });
    } else {
      if (opt.onPick(name) === false) return;
      el.classList.add('dp-on');
      setTimeout(() => el.classList.remove('dp-on'), 400);
      if (opt.remaining() <= 0) { close(); return; }
    }
    updateStatus();
  });
  inner.querySelector('#dp-q').focus();
}
