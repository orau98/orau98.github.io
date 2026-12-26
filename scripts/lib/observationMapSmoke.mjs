import { checkMapPhone } from './mapMobileSmoke.mjs';

const E = encodeURIComponent;

// Exercise both entry points using the real catalogue. Fixed API responses
// keep the browser check reproducible as iNaturalist records change.
export async function checkObservationMaps(browser, origin) {
  const records = [
    { name: 'Papilio xuthus', id: 145586, ancestor_ids: [47158], count: 12, extent: { swlat: 34.35, swlng: 135.43, nelat: 36.92, nelng: 139.54 } },
    { name: 'Zanthoxylum piperitum', id: 332459, ancestor_ids: [47126], count: 3, extent: { swlat: 28.3, swlng: 129.4, nelat: 28.3, nelng: 129.4 } },
  ];
  const routes = [
    { path: '/butterfly/' + E('アゲハ') + '/', option: 'サンショウ', second: 'サンショウ', width: 390 },
    { path: '/plant/' + E('サンショウ') + '/', option: 'species-20179', second: 'アゲハ', width: 1366 },
  ];
  for (const scenario of routes) {
    const context = await browser.newContext({ viewport: { width: scenario.width, height: 844 }, hasTouch: scenario.width === 390, serviceWorkers: 'block' });
    try {
      const tab = await context.newPage();
      const requests = [];
      const fallbackTaxon = 990001;
      const headers = { 'Access-Control-Allow-Origin': '*' };
      const tile = { contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=', 'base64') };
      const baseTiles = [];
      await tab.route('https://tile.openstreetmap.org/**', route => {
        const [, zoom, x, y] = new URL(route.request().url()).pathname.replace('.png', '').split('/').map(Number);
        baseTiles.push({ zoom, x, y });
        return route.fulfill(tile);
      });
      await tab.route('https://api.inaturalist.org/**', async route => {
        const url = new URL(route.request().url());
        requests.push(url);
        if (url.pathname === '/v1/taxa/159288') {
          return route.fulfill({ headers, json: { total_results: 1, results: [{ id: 159288, rank: 'species', name: 'Boehmeria nivea',
            preferred_common_name: 'カラムシ（広義）', is_active: true, ancestor_ids: [47126] }] } });
        }
        if (url.pathname === '/v1/taxa') {
          const name = url.searchParams.get('q');
          if (name === 'Boehmeria nivea candicans') return route.fulfill({ headers, json: { total_results: 0, results: [] } });
          const known = name === 'Rutaceae' && url.searchParams.get('rank') === 'family'
            ? { name, id: 50623, ancestor_ids: [47126] } : records.find(r => r.name === name);
          const taxon = known || { name, id: fallbackTaxon, ancestor_ids: [Number(url.searchParams.get('taxon_id'))] };
          const result = { ...taxon, preferred_common_name: name, is_active: true, rank: url.searchParams.get('rank').split(',')[0] };
          return route.fulfill({ headers, json: { total_results: 1, results: [result] } });
        }
        if (url.pathname === '/v1/observations') {
          const record = records.find(r => String(r.id) === url.searchParams.get('taxon_id'));
          const extent = url.searchParams.get('return_bounds') === 'true' ? record?.extent : undefined;
          return route.fulfill({ headers, json: { total_results: record?.count ?? 7, total_bounds: extent, results: [] } });
        }
        return route.fulfill(tile);
      });
      await tab.goto(origin + scenario.path);
      const section = tab.locator('#observation-map');
      const insectPage = scenario.second === 'サンショウ';
      await section.scrollIntoViewIfNeeded();
      if (!insectPage) {
        if (baseTiles.length || requests.length) throw new Error('開く前に植物の地図データを取得している');
        await section.getByRole('button', { name: '地図を開く', exact: true }).press('Enter', { timeout: 5000 });
      }
      // Once opened, the map needs no further choice or tap.
      const picker = section.getByRole('button', { name: /^(食草|昆虫)を変更/ });
      await picker.waitFor();
      await tab.waitForFunction(() => {
        const layers = document.querySelectorAll('#observation-map img.leaflet-tile-loaded[src*="taxon_id="]');
        return new Set([...layers].map(tile => new URL(tile.src).searchParams.get('taxon_id'))).size === 2;
      });
      if (!baseTiles.length || !baseTiles.every(t => insectPage ? t.zoom >= 6 && t.zoom <= 8 : t.zoom === 9)) {
        throw new Error('初期表示がこのページの種の観察範囲に合っていない');
      }
      const region = section.getByRole('region');
      const size = await region.boundingBox();
      if (!size || size.width / size.height > (insectPage ? 1.4 : 2.1)) throw new Error('観察地図が横長すぎる');
      const japan = section.getByRole('button', { name: '全国表示' });
      await japan.click();
      await japan.waitFor({ state: 'hidden' });
      await picker.click();
      const dialog = section.getByRole('dialog');
      await dialog.getByRole('searchbox').fill(scenario.second);
      await dialog.getByRole('button', { name: scenario.second, exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      for (const record of records) {
        await section.getByText('国内 ' + record.count + ' 件', { exact: true }).waitFor();
        await section.locator('img.leaflet-tile-loaded[src*="taxon_id=' + record.id + '"]').first().waitFor();
      }
      for (const { id } of records) {
        await section.locator('img.leaflet-tile-loaded[src*="/grid/"][src*="taxon_id=' + id + '"]').first().waitFor();
      }
      if (await japan.isVisible()) throw new Error('比較する種の変更で全国表示が解除された');
      if (await section.getByRole('button', { name: /範囲/ }).count()) throw new Error('種ごとの範囲ボタンが残っています');
      if (((await section.innerText()).match(/iNaturalist/g) || []).length !== 1) throw new Error('地図の出典が重複または欠落しています');
      // Zoom with the standard Leaflet control and compare the linked viewport with the nationwide view.
      const zoomIn = region.locator('.leaflet-control-zoom-in');
      const points = region.locator('img.leaflet-tile-loaded[src*="/points/"]').first();
      for (let n = 0; n < 3; n++) {
        await zoomIn.click({ modifiers: ['Shift'] });
        try {
          await points.waitFor({ state: 'visible', timeout: 1800 });
          break;
        } catch (error) {
          if (error.name !== 'TimeoutError' || n === 2) throw error;
        }
      }
      await japan.waitFor({ state: 'visible', timeout: 5000 });
      const areaLink = section.locator('a[href*="taxon_id=145586"][href*="swlat="]');
      await areaLink.waitFor({ state: 'visible', timeout: 5000 });
      const params = new URL(await areaLink.getAttribute('href')).searchParams;
      const [south, west, north, east] = ['swlat', 'swlng', 'nelat', 'nelng'].map(key => Number(params.get(key)));
      if (!(south < north && west < east && north - south < 10 && east - west < 20)) {
        throw new Error('拡大後の記録リンクと表示領域が一致しません ' + params);
      }
      if (!baseTiles.length || baseTiles.some(({ zoom, x, y }) => x < 0 || x >= 2 ** zoom || y < 0 || y >= 2 ** zoom)) {
        throw new Error('背景地図が地球の範囲外のタイルを要求した');
      }
      const toggle = section.getByRole('checkbox', { name: scenario.second, exact: true });
      const secondId = scenario.second === 'アゲハ' ? 145586 : 332459;
      await toggle.uncheck();
      await section.locator('img[src*="taxon_id=' + secondId + '"]').first().waitFor({ state: 'detached' });
      await toggle.check();
      await section.locator('img.leaflet-tile-loaded[src*="taxon_id=' + secondId + '"]').first().waitFor();
      await section.locator('img.leaflet-tile-loaded[src*="/points/"][src*="taxon_id=145586"]').first().waitFor();
      await section.locator('img.leaflet-tile-loaded[src*="/grid/"][src*="taxon_id=332459"]').first().waitFor();
      const links = await section.getByRole('link', { name: /の国内記録をiNaturalistで見る$/ }).evaluateAll(nodes => nodes.map(n => n.href));
      const urls = [...requests.filter(u => u.pathname !== '/v1/taxa'), ...links.map(link => new URL(link))];
      if (links.length !== 2 || urls.some(u => u.searchParams.get('place_id') !== '6737' || u.searchParams.get('mappable') !== 'true')) {
        throw new Error('観察タイル・件数・元記録の日本フィルターが一致しない');
      }
      console.log('[smoke-browser] ok 日本の観察記録の重ね合わせ ' + decodeURI(scenario.path));
      // The same family must load from a host picker and as the plant page's main taxon.
      await tab.goto(origin + (insectPage ? '/moth/' + E('ヒラドチビナミシャク') : '/plant/' + E('ミカン科')) + '/');
      await section.scrollIntoViewIfNeeded();
      if (!insectPage) await section.getByRole('button', { name: '地図を開く', exact: true }).click({ timeout: 5000 });
      if (insectPage) {
        await section.getByRole('button', { name: /^食草を変更/ }).click();
        await dialog.getByRole('button', { name: 'ミカン科', exact: true }).click();
      }
      const familyLink = section.getByRole('link', { name: 'ミカン科の国内記録をiNaturalistで見る' });
      await familyLink.waitFor();
      if (new URL(await familyLink.getAttribute('href')).searchParams.get('taxon_id') !== '50623') {
        throw new Error('ミカン科の記録リンクが科の分類群を参照していない');
      }
      await section.locator('img.leaflet-tile-loaded[src*="/grid/"][src*="taxon_id=50623"]').first().waitFor();
      // The host record is the variety; its available map covers the whole species.
      await tab.goto(origin + (insectPage ? '/moth/' + E('タイワンキシタアツバ') : '/plant/' + E('ラミー')) + '/');
      await section.scrollIntoViewIfNeeded();
      if (!insectPage) await section.getByRole('button', { name: '地図を開く', exact: true }).click({ timeout: 5000 });
      if (insectPage) {
        await section.getByRole('button', { name: /^食草を変更/ }).click();
        await dialog.getByRole('button', { name: 'ラミー', exact: true }).click();
      }
      const speciesToggle = section.getByRole('checkbox', { name: 'ラミー · 種全体を表示' });
      const speciesLink = section.getByRole('link', { name: 'カラムシ（広義）の国内記録をiNaturalistで見る' });
      await speciesLink.waitFor();
      if (await speciesToggle.isChecked() || !((await speciesLink.innerText()).includes('種全体')) ||
        new URL(await speciesLink.getAttribute('href')).searchParams.get('taxon_id') !== '159288' ||
        await section.locator('img[src*="taxon_id=159288"]').count()) throw new Error('ラミーと広義の種の記録が区別されていない');
      await speciesToggle.check();
      await section.locator('img.leaflet-tile-loaded[src*="/grid/"][src*="taxon_id=159288"]').first().waitFor();
      if (insectPage) await checkMapPhone(tab, origin);
    } finally {
      await context.close();
    }
  }
}
