import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE_ORIGIN } from '../scripts/lib/meta/config.mjs';
import {
  buildLegacyInsectSlug,
  buildLegacyRedirectHtml,
  createLegacyRedirectQueue,
  writeLegacyRedirects,
} from '../scripts/lib/meta/legacyRedirects.mjs';

test('同じ旧URLには先に登録した転送先が残り、食い違った件数だけを数える', () => {
  const queue = createLegacyRedirectQueue();
  queue.add('/moth/旧名/index.html', '/moth/種A/', '種A');
  queue.add('/moth//旧名/index.html', '/moth/種B/', '種B', 'taxonomy-merge');
  queue.add('/moth/別名/index.html', 'https://example.com/c', '種C');
  queue.add('/moth/別名/index.html', 'https://example.com/c', '種C（再登録）', 'taxonomy-merge');
  queue.add('', '/moth/種D/', '種D');

  assert.equal(queue.conflicts, 1);
  assert.deepEqual([...queue.redirects], [
    ['/moth/旧名/index.html', { targetUrl: `${BASE_ORIGIN}/moth/種A/`, title: '種A', redirectKind: '' }],
    ['/moth/別名/index.html', { targetUrl: 'https://example.com/c', title: '種C', redirectKind: 'taxonomy-merge' }],
  ]);
});

test('URLの区切り文字を含む名前は、IDを経路名にする', () => {
  assert.equal(buildLegacyInsectSlug('アオモンギンセダカモクメ', 'species-1'), encodeURIComponent('アオモンギンセダカモクメ'));
  for (const name of ['テスト/ハムシ', 'A?b', '100%', ' ', undefined]) {
    assert.equal(buildLegacyInsectSlug(name, 'species-1'), 'species-1');
  }
});

test('転送ページの文は言語ごとで、noindex と統合の印は指定に従う', () => {
  const ja = buildLegacyRedirectHtml({ lang: 'ja', title: '旧名 "A" | 昆虫植物図鑑', targetUrl: 'https://example.com/?a=1&b=2' });
  assert.match(ja, /<html lang="ja">/);
  assert.match(ja, /<title>旧名 &quot;A&quot; \| 昆虫植物図鑑<\/title>/);
  assert.match(ja, /<link rel="canonical" href="https:\/\/example\.com\/\?a=1&amp;b=2">/);
  assert.match(ja, /window\.location\.replace\("https:\/\/example\.com\/\?a=1&b=2"\)/);
  assert.match(ja, /正規ページを開いています/);
  assert.match(ja, /<meta name="robots" content="noindex, follow">/);
  assert.doesNotMatch(ja, /x-redirect-kind/);

  const en = buildLegacyRedirectHtml({ lang: 'en', targetUrl: 'https://example.com/', noindex: false, redirectKind: 'taxonomy-merge' });
  assert.match(en, /<html lang="en">/);
  assert.match(en, /<title>Insects and Host Plants of Japan<\/title>/);
  assert.match(en, /Opening the canonical page/);
  assert.doesNotMatch(en, /name="robots"/);
  assert.match(en, /<meta name="x-redirect-kind" content="taxonomy-merge">/);
});

test('公開フォルダの外を指しうる旧URLは書き出さず、警告して件数を返す', (t) => {
  const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'meta-redirects-'));
  t.after(() => fs.rmSync(publicDir, { recursive: true, force: true }));
  const warn = t.mock.method(console, 'warn', () => {});
  const redirect = { targetUrl: 'https://example.com/', title: '種A', redirectKind: '' };

  const skipped = writeLegacyRedirects(new Map([
    [`/moth/${encodeURIComponent('旧名')}/index.html`, redirect],
    ['/moth/..%2F..%2Foutside/index.html', redirect],
  ]), {
    publicDir,
    lang: 'ja',
    logPrefix: '[meta]',
  });

  assert.equal(skipped, 1);
  assert.deepEqual(fs.readdirSync(path.join(publicDir, 'moth')), ['旧名']);
  assert.doesNotMatch(fs.readFileSync(path.join(publicDir, 'moth/旧名/index.html'), 'utf8'), /noindex/);
  assert.deepEqual(warn.mock.calls.map((call) => call.arguments), [[
    '[meta] legacy redirect skipped: /moth/..%2F..%2Foutside/index.html (unsafe route path: /moth/..%2F..%2Foutside/index.html)',
  ]]);
});
