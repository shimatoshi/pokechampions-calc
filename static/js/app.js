// エントリポイント: 初期化とページ切替
// 依存は一方向: app → ページ(team/threats/box/dex-page/data-page) → roles/team-store/ui/state/data → damage/poke-data/db
import { DB } from './db.js';
import { loadData } from './data.js';
import { pageDirty } from './state.js';
import { switchPage } from './ui.js';
import { ensureCurrentTeam, syncCurrentTeamToBox } from './team-store.js';

const PAGES = {
  team:    { load: () => import('./team.js'),      init: m => m.initTeamPage(),    refresh: m => m.renderTeamPage() },
  threats: { load: () => import('./threats.js'),   init: m => m.renderThreatsPage(), refresh: m => m.renderThreatsPage() },
  box:     { load: () => import('./box.js'),       init: m => m.renderBoxPage(),   refresh: m => m.renderBoxPage() },
  dex:     { load: () => import('./dex-page.js'),  init: m => m.initDexPage() },
  data:    { load: () => import('./data-page.js'), init: m => m.initDataPage() },
};
const initialized = {};
let current = 'team';

async function show(page) {
  // 編成画面を離れる時に、入れた個体をBOXへ登録する
  if (current === 'team' && page !== 'team') syncCurrentTeamToBox().then(n => { if (n) pageDirty.box = true; });
  current = page;
  switchPage(page);
  const def = PAGES[page];
  const mod = await def.load();
  if (!initialized[page]) { initialized[page] = true; pageDirty[page] = false; await def.init(mod); }
  else if (pageDirty[page] && def.refresh) { pageDirty[page] = false; await def.refresh(mod); }
  // 仮想敵ページは編成の役割と連動するので毎回描き直す
  else if (page === 'threats' || page === 'team') await def.refresh(mod);
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
    // 新SWがcontrollerを乗っ取ったら一度だけリロード (新旧モジュールの混在を防ぐ)
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) location.reload();
      hadController = true;
    });
  }
  DB.persist();
  await loadData();
  await ensureCurrentTeam();
  document.querySelectorAll('nav button[data-page]').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.page === current) return;
    show(btn.dataset.page);
  }));
  initialized.team = true;
  pageDirty.team = false;
  await PAGES.team.init(await PAGES.team.load());
}

init();
