// 図鑑ページ: static/dex/ の自己完結図鑑をiframeで表示し、「＋BOX/＋編成/＋仮想敵」を受け取る
import { ja } from './data.js';
import { DB } from './db.js';
import { makePokemonState, generateUid, markDirty } from './state.js';
import { showToast } from './ui.js';
import { addToCurrentTeam, ensureCurrentTeam } from './team-store.js';

export function initDexPage() {
  const page = document.getElementById('page-dex');
  page.innerHTML = '<iframe class="dex-frame" title="ポケモン図鑑" src="dex/index.html"></iframe>';
  window.addEventListener('message', onDexMessage);
}

// 種族名(name_en)だけ受け取り、技/持ち物/特性は空のまま本体側で埋める
async function onDexMessage(e) {
  if (e.origin !== location.origin) return;
  const d = e.data;
  if (!d || d.type !== 'dex-add' || !d.name) return;
  const name = d.name;
  if (d.dest === 'box') {
    const entry = makePokemonState();
    entry.name = name; entry.uid = generateUid(); entry.savedCalcs = []; entry.notes = '';
    await DB.add('box', entry);
    markDirty('box');
    showToast(`${ja('pokemon', name)} をBOXに追加`);
  } else if (d.dest === 'team') {
    await ensureCurrentTeam();
    const m = makePokemonState(); m.name = name;
    const err = addToCurrentTeam(m);
    showToast(err || `${ja('pokemon', name)} を編成に追加`);
  } else if (d.dest === 'threat') {
    const rows = await DB.getAll('threats');
    const hidden = rows.find(r => r.hide === name);
    if (hidden) await DB.del('threats', hidden.id);
    else if (rows.some(r => r.name === name)) { showToast('既に仮想敵表にいます'); return; }
    else await DB.add('threats', { name, uid: generateUid() });
    markDirty('threats');
    showToast(`${ja('pokemon', name)} を仮想敵に追加`);
  }
}
