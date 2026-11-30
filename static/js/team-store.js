// 編成の永続化 (編成ページ・仮想敵ページ・BOX・図鑑から共通で使う)
// 編成内容は変更のたびに自動保存し、BOXへの個体登録は編成画面を離れる時にまとめて行う
// (途中の試行錯誤の構成がすべてBOXに溜まらないように)
import { DB } from './db.js';
import { currentTeam, setCurrentTeam, markDirty } from './state.js';
import { syncMembersToBox } from './box-sync.js';

const LAST_KEY = 'pokechamp_last_team';

export function teamRecord(t) {
  const rec = { name: t.name || '新しい編成', kind: t.kind || 'mine', members: t.members, notes: t.notes || '', updatedAt: Date.now() };
  if (t.id) rec.id = t.id;
  return rec;
}

let timer = null;
export function persistCurrentTeam({ now = false } = {}) {
  clearTimeout(timer);
  const run = async () => {
    // 何も入っていない新規編成は保存しない (空の編成が一覧に増えないように)
    if (!currentTeam.id && !currentTeam.members.length) return;
    const id = await DB.put('teams', teamRecord(currentTeam));
    if (!currentTeam.id) currentTeam.id = id;
    rememberTeam(currentTeam.id);
  };
  if (now) return run();
  timer = setTimeout(run, 400);
}

export async function syncCurrentTeamToBox() {
  if (!currentTeam.members.length) return 0;
  const { added } = await syncMembersToBox(currentTeam.members);
  await persistCurrentTeam({ now: true });
  if (added) markDirty('box');
  return added;
}

export function rememberTeam(id) { try { localStorage.setItem(LAST_KEY, String(id)); } catch (_) {} }
function lastTeamId() { try { return parseInt(localStorage.getItem(LAST_KEY)) || null; } catch (_) { return null; } }

export async function openTeam(id) {
  const t = await DB.get('teams', id);
  if (!t) return false;
  setCurrentTeam({ id: t.id, name: t.name, kind: t.kind || 'mine', members: t.members || [], notes: t.notes || '' });
  rememberTeam(t.id);
  return true;
}

// 起動直後など currentTeam が空の時に、前回開いていた編成を読み込む
export async function ensureCurrentTeam() {
  if (currentTeam.id || currentTeam.members.length) return;
  const id = lastTeamId();
  if (id && await openTeam(id)) return;
  const teams = (await DB.getAll('teams')).filter(t => t.kind !== 'opponent');
  if (teams.length) await openTeam(teams[teams.length - 1].id);
}

export function addToCurrentTeam(member) {
  if (currentTeam.members.length >= 6) return '編成は6匹までです';
  if (member.uid && currentTeam.members.some(m => m.uid === member.uid)) return '同じ個体が既に編成にいます';
  currentTeam.members.push(member);
  markDirty('team');
  persistCurrentTeam();
  return null;
}
