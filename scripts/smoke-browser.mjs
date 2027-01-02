#!/usr/bin/env node
// ビルド結果（dist）を実際のブラウザで開き、主要な画面が壊れていないかを確かめる。
// PRチェック（ci.yml）で `npm run build` の後に実行する。見た目の細部ではなく
// 「開ける・中身が出る・エラーが出ない・スマホで横にはみ出さない」だけを見る。
// seo: true の画面は、JavaScript 実行後の title・説明文・canonical・hreflang・robots・
// 構造化データが静的HTMLと同じかも確かめる（Google は実行後のページを登録に使うため）。
//
// 使い方: npm run check:browser（事前に npm run build）
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { DIST, startServer } from './lib/distServer.mjs';
import { checkObservationMaps } from './lib/observationMapSmoke.mjs';
import { checkProfileAdLoading } from './lib/profileAdSmoke.mjs';
import { runDisplaySmoke } from './lib/displaySmoke.mjs';
import { checkListPageOnDirectVisit } from './lib/listPageSmoke.mjs';
import { checkCollectionEvidence } from './lib/collectionSmoke.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const E = encodeURIComponent;

// 画面ごとに「表示されるまで待つ文字」を決める
export const PAGES = [
  { name: 'ピラカンサの旧URL', path: '/plant/' + E('ピラカンサ新') + '/?from=bookmark', waitFor: 'ルリカミキリ', formerPlant: true },
  { name: 'ホトケノザの関係図', path: '/plant/' + E('ホトケノザ') + '/', waitFor: '食草・寄主', network: { section: '#plant-network', neighbor: 'ユキヤナギアブラムシ' } },
  { name: 'ユキヤナギアブラムシの関係図', path: '/aphid/' + E('ユキヤナギアブラムシ') + '/', waitFor: '食草ネットワーク', network: { section: '#food-web', neighbor: 'ホトケノザ' } },
  { name: '訪花だけの昆虫（ホソオビヒゲナガ）', path: '/moth/' + E('ホソオビヒゲナガ') + '/', waitFor: '食草・食樹 / 訪花', network: { section: '#food-web', neighbor: 'ハナウド' }, unpictured: true },
  { name: '植物の記録がない昆虫（コナラキバガ）', path: '/moth/' + E('コナラキバガ') + '/', waitFor: '食草情報なし', unpictured: true, noNetwork: true },
  // ドクダミは原典で食草が確認されたため、空の植物の検証対象を実データのミカワスブタへ移す。
  { name: '昆虫の記録がない植物（ミカワスブタ）', path: '/plant/' + E('ミカワスブタ') + '/', waitFor: '関連昆虫', unpictured: true, noNetwork: true },
  { name: '原典で新規食草が確認された植物（ドクダミ）', path: '/plant/' + E('ドクダミ') + '/', waitFor: '食草・寄主', network: { section: '#plant-network', neighbor: 'オオアトキハマキ' }, unpictured: true },
  { name: '原典で新規食草が確認された植物（チゴユリ）', path: '/plant/' + E('チゴユリ') + '/', waitFor: '食草・寄主', network: { section: '#plant-network', neighbor: 'オオアトキハマキ' }, unpictured: true },
  { name: 'トップ（昆虫一覧）', path: '/', waitFor: '件が見つかりました', expectCards: true, seo: true },
  { name: '植物一覧', path: '/?tab=plants', waitFor: '件が見つかりました' },
  { name: '昆虫一覧ページ（/moth/）', path: '/moth/', waitFor: '件が見つかりました', seo: true, noContents: true },
  { name: '昆虫の詳細（オオミズアオ）', path: `/moth/${E('オオミズアオ')}/`, waitFor: '食草', seo: true },
  // 図鑑I p.325はオオミズアオのカバノキ科を示すがハンノキは特定しない。p.326のオナガミズアオはハンノキの記載あり。
  { name: '昆虫の詳細（オナガミズアオ）', path: `/moth/${E('オナガミズアオ')}/`, waitFor: '食草', seo: true, mothDetail: true },
  { name: '食草ごとの頁（アオスジアゲハ）', path: `/butterfly/${E('アオスジアゲハ')}/`, waitFor: '食草', hostDetail: ['シロモジ', '日本産蝶類標準図鑑', '28頁'], hostCount: 17, collectionPlant: 'ミカン科' },
  { name: '食草ごとの備考（ハンノキスイコバネ）', path: `/moth/${E('ハンノキスイコバネ')}/`, waitFor: '食草', hostDetail: ['ハンノキ', '日本産蛾類標準図鑑 3', 'タニガワハンノキなど'] },
  { name: '昆虫の初期表示（アトジロキリガ）', path: `/moth/${E('アトジロキリガ')}/`, waitFor: '発生時期', opening: 'アトジロキリガ', seo: true },
  { name: '発生時期の記録と出典（ウスバフユシャク）', path: `/moth/${E('ウスバフユシャク')}/`, waitFor: '発生時期', seasonSources: true },
  { name: '年をまたぐ発生時期（チャマダラキリガ）', path: `/moth/${E('チャマダラキリガ')}/`, waitFor: '発生時期', seasonMonths: [11, 12, 1, 2, 3], seasonText: /11月頃に羽化し、翌年3月頃まで見られる/ },
  { name: '越冬前後の離れた出現期（アオアツバ）', path: `/moth/${E('アオアツバ')}/`, waitFor: '発生時期', seasonText: /翌春にも得られる/, seasonMonths: [10], fuzzyMonths: [3, 4, 5], ecologyText: /成虫で越冬する/ },
  { name: '分布記録（クロホソマイコガ）', path: `/moth/${E('クロホソマイコガ')}/`, waitFor: '四国初記録', distributionRecords: [['2023年7月15日', 'p. 65', '04_%E5%A4%96%E6%9D%91_2026.pdf#page=3']] },
  { name: '分布記録（スギタニマドガ）', path: `/moth/${E('スギタニマドガ')}/`, waitFor: '杉谷岩彦', distributionRecords: [['2001年7月16日', 'p. 201', '0612_Moth.pdf#page=7'], ['京都で杉谷岩彦', 'p. 959–961', 'page=14']] },
  { name: 'Distribution records (English)', path: `/en/moth/${E('クロホソマイコガ')}/`, waitFor: 'Distribution records', distributionRecords: [['2023年7月15日', 'p. 65', '04_%E5%A4%96%E6%9D%91_2026.pdf#page=3']] },
  { name: '同じ食草の2文献（キリシマミドリシジミ）', path: `/butterfly/${E('キリシマミドリシジミ')}/`, waitFor: 'アラカシ', pairedSources: true },
  { name: '植物ごとの出典（ウスイロオナガシジミ）', path: `/butterfly/${E('ウスイロオナガシジミ')}/`, waitFor: 'ウラジロガシ', plantSources: true },
  { name: '訪花の書誌（アオスジアオリンガ）', path: `/moth/${E('アオスジアオリンガ')}/`, waitFor: 'リョウブ', flowerCitation: true },
  { name: '食草のみの植物の出典（アカマツ）', path: '/plant/' + E('アカマツ') + '/', waitFor: '関連昆虫', singleSummary: true },
  { name: '写真がある植物（アカガシ）', path: '/plant/' + E('アカガシ') + '/', waitFor: '関連昆虫', opening: 'アカガシ', plantSummary: true },
  { name: '植物の詳細（クヌギ）', path: `/plant/${E('クヌギ')}/`, waitFor: 'クヌギ', opening: 'クヌギ', seo: true, plantTaxonomy: true },
  { name: '観察ガイド（コナラ）', path: `/plant/${E('コナラ')}/`, waitFor: '見つけた場所から虫を調べる', seo: true, observationGuide: true },
  { name: '検索（アゲハ）', path: `/?q=${E('アゲハ')}`, waitFor: '件が見つかりました' },
  { name: '食草での検索（コナラ）', path: `/?q=${E('コナラ')}`, waitFor: '件が見つかりました', searchedPlant: 'コナラ' },
  { name: '検索0件', path: `/?q=${E('該当なし')}`, waitFor: 'が見つかりません', emptyActions: ['検索をクリア'] },
  { name: '検索と絞り込みで0件', path: `/?q=${E('該当なし')}&iphoto=has`, waitFor: 'が見つかりません', emptyActions: ['すべてリセット', '検索のみクリア'] },
  { name: '英語トップ', path: '/en/', waitFor: 'results', seo: true },
  { name: 'クイズ', path: '/quiz', waitFor: '問を始める', seo: true, quizFeedback: true },
];

