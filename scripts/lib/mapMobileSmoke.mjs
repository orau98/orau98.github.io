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
      range.selectNodeContents([...el.querySelectorAll('div,span,strong,b')].find(n => n.textContent.trim() === 'アオスジアゲハ'));
      return {
        clipped, lines: new Set([...range.getClientRects()].map(r => r.y)).size,
        overflow: el.scrollWidth - el.clientWidth, controlsHeight: Math.round(map.getBoundingClientRect().top - el.getBoundingClientRect().top),
      };
    });
    console.log('[map-phone]', width, JSON.stringify(metrics));
  }
}
