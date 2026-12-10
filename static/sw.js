// v48: 図鑑の詳細モーダルに「＋BOX / ＋編成 / ダメ計 攻/防」ボタンを追加 — 同一オリジンiframeから親アプリへ種族名をpostMessageし、BOX追加/編成push/ダメ計ロードを実行。技/特性は本体エディタで埋める運用(スラッグ変換不要)
// v47: 図鑑データを本体315体に再生成 — 旧260体はメガ/地方フォルム/新ポケ計55系統が欠落していた(「図鑑が旧版」対応)。全国番号=roster準拠、隠れ特性=慣例補完、スプライトは本体img/から複製。生成器 scripts/gen_dex.py 追加(従来は生成器不在の一発物だった)
// v46: 図鑑(dex)も同じチャンピオンズ配色に統一 — dex/index.htmlが独自:rootで旧配色のまま残っていた(デバッグノート「図鑑だけ旧のまま」対応)
// v45: デザイン刷新「チャンピオンズ路線」 — 黒チャコール地+スカーレット差し色+ゴールド強調。定番AIダーク配色(濃紺+ピンク赤)を脱却(デバッグノート#1)。配色/質感/タイポのみ、機能・構造は不変
// v44: ナビに「🔍検索」ページを追加 — 構築/トレンドをGoogleでググる導線。手入力には「ポケモンチャンピオンズ 構築」を既定で添付(トグルでOFF)、プリセット4種
// v43: リファクタ — フィールド/設置技パネルを sim-panels.js へ分離(ロジック不変・sim.js -117行)、未使用import整理
// v42: オートAI強化 — 受け出し先を相手の攻撃を最も受けにくい控えで選択(型相性考慮)
// v41: オート対戦 — 両者を簡易AI(最大ダメージ貪欲/瀕死で交代)で自動進行。「1ターン自動」「決着まで自動」。手動はいつでも上書き（デバッグノート#5 自動化の第一歩）
// v40: 対戦レイアウト対面HUD化 — 両者HP/状態を上部固定HUDに、技を2×2グリッド、直前ターン結果を実行ボタン直上にインライン表示（デバッグノート#3 全体見直し）
// v39: 対戦レイアウト圧縮 — HP調整/威力補正をサイド別折りたたみへ、控えをサイド列内に統合、
//      パーティ概観を折りたたみ化。コアループ(技選択→ターン実行)を1画面に収める
// v38: 壁対応(リフレクター/ひかりのかべ/オーロラベール、ダメ計+シミュ)/交代技の後続選択(とんぼ返り等)/
//      かべこわし/フィールド残ターンのEOT自動経過/ターン実行バーを画面下に固定
// v37: 課題管理表対応 — Champions技データ補完(Serebii)/動的威力技/計算内訳/図鑑統合(/dex)/
//      バトルログ保存/BOX実数値+メガ切替/BOXグリッド/チーム・対戦→BOX導線/パーティ更新or新規保存/対戦画面整理
// v35: コミュニティ共有 — BOX/編成データを共有サーバー(pixel5/Tunnel, url-board解決)へ投稿&取得
// v34: アップデート対応 — 新ポケモン22体＋メガ16形態＋新アイテム/特性を追加
// v33: 個体ニックネーム対応＋BOXメモ欄を拡大
// v32: スプライト全277枚＋アイコンをプリキャッシュ（オフライン時にドットが出ない不具合を修正）
// 配信戦略: アプリ本体(JS/CSS/HTML)はこのCACHEバージョンのスナップショットからのみ配信し、
// SW更新時に一括差し替え(+クライアント側でcontrollerchangeリロード)。
// 個別ファイルが裏でバラバラに更新されて新旧モジュールが混在する事故を根絶する。
// v49: 操作レイアウトとアプリ外観を刷新。既存の計算・保存・対戦ロジックは維持。
// v50: 操作の優先順位・条件の折りたたみ・表示モード・タップ領域を改善。
// v51: 重複表題を削除。モバイルは攻撃・防御・条件・結果を画面内で切り替え。
// v52: 短い画面も個体・技・性格・SP・補正を切替。SPは高さに応じて3項目ずつ。
// v53: 保存を独立タブへ。短い画面の結果・条件もスクロール不要に調整。
// v54: 全体点検の不具合修正 — てんねんの下降ランク無視/ばけのかわが無効タイプで剥がれる/記録編集でバトルログ消失/技を空欄にしても保存時に復活/BOXメモが編集で巻き戻る/_moveEntriesがJSONに混入/分類技リスト補完/インポート記録の重複/引き分けログが勝ち扱い。
// v63: 編成特化に再構成 — ダメ計/対戦シミュ/記録/検索を廃止、仮想敵表(使用率上位の自動取得)・役割・データタブを追加
const CACHE = 'pokechamp-v64';

