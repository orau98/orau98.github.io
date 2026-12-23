import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

test('compact emergence label grid uses the actual month columns in both locales', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'season-labels-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'fixture.cjs');
  await build({
    stdin: { contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import EmergenceTimeDisplay from './src/components/EmergenceTimeDisplay.jsx';
      export const render = (props) => renderToStaticMarkup(React.createElement(EmergenceTimeDisplay, props));
    `, resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    jsx: 'automatic', platform: 'node', bundle: true, format: 'cjs', outfile: file,
  });
  const { render } = createRequire(import.meta.url)(file);
  for (const locale of ['ja', 'en']) {
    for (const dense of [true, false]) {
      const html = render({ emergenceTime: '3月', locale, compact: true, dense });
      assert.match(html, /grid grid-cols-12 px-px/);
      const months = [...html.matchAll(/style="grid-column-start:(\d+)"[^>]*>([^<]+)<\/span>/g)].map(m => [Number(m[1]), m[2]]);
      assert.deepEqual(months, [1, 3, 6, 9, 12].map((month, i) => [month, locale === 'ja' ? month + '月' : ['Jan', 'Mar', 'Jun', 'Sep', 'Dec'][i]]));
      assert.equal([...html.matchAll(/title="[^"]+(?:発生期|adult season)\)"/g)].length, 3);
    }
    const full = render({ emergenceTime: '3月', locale });
    assert.doesNotMatch(full, /grid-column-start:/);
    assert.equal([...full.matchAll(/title="[^"]+(?:発生期|adult season)\)"/g)].length, 3);
  }
});
