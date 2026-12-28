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
              if (!slot) return;
              // 配信済みの中身だけが、幅変更前の寸法で残る場合を再現。
              const creative = document.createElement('div');
              creative.style.width = slot.clientWidth + 'px';
              creative.style.height = '100px';
              slot.appendChild(creative);
              slot.setAttribute('data-adsbygoogle-status', 'done');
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

    // 320pxからスクロールバーを引いた幅と、横向きでボタンが増える境界も検査する。
    for (const width of [390, 360, 320, 305, 640, 390]) {
      await tab.setViewportSize({ width, height: 844 });
      const problem = await contentSlot.evaluate((card, width) => {
        const page = document.documentElement;
        const title = document.querySelector('header .site-brand-name');
        if (!title?.clientWidth || title.scrollWidth > title.clientWidth + 1) return 'サイト名が欠ける';
        const ad = card.querySelector('ins.adsbygoogle');
        if (ad?.dataset.fullWidthResponsive !== 'false') return '画面全幅に拡張される広告設定';
        if (page.scrollWidth > page.clientWidth || card.scrollWidth > card.clientWidth) return '広告枠がはみ出す';
        const viewport = ad.parentElement;
        if (width >= 390 && viewport.scrollWidth > viewport.clientWidth) return '不要な広告の横スクロール';
        if (width === 305) {
          if (!ad.firstElementChild || ad.firstElementChild.clientWidth <= viewport.clientWidth) return '旧幅の広告を再現できない';
          if (!['auto', 'scroll'].includes(getComputedStyle(viewport).overflowX) ||
            viewport.scrollWidth < ad.firstElementChild.clientWidth) return '広告の端を表示できない';
        }
        return '';
      }, width);
      if (problem) throw new Error(`${width}px: ${problem}`);
    }
    console.log('[smoke-browser] ok 幅変更後のサイト名と配信済み広告');
  } finally {
    // スクロールで並行して始まった画像の取得を待つ。例外は握りつぶさない。
    try {
      await tab.unrouteAll({ behavior: 'wait' });
    } finally {
      await context.close();
    }
  }
}
