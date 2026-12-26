import assert from 'node:assert/strict';

// 一覧の2ページ目のURLを、初めて来た人として直接開く。写真の索引は一覧を描いた後に届くことがあり、
// 届いたときにURLを書き換えると1ページ目へ戻されてしまう。必ずその順番になるよう、一覧が出るまで索引を止めておく。
export async function checkListPageOnDirectVisit(browser, origin) {
  for (const { path, pageParam, width } of [
    { path: '/?ipage=2', pageParam: 'ipage', width: 390 },
    { path: '/en/moth/?ipage=2', pageParam: 'ipage', width: 1366 },
    { path: '/?tab=plants&ppage=2', pageParam: 'ppage', width: 390 },
  ]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    try {
      let releasePhotoIndex;
      const photoIndexHeld = new Promise((resolve) => { releasePhotoIndex = resolve; });
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (/\/(image-index\.json|plant_image_filenames\.txt)$/.test(url.pathname)) await photoIndexHeld;
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
      const currentPage = page.locator('main nav [aria-current="page"]');
      await currentPage.waitFor();
      releasePhotoIndex();
      await page.locator('[role="tabpanel"] article').first().waitFor();
      // 索引が届いた後の書き換えが起きるなら、もう終わっているだけの時間を置く
      await page.waitForTimeout(500);
      assert.equal(new URL(page.url()).searchParams.get(pageParam), '2', `${path} のページ番号が消えた`);
      assert.equal(await currentPage.innerText(), '2', `${path} で2ページ目が出ていない`);
      console.log('[smoke-browser] ok 2ページ目のURLを直接開く ' + path);
    } finally {
      await context.close();
    }
  }
}
