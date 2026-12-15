import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPLORER_RESULT_QUERY_KEYS,
  buildExplorerSearchParams,
  hasExplorerResultQuery,
} from '../src/utils/explorerQueryParams.js';

test('result-state query keys stay shared between noindex and home discovery logic', () => {
  assert.equal(new Set(EXPLORER_RESULT_QUERY_KEYS).size, EXPLORER_RESULT_QUERY_KEYS.length);
  for (const key of EXPLORER_RESULT_QUERY_KEYS) {
    assert.equal(hasExplorerResultQuery(`?${key}=value`), true, key);
  }
  assert.equal(hasExplorerResultQuery(new URLSearchParams('pfamily=ブナ科')), true);
});

test('display and attribution parameters do not turn the home into a result page', () => {
  assert.equal(
    hasExplorerResultQuery('?tab=plants&pview=compact&psort=name&pper=48&utm_source=search'),
    false,
  );
  assert.equal(
    hasExplorerResultQuery('?tab=insects&iview=compact&isort=name&iper=48'),
    false,
  );
});

test('search and reverse lookup update only tab and q, without changing the source URL', () => {
  const current = new URLSearchParams('tab=insects&q=蛾&ifamily=ヤガ科&pfamily=ブナ科&ipage=2&tag=a&tag=b');
  const original = current.toString();
  const next = buildExplorerSearchParams(current, 'plants', ' シイ + & 桜 ');
  assert.equal(current.toString(), original);
  assert.deepEqual([...next], [
    ['tab', 'plants'], ['q', ' シイ + & 桜 '], ['ifamily', 'ヤガ科'],
    ['pfamily', 'ブナ科'], ['ipage', '2'], ['tag', 'a'], ['tag', 'b'],
  ]);
  assert.equal(buildExplorerSearchParams(next, 'plants', next.get('q')).toString(), next.toString());
});

test('clearing a search removes stale query values and preserves display settings', () => {
  const next = buildExplorerSearchParams('tab=plants&q=桜&q=梅&pview=compact', 'insects', '');
  assert.equal(next.toString(), 'tab=insects&pview=compact');
  assert.equal(hasExplorerResultQuery(next), false);
  assert.equal(buildExplorerSearchParams(next, '', '').toString(), 'pview=compact');
});
