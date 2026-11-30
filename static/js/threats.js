// 仮想敵表: ポケモンバトルデータベースの使用率上位(CIで取得した data/meta_top.json) + 自分で追加した仮想敵
import { ja, esc } from './data.js';
import { DB } from './db.js';
import { currentTeam, generateUid } from './state.js';
import { showToast } from './ui.js';
import { openDexPicker } from './dex-picker.js';
import { ensureCurrentTeam, openTeam, persistCurrentTeam } from './team-store.js';
import { renderRoleBoard, wireRoleBoard, coverage } from './roles.js';
import { loadThreats, threatName } from './threat-data.js';

let filter = 'all';

export async function renderThreatsPage() {
  await ensureCurrentTeam();
  const { meta, list, hiddenRows } = await loadThreats();
  const visible = list.filter(t => !t.hidden);
  const teams = (await DB.getAll('teams')).filter(t => t.kind !== 'opponent').reverse();
  const cov = coverage(visible, currentTeam);
  const shown = visible.filter(t => filter === 'all' ? true : filter === 'open' ? !cov.covered.has(t.key) : t.custom);
  const page = document.getElementById('page-threats');

  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">仮想敵</h1>
        <p class="page-sub">${meta.season ? `シーズンM-${meta.season} ${esc(meta.rule || '')} 使用率上位${meta.pokemon.length}体` : '使用率データなし'}${meta.updated ? ` ・ ${esc(meta.updated)} 更新` : ''}</p>
      </div>
      <button type="button" class="btn btn-sm" id="th-add">+ 追加</button>
    </header>

    <section class="panel">
      <label class="field-label" for="th-team">対策状況を見る編成</label>
      ${teams.length ? `
        <select id="th-team">
          ${teams.map(t => `<option value="${t.id}" ${t.id === currentTeam.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
        </select>` : '<p class="hint">編成タブで編成を作ると、ここで仮想敵ごとに役割を割り当てられます。</p>'}
      ${currentTeam.id ? `
        <div class="meter" role="img" aria-label="仮想敵${visible.length}体のうち${cov.covered.size}体に役割対象あり">
          <div class="meter-bar"><span style="width:${visible.length ? cov.covered.size / visible.length * 100 : 0}%"></span></div>
          <div class="meter-text"><strong>${cov.covered.size}</strong> / ${visible.length}体に役割対象あり</div>
        </div>` : ''}
    </section>

    <div class="seg" role="tablist" aria-label="絞り込み">
      ${[['all', `すべて ${visible.length}`], ['open', `未対策 ${visible.length - cov.covered.size}`], ['custom', `追加分 ${visible.filter(t => t.custom).length}`]]
        .map(([k, l]) => `<button type="button" role="tab" data-f="${k}" aria-selected="${filter === k}">${l}</button>`).join('')}
    </div>

    <div id="th-board">${shown.length ? renderRoleBoard(shown, currentTeam.id ? currentTeam : null, { manage: true }) : '<p class="empty">該当する仮想敵はいません</p>'}</div>

    ${hiddenRows.length ? `<p class="hint center">非表示にした仮想敵 ${hiddenRows.length}体 <button type="button" class="link-btn" id="th-unhide">すべて戻す</button></p>` : ''}
    <p class="hint center">使用率データ: <a href="${esc(meta.source || 'https://champs.pokedb.tokyo/')}" target="_blank" rel="noopener">ポケモンバトルデータベース</a>（1日1回取得）</p>
  `;

  page.querySelector('#th-team')?.addEventListener('change', async e => {
    await persistCurrentTeam({ now: true });
    await openTeam(parseInt(e.target.value));
    renderThreatsPage();
  });
  page.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; renderThreatsPage(); }));
  page.querySelector('#th-add').addEventListener('click', () => {
    let added = 0;
    openDexPicker(page, {
      title: '仮想敵を追加',
      mode: 'add',
      remaining: () => Infinity,
      onPick: async name => {
        if (list.some(t => t.key === name && !t.hidden)) { showToast('既に仮想敵表にいます'); return false; }
        await DB.add('threats', { name, uid: generateUid() });
        list.push({ key: name, custom: true });
        added++;
        showToast(`${ja('pokemon', name)} を仮想敵に追加`);
      },
      onClose: () => { if (added) renderThreatsPage(); },
    });
  });
  page.querySelector('#th-unhide')?.addEventListener('click', async () => {
    for (const r of hiddenRows) await DB.del('threats', r.id);
    renderThreatsPage();
  });

  wireRoleBoard(page.querySelector('#th-board'), shown, currentTeam.id ? currentTeam : null, {
    onChange: () => { persistCurrentTeam(); renderThreatsPage(); },
    onRemove: async t => {
      if (t.custom) await DB.del('threats', t.id);
      else await DB.add('threats', { hide: t.key });
      showToast(`${threatName(t.key)} を${t.custom ? '削除' : '非表示に'}しました`);
      renderThreatsPage();
    },
  });
}
