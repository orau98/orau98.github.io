import assert from 'node:assert/strict';

const SITE = 'https://orau98.github.io';
const LOCALES = ['ja', 'en'];
const PAPER = '日本産タマムシ大図鑑';
const COLLECTION = '[data-plant-relation="collection"]';
const PROFILE = '#root[data-static-profile] [data-profile-body]';
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1366, height: 900 };
const TARGETS = [
  { insect: 'オキナワツマキヒラタチビタマムシ', plant: 'アマシバ', sourcePlant: 'アマシバ' },
  { insect: 'リュウキュウナガタマムシ', plant: 'クワノハエノキ', sourcePlant: 'リュウキュウエノキ' },
  { insect: 'コウヨウナガタマムシ', plant: 'ヤチダモ', sourcePlant: 'ヤチダモ' },
];
const PARTS = {
  insect: { category: 'beetle', ordinary: 'section.host-plants' },
  plant: { category: 'plant', ordinary: '[data-plant-relation="use"]' },
};

export function collectionProfilePath(locale, kind, name) {
  return `${locale === 'en' ? '/en' : ''}/${PARTS[kind].category}/${encodeURIComponent(name)}/`;
}

export function collectionSitemapChecks() {
  return LOCALES.flatMap((locale) => Object.entries(PARTS).map(([kind, { category }]) => ({
    file: `/sitemap-${locale === 'en' ? 'en-' : ''}${category}.xml`,
    urls: TARGETS.map((row) => SITE + collectionProfilePath(locale, kind, row[kind])),
  })));
}

export function assertSingleSitemapLoc(xml, expected) {
  const locations = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((match) => match[1]);
  assert.equal(locations.filter((value) => value === expected).length, 1, `sitemap must contain ${expected} exactly once`);
}

async function verifySitemaps(origin) {
  const load = async (pathname) => {
    const response = await fetch(origin + pathname);
    assert.equal(response.status, 200, pathname);
    return response.text();
  };
  const index = await load('/sitemap.xml');
  for (const { file, urls } of collectionSitemapChecks()) {
    assertSingleSitemapLoc(index, SITE + file);
    const xml = await load(file);
    for (const url of urls) assertSingleSitemapLoc(xml, url);
  }
}

async function openProfile(tab, origin, pathname) {
  const response = await tab.goto(origin + pathname, { waitUntil: 'domcontentloaded' });
  assert.equal(response?.status(), 200, pathname);
  assert.equal(new URL(tab.url()).pathname, pathname, 'unexpected redirect or fallback');
}

async function countLinksTo(scope, expectedPath) {
  return scope.locator('a[href]').evaluateAll((links, { expectedPath, site }) => links.filter((link) => {
    const url = new URL(link.href);
    return (url.origin === location.origin || url.origin === site)
      && url.pathname === expectedPath && !url.search && !url.hash;
  }).length, { expectedPath, site: SITE });
}

