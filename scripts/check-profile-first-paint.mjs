#!/usr/bin/env node
// Exercise the HTML shipped by Pages, the data-loading snapshot and the interactive profile.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { startServer } from './lib/distServer.mjs';

const profiles = [
  { type: 'moth', name: 'アカネシャチホコ', latin: 'Peridea lativitta', image: true },
  { type: 'plant', name: 'ミズナラ', latin: 'Quercus crispula', image: false },
];
const viewports = [{ width: 390, height: 844 }, { width: 1366, height: 900 }];
const initial = '#root[data-static-profile] [data-profile-body]';
const snapshot = '[data-prerendered-snapshot]';
const interactive = 'main [data-route-page]';

function gate() {
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  return { waiting, release };
}

async function readLayout(tab, container, profile, english) {
  const body = tab.locator(container);
  const heading = body.locator('h1');
  await heading.waitFor({ state: 'visible' });
  const card = body.locator(profile.type === 'moth' ? '#host-plants' : '#plant-profile');
  await card.locator('h2').first().waitFor({ state: 'visible' });
  // Profile details and the image index can arrive independently of the species record.
  const image = body.locator('#plant-photos img').first();
  if (profile.image) {
    await image.waitFor({ state: 'visible' });
    await image.evaluate(img => img.decode());
  }
  // The deferred application script is deliberately paused on the first pass.
  // Global fonts.ready can wait for the whole document to finish loading.
  await heading.evaluate(async el => {
    const style = getComputedStyle(el);
    await document.fonts.load(style.fontSize + ' ' + style.fontFamily, el.textContent);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await tab.locator('h1:visible').count(), 1, 'visible species headings');
  const header = tab.getByRole('banner');
  assert.equal(await header.count(), 1, 'visible site headers');
  assert.match(await header.innerText(), english ? /Host Plants/i : /昆虫植物図鑑/, 'site brand');
  const themeIcon = header.locator('button[title*="テーマ"] svg:visible, button[title*="theme"] svg:visible');
  assert.equal(await themeIcon.count(), 1, 'theme toggle icon');
  const themeColor = await themeIcon.evaluate(el => getComputedStyle(el).color);
  assert.equal(await tab.getByRole('heading', {
    name: /^(基本情報|よくある疑問|詳細説明|Overview|Summary|Frequently asked questions)$/i,
  }).count(), 0, 'visible headings from the alternate SEO layout');
  const compact = text => text.replace(/\s/g, '');
  const title = compact(await heading.innerText());
  assert.ok(title.includes(compact(english ? profile.latin : profile.name)), 'expected species title: ' + title);
  const cardText = compact(await card.innerText());
  if (profile.type === 'moth') {
    // Without flower-visit records, one heading names the host plants and carries their count.
    assert.match(cardText, english ? /^Hostplants\d+plants/i : /^食草・食樹\d+件/);
    assert.doesNotMatch(cardText, english ? /flowervisits/i : /訪花/);
    assert.equal(await card.locator('h3').filter({ hasText: english ? /^Host plants$/i : /^食草・食樹$/ }).count(), 0,
      'the host-plant heading should appear once');
    assert.match(cardText, english ? /Quercuscrispula/i : /ミズナラ/);
  } else {
    assert.match(cardText, english ? /PlantProfile/i : /特徴/);
    assert.match(cardText, /南千島・北海道・本州/);
    assert.match(cardText, /ブナなどと混生/);
    assert.doesNotMatch(cardText, /落葉高木|幹高は最大/);
    if (!english) {
      const basic = body.locator('#basic-info');
      assert.equal(await basic.locator('details summary').isVisible(), true, 'alias toggle');
      assert.equal(await basic.locator('details p').isVisible(), false, 'aliases initially collapsed');
      const identity = compact(await basic.textContent());
      assert.match(identity, /オオナラ、オオミノミズナラ、ナガバミズナラ/);
      assert.match(identity, /Quercuscrispula/);
    }
  }

  const crumb = body.getByRole('navigation', { name: english ? 'Breadcrumb' : 'パンくずリスト', includeHidden: true });
  assert.equal(await crumb.count(), 1, 'breadcrumb landmark');
  assert.equal(await crumb.isVisible(), tab.viewportSize().width >= 768, 'responsive breadcrumb');
  const breadcrumb = await crumb.isVisible() ? compact(await crumb.innerText()) : '';
  if (breadcrumb) assert.ok(breadcrumb.includes(title), 'breadcrumb names this species');
  const boxes = {
    season: profile.type === 'moth' ? await body.locator('#adult-season h2').boundingBox() : null,
    header: await header.boundingBox(),
    heading: await heading.boundingBox(),
    relatedHeading: profile.type === 'plant' ? await body.locator('#related-insects h2').first().boundingBox() : null,
    detailHeading: await card.locator('h2').first().boundingBox(),
    breadcrumb: await crumb.boundingBox(),
    photo: profile.image ? await image.boundingBox() : null,
  };
  if (profile.type === 'plant') {
    assert.ok(boxes.relatedHeading && boxes.relatedHeading.y < boxes.detailHeading.y, 'related insects precede the profile');
  }
  if (!profile.image) {
    assert.equal(await body.locator('#plant-photos').count(), 0, 'an unpictured species should have no hero image or empty frame');
    assert.doesNotMatch(await body.innerText(), /写真はまだ登録されていません|No photographs/i, 'an unpictured species should have no photo notice');
  }
  const photoUrl = profile.image ? await image.evaluate(img => new URL(img.currentSrc).pathname) : '';
  const detailHeading = compact(await card.locator('h2').first().innerText());
  const colors = await card.locator('h2').first().evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).fontSize]);
  if (profile.type === 'moth') assert.ok(boxes.season, 'adult season appears with the host plant');
  return { title, detailHeading, photoUrl, breadcrumb, boxes, colors, themeColor };
}

