import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

let directory;
let renderSection;
before(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'detail-share-'));
  const bundle = path.join(directory, 'fixture.cjs');
  await build({
    stdin: { contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import DetailShareSection from './src/components/DetailShareSection.jsx';
      export const render = (props) => renderToStaticMarkup(React.createElement(DetailShareSection, props));
    `, resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    define: { 'import.meta.env.BASE_URL': '"/"' },
    jsx: 'automatic', platform: 'node', bundle: true, format: 'cjs', outfile: bundle,
  });
  const { render } = createRequire(import.meta.url)(bundle);
  renderSection = (props) => render({
    shareUrl: 'https://example.com/plant/クヌギ/', title: 'クヌギ', text: 'クヌギ｜昆虫植物図鑑', name: 'クヌギ',
    isEnglish: false, copyFeedback: 'idle', onCopy: () => {}, ...props,
  });
});
after(() => fs.rmSync(directory, { recursive: true, force: true }));

const linkOf = (html, label) => html.match(new RegExp(`<a href="([^"]*)"[^>]*aria-label="${label}"`))?.[1].replaceAll('&amp;', '&');

test('X・LINEの共有先には文言とURLをエンコードして渡し、読み上げ名に種名を入れる', () => {
  const url = encodeURIComponent('https://example.com/plant/クヌギ/');
  const html = renderSection();
  assert.equal(linkOf(html, 'クヌギをXで共有'), `https://twitter.com/intent/tweet?text=${encodeURIComponent('クヌギ｜昆虫植物図鑑')}&url=${url}`);
  assert.equal(linkOf(html, 'クヌギをLINEで共有'), `https://social-plugins.line.me/lineit/share?url=${url}`);
  const english = renderSection({ isEnglish: true, name: 'Quercus acutissima', text: 'Quercus acutissima | Site' });
  assert.equal(linkOf(english, 'Share Quercus acutissima on X'), `https://twitter.com/intent/tweet?text=Quercus%20acutissima%20%7C%20Site&url=${url}`);
  assert.equal(linkOf(english, 'Share Quercus acutissima on LINE'), `https://social-plugins.line.me/lineit/share?url=${url}`);
});

test('コピーの結果は、ボタンの文言・読み上げ名・状態の通知で伝える', () => {
  const read = (props) => {
    const html = renderSection(props);
    const [, label, content] = html.match(/<button type="button"[^>]*aria-label="([^"]*)"[^>]*>([\s\S]*?)<\/button>/);
    return [label, content.replace(/<svg[\s\S]*?<\/svg>/, ''), html.match(/<span role="status"[^>]*>([^<]*)</)[1]];
  };
  assert.deepEqual(read(), ['リンクをクリップボードにコピー', 'リンクをコピー', '']);
  assert.deepEqual(read({ copyFeedback: 'success' }), ['リンクをコピーしました', 'コピーしました！', 'リンクをコピーしました']);
  assert.deepEqual(read({ copyFeedback: 'error' }), ['リンクをクリップボードにコピー', 'コピー失敗', 'リンクのコピーに失敗しました']);
  assert.deepEqual(read({ isEnglish: true }), ['Copy link to clipboard', 'Copy link', '']);
  assert.deepEqual(read({ isEnglish: true, copyFeedback: 'success' }), ['Link copied', 'Copied!', 'Link copied to clipboard']);
  assert.deepEqual(read({ isEnglish: true, copyFeedback: 'error' }), ['Copy link to clipboard', 'Copy failed', 'Failed to copy the link']);
});
