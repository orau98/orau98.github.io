import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

let directory;
let renderRemarks;
before(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'insect-remarks-'));
  const bundle = path.join(directory, 'fixture.cjs');
  await build({
    stdin: { contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { MemoryRouter } from 'react-router-dom';
      import InsectHostRemarks from './src/components/InsectHostRemarks.jsx';
      export const render = (props) => renderToStaticMarkup(
        React.createElement(MemoryRouter, null, React.createElement(InsectHostRemarks, props)),
      );
    `, resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    jsx: 'automatic', platform: 'node', bundle: true, format: 'cjs', outfile: bundle,
  });
  const { render } = createRequire(import.meta.url)(bundle);
  renderRemarks = (moth, props) => render({
    moth: { id: 'species-1', name: 'テストガ', type: 'moth', ...moth },
    fallbackHostPlants: [], hostPlants: {}, plantDetails: {}, locale: 'ja', ...props,
  });
});
after(() => fs.rmSync(directory, { recursive: true, force: true }));

const countOf = (html, text) => html.split(text).length - 1;

test('備考は、発生時期の部分を除いて見出しを付けて出す', () => {
  const html = renderRemarks({ notes: '飼育記録のみ' });
  assert.match(html, /備考:<\/span> 飼育記録のみ/);
  assert.match(renderRemarks({ notes: '飼育記録のみ' }, { locale: 'en' }), /Notes:<\/span> 飼育記録のみ/);
  assert.equal(renderRemarks({}), '<div class="px-4 pb-4"></div>');
});

test('食草の備考と同じ文は、備考として重ねて出さない', () => {
  const html = renderRemarks({ hostPlantNotes: ['飼育記録のみ', '分布の記録あり', '飼育記録のみ'], notes: '飼育記録のみ' });
  assert.equal(countOf(html, '飼育記録のみ'), 1);
  assert.equal(countOf(html, '分布の記録あり'), 1);
  // 食草の備考を出さない種（食草の記録を別に読んだとき）では、備考を1度出す
  const withRecords = renderRemarks(
    { hostPlantNotes: ['飼育記録のみ', '分布の記録あり'], notes: '飼育記録のみ' },
    { fallbackHostPlants: [{ name: 'クヌギ' }] },
  );
  assert.equal(countOf(withRecords, '飼育記録のみ'), 1);
  assert.equal(countOf(withRecords, '分布の記録あり'), 0);
});
