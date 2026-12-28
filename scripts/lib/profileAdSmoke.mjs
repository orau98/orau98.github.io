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
              creative.style.cssText = 'display:inline-block;position:relative;height:100px';
              creative.style.width = slot.clientWidth + 'px';
              const frame = document.createElement('iframe');
              frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
              creative.appendChild(frame);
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

    // 広告が元の寸法を保持しても、配信元で差し替わっても、全体が枠内に収まること。
    const original = await contentSlot.locator('ins iframe').elementHandle();
    for (const width of [390, 360, 320, 305, 640, 390, 305]) {
      await tab.setViewportSize({ width, height: 844 });
      await checkAdFit(contentSlot, original, width);
    }
    // 画面幅を変えず、広告が小さくなってから元の幅に戻るケース。
    for (const size of [220, 330]) {
      await contentSlot.locator('ins > div').evaluate((host, px) => { host.style.width = px + 'px'; }, size);
      await checkAdFit(contentSlot, original, 305);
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

async function checkAdFit(card, original, width) {
  const problem = await card.evaluate(async (node, iframe) => {
    // リサイズ通知とその次の描画を待つ。
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const page = document.documentElement;
    const title = document.querySelector('header .site-brand-name');
    if (!title?.clientWidth || title.scrollWidth > title.clientWidth + 1) return 'サイト名が欠ける';
    const ad = node.querySelector('ins.adsbygoogle');
    if (ad?.dataset.fullWidthResponsive !== 'false') return '画面全幅に拡張される広告設定';
    if (!ad.contains(iframe)) return '幅変更で広告が作り直された';
    if (page.scrollWidth > page.clientWidth) return 'ページがはみ出す';
    const bounds = iframe.getBoundingClientRect();
    for (let el = ad; el !== node.parentElement; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth) return '枠内に横スクロールがある';
      const box = el.getBoundingClientRect();
      if (bounds.left < box.left - 1 || bounds.right > box.right + 1 ||
          bounds.top < box.top - 1 || bounds.bottom > box.bottom + 1) return '広告の一部が枠外にある';
    }
    const available = node.clientWidth - 2 * parseFloat(getComputedStyle(node).paddingLeft);
    const expected = Math.min(available, iframe.offsetWidth);
    if (!expected || Math.abs(bounds.width - expected) > 4) {
      return `広告の幅が合わない（期待値 ${expected}px、表示幅 ${bounds.width}px）`;
    }
    if (Math.abs(bounds.height - 100 * bounds.width / iframe.offsetWidth) > 1) return '広告の縦横比が変わった';
    return '';
  }, original);
  if (problem) throw new Error(`${width}px: ${problem}`);
}