async function checkStaticProfile(tab, origin, row, locale, kind, { legacy = false } = {}) {
  const counterpart = kind === 'insect' ? 'plant' : 'insect';
  const pathname = collectionProfilePath(locale, kind, legacy ? row.sourcePlant : row[kind]);
  const expectedLink = collectionProfilePath(locale, counterpart, row[counterpart]);
  await openProfile(tab, origin, pathname);
  assert.equal(await tab.locator('html').getAttribute('lang'), locale, pathname);
  assert.deepEqual(await tab.locator('head link[rel=canonical]').evaluateAll(
    (links) => links.map((link) => link.getAttribute('href')),
  ), [SITE + pathname], `canonical: ${pathname}`);
  if (!legacy) {
    const links = await tab.locator('head link[rel=alternate][hreflang]').evaluateAll((items) =>
      items.map((link) => [link.hreflang, link.getAttribute('href')]),
    );
    for (const language of LOCALES) assert.deepEqual(
      links.filter(([lang]) => lang === language),
      [[language, SITE + collectionProfilePath(language, kind, row[kind])]],
      `localized canonical pair: ${pathname} ${language}`,
    );
  }

  const qualifier = locale === 'ja' ? /摂食を示すものではありません/ : /do not establish feeding/;
  // Keep collection records separate from feeding in both initial profiles.
  if (!legacy || kind === 'insect') {
    const profile = tab.locator(PROFILE);
    const firstPaint = profile.locator(kind === 'insect' ? COLLECTION : '#collection-insects');
    await firstPaint.getByRole('heading').waitFor({ state: 'visible', timeout: 10000 });
    assert.match(await firstPaint.innerText(), qualifier, pathname);
    assert.equal(await countLinksTo(firstPaint, expectedLink), 1, `first-paint evidence link: ${pathname}`);
    assert.equal(await countLinksTo(profile.locator('[data-plant-relation="host"]'), expectedLink), 0,
      `first-paint feeding false positive: ${pathname}`);
  }

  // The React first paint has a JS toggle; the full evidence is accessible without JS
  // through the native details control in the generated noscript supplement.
  const supplement = tab.locator('noscript[data-profile-supplement] > details');
  await supplement.locator('summary').click({ timeout: 10000 });
  const evidence = supplement.locator(COLLECTION);
  await evidence.getByRole('heading').waitFor({ state: 'visible', timeout: 10000 });
  const text = await evidence.innerText();
  assert.match(text, qualifier, pathname);
  assert.ok(text.includes(PAPER), `visible primary source: ${pathname}`);
  if (kind === 'insect') assert.ok(text.includes(row.sourcePlant), `original plant name: ${pathname}`);
  assert.equal(await countLinksTo(evidence, expectedLink), 1, `supplement evidence link: ${pathname}`);
  const ordinary = supplement.locator(PARTS[kind].ordinary);
  assert.equal(await countLinksTo(ordinary, expectedLink), 0, `supplement feeding false positive: ${pathname}`);
  if (kind === 'plant') {
    const positive = row.plant === 'アマシバ' ? collectionProfilePath(locale, 'insect', 'カタスジナガタマムシ') : null;
    assert.ok(positive ? await countLinksTo(ordinary, positive) : await ordinary.locator('a').count(),
      `supplement feeding positive: ${pathname}`);
  }
}

async function checkStaticProfiles(browser, origin) {
  const context = await browser.newContext({ viewport: MOBILE, javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    await context.route((url) => url.origin !== origin, (route) => route.abort());
    const tab = await context.newPage();
    for (const row of TARGETS) {
      for (const locale of LOCALES) {
        for (const kind of Object.keys(PARTS)) await checkStaticProfile(tab, origin, row, locale, kind);
      }
    }
    // The old Japanese display-name page still resolves without turning a collection into feeding.
    await checkStaticProfile(tab, origin, TARGETS[1], 'ja', 'plant', { legacy: true });
  } finally {
    await context.close();
  }
}

export async function checkCollectionGraphs(browser, origin) {
  const row = TARGETS[0];
  const graphChecks = [
    { kind: 'plant', selector: '#plant-network', positive: 'カタスジナガタマムシ', absent: row.insect },
    { kind: 'insect', selector: '#food-web', positive: 'リュウキュウハイノキ', absent: row.plant },
  ];
  for (const [locale, viewport] of [['ja', MOBILE], ['en', DESKTOP]]) {
    const context = await browser.newContext({ viewport, locale: locale === 'ja' ? 'ja-JP' : 'en-US', serviceWorkers: 'block' });
    try {
      await context.route((url) => url.origin !== origin, (route) => route.abort());
      const tab = await context.newPage();
      for (const { kind, selector, positive, absent } of graphChecks) {
        const pathname = collectionProfilePath(locale, kind, row[kind]);
        await openProfile(tab, origin, pathname);
        await tab.waitForFunction(() => !document.querySelector('[data-prerendered-snapshot]'));
        const graph = tab.locator(selector);
        await graph.scrollIntoViewIfNeeded();
        if (kind === 'plant') {
          await graph.getByRole('button', { name: locale === 'ja' ? '関係図を開く' : 'Show network' }).click({ timeout: 5000 });
        }
        await graph.locator('[data-network-canvas] canvas').first().waitFor({ timeout: 15000 });
        await graph.getByRole('button', { name: locale === 'ja' ? '種の一覧' : 'Species list', exact: true }).click();
        const species = graph.locator('[data-network-list]:visible').getByRole('button');
        await species.getByText(positive, { exact: true }).waitFor({ timeout: 10000 });
        assert.equal(await species.getByText(absent, { exact: true }).count(), 0, `collection shown in food web: ${pathname}`);
      }
    } finally {
      await context.close();
    }
  }
}

export async function checkCollectionEvidence(browser, origin) {
  await verifySitemaps(origin);
  await checkStaticProfiles(browser, origin);
  await checkCollectionGraphs(browser, origin);
  console.log('[smoke-browser] ok 採集植物: 日英12正規URL、和名旧URL、4サイトマップ、日英の関係図');
}
