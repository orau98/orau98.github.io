import test from 'node:test';
import assert from 'node:assert/strict';
import { createNodeLabeler, createNodePainter, createPointerAreaPainter } from '../src/utils/networkCanvas.js';
import { focusedNetworkFrame } from '../src/utils/networkView.js';

const CANVAS = { canvasWidth: 800, canvasHeight: 600 };
const plant = { id: 'plant:p', name: 'クサギ', type: 'plant-current', x: 0, y: 0 };
const insect = (index, position) => ({ id: `insect:${index}`, name: `種${index}`, type: 'insect-host', tier: 2, x: 0, y: 0, ...position });

// 描く命令を順に記録するだけのキャンバス。文字の幅は1文字12とする
const createRecorder = () => {
  const calls = [];
  const context = new Proxy({}, {
    get: (target, name) => target[name] ?? ((...args) => {
      calls.push([name, ...args]);
      return name === 'measureText' ? { width: args[0].length * 12 } : undefined;
    }),
  });
  return { calls, context };
};
const callsOf = (calls, name) => calls.filter(([called]) => called === name).map(([, ...args]) => args);

const paintFrame = (nodes, { scale = 1, labelMode = 'auto', selectedNodeId = null, focusedNode = null, image = null, graph = null } = {}) => {
  const { calls, context } = createRecorder();
  const painter = createNodePainter({
    graphRef: { current: graph },
    imageStore: { request: () => image, findLoaded: () => image },
    getNodeLabel: createNodeLabeler({ labelMode, nodeCount: nodes.length, denseLabelThreshold: 16, primaryNeighborIds: new Set(), isEnglish: false }),
    focusedNode,
    selectedNodeId,
    hoverNodeId: null,
    highlightNodeIds: new Set(selectedNodeId ? [selectedNodeId] : []),
    labelMode,
    photoSize: 'large',
    ...CANVAS,
    isDark: false,
  });
  painter.beginFrame(nodes, scale);
  nodes.forEach((node) => painter.paintNode(node, context, scale));
  painter.paintFocusedNode(context, scale);
  return calls;
};
const paintedTexts = (calls) => callsOf(calls, 'fillText').map(([text]) => text);

test('ラベルは下・上・右・左の空いた側に置き、どこも空いていなければ出さない', () => {
  const nodes = [1, 2, 3, 4, 5].map((index) => insect(index));
  const places = callsOf(paintFrame(nodes), 'fillText').map(([text, x, y]) => [text, Math.sign(x), Math.sign(y)]);
  assert.deepEqual(places, [['種1', 0, 1], ['種2', 0, -1], ['種3', 1, 0], ['種4', -1, 0]]);
  assert.deepEqual(paintedTexts(paintFrame(nodes, { labelMode: 'all' })), ['種1', '種2', '種3', '種4', '種5']);
  assert.deepEqual(paintedTexts(paintFrame(nodes, { labelMode: 'none' })), []);
});

test('ラベルは図の外とほかの種の写真を避け、中心の種の写真の上には置かない', () => {
  const placeOf = (nodes, options) => callsOf(paintFrame(nodes, options), 'fillText').map(([text, x, y]) => [text, Math.sign(x), Math.sign(y)])[0];
  const node = insect(1);
  // 図の下の端が種のすぐ下にあるので、上に置く
  assert.deepEqual(placeOf([node], { graph: { graph2ScreenCoords: (x, y) => ({ x: x + 400, y: y + 590 }) } }), ['種1', 0, -1]);
  // 下にほかの種の写真があるので、上に置く
  assert.deepEqual(placeOf([node, insect(2, { y: 40 })]), ['種1', 0, -1]);
  // 四方をふさがれたら、ほかの種の写真の上には置くが、中心の種の写真の上には置かない
  const around = [[0, 40], [0, -40], [50, 0], [-50, 0]];
  assert.deepEqual(placeOf([node, ...around.map(([x, y], index) => insect(index + 2, { x, y }))]), ['種1', 0, 1]);
  assert.deepEqual(placeOf([node, { ...plant, y: 40 }, ...around.slice(1).map(([x, y], index) => insect(index + 2, { x, y }))]), ['種1', 0, -1]);
});

test('種が36を超える図では、拡大するまで中心の種と選択中の種の名前だけを出す', () => {
  const nodes = [plant, ...Array.from({ length: 36 }, (_, index) => insect(index + 1, { x: (index + 1) * 200 }))];
  assert.deepEqual(paintedTexts(paintFrame(nodes)), ['クサギ']);
  assert.deepEqual(paintedTexts(paintFrame(nodes, { selectedNodeId: 'insect:5' })), ['クサギ', '種5']);
  assert.equal(paintedTexts(paintFrame(nodes, { scale: 1.6 })).length, 37);
  assert.equal(paintedTexts(paintFrame(nodes.slice(1))).length, 36);
});

test('密な図の長い名前は短くするが、中心につながる種と強調中の種は省かない', () => {
  const getNodeLabel = createNodeLabeler({
    labelMode: 'auto', nodeCount: 20, denseLabelThreshold: 16, primaryNeighborIds: new Set(['plant:p', 'insect:1']), isEnglish: false,
  });
  // 中心につながる種の短縮は14文字の名前から効くので、それより長い名前で確かめる
  const name = 'タイワンキシタアツバ'.repeat(2);
  assert.equal(getNodeLabel({ ...insect(2), name }), 'タイワンキシタア…');
  assert.equal(getNodeLabel({ ...insect(2), name }, true), name);
  assert.equal(getNodeLabel({ ...insect(1), name }), name);
});

test('科のまとまりには、丸の中に種数、外に科名を書く', () => {
  const group = { id: 'group:insect:ヤガ科', name: 'ヤガ科 (7種)', type: 'group', group: { label: 'ヤガ科', members: Array(7).fill({}) }, x: 0, y: 0 };
  assert.deepEqual(paintedTexts(paintFrame([group])), ['7', 'ヤガ科']);
});

test('選択中の種の写真は、切り抜かずに枠をつけ、ほかの種の後に描く', () => {
  const nodes = [insect(1), insect(2, { x: 300 })];
  const image = { naturalWidth: 640, naturalHeight: 480 };
  const calls = paintFrame(nodes, { focusedNode: nodes[0], selectedNodeId: nodes[0].id, image });
  const { width, height } = focusedNetworkFrame(640, 480, 1, CANVAS.canvasWidth, CANVAS.canvasHeight);
  assert.deepEqual(callsOf(calls, 'strokeRect'), [[-width / 2, -height / 2, width, height]]);
  assert.deepEqual(callsOf(calls, 'drawImage').at(-1), [image, -width / 2, -height / 2, width, height]);
  assert.equal(callsOf(calls, 'drawImage').length, 2);
});

test('クリックやタップを受け付ける範囲は、小さく表示していても画面上で44px以上ある', () => {
  const node = insect(1);
  const paintArea = (scale, { focusedNode = null, image = null } = {}) => {
    const { calls, context } = createRecorder();
    createPointerAreaPainter({ imageStore: { findLoaded: () => image }, focusedNode, photoSize: 'large', ...CANVAS })(node, '#123456', context, scale);
    return calls;
  };
  const [[, , radius]] = callsOf(paintArea(0.1), 'arc');
  assert.equal(radius * 2 * 0.1, 44);
  // 細長い写真の枠も、短い辺を44pxまで広げる
  const [[, , width, height]] = callsOf(paintArea(1, { focusedNode: node, image: { naturalWidth: 1000, naturalHeight: 100 } }), 'fillRect');
  assert.deepEqual([width, height], [148, 44]);
});
