// 役割: 仮想敵ごとに「誰が見るか」を割り当てる。メンバーの roleTargets に仮想敵キーを持つ
// 仮想敵ページと編成ページの「役割」タブで共用する
import { DATA, ja, esc, spriteImg, typeBadge } from './data.js';
import { TYPE_JA } from './poke-data.js';
import { threatName, threatIcon, threatTypes } from './threat-data.js';

const TYPES = Object.keys(TYPE_JA).filter(t => t !== 'Stellar');

function eff(atkType, defTypes) {
  return defTypes.reduce((m, d) => m * (DATA.types[atkType]?.[d] ?? 1), 1);
}

// メンバーの攻撃タイプ: 攻撃技が入っていればその技タイプ、なければ自分のタイプ(一致技を想定)
function attackTypes(member) {
  const fromMoves = (member.moves || []).map(mv => DATA.moves[mv]).filter(m => m && m.bp > 0).map(m => m.type);
  return fromMoves.length ? [...new Set(fromMoves)] : (DATA.pokemon[member.name]?.types || []);
}

// 相性の目安: 攻=こちらの最大倍率, 受=相手のタイプ一致技の最大倍率 (特性・テラス等は考慮しない)
export function matchup(member, threatKey) {
  const mine = DATA.pokemon[member.name]?.types;
  const theirs = threatTypes(threatKey);
  if (!mine || !theirs.length) return null;
  const off = Math.max(0, ...attackTypes(member).map(t => eff(t, theirs)));
  const def = Math.max(0, ...theirs.map(t => eff(t, mine)));
  let mark = '';
  if (off >= 2 && def < 1) mark = 'good';
  else if (off >= 2 || def < 1) mark = def >= 2 ? '' : 'ok';
  else if (def >= 2) mark = 'bad';
  return { off, def, mark };
}
const MARK_LABEL = { good: '有利', ok: 'やや有利', bad: '不利' };
const fmt = x => `×${x === 0.25 ? '¼' : x === 0.5 ? '½' : x}`;

export function coverage(threats, team) {
  const covered = new Set();
  if (team) for (const m of team.members) for (const k of m.roleTargets || []) covered.add(k);
  return { covered: new Set(threats.map(t => t.key).filter(k => covered.has(k))) };
}

function holders(team, key) {
  return team ? team.members.filter(m => (m.roleTargets || []).includes(key)) : [];
}

export function renderRoleBoard(threats, team) {
  return `<ul class="rb-list">${threats.map(t => {
    const hs = holders(team, t.key);
    const types = threatTypes(t.key);
    return `
      <li>
        <button type="button" class="rb-row" data-key="${esc(t.key)}">
          <span class="rb-rank">${t.rank ?? '追加'}</span>
          ${threatIcon(t.key, 40)}
          <span class="rb-main">
            <span class="rb-name">${esc(threatName(t.key))}</span>
            <span class="rb-types">${types.map(typeBadge).join('')}</span>
          </span>
          <span class="rb-holders">${team ? (hs.length ? hs.map(m => spriteImg(m.name, 32)).join('') : '<span class="pill pill-warn">未対策</span>') : ''}</span>
        </button>
      </li>`;
  }).join('')}</ul>`;
}

export function wireRoleBoard(container, threats, team, { onChange, onRemove } = {}) {
  container.querySelectorAll('.rb-row').forEach(row => row.addEventListener('click', () => {
    const t = threats.find(x => x.key === row.dataset.key);
    if (t) openAssignSheet(t, team, { onChange, onRemove });
  }));
}

export function openAssignSheet(threat, team, { onChange, onRemove } = {}) {
  const key = threat.key;
  const types = threatTypes(key);
  const { sheet, body, close } = openSheet(`${threatName(key)} の役割`);
  let changed = false;
  const draw = () => {
    body.innerHTML = `
      <div class="sheet-hero">
        ${threatIcon(key, 56)}
        <div>
          <div class="sheet-hero-name">${esc(threatName(key))}</div>
          <div>${types.map(typeBadge).join('') || '<span class="hint">タイプ情報なし</span>'}</div>
        </div>
      </div>
      ${team ? `
        <p class="hint">この仮想敵を見るメンバーを選んでください（複数可）</p>
        <ul class="assign-list">
          ${team.members.map((m, i) => {
            const on = (m.roleTargets || []).includes(key);
            const mu = matchup(m, key);
            return `
              <li><button type="button" class="assign-row${on ? ' on' : ''}" data-i="${i}" aria-pressed="${on}">
                ${spriteImg(m.name, 40)}
                <span class="assign-main">
                  <span class="assign-name">${esc(m.nickname || ja('pokemon', m.name))}</span>
                  ${mu ? `<span class="assign-mu">攻${fmt(mu.off)}・受${fmt(mu.def)}${mu.mark ? ` <span class="mu mu-${mu.mark}">${MARK_LABEL[mu.mark]}</span>` : ''}</span>` : ''}
                </span>
                <span class="check" aria-hidden="true">${on ? '✓' : ''}</span>
              </button></li>`;
          }).join('') || '<li class="hint">編成にメンバーがいません</li>'}
        </ul>
        <p class="hint">攻＝こちらの攻撃技の最大倍率／受＝相手のタイプ一致技の最大倍率（特性・持ち物は考慮しない目安）</p>`
      : '<p class="hint">仮想敵タブ上部で編成を選ぶと、役割を割り当てられます。</p>'}
      ${onRemove ? `<button type="button" class="btn btn-outline btn-block" id="sheet-remove">${threat.custom ? 'この仮想敵を削除' : 'この仮想敵を非表示にする'}</button>` : ''}`;
    body.querySelectorAll('.assign-row').forEach(b => b.addEventListener('click', () => {
      const m = team.members[parseInt(b.dataset.i)];
      const set = new Set(m.roleTargets || []);
      if (set.has(key)) set.delete(key); else set.add(key);
      m.roleTargets = [...set];
      changed = true;
      draw();
    }));
    body.querySelector('#sheet-remove')?.addEventListener('click', () => { close(); onRemove(threat); });
  };
  draw();
  sheet.addEventListener('sheetclose', () => { if (changed) onChange?.(); });
}

