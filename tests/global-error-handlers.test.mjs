import assert from 'node:assert/strict';
import test from 'node:test';

import { resetTrackedErrorsForTest } from '../src/utils/analytics.js';
import { installGlobalErrorHandlers } from '../src/utils/globalErrorHandlers.js';

const createStorage = () => ({ getItem: () => null, setItem: () => {}, removeItem: () => {} });

// 最小の画面を用意してハンドラを登録する。fire はエラーを起こし、既定の動作を止めたかを返す
const install = (t, { debug = false } = {}) => {
  const previous = { window: globalThis.window, document: globalThis.document };
  const handlers = {};
  const sent = [];
  const overlays = [];
  globalThis.window = {
    DEBUG_LOGS: debug,
    location: { origin: 'https://orau98.github.io', pathname: '/moth/', search: '' },
    localStorage: createStorage(),
    sessionStorage: createStorage(),
    gtag: (...args) => sent.push(args[2].description),
    addEventListener: (type, handler) => {
      handlers[type] = handler;
    },
  };
  globalThis.document = {
    getElementById: (id) => overlays.find((element) => element.id === id) || null,
    createElement: () => ({ style: {}, textContent: '' }),
    body: { appendChild: (element) => overlays.push(element) },
  };
  resetTrackedErrorsForTest();
  t.after(() => {
    Object.assign(globalThis, previous);
    resetTrackedErrorsForTest();
  });
  installGlobalErrorHandlers();

  const fire = (type, event) => {
    let prevented = false;
    handlers[type]({ ...event, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  return { fire, sent, overlays };
};

test('拡張機能の無害なエラーは抑え、サイトのエラーは抑えずに件数を送る', (t) => {
  const { fire, sent } = install(t);
  const fromExtension = { message: "reading 'startContainer'", stack: 'at chrome-extension://weblio/content.js' };
  assert.equal(fire('error', { error: fromExtension }), true);
  assert.equal(fire('unhandledrejection', { reason: fromExtension }), true);
  const movedNode = {
    message: "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.",
    stack: 'at chrome-extension://translate/content.js',
  };
  assert.equal(fire('error', { error: movedNode }), true);
  assert.equal(fire('unhandledrejection', { reason: movedNode }), true);
  assert.deepEqual(sent, []);

  const fromSite = { message: "reading 'startContainer'", stack: 'at https://orau98.github.io/assets/index.js' };
  assert.equal(fire('error', { error: fromSite }), false);
  assert.equal(fire('unhandledrejection', { reason: fromSite }), false);
  assert.deepEqual(sent, ["js_error: reading 'startContainer'", "unhandled_rejection: reading 'startContainer'"]);

  // エラーの中身が渡されないときは、イベントの文面を送る
  fire('error', { message: 'Uncaught SyntaxError: Unexpected token' });
  assert.equal(sent.at(-1), 'js_error: Uncaught SyntaxError: Unexpected token');
});

test('拡張機能の見慣れないエラーは、抑えも送信もしない', (t) => {
  const { fire, sent } = install(t);
  assert.equal(fire('error', { error: { message: 'other' }, filename: 'moz-extension://x/a.js' }), false);
  assert.deepEqual(sent, []);
});

test('エラーの内容は、デバッグ表示のときだけ1つの欄に書き足す', (t) => {
  const quiet = install(t);
  quiet.fire('error', { message: 'first' });
  assert.equal(quiet.overlays.length, 0);

  const debug = install(t, { debug: true });
  debug.fire('error', { message: 'first' });
  debug.fire('unhandledrejection', { reason: 'second' });
  assert.equal(debug.overlays.length, 1);
  assert.equal(debug.overlays[0].textContent, '\n[error] first\n\n[unhandledrejection] second\n');
});
