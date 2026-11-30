// 仮想敵データ: data/meta_top.json (使用率上位) + DBの threats (自分で追加した仮想敵 / 非表示指定)
import { DATA, ja, esc, spriteImg } from './data.js';
import { DB } from './db.js';

// 仮想敵のキー: 収録済みの種族は英名、未収録(新レギュレーション追加分など)は日本語名
let META = null;
const INFO = new Map(); // key → { ja, icon }

export async function loadMeta() {
  if (META) return META;
  try { META = await (await fetch('data/meta_top.json')).json(); } catch (_) { META = { pokemon: [] }; }
  for (const e of META.pokemon) INFO.set(e.name || e.ja, { ja: e.name ? ja('pokemon', e.name) : e.ja, icon: e.icon, types: e.types || [] });
  return META;
}

export function threatName(key) { return DATA.pokemon[key] ? ja('pokemon', key) : (INFO.get(key)?.ja || key); }
export function threatTypes(key) { return DATA.pokemon[key]?.types || INFO.get(key)?.types || []; }
export function threatIcon(key, size = 40) {
  if (DATA.pokemon[key]) return spriteImg(key, size);
  const icon = INFO.get(key)?.icon;
  return icon
    ? `<img src="${esc(icon)}" alt="${esc(threatName(key))}" width="${size}" height="${size}" loading="lazy" style="image-rendering:pixelated" onerror="this.style.visibility='hidden'">`
    : `<span class="icon-fallback" style="width:${size}px;height:${size}px" aria-hidden="true">?</span>`;
}

// 表示用の仮想敵リスト。DBの threats には自分で追加した仮想敵 {name} と非表示指定 {hide: key} が入る
export async function loadThreats() {
  const meta = await loadMeta();
  const rows = await DB.getAll('threats');
  const hidden = new Set(rows.filter(r => r.hide).map(r => r.hide));
  const list = [];
  const seen = new Set();
  for (const e of meta.pokemon) {
    const key = e.name || e.ja;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ key, rank: e.rank, custom: false, hidden: hidden.has(key) });
  }
  for (const r of rows) {
    if (r.hide || !r.name || seen.has(r.name)) continue;
    seen.add(r.name);
    list.push({ key: r.name, rank: null, custom: true, id: r.id, hidden: false });
  }
  return { meta, list, hiddenRows: rows.filter(r => r.hide) };
}
