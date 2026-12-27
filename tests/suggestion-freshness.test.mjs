import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { areSuggestionsCurrent, canSelectSuggestion } from '../src/utils/suggestionFreshness.js';

const scope = (localValue, value, suggestionQuery, composing = false) =>
  ({ localValue, value, suggestionQuery, composing });

test('suggestions require exact producer, controlled value and local text, and no IME composition', () => {
  assert.equal(areSuggestionsCurrent(scope('A', 'A', 'A')), true);
  for (const args of [
    scope('B', 'B', 'A'), scope('B', 'A', 'A'), scope('A', 'B', 'B'),
    scope('A', 'A', undefined), scope('', '', ''), scope(' ', ' ', ' '),
    scope('Ａ', 'Ａ', 'A'), scope('A', 'A', 'A', true),
  ]) assert.equal(areSuggestionsCurrent(args), false);
  assert.equal(areSuggestionsCurrent(scope('A', 'A', 'A')), true);
});

test('stale events cannot select a previous object or current option with changed DOM input', () => {
  const previous = { name: 'same owner label', value: 'old alias', detailPath: '/old/' };
  const current = { name: 'same owner label', value: 'new alias', detailPath: '/new/' };
  const options = { ...scope('B', 'B', 'B'), inputValue: 'B', visibleItems: [current] };
  assert.equal(canSelectSuggestion({ ...options, suggestion: previous }), false);
  assert.equal(canSelectSuggestion({ ...options, suggestion: current, inputValue: 'C' }), false);
  assert.equal(canSelectSuggestion({ ...options, suggestion: current, suggestionQuery: 'A' }), false);
  assert.equal(canSelectSuggestion({ ...options, suggestion: current, composing: true }), false);
  assert.equal(canSelectSuggestion({ ...options, suggestion: current }), true);
});

test('both real explorer inputs receive the exact producer term without normalization or fallback', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const explorer = read('../src/InsectsHostPlantExplorer.jsx');
  assert.equal((explorer.match(/suggestionQuery=\{debouncedSuggestionTerm\}/g) ?? []).length, 2);
  assert.match(explorer, /searchTerm: debouncedSuggestionTerm/);
  for (const path of ['../src/components/StickyHeader.jsx', '../src/components/ExplorerHero.jsx']) {
    assert.match(read(path), /suggestionQuery=\{suggestionQuery\}/);
  }
  const component = read('../src/components/SearchInput.jsx');
  assert.match(component, /suggestionsCurrent \? suggestions\.slice/);
  assert.match(component, /showNoResults = showSuggestions && !showHistory && suggestionsCurrent/);
  assert.match(component, /aria-busy=\{showSuggestions && suggestionPending/);
  assert.match(component, /const \[activeContext, setActiveContext\] = useState\(null\)/);
  assert.match(component, /currentIndex = activeContext === selectionContext/);
  assert.match(component, /setActiveContext\(selectionContext\);/);
  assert.match(component, /latestContextRef\.current\?\.context !== selectionContext/);
  assert.match(component, /inputValue = inputRef\.current\?\.value/);
  assert.match(component, /onMouseDown=\{\(\) => handleSelect\(term, \{ fromHistory: true \}\)\}/);
  assert.match(component, /isComposingRef\.current \|\| e\.isComposing \|\| e\.nativeEvent\?\.isComposing/);
});