// メンバー側から役割対象を選ぶシート。相性の良い仮想敵を上に並べる
const MARK_ORDER = { good: 0, ok: 1, '': 2, bad: 3 };
export function openMemberTargetsSheet(member, threats, { onChange } = {}) {
  const { sheet, body } = openSheet(`${ja('pokemon', member.name)} の役割対象`);
  const sorted = threats.map(t => ({ t, mu: matchup(member, t.key) }))
    .sort((a, b) => MARK_ORDER[a.mu?.mark ?? ''] - MARK_ORDER[b.mu?.mark ?? '']);
  let changed = false;
  const draw = () => {
    const set = new Set(member.roleTargets || []);
    body.innerHTML = threats.length ? `
      <p class="hint">このメンバーが見る仮想敵を選んでください（相性の良い順）</p>
      <ul class="assign-list">
        ${sorted.map(({ t, mu }) => {
          const on = set.has(t.key);
          return `
            <li><button type="button" class="assign-row${on ? ' on' : ''}" data-key="${esc(t.key)}" aria-pressed="${on}">
              ${threatIcon(t.key, 40)}
              <span class="assign-main">
                <span class="assign-name">${esc(threatName(t.key))}</span>
                ${mu ? `<span class="assign-mu">攻${fmt(mu.off)}・受${fmt(mu.def)}${mu.mark ? ` <span class="mu mu-${mu.mark}">${MARK_LABEL[mu.mark]}</span>` : ''}</span>` : ''}
              </span>
              <span class="check" aria-hidden="true">${on ? '✓' : ''}</span>
            </button></li>`;
        }).join('')}
      </ul>` : '<p class="hint">仮想敵がいません。「仮想敵」タブで追加できます。</p>';
    body.querySelectorAll('.assign-row').forEach(b => b.addEventListener('click', () => {
      const s = new Set(member.roleTargets || []);
      if (s.has(b.dataset.key)) s.delete(b.dataset.key); else s.add(b.dataset.key);
      member.roleTargets = [...s];
      changed = true;
      const top = body.scrollTop; draw(); body.scrollTop = top;
    }));
  };
  draw();
  sheet.addEventListener('sheetclose', () => { if (changed) onChange?.(); });
}

// 画面下から出るシート。閉じると sheetclose イベントを出す
export function openSheet(title) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet-backdrop';
  sheet.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><span class="sheet-title">${esc(title)}</span><button type="button" class="btn btn-sm btn-outline sheet-close">閉じる</button></div>
      <div class="sheet-body"></div>
    </div>`;
  document.body.appendChild(sheet);
  const close = () => { sheet.remove(); document.removeEventListener('keydown', onKey); sheet.dispatchEvent(new Event('sheetclose')); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  sheet.querySelector('.sheet-close').addEventListener('click', close);
  sheet.querySelector('.sheet-close').focus();
  return { sheet, body: sheet.querySelector('.sheet-body'), close };
}

// 編成のタイプ相性表: 各タイプの技を受けた時に弱点/半減以下になるメンバー数
export function renderTypeChart(team) {
  const members = team.members.filter(m => DATA.pokemon[m.name]);
  if (!members.length) return '';
  const rows = TYPES.map(t => {
    const mults = members.map(m => eff(t, DATA.pokemon[m.name].types));
    const weak = mults.filter(x => x >= 2).length;
    const resist = mults.filter(x => x < 1).length;
    const alert = (weak >= 2 && resist === 0) || weak >= 3;
    return { t, weak, resist, alert };
  });
  const alerts = rows.filter(r => r.alert);
  return `
    <section class="panel">
      <h2 class="panel-title">タイプ相性の穴</h2>
      <p class="hint">${alerts.length ? `${alerts.map(r => TYPE_JA[r.t]).join('・')} が通りやすい編成です` : '大きく通りやすいタイプはありません'}</p>
      <div class="tc-grid">
        ${rows.map(r => `
          <div class="tc-cell${r.alert ? ' alert' : ''}">
            ${typeBadge(r.t)}
            <span class="tc-n"><span class="tc-weak" title="弱点">弱${r.weak}</span><span class="tc-res" title="半減以下">耐${r.resist}</span></span>
          </div>`).join('')}
      </div>
    </section>`;
}
