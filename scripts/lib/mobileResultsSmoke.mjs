import assert from 'node:assert/strict';

// Check the actual text boxes. A match in textContent can still be hidden by ellipsis or a line clamp.
function countVisible(cards) {
  let withName = 0;
  let visible = 0;
  for (const card of cards.slice(0, 24)) {
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    let found = false;
    let shown = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.data.indexOf('コナラ');
      if (start < 0 || node.parentElement.closest('h3')) continue;
      found = true;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + 3);
      const boxes = [...range.getClientRects()];
      if (!boxes.length) continue;
      let fits = true;
      for (let el = node.parentElement; el && el !== card.parentElement; el = el.parentElement) {
        const style = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (style.visibility === 'hidden' ||
            (style.overflowX !== 'visible' && boxes.some(b => b.left < r.left - 1 || b.right > r.right + 1)) ||
            (style.overflowY !== 'visible' && boxes.some(b => b.top < r.top - 1 || b.bottom > r.bottom + 1))) fits = false;
      }
      if (fits) shown = true;
    }
    if (found) withName++;
    if (shown) visible++;
  }
  return { cards: Math.min(cards.length, 24), withName, visible, width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth };
}

export async function checkMobileResults(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/?q=' + encodeURIComponent('コナラ'));
    const cards = page.locator('#panel-insects article');
    await cards.nth(23).waitFor({ state: 'attached' });
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const result = await cards.evaluateAll(countVisible);
      console.log('[mobile-results]', JSON.stringify(result));
      assert.equal(result.cards, 24);
      assert.ok(result.visible >= 10, 'コナラの表示件数が少なすぎます');
      assert.equal(result.withName, result.visible);
      assert.ok(result.overflow <= 1);
    }
    // Stub only the OS boundary. Never open an actual share sheet or post anything.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: async () => {
        throw new DOMException('Unavailable', 'NotAllowedError');
      } });
    });
    for (const [group, name, graph] of [['moth', 'コナラキバガ', '#food-web'], ['plant', 'ミカワスブタ', '#plant-network']]) {
      await page.goto(origin + '/' + group + '/' + encodeURIComponent(name) + '/');
      const body = page.locator('main [data-route-page]');
      await body.getByText('このページを共有', { exact: true }).first().waitFor();
      const info = { name, graph: await body.locator(graph).count(), missingPhoto: (await body.innerText()).includes('写真はまだ登録されていません'), top: Math.round((await body.locator('h1').first().boundingBox()).y) };
      console.log('[mobile-profile]', JSON.stringify(info));
      assert.equal(info.graph, 0);
      assert.equal(info.missingPhoto, false);
      const share = body.locator('#share');
      const fallback = share.locator('[data-share-alternatives] button').first();
      const native = share.getByRole('button', { name: '端末の共有メニューで共有' });
      await native.waitFor();
      assert.equal(await fallback.isVisible(), false);
      await native.tap();
      await fallback.waitFor({ state: 'visible', timeout: 5000 });
      console.log('[share-fallback]', name, 'ok');
    }
  } finally {
    await context.close();
  }
}
