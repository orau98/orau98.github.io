import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildInstagramWidgetSrcDoc,
  isInstagramProfileUrl,
  parseInstagramPostCards,
  parseInstagramPostUrls,
  selectInstagramEmbedUrls,
  selectInstagramTimelinePosts,
} from '../src/utils/instagramPosts.js';

const postUrl = (id) => `https://www.instagram.com/p/${id}/`;
const post = (id, fields = {}) => ({ permalink: postUrl(id), media_url: `${id}.jpg`, ...fields });
const idsOf = (cards) => cards.map((card) => card.permalink.split('/').at(-2));

test('投稿の日時は秒・ミリ秒・ISO のどれでも読み、新しい順に並べる', () => {
  const cards = parseInstagramPostCards({
    posts: [
      post('seconds', { timestamp: 1_700_000_000 }),
      post('junk', { timestamp: '日時なし' }),
      post('iso', { timestamp: '2023-11-16T00:00:00Z' }),
      post('milliseconds', { taken_at_timestamp: '1700200000000' }),
    ],
  });
  assert.deepEqual(idsOf(cards), ['milliseconds', 'iso', 'seconds', 'junk']);
  assert.equal(cards[2].timestamp, '2023-11-14T22:13:20.000Z');
  // 読めない日時は捨てずに元の値を残す
  assert.equal(cards[3].timestamp, '日時なし');
});

test('同じ投稿が2つあれば、新しい方だけを残す', () => {
  const cards = parseInstagramPostCards([
    post('a', { timestamp: 1_700_000_000, caption: '古い' }),
    post('a', { timestamp: 1_700_000_500, caption: '新しい' }),
    post('a', { caption: '日時なし' }),
  ]);
  assert.deepEqual(cards.map((card) => card.caption), ['新しい']);
});

test('投稿のURLでないものと、壊れたデータは取り込まない', () => {
  const profile = 'https://www.instagram.com/insects/';
  assert.deepEqual(parseInstagramPostCards([null, 'text', { permalink: 5 }, { permalink: profile }]), []);
  assert.deepEqual(parseInstagramPostCards(null), []);
  assert.deepEqual(parseInstagramPostCards({ posts: {} }), []);
  assert.deepEqual(
    parseInstagramPostUrls(`${profile}\r\n  ${postUrl('a')}  \n\nhttps://instagram.com/reel/b/\n`),
    [postUrl('a'), 'https://instagram.com/reel/b/'],
  );
});

test('写真の一覧には、画像がある投稿だけを出す', () => {
  const cards = parseInstagramPostCards([
    { permalink: postUrl('none') },
    { permalink: postUrl('camel'), mediaUrl: 'a.jpg' },
    { permalink: postUrl('local'), local_url: '/instagram/b.jpg' },
  ]);
  assert.equal(cards.find((card) => card.permalink === postUrl('camel')).media_url, 'a.jpg');
  assert.deepEqual(idsOf(selectInstagramTimelinePosts(cards)), ['camel', 'local']);
  assert.deepEqual(selectInstagramTimelinePosts(undefined), []);
});

test('埋め込みは写真のある投稿を優先し、なければURLの一覧から、重複なしで最大4件', () => {
  const list = ['a', 'a', 'b', 'c', 'd', 'e'].map(postUrl);
  assert.deepEqual(selectInstagramEmbedUrls([post('z')], list), [postUrl('z')]);
  assert.deepEqual(selectInstagramEmbedUrls([], list), ['a', 'b', 'c', 'd'].map(postUrl));
  assert.deepEqual(selectInstagramEmbedUrls([], []), []);
});

test('プロフィールのURLと投稿のURLを区別する', () => {
  assert.equal(isInstagramProfileUrl('https://www.instagram.com/insects/'), true);
  assert.equal(isInstagramProfileUrl(postUrl('a')), false);
  assert.equal(isInstagramProfileUrl('https://example.com/insects/'), false);
  assert.equal(isInstagramProfileUrl(''), false);
});

test('ウィジェットの HTML は、相対パスの基準を付けて iframe 用の文書にする', () => {
  assert.equal(buildInstagramWidgetSrcDoc('  '), '');
  const doc = buildInstagramWidgetSrcDoc(' <b>x</b> ', '/base');
  assert.match(doc, /^<!doctype html>/);
  assert.match(doc, /<base href="\/base\/">/);
  assert.match(doc, /<body style="margin:0"><b>x<\/b><\/body>/);
});
