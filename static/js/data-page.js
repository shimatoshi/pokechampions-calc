// データページ: ポケモンバトルデータベースへの導線
// pokedb は X-Frame-Options: DENY のためアプリ内に埋め込めない。外部ブラウザ(インストール版ではアプリ内ブラウザ)で開く
import { esc } from './data.js';
import { loadMeta } from './threat-data.js';

const SITE = 'https://champs.pokedb.tokyo';
const LINKS = [
  { path: '/pokemon/list?rule=0', title: '使用率ランキング（シングル）', sub: '採用率・技・持ち物・持ち物の内訳' },
  { path: '/pokemon/list?rule=1', title: '使用率ランキング（ダブル）', sub: '' },
  { path: '/article/search?rule=0', title: '構築記事検索', sub: '上位構築の記事を探す' },
  { path: '/speed?rule=0', title: 'すばやさライン早見表', sub: '仮想敵の素早さ調整に' },
  { path: '/pokemon/chart?rule=0', title: '使用率の推移', sub: '環境の変化を見る' },
  { path: '/trainer/list', title: 'トレーナーランキング', sub: '' },
];

export async function initDataPage() {
  const meta = await loadMeta();
  const page = document.getElementById('page-data');
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1 class="page-title">データ</h1>
        <p class="page-sub">ポケモンバトルデータベース チャンピオンズ</p>
      </div>
    </header>
    <ul class="link-list">
      ${LINKS.map(l => `
        <li><a class="link-row" href="${SITE}${l.path}" target="_blank" rel="noopener">
          <span class="link-main"><span class="link-title">${esc(l.title)}</span>${l.sub ? `<span class="hint">${esc(l.sub)}</span>` : ''}</span>
          <span class="link-go" aria-hidden="true">↗</span>
        </a></li>`).join('')}
    </ul>
    <section class="panel">
      <h2 class="panel-title">仮想敵表に使っているデータ</h2>
      <dl class="kv">
        <dt>対象</dt><dd>${meta.season ? `シーズンM-${meta.season} ${esc(meta.rule || '')} 使用率上位${meta.pokemon.length}体` : '未取得'}</dd>
        <dt>pokedb 更新</dt><dd>${esc(meta.updated || '-')}</dd>
        <dt>取得日時</dt><dd>${esc(meta.fetched_at || '-')}</dd>
      </dl>
      <p class="hint">サーバー負荷を避けるため、ランキングは1日1回まとめて取得したものを表示しています（各端末から直接は取得しません）。サイトはこのアプリに埋め込めない設定のため、リンクは別画面で開きます。</p>
    </section>`;
}
