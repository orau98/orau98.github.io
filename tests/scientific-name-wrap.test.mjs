import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

test('plant detail opt-in wraps names without changing default formatting or authority', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'name-wrap-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const bundle = path.join(dir, 'fixture.cjs');
  await build({
    stdin: { contents: `
      import { renderToStaticMarkup } from 'react-dom/server';
      import { formatScientificNameReact, formatInsectScientificNameReact } from './src/utils/scientificNameFormatter.jsx';
      export const plant = (name, options) => renderToStaticMarkup(formatScientificNameReact(name, options));
      export const insect = (name, options) => renderToStaticMarkup(formatInsectScientificNameReact(name, options));
    `, resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    platform: 'node', bundle: true, format: 'cjs', outfile: bundle,
  });
  const { plant, insect } = createRequire(import.meta.url)(bundle);
  const name = 'Cinnamomum camphora';
  assert.equal(plant(name), '<em class="whitespace-nowrap">Cinnamomum\u00a0camphora</em>');
  assert.equal(plant(name, {allowWrap:true}), '<em>Cinnamomum camphora</em>');
  const moth = 'Krananda latimarginaria Leech, 1891';
  assert.match(insect(moth), /class="whitespace-nowrap">Krananda\u00a0latimarginaria/);
  assert.equal(insect(moth, {allowWrap:true}), '<em>Krananda latimarginaria</em> <span class="sci-author">Leech, 1891</span>');
  const longhorn = 'Xylotrechus (Xylotrechus) chujoi ishigakianus (Ohbayashi, 1964)';
  assert.equal(insect(longhorn, {allowWrap:true}), insect(longhorn));
});