function compare(initialLayout, current, phase) {
  assert.deepEqual(current.colors, initialLayout.colors, phase + ' heading style');
  for (const key of ['title', 'detailHeading', 'photoUrl', 'breadcrumb', 'themeColor']) {
    assert.equal(current[key], initialLayout[key], phase + ' changed ' + key);
  }
  for (const [element, reference] of Object.entries(initialLayout.boxes)) {
    const after = current.boxes[element];
    assert.equal(Boolean(after), Boolean(reference), phase + ' changed visibility of ' + element);
    if (!reference) continue;
    for (const axis of ['x', 'y', 'width', 'height']) {
      assert.ok(Math.abs(after[axis] - reference[axis]) <= 3,
        `${phase}: ${element} ${axis} changed from ${reference[axis]} to ${after[axis]}`);
    }
  }
}

async function verifyPage(browser, origin, profile, english, viewport) {
  const url = origin + (english ? '/en' : '') + '/' + profile.type + '/' + encodeURIComponent(profile.name) + '/';
  const context = await browser.newContext({ viewport, colorScheme: viewport.width < 768 ? 'dark' : 'light', serviceWorkers: 'block', locale: english ? 'en-US' : 'ja-JP' });
  try {
    const tab = await context.newPage();
    tab.setDefaultTimeout(15000);
    const errors = [];
    tab.on('pageerror', error => errors.push(error.message));
    let scripts, data;
    await context.route('**/*', async route => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin !== origin) return route.abort();
      if (requestUrl.pathname.startsWith('/assets/') && requestUrl.pathname.endsWith('.js')) await scripts.waiting;
      if (requestUrl.pathname.startsWith('/assets/data-lite/')) await data.waiting;
      await route.continue();
    });

    for (const navigation of ['open', 'reload']) {
      scripts = gate();
      data = gate();
      const label = [navigation, english ? 'en' : 'ja', profile.name, viewport.width].join(' ');
      const deadline = setTimeout(() => { void tab.close().catch(() => {}); }, 60000);
      console.log('[profile-first-paint] checking ' + label);
      try {
        const result = navigation === 'open'
          ? await tab.goto(url, { waitUntil: 'commit' }) : await tab.reload({ waitUntil: 'commit' });
        assert.equal(result.status(), 200, 'static profile HTTP status');
        await tab.locator('#root[data-static-profile] [data-profile-header]').waitFor({ state: 'visible' });
        const before = await readLayout(tab, initial, profile, english);
        // Sample painted frames as well as the stable checkpoints. A one-frame
        // blank or second title is invisible to a final-DOM-only assertion.
        await tab.evaluate(({ type, image }) => {
          window.profileFrameErrors = [];
          window.firstProfileHeading = document.querySelector('[data-profile-body] h1');
          window.firstProfilePhoto = document.querySelector('[data-profile-body] #plant-photos img');
          function observe() {
            const visible = selector => [...document.querySelectorAll(selector)].filter(el =>
              el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getClientRects().length).length;
            const headings = visible('h1'), headers = visible('header:not(main header)');
            const cards = visible(type === 'moth' ? '#host-plants h2' : '#plant-profile h2');
            const photos = visible('#plant-photos img');
            if ((headings !== 1 || headers !== 1 || cards !== 1 || (image && !photos)) && !window.profileFrameErrors.length) {
              window.profileFrameErrors.push({ headings, headers, cards, photos });
            }
            requestAnimationFrame(observe);
          }
          requestAnimationFrame(observe);
        }, profile);
        scripts.release();
        await tab.locator('#root[data-profile-hydrated]').waitFor({ state: 'attached' });
        assert.ok(await tab.evaluate(() => {
          const body = document.querySelector('[data-prerendered-snapshot]');
          return body?.querySelector('h1') === window.firstProfileHeading
            && body.querySelector('#plant-photos img') === window.firstProfilePhoto;
        }), 'hydration must reuse the painted heading and photo');
        compare(before, await readLayout(tab, snapshot, profile, english), label + ' waiting for data');
        data.release();
        await tab.locator(snapshot).waitFor({ state: 'detached' });
        compare(before, await readLayout(tab, interactive, profile, english), label + ' interactive');
        assert.deepEqual(await tab.evaluate(() => window.profileFrameErrors), [], 'header/title changed between checkpoints');
        assert.deepEqual(errors, [], 'browser exceptions');
        console.log('[profile-first-paint] ok ' + label);
      } catch (error) {
        throw new Error(label + ': ' + error.message, { cause: error });
      } finally {
        clearTimeout(deadline);
        scripts.release();
        data.release();
      }
    }
  } finally {
    await context.close();
  }
}

// PRs skip responsive images. Check the unpictured plant there as well as in the full deploy check.
export async function checkPlantFirstPaint(browser, origin) {
  const plant = profiles.find(profile => profile.type === 'plant');
  for (const english of [false, true]) {
    for (const viewport of viewports) await verifyPage(browser, origin, plant, english, viewport);
  }
}

async function main() {
  const browser = await chromium.launch();
  const server = await startServer();
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const failures = [];
    for (const profile of profiles) {
      for (const english of [false, true]) {
        for (const viewport of viewports) {
          try {
            await verifyPage(browser, origin, profile, english, viewport);
          } catch (error) {
            console.error(error.message);
            failures.push(error);
          }
        }
      }
    }
    if (failures.length) throw new AggregateError(failures, 'Profile rendering failed in ' + failures.length + ' configurations');
  } finally {
    server.close();
    await browser.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
