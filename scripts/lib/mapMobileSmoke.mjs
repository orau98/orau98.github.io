// Reproduce the butterfly page at phone widths, using the same fixed tiles as the map interaction tests.
export async function checkMapPhone(tab, origin) {
  await tab.goto(origin + '/butterfly/' + encodeURIComponent('アオスジアゲハ') + '/');
  const section = tab.locator('#observation-map');
  await section.scrollIntoViewIfNeeded();
  const picker = section.getByRole('button', { name: /^食草を変更/ });
  await picker.tap();
  const dialog = section.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('クスノキ');
  await dialog.getByRole('button', { name: 'クスノキ', exact: true }).tap();
  await dialog.waitFor({ state: 'hidden' });
  await section.getByRole('link', { name: /^クスノキの国内記録/ }).waitFor();
  await tab.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 430]) {
    await tab.setViewportSize({ width, height: 844 });
    await tab.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const metrics = await section.evaluate(el => {
      const map = el.querySelector('.leaflet-container');
      const name = el.querySelector('button[aria-haspopup="dialog"]');
      const clipped = [name, ...name.querySelectorAll('span')].some(n => n.scrollWidth > n.clientWidth + 1 && n.clientWidth);
      const range = document.createRange();
      // Only measure glyphs. A matching flex wrapper also returns its child box as a separate rect.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let text;
      while ((text = walker.nextNode()) && text.data.trim() !== 'アオスジアゲハ') continue;
      if (!text) throw new Error('種名がありません');
      range.selectNodeContents(text);
      return {
        footerHeight: Math.round(el.getBoundingClientRect().bottom - map.getBoundingClientRect().bottom),
        clipped, lines: new Set([...range.getClientRects()].map(r => r.y)).size,
        overflow: el.scrollWidth - el.clientWidth, controlsHeight: Math.round(map.getBoundingClientRect().top - el.getBoundingClientRect().top),
      };
    });
    console.log('[map-phone]', width, JSON.stringify(metrics));
    if (metrics.clipped || metrics.overflow > 1 || metrics.lines !== 1) {
      throw new Error('地図の種名表示が崩れています ' + width);
    }
  }
  const open = section.getByRole('button', { name: '全画面', exact: true });
  await open.tap();
  const full = section.getByRole('dialog', { name: '日本の観察記録マップ' });
  const close = full.getByRole('button', { name: '閉じる', exact: true });
  await close.waitFor();
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await tab.setViewportSize({ width, height });
    await tab.waitForFunction(() => {
      const panel = document.querySelector('#observation-map [aria-modal="true"]');
      const map = panel?.querySelector('.leaflet-grab')?.getBoundingClientRect();
      return map && map.height >= 240 && map.width >= 300 && map.bottom <= innerHeight + 1 &&
        panel.scrollWidth <= innerWidth + 1 && document.documentElement.style.overflow === 'hidden';
    }, null, { timeout: 5000 });
    console.log('[map-full]', width, await full.locator('.leaflet-container').boundingBox());
  }
  await full.locator('.leaflet-control-zoom-in').tap();
  await close.tap();
  await open.waitFor();
  await open.tap();
  await close.waitFor();
  await tab.keyboard.press('Escape');
  await open.waitFor();
  if (!await open.evaluate(el => document.activeElement === el && document.documentElement.style.overflow !== 'hidden')) {
    throw new Error('地図を閉じてもフォーカスまたはスクロールが戻りません');
  }
}
