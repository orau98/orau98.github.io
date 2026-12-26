// 関係図のノード（写真・丸・ラベル）をキャンバスに描く。
import { coverNetworkImage, focusedNetworkFrame, networkNodeRadius } from './networkView.js';

// ノードの種別ごとの色。変えるときは、凡例（NetworkLegend.jsx）と選択中の種の札（NetworkSelectionPanel.jsx の NODE_BADGES）も合わせる
const NODE_COLORS = {
  'insect-current': '#fb7185',
  'insect-host': '#38bdf8',
  'insect-flower': '#f59e0b',
  'insect-both': '#a78bfa',
  insect: '#38bdf8',
  group: '#6366f1',
  'plant-current': '#22c55e',
  'plant-host': '#10b981',
  'plant-flower': '#f59e0b',
  'plant-both': '#84cc16',
  plant: '#10b981'
};

// この倍率まで拡大したら、密なグラフでもラベルを省いたり短縮したりしない
const LABEL_REVEAL_ZOOM = 1.6;

const labelFont = (size, bold) => `${bold ? '700 ' : ''}${size}px "Helvetica Neue", "Segoe UI", sans-serif`;

// 描く前にラベルの幅を測る（全体表示の倍率を決めるときに使う）
export const createLabelMeasurer = () => {
  let context = null;
  return (label, bold) => {
    if (!context) context = document.createElement('canvas').getContext('2d');
    if (!context) return [...String(label)].length * 12;
    context.font = labelFont(bold ? 13 : 12, bold);
    return context.measureText(label).width;
  };
};

const truncateNodeLabel = (name = '', maxChars = 8) => {
  const text = String(name);
  if (text.length <= maxChars + 1) return text;
  return `${text.slice(0, maxChars)}…`;
};

// 種の多い図でも名前を短くしたり消したりしないノード（空いた置き場所が無いときは、科のまとまりの名前も findLabelPlace が省く）
const isAlwaysLabeled = (node) => node.type === 'group' || node.type.includes('current');

// ノードに添えるラベルの文字を返す関数を作る（ラベルを出さないノードでは null）。
// 名前が見えないと関係が読めないため、ラベルは既定で常時表示する。
// 代わりに密なグラフでは、第一リング以外のノードを短縮表示にして重なりを抑える
// （全文は選択・ホバー・ズーム・「全て」モードで見える）
export const createNodeLabeler = ({ labelMode, nodeCount, denseLabelThreshold, primaryNeighborIds, isEnglish }) => {
  const primaryDense = primaryNeighborIds.size - 1 > 14;
  return (node, emphasized = false) => {
    if (labelMode === 'none') return null;
    // 科のまとまりは種数を丸の中に描くので、ラベルは科名だけにする
    const label = node.type === 'group' ? (node.group?.label || node.name) : node.name;
    if (labelMode === 'all' || emphasized || isAlwaysLabeled(node)) return label;
    // ノードが極端に多いグラフ（例: クヌギ=244種）では、短縮ラベルでも全表示だと重なって判読不能になる
    if (nodeCount > 36) return null;
    const isPrimary = primaryNeighborIds.has(node.id);
    if (nodeCount <= denseLabelThreshold || (isPrimary && !primaryDense)) return label;
    return truncateNodeLabel(label, isPrimary ? (isEnglish ? 18 : 12) : (isEnglish ? 14 : 8));
  };
};

const drawRoundedRect = (c, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + radius, y);
  c.lineTo(x + w - radius, y);
  c.arcTo(x + w, y, x + w, y + radius, radius);
  c.lineTo(x + w, y + h - radius);
  c.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  c.lineTo(x + radius, y + h);
  c.arcTo(x, y + h, x, y + h - radius, radius);
  c.lineTo(x, y + radius);
  c.arcTo(x, y, x + radius, y, radius);
  c.closePath();
};

