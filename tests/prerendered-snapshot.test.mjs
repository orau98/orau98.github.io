import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capturePrerenderedSnapshot,
  getPrerenderedSnapshot,
  getPrerenderedSnapshotFor,
  normalizeSnapshotPath,
  releasePrerenderedSnapshot,
  resetPrerenderedSnapshotForTest,
  subscribePrerenderedSnapshot,
  stripPrerenderedAds,
} from '../src/utils/prerenderedSnapshot.js';

const HEADER = '<header class="p1"><a href="/">昆虫植物図鑑</a></header>';
const BODY = '<div data-route-page=""><h1>オオミズアオ</h1><img src="/images/moth.jpg"></div>';

function fakeRoot({ header = HEADER, body = BODY, profile = 'insect', bodyProfile = profile } = {}) {
  return {
    getAttribute: name => name === 'data-static-profile' ? profile : null,
    querySelector(selector) {
      if (selector === '[data-profile-header]') return header === null ? null : { innerHTML: header };
      if (selector !== 'main[data-profile-body] > [data-prerendered-snapshot]') return null;
      return body === null ? null : {
        innerHTML: body,
        getAttribute: name => name === 'data-prerendered-snapshot' ? bodyProfile : null,
      };
    },
  };
}

// 静的ページ用のスタイルシートを外したかを数える簡易 document
const withFakeDocument = async (run) => {
  const removed = [];
  const previous = globalThis.document;
  globalThis.document = {
    querySelectorAll: (selector) => (selector.includes('meta-styles.css')
      ? [{ remove: () => removed.push(selector) }]
      : []),
  };
  try {
    await run(removed);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
};

test('postbuild removes obsolete ad slots from the no-script supplement', () => {
  const html = '<main><h1>オオミズアオ</h1><aside class="manual-ad-slot"><ins class="adsbygoogle"></ins></aside></main>';
  assert.equal(stripPrerenderedAds(html), '<main><h1>オオミズアオ</h1></main>');
});

test('hydration requires both wrappers and the matching profile type', () => {
  for (const options of [
    { header: null }, { body: null }, { body: '' }, { profile: 'other' }, { bodyProfile: 'plant' },
  ]) assert.equal(capturePrerenderedSnapshot(fakeRoot(options), '/moth/オオミズアオ/'), null);
  const legacyOpening = { getAttribute: () => 'insect', querySelector: () => null, innerHTML: '<div class="profile-opening">旧本文</div>' };
  assert.equal(capturePrerenderedSnapshot(legacyOpening, '/moth/オオミズアオ/'), null);
});

test('パスは %エンコードと末尾スラッシュの違いを同じページとみなす', () => {
  assert.equal(
    normalizeSnapshotPath('/moth/%E3%82%AA%E3%82%AA%E3%83%9F%E3%82%BA%E3%82%A2%E3%82%AA/'),
    '/moth/オオミズアオ',
  );
  assert.equal(normalizeSnapshotPath('/moth/オオミズアオ'), '/moth/オオミズアオ');
  assert.equal(normalizeSnapshotPath('/'), '/');
});

test('最初に開いたページでだけ写しを使い、別のページでは使わない', () => {
  resetPrerenderedSnapshotForTest();
  capturePrerenderedSnapshot(fakeRoot(), '/moth/%E3%82%AA%E3%82%AA%E3%83%9F%E3%82%BA%E3%82%A2%E3%82%AA/');
  const snapshot = getPrerenderedSnapshotFor('/moth/オオミズアオ/');
  assert.ok(snapshot);
  assert.equal(snapshot.profile, 'insect');
  // React に毎回同じオブジェクトを渡し、描き直しで innerHTML を入れ直させない
  assert.equal(snapshot.markup.__html, BODY);
  assert.equal(snapshot.header.__html, HEADER);
  assert.equal(getPrerenderedSnapshotFor('/moth/オオミズアオ').markup, snapshot.markup);
  assert.equal(getPrerenderedSnapshotFor('/moth/オナガミズアオ/'), null);
  assert.equal(getPrerenderedSnapshotFor('/'), null);
  releasePrerenderedSnapshot();
  assert.equal(getPrerenderedSnapshotFor('/moth/オオミズアオ/'), null);
});

test('本文の無いページ（トップなど）では写しを取らず、静的ページ用のスタイルシートをすぐ外す', async () => {
  resetPrerenderedSnapshotForTest();
  await withFakeDocument(async (removed) => {
    assert.equal(capturePrerenderedSnapshot(fakeRoot({ profile: '' }), '/'), null);
    assert.equal(capturePrerenderedSnapshot(null, '/'), null);
    assert.equal(removed.length, 2);
  });
});

test('ページの画面を描いたら写しを片付け、表示側へ知らせ、静的ページ用のスタイルシートを外す', async () => {
  resetPrerenderedSnapshotForTest();
  await withFakeDocument(async (removed) => {
    capturePrerenderedSnapshot(fakeRoot({ profile: 'plant' }), '/plant/クヌギ/');
    assert.equal(removed.length, 0, '写しを出している間は静的ページ用のスタイルシートを残す');
    let notified = 0;
    const unsubscribe = subscribePrerenderedSnapshot(() => { notified += 1; });
    assert.ok(getPrerenderedSnapshot());

    releasePrerenderedSnapshot();
    assert.equal(getPrerenderedSnapshot(), null);
    assert.equal(getPrerenderedSnapshotFor('/plant/クヌギ/'), null);
    assert.equal(notified, 1);
    assert.equal(removed.length, 1);

    // 2回目以降は知らせない（スタイルシートは念のため外し直す）
    releasePrerenderedSnapshot();
    assert.equal(notified, 1);
    unsubscribe();
  });
});
