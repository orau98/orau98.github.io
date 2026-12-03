import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchDataLiteJson,
  getCachedPlantProfile,
  loadPlantProfile,
  prefetchPlantProfile,
  setDataLiteVersionSuffix,
} from '../src/services/dataLiteAssets.js';

function captureRequests(t) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', (url) => new Promise((resolve) => {
    requests.push({
      url,
      respond(data, status = 200) {
        resolve({ ok: status === 200, status, json: async () => data });
      },
    });
  }));
  t.after(() => setDataLiteVersionSuffix(''));
  return requests;
}

test('a pending profile from the old manifest cannot replace the current cached bucket', async (t) => {
  const requests = captureRequests(t);
  setDataLiteVersionSuffix('?v=old');
  const oldLoad = loadPlantProfile('ブナ', 1);

  setDataLiteVersionSuffix('?v=new');
  prefetchPlantProfile('ブナ', 1);
  const newLoad = loadPlantProfile('ブナ', 1);
  assert.deepEqual(requests.map(({ url }) => url), [
    '/assets/data-lite/plant-profiles/0.json?v=old',
    '/assets/data-lite/plant-profiles/0.json?v=new',
  ]);
  assert.equal(getCachedPlantProfile('ブナ', 1), undefined);

  const oldProfile = { description: '旧版' };
  const newProfile = { description: '新版' };
  requests[1].respond({ ブナ: newProfile });
  assert.equal(await newLoad, newProfile);
  requests[0].respond({ ブナ: oldProfile });
  assert.equal(await oldLoad, oldProfile);
  assert.equal(getCachedPlantProfile('ブナ', 1), newProfile);
  assert.equal(getCachedPlantProfile('コナラ', 1), null);
  assert.equal(await loadPlantProfile('ブナ', newProfile), newProfile);
  assert.equal(await loadPlantProfile('ブナ', 0), null);
});

test('an old failure cannot evict a newer request for the same URL after a rollback', async (t) => {
  const requests = captureRequests(t);
  const file = 'plant-seo-routes.json';
  setDataLiteVersionSuffix('?v=one');
  const oldRequest = fetchDataLiteJson(file);
  setDataLiteVersionSuffix('?v=two');
  setDataLiteVersionSuffix('?v=one');
  const current = fetchDataLiteJson(file);
  assert.notEqual(oldRequest, current);
  assert.equal(requests[0].url, requests[1].url);

  requests[0].respond(null, 404);
  await assert.rejects(oldRequest, /404/);
  assert.equal(fetchDataLiteJson(file), current);

  requests[1].respond(null, 404);
  await assert.rejects(current, /404/);
  const retry = fetchDataLiteJson(file);
  requests[2].respond({ ja: {} });
  assert.deepEqual(await retry, { ja: {} });
  assert.equal(fetchDataLiteJson(file), retry);
  assert.equal(requests.length, 3);
});