// 図の1コマは beginFrame → paintNode（ノードごと） → paintFocusedNode の順に呼ばれる。
// focusedNode は選択中の種。ほかのノードに写真が隠れないよう、最後に四角い枠で大きく描く
export const createNodePainter = ({
  graphRef,
  imageStore,
  getNodeLabel,
  focusedNode,
  selectedNodeId,
  hoverNodeId,
  highlightNodeIds,
  labelMode,
  photoSize,
  canvasWidth,
  canvasHeight,
  isDark
}) => {
  // ラベルをほかのラベルや写真・丸の上に重ねないよう、1コマごとに占有範囲（画面座標の倍率適用後）を持つ
  let labelBoxes = [];
  let nodeBoxes = [];

  const beginFrame = (nodes, globalScale) => {
    labelBoxes = [];
    nodeBoxes = nodes
      .filter(node => Number.isFinite(node.x) && Number.isFinite(node.y))
      .map(node => {
        const current = node.type.includes('current');
        // 主役は外側の黒い輪まで含める
        const r = networkNodeRadius(node, photoSize) * (current ? 1.4 : 1) * globalScale;
        return { id: node.id, current, left: node.x * globalScale - r, right: node.x * globalScale + r, top: node.y * globalScale - r, bottom: node.y * globalScale + r };
      });
  };

  // ラベルはまずノードの外側（中心から遠い側）に置き、他のラベルと重なる場合は
  // 反対側→右→左の順に空いている場所を探す。どこも空いていなければ省略する（null）
  const findLabelPlace = (node, { labelWidth, labelHeight, gap, sideGap }, globalScale) => {
    const { x, y } = node;
    // 中心（原点付近）から遠い側にラベルを出すことで、リンクや内側ノードとの重なりを減らす
    const below = (y ?? 0) >= 0;
    const candidates = [
      { left: x - labelWidth / 2, top: below ? y + gap : y - gap - labelHeight },
      { left: x - labelWidth / 2, top: below ? y - gap - labelHeight : y + gap },
      { left: x + sideGap, top: y - labelHeight / 2 },
      { left: x - sideGap - labelWidth, top: y - labelHeight / 2 },
    ].map(({ left, top }) => ({
      left, top,
      box: { left: left * globalScale, right: (left + labelWidth) * globalScale, top: top * globalScale, bottom: (top + labelHeight) * globalScale },
    }));
    if (labelMode !== 'auto') return candidates[0];

    const collides = (box) => labelBoxes.some(b => box.left < b.right + 4 && box.right > b.left - 4 && box.top < b.bottom + 3 && box.bottom > b.top - 3);
    // 図の外にはみ出す置き場所は選ばない（スマホで左右のラベルが切れるのを防ぐ）
    const graph = graphRef.current;
    const insideCanvas = ({ left, top }) => {
      if (!graph?.graph2ScreenCoords) return true;
      const start = graph.graph2ScreenCoords(left, top);
      const end = graph.graph2ScreenCoords(left + labelWidth, top + labelHeight);
      return start.x >= 2 && start.y >= 2 && end.x <= canvasWidth - 2 && end.y <= canvasHeight - 2;
    };
    // 他のノードの写真・丸に重ならない場所を優先し、なければラベル同士が重ならない場所にする
    const overNode = (box, onlyCurrent = false) => nodeBoxes.some(b => b.id !== node.id && (!onlyCurrent || b.current) && box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top);
    // 主役の写真の上にだけは他のラベルを載せない
    const free = candidates.find(candidate => insideCanvas(candidate) && !collides(candidate.box) && !overNode(candidate.box))
      || candidates.find(candidate => insideCanvas(candidate) && !collides(candidate.box) && !overNode(candidate.box, true));
    if (free) return free;
    const priority = node.type.includes('current') || selectedNodeId === node.id || hoverNodeId === node.id;
    return priority ? candidates[0] : null;
  };

  const drawLabel = (node, ctx, globalScale, label, { dim, gap, sideGap, emphasis }) => {
    // ズームアウト時はラベル文字も少し縮めて重なりを抑える（画面上で最小約9.5px）
    const fontScale = Math.max(0.78, Math.min(1, globalScale));
    const fontSize = ((emphasis ? 13 : 12) * fontScale) / globalScale;
    ctx.font = labelFont(fontSize, emphasis);
    const textWidth = ctx.measureText(label).width;
    const padding = 4 / globalScale;
    const labelWidth = textWidth + padding * 2;
    const labelHeight = fontSize + padding * 2;
    const place = findLabelPlace(node, { labelWidth, labelHeight, gap, sideGap }, globalScale);
    if (!place) return;
    const { left, top, box } = place;
    labelBoxes.push(box);
    ctx.globalAlpha = dim ? 0.45 : 1;
    ctx.fillStyle = isDark
      ? `rgba(15,23,42,${dim ? 0.35 : 0.82})`
      : `rgba(248,250,252,${dim ? 0.4 : 0.9})`;
    ctx.strokeStyle = isDark
      ? `rgba(148,163,184,${dim ? 0.18 : 0.35})`
      : `rgba(148,163,184,${dim ? 0.3 : 0.7})`;
    ctx.lineWidth = 1 / globalScale;
    drawRoundedRect(ctx, left, top, labelWidth, labelHeight, 4 / globalScale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, left + labelWidth / 2, top + labelHeight / 2);
  };

  const drawHalo = (node, ctx, radius, alpha) => {
    ctx.save();
    // 主役に直接つながらない種（tier 2）の光の輪は控えめにして、食草などを埋もれさせない
    ctx.globalAlpha = alpha * (node.tier === 2 ? 0.16 : 0.35);
    ctx.fillStyle = NODE_COLORS[node.type] || '#94a3b8';
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const drawFramedPhoto = (node, ctx, globalScale, img, frame) => {
    const left = node.x - frame.width / 2;
    const top = node.y - frame.height / 2;
    ctx.fillStyle = isDark ? '#0f172a' : '#fff';
    ctx.fillRect(left, top, frame.width, frame.height);
    ctx.drawImage(img, left, top, frame.width, frame.height);
    ctx.strokeStyle = isDark ? '#5eead4' : '#0f766e';
    ctx.lineWidth = 2 / globalScale;
    ctx.strokeRect(left, top, frame.width, frame.height);
  };

  const drawRoundPhoto = (node, ctx, globalScale, img, radius, alpha) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    ctx.globalAlpha = alpha;
    ctx.clip();
    const box = coverNetworkImage(img.naturalWidth, img.naturalHeight, radius);
    if (box) ctx.drawImage(img, node.x + box.x, node.y + box.y, box.width, box.height);
    ctx.restore();
    ctx.lineWidth = 1.2 / Math.sqrt(globalScale);
    ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.35)' : 'rgba(15,23,42,0.35)';
    if (selectedNodeId === node.id) ctx.strokeStyle = isDark ? 'rgba(251,113,133,0.8)' : 'rgba(244,63,94,0.85)';
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  };

  const drawMarker = (node, ctx, globalScale, radius, alpha) => {
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = NODE_COLORS[node.type] || '#94a3b8';
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.lineWidth = 1.2 / Math.sqrt(globalScale);
    ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.22)' : 'rgba(15,23,42,0.2)';
    if (selectedNodeId === node.id) ctx.strokeStyle = isDark ? 'rgba(251,113,133,0.8)' : 'rgba(244,63,94,0.85)';
    ctx.stroke();
  };

  const drawMemberCount = (node, ctx, globalScale, radius, alpha) => {
    const count = node.group?.members?.length || 0;
    if (count === 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    // 画面上の文字サイズを9〜15pxに保つ（グラフ座標で指定するため globalScale で割る）
    const screenSize = Math.max(9, Math.min(15, radius * globalScale * 0.62));
    ctx.font = labelFont(screenSize / globalScale, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(count), node.x, node.y + 0.5);
    ctx.restore();
  };

  const drawCurrentRing = (node, ctx, globalScale, radius) => {
    ctx.save();
    ctx.lineWidth = 2.2 / Math.sqrt(globalScale);
    ctx.strokeStyle = isDark ? 'rgba(248,250,252,0.9)' : 'rgba(15,23,42,0.85)';
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const paint = (node, ctx, globalScale, focused) => {
    const isCurrent = node.type.includes('current');
    // Photo size is independent of graph zoom; empty nodes remain compact.
    // 科のまとまりは中に種数を書くので、縮小表示でも数字が読める大きさ（画面上で半径11px以上）を保つ
    const radius = node.type === 'group'
      ? Math.max(networkNodeRadius(node, photoSize), 11 / globalScale)
      : networkNodeRadius(node, photoSize);
    const inHighlight = highlightNodeIds.has(node.id);
    const dim = highlightNodeIds.size > 0 && !inHighlight;
    const alpha = dim ? 0.25 : 1;
    const img = imageStore.request(node.imgCandidates);
    const frame = focused ? focusedNetworkFrame(img?.naturalWidth, img?.naturalHeight, globalScale, canvasWidth, canvasHeight) : null;

    ctx.save();
    ctx.globalAlpha = 1;
    if (!focused) drawHalo(node, ctx, radius, alpha);
    if (focused && img) drawFramedPhoto(node, ctx, globalScale, img, frame);
    else if (img) drawRoundPhoto(node, ctx, globalScale, img, radius, alpha);
    else drawMarker(node, ctx, globalScale, frame ? frame.width / 2 : radius, alpha);
    if (node.type === 'group') drawMemberCount(node, ctx, globalScale, radius, alpha);
    if (isCurrent && !focused) drawCurrentRing(node, ctx, globalScale, radius);

    // 中心の種・科のまとまり・選択中・ハイライト中は、種の多い図でも名前を短くしたり消したりしない（空いた置き場所が無いときの扱いは findLabelPlace）
    const emphasize = isAlwaysLabeled(node) || selectedNodeId === node.id || inHighlight;
    const label = getNodeLabel(node, emphasize || globalScale >= LABEL_REVEAL_ZOOM);
    if (label !== null && (labelMode === 'all' || emphasize || !dim)) {
      const gap = (frame ? frame.height / 2 : radius * (isCurrent ? 1.45 : 1.15)) + 4 / globalScale;
      const sideGap = frame ? frame.width / 2 + 4 / globalScale : gap;
      drawLabel(node, ctx, globalScale, label, { dim, gap, sideGap, emphasis: isCurrent || focused });
    }
    ctx.restore();
  };

  return {
    beginFrame,
    paintNode: (node, ctx, globalScale) => {
      if (node !== focusedNode) paint(node, ctx, globalScale, false);
    },
    paintFocusedNode: (ctx, globalScale) => {
      if (focusedNode) paint(focusedNode, ctx, globalScale, true);
    }
  };
};

// クリックやタップを受け付ける範囲を、ノードごとの色で塗る関数を作る
export const createPointerAreaPainter = ({ imageStore, focusedNode, photoSize, canvasWidth, canvasHeight }) =>
  (node, color, ctx, globalScale) => {
    if (node === focusedNode) {
      const img = imageStore.findLoaded(node.imgCandidates);
      const frame = focusedNetworkFrame(img?.naturalWidth, img?.naturalHeight, globalScale, canvasWidth, canvasHeight);
      const width = Math.max(frame.width, 44 / globalScale);
      const height = Math.max(frame.height, 44 / globalScale);
      ctx.fillStyle = color;
      ctx.fillRect(node.x - width / 2, node.y - height / 2, width, height);
      return;
    }
    // Include the circular photo and its halo, with a minimum 44px touch target.
    const radius = Math.max(networkNodeRadius(node, photoSize) * 1.5, 22 / globalScale);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
