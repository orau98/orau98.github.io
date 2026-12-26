const E = encodeURIComponent;

// モックの広告配信で、離れた位置では読み込まず、スクロール時にだけ既存の枠へ
// リクエストすることを検証する。Google への通信や本番の広告表示は発生しない。
export async function checkProfileAdLoading(browser, origin) {
  const testOrigin = 'https://ads-test.invalid';
  const scriptPrefix = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const tab = await context.newPage();
  try {
    // 片付け中も新しい外部リクエストを通さない。
    await context.route('**/*', (route) => route.abort());
    await tab.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === testOrigin) {
        const response = await route.fetch({ url: origin + url.pathname + url.search });
        await route.fulfill({ response });
        return;
      }
      if (url.href.startsWith(scriptPrefix)) {
        await route.fulfill({
          contentType: 'application/javascript',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: `window.adsbygoogle = {
            push: function () {
              const slot = document.querySelector('ins.adsbygoogle:not([data-adsbygoogle-status])');
              if (slot) slot.setAttribute('data-adsbygoogle-status', 'done');
            }
          };`,
        });
        return;
      }
      await route.abort();
    });
    await tab.goto(`${testOrigin}/plant/${E('コナラ')}/?qa=1`);
    const contentSlot = tab.locator('main [data-route-page] .manual-ad-slot');
    await contentSlot.waitFor();
    const adScripts = tab.locator(`script[src^="${scriptPrefix}"]`);
    if (await adScripts.count() !== 0 || await contentSlot.locator('ins.adsbygoogle').count() !== 0) {
      const slots = await tab.locator('.manual-ad-slot').evaluateAll((nodes) => nodes.map((node) => ({
        placement: node.closest('main') ? 'detail' : 'footer',
        top: Math.round(node.getBoundingClientRect().top),
        requested: Boolean(node.querySelector('ins')),
      })));
      throw new Error(`初期表示で画面外の広告枠がリクエストされた: ${JSON.stringify(slots)}`);
    }

    await contentSlot.scrollIntoViewIfNeeded();
    await contentSlot.locator('ins[data-adsbygoogle-status="done"]').waitFor();
    if (await adScripts.count() !== 1) throw new Error('広告スクリプトは文書につき1つ必要');
    console.log('[smoke-browser] ok スマホ 既存広告枠を表示位置に近づいてから読み込む');
  } finally {
    // スクロールで並行して始まった画像の取得を待つ。例外は握りつぶさない。
    try {
      await tab.unrouteAll({ behavior: 'wait' });
    } finally {
      await context.close();
    }
  }
}
