// 関係図の配置の計算（リングの半径・最初の位置・d3 のシミュレーションに足す力）。

// 中心からのリンク距離を複数リングに振り分けるためのパラメータ。
// 全ノードが同一距離だと1本のリング上に密集して写真・ラベルが重なるため、
// ノード数に応じて2〜3本の同心リングへ交互配置し、隣接ノードの半径をずらす。
// 内側リングも「1ノードあたりに必要な弧長×ノード数」が円周に収まるよう自動拡大する。
export const computeRingLayout = (count, baseDistance, { arcSpacing, ringGap }) => {
  const tierCount = count <= 14 ? 1 : count <= 32 ? 2 : 3;
  const perTier = Math.ceil(Math.max(count, 1) / tierCount);
  const innerDistance = Math.max(baseDistance, (perTier * arcSpacing) / (2 * Math.PI));
  return {
    tierCount,
    distanceFor: (index) => innerDistance + (index % tierCount) * ringGap
  };
};

const getRadialPoint = (index, total, radius, angleOffset = -Math.PI / 2) => {
  const count = Math.max(total, 1);
  const angle = angleOffset + (index / count) * Math.PI * 2;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius
  };
};

// シミュレーションを始める前の位置。植物のページは昆虫を主役のまわりに、
// 昆虫のページは内側に植物、外側にその植物を使う昆虫を並べる
export const seedGraphNodePositions = ({
  nodes,
  centerNodeId,
  currentPlantName,
  width,
  height,
  isCompactPanel
}) => {
  if (!Array.isArray(nodes) || nodes.length === 0) return;

  const centerNode = centerNodeId ? nodes.find((node) => node.id === centerNodeId) : null;
  if (centerNode) {
    centerNode.x = 0;
    centerNode.y = 0;
    centerNode.vx = 0;
    centerNode.vy = 0;
  }

  const viewport = Math.max(300, Math.min(width || 720, height || 520));

  if (currentPlantName) {
    const insects = nodes.filter((node) => node.id !== centerNodeId && node.type.startsWith('insect'));
    const ringRadius = Math.max(
      isCompactPanel ? 96 : 168,
      Math.min(viewport * (isCompactPanel ? 0.36 : 0.46), isCompactPanel ? 140 : 250)
    );
    insects.forEach((node, index) => {
      // 複数リング配置ではノードごとの目標半径（radialDistance）で初期配置し、
      // シミュレーション後のリンク距離と一致させて初期の重なり・暴れを抑える
      const point = getRadialPoint(index, insects.length, node.radialDistance || ringRadius);
      node.x = point.x;
      node.y = point.y;
    });
    return;
  }

  const plants = nodes.filter((node) => node.id !== centerNodeId && node.type.startsWith('plant'));
  const insects = nodes.filter((node) => node.id !== centerNodeId && node.type.startsWith('insect'));
  const primaryRadius = Math.max(
    isCompactPanel ? 94 : 148,
    Math.min(viewport * (isCompactPanel ? 0.32 : 0.4), isCompactPanel ? 132 : 215)
  );
  const outerRadius = Math.max(
    primaryRadius + (isCompactPanel ? 66 : 96),
    Math.min(viewport * (isCompactPanel ? 0.55 : 0.72), isCompactPanel ? 196 : 330)
  );

  plants.forEach((node, index) => {
    const point = getRadialPoint(index, plants.length, node.radialDistance || primaryRadius);
    node.x = point.x;
    node.y = point.y;
  });

  insects.forEach((node, index) => {
    const point = getRadialPoint(
      index,
      insects.length,
      outerRadius,
      -Math.PI / 2 + Math.PI / Math.max(insects.length, 2)
    );
    node.x = point.x;
    node.y = point.y;
  });
};

// ノード（写真サムネ）同士が重ならない最小距離を保つ簡易衝突力。
// d3-force の forceCollide 相当だが、依存を増やさないため自前実装
// （ノード数は高々100程度なので総当たりで十分軽い）。
export const createCollideForce = (getRadius, { strength = 0.5, iterations = 2 } = {}) => {
  let nodes = [];
  const force = () => {
    for (let k = 0; k < iterations; k += 1) {
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        const ra = getRadius(a);
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const minDist = ra + getRadius(b);
          let dx = (b.x + (b.vx || 0)) - (a.x + (a.vx || 0));
          let dy = (b.y + (b.vy || 0)) - (a.y + (a.vy || 0));
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDist * minDist) continue;
          let dist = Math.sqrt(distSq);
          if (dist === 0) {
            // 完全に同座標の場合は決定的な方向へずらす（乱数は使わない）
            dx = (j - i) % 2 === 0 ? 0.5 : -0.5;
            dy = 0.5;
            dist = Math.sqrt(dx * dx + dy * dy);
          }
          const push = ((minDist - dist) / dist) * strength * 0.5;
          const ox = dx * push;
          const oy = dy * push;
          b.vx = (b.vx || 0) + ox;
          b.vy = (b.vy || 0) + oy;
          a.vx = (a.vx || 0) - ox;
          a.vy = (a.vy || 0) - oy;
        }
      }
    }
  };
  force.initialize = (initNodes) => {
    nodes = Array.isArray(initNodes) ? initNodes : [];
  };
  return force;
};

// ページの主役（中心ノード）を原点へ引き寄せる力。固定（fx/fy）ではないので
// ドラッグやピン留めの仕組みには影響せず、配置が片寄って主役が端に寄るのを防ぐ
export const createAnchorForce = (nodeId, strength = 0.5) => {
  let target = null;
  const force = () => {
    if (!target || typeof target.fx === 'number') return;
    target.vx = (target.vx || 0) - (target.x || 0) * strength;
    target.vy = (target.vy || 0) - (target.y || 0) * strength;
  };
  force.initialize = (nodes) => {
    target = Array.isArray(nodes) ? nodes.find((node) => node.id === nodeId) || null : null;
  };
  return force;
};