const APP_PRECACHE = [
  './',
  './index.html',
  './dex/index.html',
  './debug-note.js',
  './css/style.css',
  './css/app.css',
  './js/app.js',
  './js/shell.js',
  './js/data.js',
  './js/state.js',
  './js/damage.js',
  './js/db.js',
  './js/team.js',
  './js/dex-picker.js',
  './js/threats.js',
  './js/threat-data.js',
  './js/team-store.js',
  './js/roles.js',
  './js/dex-page.js',
  './js/data-page.js',
  './js/box.js',
  './js/box-sync.js',
  './js/showdown-import.js',
  './js/poke-data.js',
  './js/ui.js',
  './js/move-effects.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './data/data_pokemon.json',
  './data/data_learnsets.json',
  './data/data_moves.json',
  './data/data_types.json',
  './data/data_natures.json',
  './data/data_items.json',
  './data/names_pokemon_ja.json',
  './data/names_moves_ja.json',
  './data/names_natures_ja.json',
  './data/names_items_ja.json',
  './data/names_abilities_ja.json',
  './data/meta_top.json',
];

// スプライト一覧は scripts/gen-sprite-list.mjs で static/img/ から自動生成して下記に貼る。
// 画像が未表示でもオフラインで出るよう全枚プリキャッシュする（合計~1.2MBと軽量）。
const SPRITE_PRECACHE = [
  './img/abomasnow.webp',
  './img/absol.webp',
  './img/aegislash-blade.webp',
  './img/aegislash-shield.webp',
  './img/aegislash.webp',
  './img/aerodactyl.webp',
  './img/aggron.webp',
  './img/alakazam.webp',
  './img/alcremie.webp',
  './img/altaria.webp',
  './img/ampharos.webp',
  './img/annihilape.webp',
  './img/appletun.webp',
  './img/araquanid.webp',
  './img/arbok.webp',
  './img/arcanine-hisui.webp',
  './img/arcanine.webp',
  './img/archaludon.webp',
  './img/ariados.webp',
  './img/armarouge.webp',
  './img/aromatisse.webp',
  './img/audino.webp',
  './img/aurorus.webp',
  './img/avalugg-hisui.webp',
  './img/avalugg.webp',
  './img/azumarill.webp',
  './img/banette.webp',
  './img/barbaracle.webp',
  './img/basculegion-f.webp',
  './img/basculegion.webp',
  './img/bastiodon.webp',
  './img/beartic.webp',
  './img/beedrill.webp',
  './img/bellibolt.webp',
  './img/blastoise.webp',
  './img/blaziken.webp',
  './img/camerupt.webp',
  './img/castform.webp',
  './img/ceruledge.webp',
  './img/chandelure.webp',
  './img/charizard.webp',
  './img/chesnaught.webp',
  './img/chimecho.webp',
  './img/clawitzer.webp',
  './img/clefable.webp',
  './img/cofagrigus.webp',
  './img/conkeldurr.webp',
  './img/corviknight.webp',
  './img/crabominable.webp',
  './img/decidueye-hisui.webp',
  './img/decidueye.webp',
  './img/dedenne.webp',
  './img/delphox.webp',
  './img/diggersby.webp',
  './img/ditto.webp',
  './img/dragalge.webp',
  './img/dragapult.webp',
  './img/dragonite.webp',
  './img/drampa.webp',
  './img/eelektross.webp',
  './img/emboar.webp',
  './img/emolga.webp',
  './img/empoleon.webp',
  './img/espathra.webp',
  './img/espeon.webp',
  './img/excadrill.webp',
  './img/falinks.webp',
  './img/farigiraf.webp',
  './img/feraligatr.webp',
  './img/flapple.webp',
  './img/flareon.webp',
  './img/floette-eternal.webp',
  './img/florges.webp',
  './img/forretress.webp',
  './img/froslass.webp',
  './img/furfrou.webp',
  './img/gallade.webp',
  './img/garbodor.webp',
  './img/garchomp.webp',
  './img/gardevoir.webp',
  './img/garganacl.webp',
  './img/gengar.webp',
  './img/gholdengo.webp',
  './img/glaceon.webp',
  './img/glalie.webp',
  './img/glimmora.webp',
  './img/gliscor.webp',
  './img/golurk.webp',
  './img/goodra-hisui.webp',
  './img/goodra.webp',
  './img/gourgeist-average.webp',
  './img/gourgeist-large.webp',
  './img/gourgeist-small.webp',
  './img/gourgeist-super.webp',
  './img/greninja.webp',
  './img/grimmsnarl.webp',
  './img/gyarados.webp',
  './img/hatterene.webp',
  './img/hawlucha.webp',
  './img/heliolisk.webp',
  './img/heracross.webp',
  './img/hippowdon.webp',
  './img/houndoom.webp',
  './img/houndstone.webp',
  './img/hydrapple.webp',
  './img/hydreigon.webp',
  './img/incineroar.webp',
  './img/infernape.webp',
  './img/jolteon.webp',
  './img/kangaskhan.webp',
  './img/kingambit.webp',
  './img/kleavor.webp',
  './img/klefki.webp',
  './img/kommo-o.webp',
  './img/krookodile.webp',
  './img/leafeon.webp',
  './img/liepard.webp',
  './img/lopunny.webp',
  './img/lucario.webp',
  './img/luxray.webp',
  './img/lycanroc-dusk.webp',
  './img/lycanroc-midday.webp',
  './img/lycanroc-midnight.webp',
  './img/machamp.webp',
  './img/malamar.webp',
  './img/mamoswine.webp',
  './img/manectric.webp',
  './img/maushold-four.webp',
  './img/maushold.webp',
  './img/mawile.webp',
  './img/medicham.webp',
  './img/mega-abomasnow.webp',
  './img/mega-absol.webp',
  './img/mega-aerodactyl.webp',
  './img/mega-aggron.webp',
  './img/mega-alakazam.webp',
  './img/mega-altaria.webp',
  './img/mega-ampharos.webp',
  './img/mega-audino.webp',
  './img/mega-banette.webp',
  './img/mega-barbaracle.webp',
  './img/mega-beedrill.webp',
  './img/mega-blastoise.webp',
  './img/mega-blaziken.webp',
  './img/mega-camerupt.webp',
  './img/mega-chandelure.webp',
  './img/mega-charizard-x.webp',
  './img/mega-charizard-y.webp',
  './img/mega-chesnaught.webp',
  './img/mega-chimecho.webp',
  './img/mega-clefable.webp',
  './img/mega-crabominable.webp',
  './img/mega-delphox.webp',
  './img/mega-dragalge.webp',
  './img/mega-dragonite.webp',
  './img/mega-drampa.webp',
  './img/mega-eelektross.webp',
  './img/mega-emboar.webp',
  './img/mega-excadrill.webp',
  './img/mega-falinks.webp',
  './img/mega-feraligatr.webp',
  './img/mega-floette.webp',
  './img/mega-froslass.webp',
  './img/mega-gallade.webp',
  './img/mega-garchomp.webp',
  './img/mega-gardevoir.webp',
  './img/mega-gengar.webp',
  './img/mega-glalie.webp',
  './img/mega-glimmora.webp',
  './img/mega-golurk.webp',
  './img/mega-greninja.webp',
  './img/mega-gyarados.webp',
  './img/mega-hawlucha.webp',
  './img/mega-heracross.webp',
  './img/mega-houndoom.webp',
  './img/mega-kangaskhan.webp',
  './img/mega-lopunny.webp',
  './img/mega-lucario.webp',
  './img/mega-malamar.webp',
  './img/mega-manectric.webp',
  './img/mega-mawile.webp',
  './img/mega-medicham.webp',
  './img/mega-meganium.webp',
  './img/mega-meowstic.webp',
  './img/mega-metagross.webp',
  './img/mega-pidgeot.webp',
  './img/mega-pinsir.webp',
  './img/mega-pyroar.webp',
  './img/mega-raichu-x.webp',
  './img/mega-raichu-y.webp',
  './img/mega-sableye.webp',
  './img/mega-sceptile.webp',
  './img/mega-scizor.webp',
  './img/mega-scolipede.webp',
  './img/mega-scovillain.webp',
  './img/mega-scrafty.webp',
  './img/mega-sharpedo.webp',
  './img/mega-skarmory.webp',
  './img/mega-slowbro.webp',
  './img/mega-staraptor.webp',
  './img/mega-starmie.webp',
  './img/mega-steelix.webp',
  './img/mega-swampert.webp',
  './img/mega-tyranitar.webp',
  './img/mega-venusaur.webp',
  './img/mega-victreebel.webp',
  './img/meganium.webp',
  './img/meowscarada.webp',
  './img/meowstic-f.webp',
  './img/meowstic.webp',
  './img/metagross.webp',
  './img/milotic.webp',
  './img/mimikyu.webp',
  './img/morpeko-hangry.webp',
  './img/morpeko.webp',
  './img/mr-rime.webp',
  './img/mudsdale.webp',
  './img/musharna.webp',
  './img/ninetales-alola.webp',
  './img/ninetales.webp',
  './img/noivern.webp',
  './img/oranguru.webp',
  './img/orthworm.webp',
  './img/overqwil.webp',
  './img/palafin-hero.webp',
  './img/palafin.webp',
  './img/pangoro.webp',
  './img/passimian.webp',
  './img/pelipper.webp',
  './img/pidgeot.webp',
  './img/pikachu.webp',
  './img/pinsir.webp',
  './img/politoed.webp',
  './img/polteageist.webp',
  './img/primarina.webp',
  './img/pyroar.webp',
  './img/quaquaval.webp',
  './img/qwilfish.webp',
  './img/raichu-alola.webp',
  './img/raichu.webp',
  './img/rampardos.webp',
  './img/reuniclus.webp',
  './img/rhyperior.webp',
  './img/roserade.webp',
  './img/rotom-fan.webp',
  './img/rotom-frost.webp',
  './img/rotom-heat.webp',
  './img/rotom-mow.webp',
  './img/rotom-wash.webp',
  './img/rotom.webp',
  './img/runerigus.webp',
  './img/sableye.webp',
  './img/salazzle.webp',
  './img/samurott-hisui.webp',
  './img/samurott.webp',
  './img/sandaconda.webp',
  './img/sceptile.webp',
  './img/scizor.webp',
  './img/scolipede.webp',
  './img/scovillain.webp',
  './img/scrafty.webp',
  './img/serperior.webp',
  './img/sharpedo.webp',
  './img/simipour.webp',
  './img/simisage.webp',
  './img/simisear.webp',
  './img/sinistcha.webp',
  './img/skarmory.webp',
  './img/skeledirge.webp',
  './img/slowbro-galar.webp',
  './img/slowbro.webp',
  './img/slowking-galar.webp',
  './img/slowking.webp',
  './img/slurpuff.webp',
  './img/sneasler.webp',
  './img/snorlax.webp',
  './img/spiritomb.webp',
  './img/staraptor.webp',
  './img/starmie.webp',
  './img/steelix.webp',
  './img/stunfisk-galar.webp',
  './img/stunfisk.webp',
  './img/swampert.webp',
  './img/sylveon.webp',
  './img/talonflame.webp',
  './img/tauros-paldea-aqua.webp',
  './img/tauros-paldea-blaze.webp',
  './img/tauros-paldea-combat.webp',
  './img/tauros.webp',
  './img/tinkaton.webp',
  './img/torkoal.webp',
  './img/torterra.webp',
  './img/toucannon.webp',
  './img/toxapex.webp',
  './img/toxicroak.webp',
  './img/trevenant.webp',
  './img/tsareena.webp',
  './img/typhlosion-hisui.webp',
  './img/typhlosion.webp',
  './img/tyranitar.webp',
  './img/tyrantrum.webp',
  './img/umbreon.webp',
  './img/vanilluxe.webp',
  './img/vaporeon.webp',
  './img/venusaur.webp',
  './img/victreebel.webp',
  './img/vileplume.webp',
  './img/vivillon.webp',
  './img/volcarona.webp',
  './img/watchog.webp',
  './img/weavile.webp',
  './img/whimsicott.webp',
  './img/wyrdeer.webp',
  './img/zoroark-hisui.webp',
  './img/zoroark.webp',
];