const decodeEntities = (value = '') => String(value)
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// 構造化データは「種類の一覧」で比べる（@graph はまとめて1つ）
const jsonLdTypeOf = (text) => {
  try {
    const data = JSON.parse(text);
    return data['@graph'] ? 'graph' : [data['@type']].flat().join('+');
  } catch {
    return 'INVALID';
  }
};

function readStaticHtml(urlPath) {
  let filePath = path.join(DIST, decodeURIComponent(new URL(urlPath, 'http://x').pathname));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  return fs.readFileSync(filePath, 'utf8');
}

// 静的HTML（dist のファイル）から、比べる SEO 情報を取り出す
function readStaticSeo(urlPath) {
  const html = readStaticHtml(urlPath);
  const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const attr = (tag, name) => decodeEntities(tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] || '');
  const tags = (pattern) => head.match(pattern) || [];
  const metaContent = (name) => attr(tags(new RegExp(`<meta\\b[^>]*name="${name}"[^>]*>`, 'gi'))[0] || '', 'content');
  return {
    title: decodeEntities(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || ''),
    description: metaContent('description'),
    robots: tags(/<meta\b[^>]*name="robots"[^>]*>/gi).map((tag) => attr(tag, 'content')).join(' | '),
    canonical: tags(/<link\b[^>]*rel="canonical"[^>]*>/gi).map((tag) => attr(tag, 'href')).join(' | '),
    hreflang: tags(/<link\b[^>]*rel="alternate"[^>]*hreflang="[^"]*"[^>]*>/gi)
      .map((tag) => `${attr(tag, 'hreflang')}=${attr(tag, 'href')}`).sort().join(' '),
    jsonLd: Array.from(html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi))
      .map((match) => jsonLdTypeOf(match[1])).sort().join(' '),
  };
}

// 外部サービス（広告・解析・Instagram・フォント）由来のエラーは対象外
const isThirdParty = (text = '') => /googlesyndication|googletagmanager|google-analytics|instagram|fonts\.g|doubleclick|adsbygoogle/i.test(text);

async function openProfileWithDelayedAssets(context, tab, origin, page, problems) {
  const dark = tab.viewportSize().width >= 640;
  await tab.addInitScript((theme) => window.localStorage.setItem('theme', theme), dark ? 'dark' : 'light');
  const release = {};
  for (const [kind, pattern] of [
    ['entry', /\/assets\/index-[^/]+\.js$/],
    ['data', /\/assets\/data-lite\/.*\.json(?:\?.*)?$/],
  ]) {
    const gate = new Promise((resolve) => { release[kind] = resolve; });
    await context.route((url) => url.origin === origin && pattern.test(url.href), async (route) => {
      await gate;
      await route.continue();
    });
  }

  try {
    await tab.goto(origin + page.path, { waitUntil: 'commit' });
    const initial = tab.locator('#root[data-static-profile] [data-profile-body]');
    await initial.getByRole('heading', { level: 1, name: page.opening, exact: true }).waitFor();
    const before = await initial.evaluate((body) => ({
      photo: body.querySelector('#plant-photos img')?.getBoundingClientRect().width || 0,
      legacyCss: Boolean(document.querySelector('link[href*="meta-styles.css"]')),
      dark: document.documentElement.classList.contains('dark'),
    }));
    if (before.legacyCss) problems.push('初期HTMLが旧デザインのスタイルシートを読み込んでいる');
    if (before.dark !== dark) problems.push('アプリの起動前に保存したテーマが反映されていない');

    release.entry();
    const snapshot = tab.locator('[data-prerendered-snapshot]');
    await snapshot.getByRole('heading', { level: 1, name: page.opening, exact: true }).waitFor();
    if (await snapshot.locator('header:visible').count()) problems.push('読み込み中にヘッダーが重複している');
    if (before.photo) {
      const photo = await snapshot.locator('#plant-photos img').first().boundingBox();
      if (!photo || Math.abs(photo.width - before.photo) > 2) problems.push('データ待ちに切り替わる際に写真の幅が変化した');
    }
  } catch (error) {
    problems.push(`詳細の初期表示を確認できない: ${error.message.split('\n')[0]}`);
  } finally {
    release.entry();
    release.data();
  }
}

async function checkProfileWithoutJavaScript(browser, origin, page, viewport, problems) {
  const context = await browser.newContext({ viewport, javaScriptEnabled: false });
  try {
    await context.route((url) => url.origin !== origin, (route) => route.abort());
    const tab = await context.newPage();
    await tab.goto(origin + page.path, { waitUntil: 'domcontentloaded' });
    const body = tab.locator('#root[data-static-profile] [data-profile-body]');
    await body.getByRole('heading', { level: 1, name: page.opening, exact: true }).waitFor({ state: 'visible', timeout: 10000 });
    if (!await body.locator('#basic-info').isVisible()) problems.push('JavaScript 無効時に種名欄が表示されない');
  } catch (error) {
    problems.push(`JavaScript 無効時の本文を確認できない: ${error.message.split('\n')[0]}`);
  } finally {
    await context.close();
  }
}

