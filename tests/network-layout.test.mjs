import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRingLayout, createAnchorForce, createCollideForce, seedGraphNodePositions } from '../src/utils/networkLayout.js';

const distanceFromOrigin = ({ x, y }) => Math.round(Math.hypot(x, y));

test('種の数に応じて1〜3本のリングに分け、内側のリングは1種ごとの間隔が取れるまで広げる', () => {
  const layout = (count) => computeRingLayout(count, 100, { arcSpacing: 36, ringGap: 52 });
  assert.deepEqual([0, 14, 15, 32, 33].map((count) => layout(count).tierCount), [1, 1, 2, 2, 3]);
  assert.deepEqual([0, 1, 2, 3].map((index) => layout(33).distanceFor(index)), [100, 152, 204, 100]);
  assert.equal(layout(300).distanceFor(0), (100 * 36) / (2 * Math.PI));
});

test('植物のページでは、昆虫をそれぞれのリングの半径で主役のまわりに置く', () => {
  const nodes = [
    { id: 'plant:p', type: 'plant-current' },
    { id: 'insect:a', type: 'insect-host', radialDistance: 100 },
    { id: 'insect:b', type: 'insect-flower', radialDistance: 152 },
  ];
  seedGraphNodePositions({ nodes, centerNodeId: 'plant:p', currentPlantName: 'p', width: 720, height: 520, isCompactPanel: false });
  assert.deepEqual(nodes.map(distanceFromOrigin), [0, 100, 152]);
});

test('昆虫のページでは、植物の外側に、その植物を使うほかの昆虫を置く', () => {
  const nodes = [
    { id: 'insect:i', type: 'insect-current' },
    { id: 'plant:p', type: 'plant-host', radialDistance: 86 },
    { id: 'insect:j', type: 'insect' },
  ];
  seedGraphNodePositions({ nodes, centerNodeId: 'insect:i', width: 720, height: 520, isCompactPanel: false });
  assert.deepEqual(nodes.map(distanceFromOrigin), [0, 86, 330]);
});

test('重なったノードは同じだけ逆向きに離れ、同じ座標でも毎回同じ向きに離れる', () => {
  const separate = (a, b) => {
    const force = createCollideForce(() => 10, { iterations: 1 });
    force.initialize([a, b]);
    force();
    return [a.vx, a.vy, b.vx, b.vy];
  };
  assert.deepEqual(separate({ x: 0, y: 0 }, { x: 10, y: 0 }), [-2.5, 0, 2.5, 0]);
  assert.deepEqual(separate({ x: 0, y: 0 }, { x: 20, y: 0 }), [undefined, undefined, undefined, undefined]);

  const [ax, ay, bx, by] = separate({ x: 5, y: 5 }, { x: 5, y: 5 });
  assert.ok(bx < 0 && by > 0);
  assert.deepEqual([ax, ay], [-bx, -by]);
  assert.deepEqual(separate({ x: 5, y: 5 }, { x: 5, y: 5 }), [ax, ay, bx, by]);
});

test('主役を原点へ戻す力は、固定した主役とほかのノードには働かない', () => {
  const center = { id: 'plant:p', x: 40, y: -20 };
  const other = { id: 'insect:i', x: 40, y: 40 };
  const force = createAnchorForce(center.id);
  force.initialize([other, center]);
  force();
  assert.deepEqual([center.vx, center.vy, other.vx], [-20, 10, undefined]);
  center.fx = 40;
  force();
  assert.deepEqual([center.vx, center.vy], [-20, 10]);
});