const PRECACHE = [...APP_PRECACHE, ...SPRITE_PRECACHE];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(url =>
      cache.add(url).catch(() => console.warn('SW precache skip:', url))
    ));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('pokechamp-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 配信戦略:
// - アプリ本体(JS/CSS/HTML): cache-only。precacheされたスナップショットだけを返し、
//   裏更新はしない。更新はSWバージョンbump(=新CACHE一括precache)経由のみ → 常に一貫
// - データJSON/画像: stale-while-revalidate。キャッシュ即返し+裏で更新
const APP_SHELL_RE = /\.(?:js|css|html)$|\/$/;

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // 第三者オリジン(共有サーバー / url-board / Cloudflare Tunnel 等)はSWを介さず直接ネットワークへ。
  // 投稿直後に古い一覧がキャッシュから返る事故を防ぎ、動的エンドポイント解決も常に最新にする。
  if (url.origin !== location.origin) return;
  const isShell = url.origin === location.origin && APP_SHELL_RE.test(url.pathname);
  e.respondWith((async () => {
    const cached = await caches.match(e.request);
    if (isShell) {
      if (cached) return cached;
      // precache漏れ: 一度だけ取得して今のスナップショットに固定
      const fresh = await fetch(e.request).catch(() => null);
      if (fresh?.ok) caches.open(CACHE).then(c => c.put(e.request, fresh.clone()));
      return fresh || new Response('', { status: 503 });
    }
    // バックグラウンドでキャッシュ更新（レスポンスは待たない）
    const fetchAndUpdate = fetch(e.request).then(res => {
      if (res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone()));
      return res;
    }).catch(() => null);
    // キャッシュがあれば即返す、なければネットワーク待ち
    if (cached) {
      fetchAndUpdate; // fire-and-forget
      return cached;
    }
    const fresh = await fetchAndUpdate;
    return fresh || new Response('', { status: 503 });
  })());
});
