// 一覧の後回しの描画（src/hooks/usePostponedValue.js）の試験。
// 種のページからブラウザの「戻る」で一覧へ戻ると、まれにページが固まる不具合の再発を防ぐ。
// 公開版と同じ本番用の React を、画面の無い Node の中で動かして確かめる。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'production';
const noop = () => {};
globalThis.window = { event: undefined, HTMLIFrameElement: class {} };
const { default: React } = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: usePostponedValue } = await import('../src/hooks/usePostponedValue.js');

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const { createElement, startTransition, useLayoutEffect, useState } = React;

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const until = async (condition, label) => {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) assert.fail(`${label}（5秒待っても終わらない）`);
    await nextTask();
  }
};

// 何も表示しない部品だけを描くので、置き場所は React が触る最低限の形でよい
const mount = (element, options) => {
  const container = {
    nodeType: 1, nodeName: 'DIV', tagName: 'DIV', addEventListener: noop,
    ownerDocument: { nodeType: 9, addEventListener: noop },
  };
  createRoot(container, options).render(element);
};

const PREVIEW = []; // 先読みのカードを出す間の、空の一覧
const ALL_INSECTS = ['全種'];
const RENDER_LIMIT = 100;

// 種のページと一覧を行き来するだけのサイト。React Router と同じく、画面の切り替えは startTransition で行う。
// 一覧は「まず先読みで描き、全種は後回し」を useValue に渡したフックで行う
async function openSite(useValue) {
  const site = { page: '', shown: null, renders: 0, error: null };
  let setPage;
  let setUnrelated;
  const List = () => {
    site.shown = useValue(ALL_INSECTS, PREVIEW);
    site.renders += 1;
    // 本当に終わらないと試験ごと止まるため、描き直しが多すぎたら打ち切る
    if (site.renders > RENDER_LIMIT) throw new Error('一覧の描画が終わらない');
    return null;
  };
  const Site = () => {
    const [page, set] = useState('detail');
    setPage = set;
    setUnrelated = useState(0)[1];
    useLayoutEffect(() => { site.page = page; }, [page]);
    return page === 'list' ? createElement(List) : null;
  };
  mount(createElement(Site), { onUncaughtError: (error) => { site.error = error; } });
  await until(() => site.page === 'detail', '最初の画面');

  // ブラウザの「戻る」。React が画面を描く microtask の間も、window.event は popstate のまま
  site.goBack = async () => {
    site.renders = 0;
    window.event = { type: 'popstate' };
    startTransition(() => setPage('list'));
    await Promise.resolve();
    window.event = undefined;
  };
  site.openDetail = async () => {
    startTransition(() => setPage('detail'));
    await until(() => site.page === 'detail', '種のページへの移動');
  };
  // 見た目の変わらない更新。React が順番に使う番号（transition lane）を1つ進める
  site.advanceLane = async () => {
    startTransition(() => setUnrelated((count) => count + 1));
    await nextTask();
  };
  return site;
}

// 「戻る」を、React が順番に使う14個の番号のすべてで処理させる。1往復で進む番号の数は React と
// フックの作りで変わるため、余分に0〜3個進めて4通り試す（続いた4つの整数には、14と互いに素な数が
// 必ずあり、その回の14往復で全部の番号に当たる）
async function goBackOnEveryLane(site, check) {
  for (let extra = 0; extra < 4; extra += 1) {
    for (let trip = 1; trip <= 14; trip += 1) {
      for (let i = 0; i < extra; i += 1) await site.advanceLane();
      await site.goBack();
      if (await check(`余分${extra}・${trip}回目の「戻る」`) === false) return;
      await site.openDetail();
    }
  }
}

test('「戻る」をどの番号で処理しても、先読みをすぐ描き、全種の描画も必ず終わる', async () => {
  const site = await openSite(usePostponedValue);
  let trips = 0;
  await goBackOnEveryLane(site, async (label) => {
    assert.equal(site.error, null, label);
    assert.equal(site.page, 'list', label);
    assert.equal(site.shown, PREVIEW, `${label}: 重い全種の描画まで、その場で済ませている`);
    await until(() => site.shown === ALL_INSECTS, `${label}: 全種の描画`);
    assert.equal(site.renders, 2, `${label}: 先読みと全種の1回ずつだけ描く`);
    trips += 1;
  });
  assert.equal(trips, 56);
});

// 上の試験が不具合を見つけられることの確認。直った版の React に上げた後は要らない
const hasPopstateLoop = /^19\.[01]\./.test(React.version);
test('同じ操作で、React 19.1 の useDeferredValue は描画が終わらなくなる', { skip: !hasPopstateLoop }, async () => {
  const site = await openSite(React.useDeferredValue);
  await goBackOnEveryLane(site, async (label) => {
    await until(() => site.error || site.shown === ALL_INSECTS, label);
    return !site.error;
  });
  assert.match(String(site.error?.message), /一覧の描画が終わらない/);
});

test('React を 19.2 以上に上げるまで、src では useDeferredValue を使わない', { skip: !hasPopstateLoop }, () => {
  const users = fs.readdirSync(SRC, { recursive: true })
    .filter((file) => /\.jsx?$/.test(file))
    .filter((file) => /\buseDeferredValue\s*\(|import[^;]*\buseDeferredValue\b/.test(fs.readFileSync(path.join(SRC, file), 'utf8')));
  assert.deepEqual(users, [], '「戻る」でページが固まる。代わりに src/hooks/usePostponedValue.js を使う');
});

test('昆虫一覧は、全種の描画が済んだかを後回しにした値で判定してから先読みと入れ替える', () => {
  const list = fs.readFileSync(path.join(SRC, 'components/MothList.jsx'), 'utf8');
  assert.match(list, /const moths = usePostponedValue\(\s*mothsProp,/);
  assert.match(list, /const fullInsectDataShown = dataComplete && moths === mothsProp &&/);
});

test('値が変わると前の値のまま先に描き、最後に渡した値へ追いつく', async () => {
  const drawn = [];
  let setValue;
  const Probe = () => {
    const [value, set] = useState('A');
    setValue = set;
    const shown = usePostponedValue(value);
    drawn.push(`${value}→${shown}`);
    return null;
  };
  mount(createElement(Probe));
  await until(() => drawn.length > 0, '最初の描画');
  await nextTask();
  // 最初の値を指定しなければ、初めから渡した値で描く
  assert.deepEqual([...new Set(drawn)], ['A→A']);

  drawn.length = 0;
  setValue('B');
  await until(() => drawn.includes('B→B'), 'B への追いつき');
  assert.equal(drawn[0], 'B→A');

  // 追いつく前に次の値が来たら、最後の値に追いつく
  setValue('C');
  await until(() => drawn.includes('C→B'), 'C を受け取る');
  setValue('D');
  await until(() => drawn.includes('D→D'), 'D への追いつき');
  await nextTask();
  assert.equal(drawn.at(-1), 'D→D');
});
