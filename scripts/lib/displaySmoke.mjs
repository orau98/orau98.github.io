import assert from 'node:assert/strict';

// 昆虫一覧ではPCの見出し行、植物一覧ではスマホの絞り込みシートを検査する。
export async function runDisplaySmoke(browser, origin) {
  for (const { path, prefix, mobile } of [
    { path: '/', prefix: 'i', mobile: false },
    { path: '/en/?tab=plants', prefix: 'p', mobile: true },
  ]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
      locale: mobile ? 'en-US' : 'ja-JP', hasTouch: mobile, serviceWorkers: 'block',
    });
    try {
      await context.route((url) => url.origin !== origin, (route) => route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
      const scope = mobile ? page.getByRole('dialog', { name: 'Filters' }) : page;
      if (mobile) await page.getByRole('button', { name: 'Filters', exact: true }).click();
      const trigger = scope.getByRole('button', { name: mobile ? 'Display settings' : '表示設定', exact: true });
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
      const panel = page.locator(`[id="${await trigger.getAttribute('aria-controls')}"]`);
      assert.equal(await panel.isVisible(), false);
      await trigger.press('Enter');
      await panel.waitFor({ state: 'visible' });
      assert.equal(await trigger.getAttribute('aria-expanded'), 'true');

      const compact = panel.getByRole('button', { name: mobile ? 'Compact' : 'コンパクト', exact: true });
      const sort = panel.getByRole('combobox', { name: mobile ? 'Sort' : '並び替え', exact: true });
      const perPage = panel.getByRole('combobox', { name: mobile ? 'Per page' : '表示件数', exact: true });
      await compact.click();
      await page.waitForURL((url) => url.searchParams.get(prefix + 'view') === 'compact');
      await sort.selectOption('name');
      await page.waitForURL((url) => url.searchParams.get(prefix + 'sort') === 'name');
      await perPage.selectOption('20');
      await page.waitForURL((url) => url.searchParams.get(prefix + 'per') === '20');

      await compact.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
      assert.ok(await trigger.evaluate((el) => document.activeElement === el), '表示設定にフォーカスが戻る');
      await trigger.click();
      await panel.waitFor({ state: 'visible' });
      assert.equal(await compact.getAttribute('aria-pressed'), 'true');
      assert.equal(await sort.inputValue(), 'name');
      assert.equal(await perPage.inputValue(), '20');
      if (mobile) {
        await scope.getByRole('button', { name: /^Show .+ results$/ }).click();
        await scope.waitFor({ state: 'hidden' });
        assert.equal(new URL(page.url()).searchParams.get('tab'), 'plants');
      }
      console.log('[smoke-browser] ok 表示設定 ' + path);
    } finally {
      await context.close();
    }
  }
}