async function checkPage(browser, origin, page, viewport) {
  const context = await browser.newContext({ viewport, locale: page.path.startsWith('/en') ? 'en-US' : 'ja-JP', serviceWorkers: 'block' });
  // 外部への通信は遮断して、ネットワーク状況に左右されないようにする
  await context.route((url) => !url.href.startsWith(origin), (route) => route.abort());
  const tab = await context.newPage();
  const problems = [];
  tab.on('pageerror', (error) => problems.push(`画面のエラー: ${error.message}`));
  tab.on('console', (message) => {
    if (message.type() === 'error' && !isThirdParty(message.text()) && !/Failed to load resource/.test(message.text())) {
      problems.push(`コンソールのエラー: ${message.text().slice(0, 200)}`);
    }
  });
  tab.on('response', (response) => {
    const url = response.url();
    if (url.startsWith(origin) && /\/assets\//.test(url) && response.status() >= 400) problems.push(`読み込み失敗 ${response.status()}: ${url.slice(origin.length)}`);
  });
  const startedAt = Date.now();
  if (page.opening) {
    await openProfileWithDelayedAssets(context, tab, origin, page, problems);
    if (viewport.width < 640) await checkProfileWithoutJavaScript(browser, origin, page, viewport, problems);
  } else {
    await tab.goto(origin + page.path, { waitUntil: 'domcontentloaded' });
  }
  try {
    // 個別ページは、アプリの画面が描けるまで静的HTMLの本文の写し（data-prerendered-snapshot）を出す。
    // 写しにも同じ文字があるので、写しが消えてアプリの画面に切り替わるまで待つ
    await tab.waitForFunction((text) => !document.querySelector('[data-prerendered-snapshot]') &&
      document.querySelector('main')?.innerText.includes(text), page.waitFor, { timeout: 30000 });
  } catch {
    problems.push(`「${page.waitFor}」が30秒以内に表示されない`);
  }
  await tab.waitForTimeout(1500);
  const state = await tab.evaluate(() => ({
    alert: document.querySelector('[role=alert]')?.innerText || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    staticStylesheet: Boolean(document.querySelector('link[href*="meta-styles.css"]')),
    cards: document.querySelectorAll('#panel-insects article h3').length,
  }));
  if (state.alert) problems.push(`エラー表示: ${state.alert.split('\n')[0]}`);
  if (state.overflow > 2) problems.push(`横にはみ出し ${state.overflow}px`);
  // 静的ページ用のスタイルシートは JavaScript 実行前の表示専用。アプリの画面に残ると見た目が崩れる
  if (state.staticStylesheet) problems.push('静的ページ用のスタイルシート（meta-styles.css）がアプリの画面に残っている');
  if (page.expectCards && state.cards === 0) problems.push('昆虫カードが1枚も表示されない');
  if (page.network) {
    try {
      const section = tab.locator(page.network.section);
      await section.getByRole('heading', { name: '食草ネットワーク', exact: true }).waitFor({ timeout: 5000 });
      if (await section.locator('header button, header [data-plant-count]').count()) {
        problems.push('ネットワーク見出しに開閉ボタンや植物専用の種数が残っている');
      }
      if (page.network.section === '#plant-network') {
        await tab.getByRole('button', { name: '目次を開く', exact: true }).click({ timeout: 5000 });
        await tab.locator('#fab-menu').getByRole('button', { name: 'ネットワーク', exact: true }).click({ timeout: 5000 });
        await tab.waitForURL(origin + page.path + '#plant-network', { timeout: 5000 });
      } else {
        await section.scrollIntoViewIfNeeded();
      }
      await section.locator('[data-network-canvas] canvas').first().waitFor({ timeout: 15000 });
      await section.getByRole('button', { name: '種の一覧', exact: true }).click();
      await section.locator('[data-network-list]:visible').getByRole('button', {
        name: new RegExp(page.network.neighbor),
      }).first().waitFor();
    } catch (error) {
      problems.push(`スクロール後に関係図と関連種を確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.unpictured) {
    // 写真のない種・植物は、静的HTMLにもアプリの画面にも、写真欄や未登録の案内を出さない
    const notice = /写真はまだ登録されていません|id="plant-photos"/;
    if (notice.test(readStaticHtml(page.path)) || notice.test(await tab.locator('main').innerHTML())) {
      problems.push('写真のない種に写真欄または未登録の案内が出ている');
    }
  }
  if (page.noNetwork) {
    try {
      if (await tab.locator('#food-web, #plant-network').count()) problems.push('記録のない種に関係図の欄が出ている');
      await tab.getByRole('button', { name: '目次を開く', exact: true }).click({ timeout: 5000 });
      const items = await tab.locator('#fab-menu').getByRole('button').allInnerTexts();
      if (!items.length || items.some((item) => /ネットワーク|関係図|写真/.test(item))) problems.push('目次に、ない欄の項目が出ている: ' + items.join('、'));
    } catch (error) {
      problems.push(`記録のない種の目次を確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.noContents && await tab.getByRole('button', { name: /目次/ }).count()) {
    problems.push('項目のない一覧ページに目次ボタンが出ている');
  }
  if (page.searchedPlant) {
    // 名前と「他N種」がカードの中に欠けずに入り、検索した植物が先頭に出ること
    const cards = await tab.locator('#panel-insects article').evaluateAll((articles) => articles.map((article) => {
      const card = article.getBoundingClientRect();
      const host = Array.from(article.querySelectorAll('span[title="幼虫の食草・食樹"]'), (label) => label.parentElement)[0];
      return {
        name: article.querySelector('h3')?.innerText,
        host: host?.innerText.replace(/^食草\s*/, '') || '',
        clipped: Array.from(article.querySelectorAll('span')).filter((span) => /^他\d+種$/.test(span.innerText)).some((span) => {
          const box = span.getBoundingClientRect();
          return !box.width || box.right > card.right || box.bottom > card.bottom || span.parentElement.scrollHeight > span.parentElement.clientHeight + 1 && getComputedStyle(span.parentElement).overflow === 'hidden';
        }),
        band: /写真なし|写真はまだありません/.test(article.innerText),
      };
    }));
    const listed = cards.filter(({ host }) => new RegExp(`(^|、)${page.searchedPlant}(、|\\s|$)`).test(host));
    if (listed.length < 10 || listed.some(({ host }) => !host.startsWith(page.searchedPlant))) {
      problems.push('検索した植物が食草の先頭に出ていない');
    }
    if (!cards.some(({ host }) => /他\d+種$/.test(host)) || cards.some(({ clipped }) => clipped)) problems.push('カードの「他N種」が切れている');
    if (cards.some(({ band }) => band)) problems.push('写真のないカードに空の写真欄が残っている');
  }
  if (page.emptyActions) {
    const actions = await tab.locator('main').getByRole('button', { name: /クリア$|リセット$|解除$/ }).allInnerTexts();
    const emptyState = actions.filter((label) => /^(すべてリセット|検索のみクリア|検索をクリア|フィルター解除)$/.test(label.trim()));
    if (emptyState.join() !== page.emptyActions.join()) problems.push('0件のときの解除ボタンが条件に合っていない: ' + emptyState.join('、'));
  }
  if (page.seo) {
    const expected = readStaticSeo(page.path);
    const rendered = await tab.evaluate(() => {
      // jsonLdTypeOf と同じ判定（ブラウザ側では外の関数を使えないため書き直している）
      const typeOf = (text) => {
        try {
          const data = JSON.parse(text);
          return data['@graph'] ? 'graph' : [data['@type']].flat().join('+');
        } catch {
          return 'INVALID';
        }
      };
      const all = (selector) => Array.from(document.querySelectorAll(selector));
      return {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        robots: all('meta[name="robots"]').map((node) => node.getAttribute('content')).join(' | '),
        canonical: all('link[rel="canonical"]').map((node) => node.getAttribute('href')).join(' | '),
        hreflang: all('link[rel="alternate"][hreflang]')
          .map((node) => `${node.getAttribute('hreflang')}=${node.getAttribute('href')}`).sort().join(' '),
        jsonLd: all('script[type="application/ld+json"]').map((node) => typeOf(node.textContent)).sort().join(' '),
      };
    });
    for (const key of Object.keys(expected)) {
      if (expected[key] !== rendered[key]) {
        problems.push(`SEO情報（${key}）が静的HTMLと違う: 「${expected[key]}」→「${rendered[key]}」`);
      }
    }
  }
  if (page.formerPlant) {
    const target = `/plant/${E('ピラカンサ類')}/`;
    if (new URL(tab.url()).pathname !== target || new URL(tab.url()).search !== '?from=bookmark') {
      problems.push('古いブックマークからピラカンサ類に移動できない');
    }
    // A history entry within the current document goes through React Router instead of the static shell.
    await tab.evaluate((oldPath) => {
      window.history.pushState(null, '', oldPath);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, `/plant/${E('ピラカンサ')}/?from=history#plant-network`);
    try {
      await tab.waitForURL(origin + target + '?from=history#plant-network', { timeout: 10000 });
      await tab.locator('#plant-network [data-network-canvas] canvas').first().waitFor({ timeout: 10000 });
      for (const name of ['ヒロバミツボシキバガ', 'ルリカミキリ']) {
        await tab.locator('#related-insects').getByRole('link', { name: new RegExp(name) }).first().waitFor({ timeout: 10000 });
      }
    } catch {
      problems.push('履歴からピラカンサ類に戻ると蛾の記録またはURLの位置情報が失われる');
    }
  }
  if (page.singleSummary) {
    try {
      const summary = tab.locator('main [data-route-page] [data-insect-summary]');
      const source = summary.getByRole('button', { name: 'マツカレハの出典 1件', exact: true });
      await source.waitFor({ timeout: 10000 });
      if (await summary.locator('li').count() !== 3) problems.push('食草だけの概要に昆虫3種が並んでいない');
      await source.click();
      const refs = summary.getByRole('list', { name: /^出典 [0-9]+件$/ });
      await refs.waitFor({ timeout: 5000 });
      if (!/日本産蛾類標準図鑑\s*1/.test(await refs.innerText())) problems.push('マツカレハの出典に図鑑の巻が表示されない');
      await summary.getByRole('link', { name: '昆虫一覧へ' }).click();
      await tab.waitForURL(origin + page.path + '#related-insects', { timeout: 3000 });
    } catch (error) {
      problems.push(`食草だけの植物の概要を確認できない: ${error.message.split('\n').slice(0, 4).join(' ')}`);
    }
  }
  if (page.plantSummary) {
    try {
      const main = tab.locator('main [data-route-page]');
      const basic = main.locator('#basic-info');
      const gallery = main.locator('#plant-photos');
      const summary = main.locator('[data-insect-summary]');
      const traits = main.locator('#plant-profile');
      // アカガシのムラサキツバメは摂食未確認。概要は関係別の2リンクになる。
      const hostLink = summary.locator('a[href="#host-insects"]');
      const collectionLink = summary.locator('a[href="#collection-insects"]');
      await collectionLink.waitFor({ timeout: 10000 });
      await hostLink.waitFor({ timeout: 5000 });
      const [name, photo, insects, profile] = await Promise.all(
        [basic, gallery, summary, traits].map(section => section.boundingBox()),
      );
      const contents = main.getByRole('button', { name: '目次を開く', exact: true });
      const menu = await contents.boundingBox({ timeout: 5000 });
      if (!menu || menu.y + menu.height > name.y) problems.push('植物の目次が詳細欄に重なっている');
      if (viewport.width < 1024) {
        const jump = basic.getByRole('link', { name: /昆虫 \d+種/ });
        const target = await jump.boundingBox();
        if (!target || target.y + target.height > viewport.height || await jump.getAttribute('href') !== '#related-insects' ||
            name.y + name.height > photo.y || photo.y + photo.height > insects.y) problems.push('スマホの種名・種数・写真の配置が不正');
      } else if (Math.abs(name.y - photo.y) > 2 || photo.x + photo.width > name.x || insects.x !== name.x) {
        problems.push('PCの写真と名称・関連昆虫の2列が揃っていない');
      }
      const count = (await summary.innerText()).match(/食草・寄主\s*(\d+)種/)?.[1];
      if (!count || !(await main.locator('#host-insects h2').first().innerText()).includes(count + '種') ||
          insects.y + insects.height > profile.y || await summary.locator('li').count() !== 2) {
        problems.push('関連昆虫の件数・順序が一覧と一致しない');
      }
      await basic.locator('summary').click();
      await basic.getByText(/アツバアカガシ/).waitFor({ timeout: 3000 });
      await basic.locator('summary').click();
      const reverse = gallery.getByRole('button', { name: '葉裏をメイン画像に表示' });
      const front = await gallery.locator('img').first().getAttribute('src');
      await reverse.click();
      if (await reverse.getAttribute('aria-pressed') !== 'true' ||
          await gallery.locator('img').first().getAttribute('src') === front) problems.push('葉裏の写真に切り替わらない');
      const collection = main.locator('#collection-insects');
      if (!/摂食未確認\s*1種/.test(await collectionLink.innerText()) ||
          await collection.locator('li').count() !== 1 ||
          !(await collection.innerText()).includes('ムラサキツバメ') ||
          !(await collection.innerText()).includes('日本産蝶類標準図鑑') ||
          (await main.locator('#host-insects').innerText()).includes('ムラサキツバメ')) {
        problems.push('アカガシの発見記録が関係別の一覧と一致しない');
      }
      const distribution = traits.locator('dd').filter({ hasText: '宮城県・新潟県以南' });
      const citation = traits.getByRole('button', { name: '出典 1件', exact: true });
      await distribution.waitFor({ timeout: 3000 });
      const intro = await traits.locator('p').allTextContents();
      if (intro.length !== 2 || !intro[0].includes('葉は長い楕円形') || !intro[1].includes('ツクバネガシ') ||
          await traits.locator('p').first().evaluate(p =>
            !(p.compareDocumentPosition(p.closest('section').querySelector('dl')) & Node.DOCUMENT_POSITION_FOLLOWING))) {
        problems.push('アカガシの識別点が分布より前に表示されない');
      }
      if ((await traits.locator('dt').allTextContents()).join() !== '分布' ||
          await traits.locator('dl button').count() || await citation.getAttribute('aria-expanded') !== 'false') {
        problems.push('アカガシの分布と出典が独立していない');
      }
      await citation.click();
      const book = traits.getByRole('listitem').filter({ hasText: /日本の野生植物.*562/ });
      await book.waitFor({ timeout: 3000 });
      const notes = await book.locator('p').allTextContents();
      if (notes.join('/') !== '葉の見分け方　560頁（コナラ属の検索表）/分布　562頁（アカガシの種別解説）' ||
          await book.getByRole('link').count() !== 1 ||
          await traits.evaluate(section => section.scrollWidth > section.clientWidth)) {
        problems.push('アカガシの識別と分布が同じ書籍の正しい頁を参照できない');
      }
      await citation.click();
      if (await book.isVisible() || !await distribution.isVisible()) problems.push('出典だけを閉じられない');
      await collectionLink.click();
      await tab.waitForURL(origin + page.path + '#collection-insects', { timeout: 3000 });
      await hostLink.click();
      await tab.waitForURL(origin + page.path + '#host-insects', { timeout: 3000 });
    } catch (error) {
      problems.push(`写真付き植物詳細の確認に失敗: ${error.message.split('\n').slice(0, 4).join(' ')}`);
    }
  }
  if (page.plantTaxonomy) {
    try {
      const taxonomy = tab.getByRole('navigation', { name: '植物の分類', exact: true });
      const familyLink = { name: 'ブナ科 の植物を検索', exact: true };
      const family = taxonomy.getByRole('link', familyLink);
      await family.waitFor({ timeout: 10000 });
      const profile = tab.getByRole('region', { name: '特徴', exact: true });
      await profile.waitFor({ timeout: 10000 });
      const order = await tab.locator('main [data-route-page] :is(#basic-info, #related-insects, #plant-profile, #observation-map, #plant-network)').evaluateAll(
        (nodes) => nodes.map((node) => node.id).join(' '),
      );
      if (order !== 'basic-info related-insects plant-profile observation-map plant-network') {
        problems.push('関連昆虫、特徴、観察記録、関係図の表示順が正しくない: ' + order);
      }
      const profileLabels = await profile.locator('dt').allTextContents();
      if (await family.getAttribute('href') !== `/?tab=plants&pfamily=${E('ブナ科')}` ||
          await tab.getByRole('link', familyLink).count() !== 1 ||
          await tab.getByRole('link', { name: 'ブナ科', exact: true }).count() !== 0 ||
          profileLabels.some((label) => /^(目|科|属)$/.test(label.trim()))) {
        problems.push('植物の分類リンクが上部に集約されていない');
      }
    } catch (error) {
      problems.push(`植物詳細上部の分類を確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.mothDetail || page.observationGuide) {
    const isPlant = page.observationGuide;
    const route = tab.locator('main [data-route-page]');
    const quiz = route.locator(isPlant ? 'a[href*="focusPlant="]' : 'a[href*="focusInsect="]');
    const after = isPlant ? '#plant-network' : '#food-web';
    if (await quiz.count() !== 1 || !await quiz.isVisible() || !await quiz.evaluate((link, selector) =>
      Boolean(document.querySelector(selector)?.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING), after)) {
      problems.push('種別のクイズへのリンクが関係図より後に1か所だけ表示されていない');
    }
  }
  if (page.mothDetail) {
    const family = tab.locator('main [data-route-page] a[href*="classification="]').filter({ hasText: 'ヤママユガ科' });
    if (await family.count() !== 1 || !await family.isVisible() ||
        new URL(await family.getAttribute('href'), origin).searchParams.get('classification') !== 'ヤママユガ科') {
      problems.push('ヤママユガ科の分類検索リンクがないか重複している');
    }
    try {
      const hosts = tab.getByRole('region', { name: '食草・食樹', exact: true });
      const toggle = hosts.getByRole('button', { name: 'ハンノキの出典 1件', exact: true });
      await toggle.click({ timeout: 10000 });
      const citation = hosts.locator('a[href*="405403845X"]');
      await citation.waitFor({ timeout: 5000 });
      if (!/岸田/.test(await citation.innerText()) || await hosts.getByText(/件共通/).count()) {
        problems.push('ハンノキの出典から対応する文献を確認できない');
      }
      await toggle.click({ timeout: 5000 });
      // 詳細ページへ直接来た場合、植物から昆虫へ一度戻った後は一覧へ抜けられること。
      await hosts.getByRole('link', { name: 'ハンノキ', exact: true }).click({ timeout: 5000 });
      await tab.waitForURL(origin + '/plant/' + E('ハンノキ') + '/', { timeout: 10000 });
      const back = tab.getByRole('link', { name: /^(前のページへ|前のページに戻る)$/ });
      await back.click({ timeout: 10000 });
      await tab.waitForURL(origin + page.path, { timeout: 10000 });
      const listLink = tab.getByRole('link', { name: /^一覧(に戻る|へ)$/ });
      if (await listLink.getAttribute('href', { timeout: 10000 }) !== '/?tab=insects') {
        problems.push('昆虫詳細から一覧へ戻るリンクが植物詳細を指している');
      }
    } catch (error) {
      problems.push(`食草の個別出典と詳細間の戻り先を確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.hostDetail) {
    try {
      const [plant, publication, expected] = page.hostDetail;
      const hosts = tab.getByRole('region', { name: '食草・食樹', exact: true });
      if (page.collectionPlant) {
        const name = page.collectionPlant + 'の出典 1件';
        const collection = tab.getByRole('region', { name: '摂食未確認の植物との関係', exact: true });
        await collection.getByRole('button', { name, exact: true }).waitFor({ timeout: 10000 });
        if (await hosts.getByRole('button', { name, exact: true }).count()) {
          problems.push(page.collectionPlant + ' の発見記録が食草にも含まれている');
        }
      }
      const toggle = hosts.getByRole('button', { name: plant + 'の出典 1件', exact: true });
      await toggle.waitFor({ timeout: 10000 });
      if (await hosts.getByRole('button', { name: /記録の詳細/ }).count() ||
          await hosts.getByText(/件共通/).count() ||
          (page.hostCount && await hosts.getByRole('button', { name: /の出典 1件$/ }).count() !== page.hostCount)) {
        problems.push('各食草の行に出典が表示されていない');
      }
      await toggle.click({ timeout: 5000 });
      const panel = hosts.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
      const text = await panel.innerText({ timeout: 5000 });
      if (!await panel.isVisible() || !text.includes(publication) || !text.includes(expected) ||
          await panel.locator('a[href]').count() !== 1) {
        problems.push('植物の出典を開くと書名・文献リンクと頁または備考が一緒に表示されない');
      }
      await toggle.click({ timeout: 5000 });
      if (await panel.isVisible()) problems.push('食草の出典が閉じない');
    } catch (error) {
      problems.push(`食草の個別記録を確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.observationGuide) {
    try {
      // 観察ガイドと昆虫の一覧は植物名のすぐ下に続くので、ページ内リンクは置かない
      const related = tab.locator('#related-insects');
      const guide = related.locator('[data-plant-observation-guide]');
      if (!(await guide.locator('a').allTextContents()).includes('ヒロバクロサンカクモンヒメハマキ')) {
        problems.push('コナラの観察ガイドにドングリの掲載例がない');
      }
      if (await tab.locator('main a[href$="#related-insects"]').count()) problems.push('すぐ下の昆虫の一覧へ移動するリンクが残っている');
      // 一覧の見出しは関係ごとに1つ。種数は見出しにだけ出し、「すべて」では繰り返さない
      const heading = related.getByRole('heading', { name: /^食草・寄主\s*[(（]\d+種[)）]$/ });
      const all = related.locator('[data-plant-relation="host"]').getByRole('button', { name: /^すべて/ });
      if (await heading.count() !== 1 || await related.getByRole('heading', { name: '関連昆虫' }).count() ||
          (await all.innerText()).trim() !== 'すべて') {
        problems.push('関連昆虫の見出しまたは種数が重複している');
      }
      const [guideBox, headingBox] = [await guide.boundingBox(), await heading.boundingBox()];
      if (!guideBox || !headingBox || headingBox.y < guideBox.y + guideBox.height || headingBox.y - guideBox.y - guideBox.height > 80) {
        problems.push('観察ガイドの直後に関連昆虫の一覧が続いていない');
      }
    } catch (error) {
      problems.push(`観察ガイドと関連昆虫の見出しを確認できない: ${error.message.split('\n')[0]}`);
    }
    try {
      const list = tab.locator('#related-insects [data-plant-relation="host"]');
      const family = list.getByRole('combobox', { name: /科/ });
      const month = list.getByRole('combobox', { name: /月/ });
      const photos = list.getByRole('button', { name: /^写真あり/ });
      const cards = list.locator('section a[href]');
      const metadata = () => tab.evaluate(() => [
        location.href, document.title,
        ...Array.from(document.head.querySelectorAll(
          'link[rel="canonical"], link[hreflang], meta[name="description"], meta[name="robots"], script[type="application/ld+json"]',
        ), (node) => node.outerHTML),
      ].join('\n'));
      const all = list.getByRole('button', { name: /^すべて/ });
      const refine = list.getByRole('button', { name: /科・出現月・写真で絞る/ });
      await refine.waitFor({ timeout: 10000 });
      const before = await metadata();
      const original = await all.innerText();
      await list.getByRole('button', { name: /^蛾\s*\d/ }).click({ timeout: 5000 });
      await refine.click({ timeout: 5000 });
      await family.selectOption('シャクガ科', { timeout: 5000 });
      await month.selectOption('6', { timeout: 5000 });
      const juneCount = await cards.count();
      if (juneCount < 2 || !(await cards.allTextContents()).some((text) => text.includes('カギバアオシャク'))) {
        problems.push('コナラの6月のシャクガ科に該当する蛾が見つからない');
      }
      await photos.click({ timeout: 5000 });
      const withPhotos = await cards.count();
      if (!withPhotos || withPhotos >= juneCount || await photos.getAttribute('aria-pressed') !== 'true' ||
          Number((await photos.innerText()).match(/\d+/)?.[0]) !== withPhotos) {
        problems.push('科と出現月を保ったまま写真のある昆虫だけに絞り込めない');
      }
      const butterfly = list.getByRole('button', { name: /^蝶/ });
      if (/\d/.test(await butterfly.innerText()) || !await butterfly.isEnabled() ||
          Number((await all.innerText()).match(/\d+/)?.[0]) !== withPhotos) {
        problems.push('科が解除される分類群の件数と現在の検索結果が混在している');
      }
      if (before !== await metadata()) problems.push('植物内の絞り込みでURLまたはSEO情報が変わった');
      if (await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth > 2)) {
        problems.push('絞り込み欄が画面からはみ出している');
      }
      const filteredUrl = tab.url();
      await cards.first().click({ timeout: 5000 });
      await tab.getByRole('link', { name: /^(前のページへ|前のページに戻る)$/ }).click({ timeout: 10000 });
      await tab.waitForURL(filteredUrl, { timeout: 10000 });
      await photos.waitFor({ timeout: 10000 });
      if (await family.inputValue() !== 'シャクガ科' || await month.inputValue() !== '6' ||
          await photos.getAttribute('aria-pressed') !== 'true') {
        problems.push('昆虫から植物へ戻ると絞り込み条件が失われる');
      }
      await butterfly.click({ timeout: 5000 });
      if (await family.inputValue() || await month.inputValue() !== '6' ||
          await photos.getAttribute('aria-pressed') !== 'true' || !/\d/.test(await butterfly.innerText())) {
        problems.push('別の分類群に切り替えたときに科だけを解除して件数を再表示できない');
      }
      await list.getByRole('button', { name: '絞り込みをリセット' }).click({ timeout: 5000 });
      if (await all.innerText() !== original || await all.getAttribute('aria-pressed') !== 'true' ||
          await family.inputValue() || await month.inputValue() || await photos.getAttribute('aria-pressed') !== 'false' || !await cards.count()) {
        problems.push('リセット後にコナラの全分類群と初期条件に戻らない');
      }
    } catch (error) {
      problems.push(`植物内の昆虫絞り込みを確認できない: ${error.message.split('\n')[0]}`);
    }
  }
  if (page.quizFeedback) {
    try {
      await tab.getByRole('button', { name: '10問を始める' }).click({ timeout: 10000 });
      const options = tab.getByRole('group', { name: '選択肢' });
      const choices = options.getByRole('button');
      await choices.last().waitFor({ timeout: 25000 });
      if (await choices.count() !== 4) problems.push('クイズの選択肢が4つ表示されない');
      await choices.first().click();
      await options.getByRole('button', { name: /\s正解$/ }).waitFor({ timeout: 5000 });
      const redundant = tab.getByText(/^(正しいつながり|選んだ答え)[:：]/);
      if (await redundant.count() > 0) problems.push('回答済みの選択肢と同じ情報を繰り返し表示している');
      const detailsToggle = tab.getByRole('button', { name: /^(詳しい記録を見る|詳細を閉じる)$/ });
      if (await detailsToggle.count() !== 0) problems.push('クイズの回答欄に重複する詳細ボタンが表示される');
      for (const name of ['昆虫ページへ（別タブ）', '植物ページへ（別タブ）']) {
        const link = tab.getByRole('link', { name, exact: true });
        if (await link.count() !== 1) {
          problems.push(`クイズの回答欄に「${name}」が1件だけ表示されない`);
          continue;
        }
        const target = await link.getAttribute('target');
        const rel = (await link.getAttribute('rel') || '').split(/\s+/);
        if (target !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer')) {
          problems.push(`クイズ進捗を残す「${name}」の別タブ指定がない`);
        }
      }
      await tab.getByRole('button', { name: '次の問題' }).click();
      await tab.getByRole('heading', { name: '2/10', exact: true }).waitFor({ timeout: 5000 });
    } catch (error) {
      problems.push(`クイズの回答後表示を確認できない: ${error.message.split('\n')[0]}`);
    }
  }

  if (page.flowerCitation) {
    try {
      const hosts = tab.getByRole('region', { name: '食草・食樹', exact: true });
      const beech = hosts.getByRole('link', { name: 'ブナ', exact: true });
      const partBadge = beech.locator('xpath=following-sibling::*[1]');
      if (await partBadge.innerText({ timeout: 5000 }) !== '葉' || /幼虫/.test(await hosts.innerText())) {
        problems.push('食草名の直後に部位バッジがない、または幼虫との重複表記が残っている');
      }
      await tab.getByRole('button', { name: /^リョウブの出典/ }).click({ timeout: 10000 });
      const citation = tab.getByRole('link', { name: '池ノ上 利幸 (2008)', exact: true });
      await citation.waitFor({ timeout: 10000 });
      if (!(await citation.getAttribute('href'))?.includes('490264908X')) {
        problems.push('訪花の出典が文献のリンクを表示していない');
      }
    } catch (error) {
      problems.push(`訪花の出典に著者と刊行年が表示されない: ${error.message.split('\n')[0]}`);
    }
  }

  if (page.distributionRecords) {
    try {
      const panel = tab.locator('#distribution');
      await panel.getByRole('heading', { name: page.path.startsWith('/en/') ? 'Distribution records' : '分布記録' }).waitFor({ timeout: 10000 });
      for (const [text, expectedPage, expectedHref] of page.distributionRecords) {
        const row = panel.locator(':scope > div > ul > li').filter({ hasText: text });
        await row.getByRole('button', { name: page.path.startsWith('/en/') ? 'Sources (1)' : '出典 1件', exact: true }).click();
        if (!(await row.innerText()).includes(expectedPage) || !(await row.getByRole('link').getAttribute('href'))?.includes(expectedHref)) {
          problems.push('分布記録の出典ページまたはリンクが不一致: ' + text);
        }
        for (const id of ['#adult-season', '#ecology']) {
          if (await tab.locator(id).count() && (await tab.locator(id).innerText()).includes(text)) problems.push('分布記録が別の欄に混入: ' + text);
        }
      }
      await tab.reload({ waitUntil: 'domcontentloaded' });
      await tab.locator('#distribution').getByRole('heading').waitFor({ timeout: 30000 });
    } catch (error) {
      problems.push('分布記録を確認できない: ' + error.message.split('\n')[0]);
    }
  }

  if (page.seasonSources) {
    try {
      const panel = tab.locator('#adult-season');
      const cases = [
        ['関東周辺の平地・丘陵地', /日本の冬尺蛾[\s\S]*p\.\s*64/, /日本産蛾類標準図鑑/],
        ['関東地方周辺では12月中・下旬', /日本産蛾類標準図鑑\s*1[\s\S]*p\.\s*201/, /日本の冬尺蛾/],
      ];
      for (const [description, expected, unrelated] of cases) {
        const row = panel.getByRole('listitem').filter({ hasText: description });
        const toggle = row.getByRole('button', { name: '出典 1件', exact: true });
        await toggle.waitFor({ timeout: 10000 });
        const rightAligned = await row.evaluate((node) => {
          const layout = node.querySelector(':scope > div');
          const text = layout?.querySelector('p[id]');
          const button = layout?.querySelector(':scope > button');
          if (!text || !button || button.getAttribute('aria-describedby') !== text.id) return false;
          const rowRect = layout.getBoundingClientRect();
          const buttonRect = button.getBoundingClientRect();
          return getComputedStyle(layout).display === 'grid' &&
            Math.abs(rowRect.right - buttonRect.right) < 1 &&
            Math.abs(rowRect.top - buttonRect.top) < 1;
        });
        if (!rightAligned) problems.push('発生時期の出典ボタンが対応する本文の右端にない');
        await toggle.click();
        const citations = await row.getByRole('list', { name: '出典 1件', exact: true }).innerText();
        if (!expected.test(citations) || unrelated.test(citations)) {
          problems.push(`発生時期「${description}」に別の出典が表示されるか、ページが欠けている`);
        }
      }
    } catch (error) {
      problems.push(`発生時期と出典の対応を確認できない: ${error.message.split('\n')[0]}`);
    }
  }

  if (page.seasonMonths) {
    const panel = tab.locator('#adult-season');
    try {
      await panel.getByText(page.seasonText).waitFor({ timeout: 10000 });
      for (const [label, months] of [['発生期', page.seasonMonths], ['月幅のある記述', page.fuzzyMonths || []]]) {
        const cells = panel.locator(`[title$=" (${label})"]`);
        const painted = await cells.evaluateAll((nodes) => nodes.map((node) => Number.parseInt(node.title, 10)));
        if (painted.length !== 3 * months.length || months.some((month) => painted.filter((value) => value === month).length !== 3)) {
          problems.push(`${label}の着色が本文と不一致（${painted.join(', ')}）`);
        }
      }
      if (page.ecologyText) {
        const ecology = await tab.locator('#ecology').innerText();
        if (!page.ecologyText.test(ecology) || page.seasonText.test(ecology)) problems.push('越冬態と出現時期の欄が不一致');
      }
    } catch (error) {
      problems.push(`年をまたぐ発生時期を確認できない: ${error.message.split('\n')[0]}`);
    }
  }

  if (page.pairedSources) {
    try {
      const hosts = tab.getByRole('region', { name: '食草・食樹', exact: true });
      const toggle = hosts.getByRole('button', { name: 'アラカシの出典 2件', exact: true });
      await toggle.press('Enter', { timeout: 5000 });
      const refs = await toggle.locator('xpath=../..').getByRole('list', { name: '出典 2件', exact: true }).innerText();
      if (!refs.includes('原色日本蝶類幼虫大図鑑') || !refs.includes('日本産蝶類標準図鑑')) {
        problems.push('アラカシの食草欄で2文献を展開できない');
      }
      await toggle.press('Enter');
      if (await toggle.getAttribute('aria-expanded') !== 'false') problems.push('アラカシの出典が閉じない');
    } catch (error) {
      problems.push(`2文献を確認できない: ${error.message.split('\n').slice(0, 4).join(' ')}`);
    }
  }
  if (page.plantSources) {
    const host = tab.getByRole('region', { name: '食草・食樹', exact: true });
    const collection = tab.getByRole('region', { name: '摂食未確認の植物との関係', exact: true });
    const control = { name: 'ウラジロガシの出典 1件', exact: true };
    const toggle = host.getByRole('button', control);
    try {
      await toggle.waitFor({ timeout: 5000 });
      const row = toggle.locator('xpath=../..');
      const settings = await row.getByRole('group', { name: '観察条件' }).first().innerText();
      if (!settings.includes('野外') || !settings.includes('飼育') || await toggle.getAttribute('aria-expanded') !== 'false') {
        problems.push('植物の行に観察条件が並んでいない、または出典が初期表示で開いている');
      }
      await toggle.press('Enter');
      const sources = await row.getByRole('list', { name: '出典 1件', exact: true }).innerText();
      if (await toggle.getAttribute('aria-expanded') !== 'true' || !sources.includes('IRATSUME') || sources.includes('日本産蝶類標準図鑑')) {
        problems.push('ウラジロガシの野外・飼育の出典が採集記録と混ざっている');
      }
      const found = collection.getByRole('button', control);
      await found.press('Enter', { timeout: 5000 });
      const other = await found.locator('xpath=../..').getByRole('list', { name: '出典 1件', exact: true }).innerText();
      if (!other.includes('日本産蝶類標準図鑑') || !other.includes('105') || other.includes('IRATSUME')) {
        problems.push('ウラジロガシの摂食未確認の出典と頁が正しくない');
      }
      await found.press('Enter');
      if (await found.getAttribute('aria-expanded') !== 'false') problems.push('採集記録の出典を閉じられない');
      await toggle.press('Enter');
      if (await toggle.getAttribute('aria-expanded') !== 'false') problems.push('植物の出典を閉じられない');

      const related = tab.locator('#related-insects');
      const relatedToggle = related.getByRole('button', { name: /ウラジロガシを利用する昆虫 [0-9]+種/ });
      await relatedToggle.waitFor({ timeout: 10000 });
      if (/写真あり[0-9]+種/.test(await related.innerText())) problems.push('関連昆虫に写真付きの種数が重複表示されている');
      const wasOpen = await relatedToggle.getAttribute('aria-expanded');
      await relatedToggle.click();
      if (await relatedToggle.getAttribute('aria-expanded') === wasOpen) problems.push('関連昆虫の行を開閉できない');

      const season = tab.locator('#adult-season');
      const seasonRow = season.getByRole('listitem').filter({
        has: tab.getByRole('button', { name: /^出典 [0-9]+件$/ }),
      }).first();
      await seasonRow.getByRole('button', { name: /^出典 [0-9]+件$/ }).click();
      if (await seasonRow.getByRole('list', { name: /^出典 [0-9]+件$/ }).count() !== 1) {
        problems.push('発生時期の出典を同じ形式で開けない');
      }
    } catch (error) {
      problems.push(`植物ごとの出典を確認できない: ${error.message.split('\n').slice(0, 4).join(' ')}`);
    }
  }
  await context.close();
  return { problems, ms: Date.now() - startedAt };
}

async function checkTextTooltips(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route(/^https?:/, (route) => route.abort());
  const tab = await context.newPage();
  const startedAt = Date.now();
  try {
    const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(
      fs.readFileSync(path.join(ROOT, 'src/utils/textTooltip.js'), 'utf8'),
    ).toString('base64');
    const problems = await tab.evaluate(async (url) => {
      const { createTextTooltip } = await import(url);
      const errors = [];
      for (const value of ['クヌギ & <文字>', '<b data-audit-probe="tooltip">safe</b>', 7, null]) {
        const label = createTextTooltip(value);
        if (!(label instanceof HTMLElement)) errors.push('label is not an HTMLElement');
        else {
          document.body.append(label);
          if (label.textContent !== String(value ?? '')) errors.push('label text changed');
          if (label.childElementCount !== 0 || label.querySelector('[data-audit-probe]')) errors.push('label markup was parsed');
          label.remove();
        }
      }
      return errors;
    }, moduleUrl);
    return { problems, ms: Date.now() - startedAt };
  } finally {
    await context.close();
  }
}

export async function runBrowserSmoke() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('dist がありません。先に npm run build を実行してください');
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  let failures = 0;
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
      for (const page of PAGES) {
        const { problems, ms } = await checkPage(browser, origin, page, viewport);
        const label = `${viewport.width < 600 ? 'スマホ' : 'PC'} ${page.name}`;
        if (problems.length) {
          failures += 1;
          console.error(`[smoke-browser] NG ${label}\n  - ${problems.join('\n  - ')}`);
        } else {
          console.log(`[smoke-browser] ok ${label} (${ms}ms)`);
        }
      }
    }
    await runDisplaySmoke(browser, origin);
    await checkListPageOnDirectVisit(browser, origin);
    const { checkMobileResults } = await import('./lib/mobileResultsSmoke.mjs');
    await checkMobileResults(browser, origin);
    await checkCollectionEvidence(browser, origin);
    await checkObservationMaps(browser, origin);
    await checkProfileAdLoading(browser, origin);
    const { checkPlantFirstPaint } = await import('./check-profile-first-paint.mjs');
    await checkPlantFirstPaint(browser, origin);
    const tooltipResult = await checkTextTooltips(browser);
    if (tooltipResult.problems.length) {
      failures += 1;
      console.error(`[smoke-browser] NG テキストtooltip\n  - ${tooltipResult.problems.join('\n  - ')}`);
    } else {
      console.log(`[smoke-browser] ok テキストtooltip (${tooltipResult.ms}ms)`);
    }
  } finally {
    await browser.close();
    server.close();
  }
  return failures;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runBrowserSmoke()
    .then((failures) => {
      if (failures) {
        console.error(`[smoke-browser] ${failures}件の画面で問題が見つかりました`);
        process.exit(1);
      }
      console.log('[smoke-browser] すべての画面が正常に表示されました');
    })
    .catch((error) => { console.error(error); process.exit(1); });
}
