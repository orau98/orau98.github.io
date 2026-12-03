import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createMetaInsectImageResolver } from '../scripts/lib/metaInsectImage.mjs';
import { prepareInsectImageIndex } from '../src/utils/insectImageMappings.js';

test('resized image lookup keeps the language-specific name, width and format priorities', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meta-image-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const file of ['Narathura_japonica.1024.jpg', 'Narathura_japonica.640.webp',
    'Cosmia_pyralina.320.jpg', 'Cosmia_pyralina.320.webp', '写真 1.320.webp']) {
    fs.writeFileSync(path.join(dir, file), '');
  }
  const japanese = createMetaInsectImageResolver(dir, row => row.japaneseName || row.name);
  const english = createMetaInsectImageResolver(dir, row => row.name || row.japaneseName);
  const insect = { japaneseName: 'ムラサキシジミ', name: 'シラホシキリガ' };
  assert.equal(japanese(insect), '/images/resized/insects/Narathura_japonica.1024.jpg');
  assert.equal(english(insect), '/images/resized/insects/Cosmia_pyralina.320.webp');
  assert.equal(japanese({ name: '写真 1' }), '/images/resized/insects/' + encodeURIComponent('写真 1') + '.320.webp');
  assert.equal(japanese({ name: '画像なし' }), '');
});

test('image-index preparation preserves source order, explicit empty names and supplemental overrides', () => {
  const exts = Object.freeze({ first: '.png', Acronicta_alni: '.webp' });
  const legacy = prepareInsectImageIndex({ exts });
  assert.equal([...legacy.names][0], 'first');
  assert.equal(legacy.exts.Acronicta_alni, '.jpg');
  assert.equal(prepareInsectImageIndex({ names: [], exts }).names.has('first'), false);
  const names = prepareInsectImageIndex({ names: [' 甲 ', '乙', '', '甲'], exts: {} }).names;
  assert.deepEqual([...names].slice(0, 2), ['甲', '乙']);
  assert.equal(names.has(''), false);
});
