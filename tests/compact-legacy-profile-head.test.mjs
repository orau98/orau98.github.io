import assert from 'node:assert/strict';
import test from 'node:test';
import { compactLegacyProfileHead } from '../scripts/lib/compactLegacyProfileHead.mjs';

const bootstrap = '<script>window.__LEGACY_META_COMPATIBILITY__ = true;</script>';
const schema = (record) => `<script type="application/ld+json">${JSON.stringify(record).replace(/</g, '\\u003c')}</script>`;

test('compact compatibility metadata keeps the species identity, source counts and card overrides', () => {
  const species = {
    '@context': 'https://schema.org',
    '@type': ['Animal', 'Species'],
    url: 'https://example.org/moth/one/',
    name: 'テスト',
    description: '食草2項目、訪花1項目。<追加>',
  };
  const head = [
    '<meta property="og:title" content="昆虫"><meta name="twitter:title" content="昆虫">',
    '<meta property="og:description" content="昆虫の食草"><meta name="twitter:description" content="短いカード用の説明">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="module" src="/assets/index-abc123.js"></script>',
    schema({ ...species, citation: ['citation data'] }),
    schema({ '@type': 'FAQPage', mainEntity: [] }),
  ].join('\n');
  const body = '<body><div id="root"></div><noscript><a href="/moth/one/">詳細</a></noscript></body>';
  const canonical = `<html lang="ja"><head>${head}</head>${body}</html>`;
  assert.equal(compactLegacyProfileHead(canonical), canonical);

  const compact = compactLegacyProfileHead(canonical.replace('<head>', '<head>' + bootstrap));
  assert.ok(compact.endsWith(body + '</html>'));
  assert.ok(compact.includes(bootstrap));
  assert.ok(compact.includes('/assets/index-abc123.js'));
  assert.ok(compact.includes('<meta property="og:title" content="昆虫">'));
  assert.ok(!compact.includes('name="twitter:title"'));
  assert.ok(compact.includes('name="twitter:description" content="短いカード用の説明"'));
  assert.ok(compact.includes('name="twitter:card"'));
  assert.ok(!compact.includes('<追加>'));
  const entries = [...compact.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.deepEqual(entries.map(([, json]) => JSON.parse(json)), [species]);
  assert.equal(compactLegacyProfileHead(compact), compact);
});
