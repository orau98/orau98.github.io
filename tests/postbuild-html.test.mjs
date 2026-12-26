import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { hasNoindexRobotsMeta } from '../scripts/lib/metaPageLinks.mjs';
import { decodePathSegments, isSafeRouteSegment } from '../scripts/lib/postbuild/distFiles.mjs';
import { renderJsonLdScript, replaceBodyNoscript } from '../scripts/lib/postbuild/htmlDocument.mjs';
import { createProfilePageMarkup, extractProfileHead } from '../scripts/lib/postbuild/profileMarkup.mjs';
import { readCanonicalProfile, readGeneratedProfile } from '../scripts/lib/postbuild/profileSources.mjs';

test('プロフィールに補う構造化データは、値とエスケープを保ちながら一行で書き出す', () => {
  const payload = { name: 'Quercus acuta', isPartOf: { name: '図鑑 </script>\n索引' } };
  const tag = renderJsonLdScript(payload);
  const json = tag.match(/^<script type="application\/ld\+json">([^<\n]+)<\/script>$/)?.[1];
  assert.deepEqual(JSON.parse(json), payload);
  assert.equal(json, JSON.stringify(payload).replace(/</g, '\\u003c'));
});

// 先頭の noscript（Google Fonts 用）を置き換えると、以降の title や canonical が head から外れる。
test('JavaScript 無効時の本文は、head ではなく body の noscript に入れる', () => {
  const head = '<head><noscript><link rel="stylesheet" href="/f.css"></noscript><title>t</title></head>';
  assert.equal(
    replaceBodyNoscript(`${head}<body class="a"><noscript>旧</noscript></body>`, '<noscript>新</noscript>'),
    `${head}<body class="a"><noscript>新</noscript></body>`,
  );
  assert.equal(
    replaceBodyNoscript(`${head}<body></body>`, '<noscript>新</noscript>'),
    `${head}<body><noscript>新</noscript>\n  </body>`,
  );
});

test('noindex は robots の meta だけで判定する', () => {
  assert.equal(hasNoindexRobotsMeta('<meta name="robots" content="NOINDEX, follow">'), true);
  assert.equal(hasNoindexRobotsMeta("<meta name='robots' content='max-snippet:-1, noindex'>"), true);
  assert.equal(hasNoindexRobotsMeta('<meta name="robots" content="index, follow"><p>noindex</p>'), false);
  assert.equal(hasNoindexRobotsMeta('<meta name="description" content="noindex">'), false);
});

test('URL のパスは名前ごとに復号し、復号できない名前はそのまま使う', () => {
  assert.deepEqual(decodePathSegments('//plant/%E3%82%B3%E3%83%8A%E3%83%A9//%E3%81/'), ['plant', 'コナラ', '%E3%81']);
  assert.deepEqual(decodePathSegments('/plant/a%2Fb/'), ['plant', 'a/b']);
  assert.equal(isSafeRouteSegment('コナラ'), true);
  for (const unsafe of ['a/b', 'a\\b', 'a\0', ' ', '']) assert.equal(isSafeRouteSegment(unsafe), false);
});

test('head の値は文字参照を戻し、構造化データは1行に縮めて引き継ぐ', () => {
  const head = extractProfileHead(`<title>A &amp; B</title><meta content="説明" name="description">
<link rel="stylesheet" href="/meta-styles.css"><link rel="stylesheet" href="/other.css">
<script type="application/ld+json">{
  "name": "\\u003cb>"
}</script>`);
  assert.equal(head.title, 'A & B');
  assert.equal(head.description, '説明');
  assert.equal(head.jsonLdScripts, '<script type="application/ld+json">{"name":"\\u003cb>"}</script>');
  assert.equal(head.resourceLinks, '<link rel="stylesheet" href="/other.css">', '静的ページ用の CSS は引き継がない');
});

// 読む場所は実行したフォルダーの dist。テストはファイルごとに別のプロセスで動くので移動してよい。
const inEmptyFolder = (run) => {
  const cwd = process.cwd();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'postbuild-html-'));
  try {
    process.chdir(root);
    run();
  } finally {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  }
};

test('詳細ページを1つも作らなければ、dist を読まず CSS もアイコンも書かない', () => {
  inEmptyFolder(() => {
    assert.doesNotThrow(() => createProfilePageMarkup({}).writeAssets());
    assert.deepEqual(fs.readdirSync('.'), []);
  });
});

test('詳細ページの元になる HTML を、正規 URL と生成済みのページから読む', () => {
  const write = (file, html) => {
    fs.mkdirSync(path.dirname(path.join('dist', file)), { recursive: true });
    fs.writeFileSync(path.join('dist', file), html);
  };
  const linkTo = (href) => `<link rel="canonical" href="${href}">`;
  const empty = { profileHtml: '', canonicalIndexable: false };
  const noindex = '<meta name="robots" content="noindex, follow">';
  inEmptyFolder(() => {
    write('meta/plant/コナラ.html', '本文');
    write('plant/ミズナラ/index.html', noindex);
    write('meta/a/b.html', '区切り文字を含む名前');
    write('meta/plant/前回.html', '<script>window.__LEGACY_META_COMPATIBILITY__ = true;</script>');

    assert.deepEqual(readCanonicalProfile(linkTo('https://orau98.github.io/meta/plant/%E3%82%B3%E3%83%8A%E3%83%A9.html')),
      { profileHtml: '本文', canonicalIndexable: true });
    assert.deepEqual(readCanonicalProfile(linkTo('/plant/ミズナラ/')), { profileHtml: noindex, canonicalIndexable: false });
    for (const source of ['', linkTo('https://example.com/meta/plant/コナラ.html'), linkTo('/meta/plant/無い.html')]) {
      assert.deepEqual(readCanonicalProfile(source), empty);
    }
    assert.equal(readCanonicalProfile(linkTo('/meta/a%2Fb.html')).profileHtml, '区切り文字を含む名前');
    assert.deepEqual(readCanonicalProfile(linkTo('/meta/a%2Fb.html'), { requireSafeSegments: true }), empty);
    assert.throws(() => readCanonicalProfile(linkTo('http://[壊れた')), /Invalid URL/);

    assert.deepEqual(readGeneratedProfile('dist/meta/plant/コナラ.html'), { profileHtml: '本文', canonicalIndexable: true });
    assert.equal(readGeneratedProfile('dist/meta/plant/無い.html'), null);
    assert.equal(readGeneratedProfile('dist/meta/plant/前回.html'), null, '互換用に置き換えた HTML を元にしない');
  });
});
