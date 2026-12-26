// 関係図のノードと線。種の記録から図を組み立て、関係の絞り込みと、あるノードにつながる範囲の取り出しも行う。
import { getInsectPlantItems, getPlantInsects, hasFlowerVisitForPlant, hasLarvalHostForPlant } from './foodWebRecords.js';
import { computeRingLayout } from './networkLayout.js';
import { getRelationType, relationMatchesFilter } from './networkRelations.js';
import { endpointId } from './networkView.js';

// 中心はページの植物か昆虫で、直接つながる種を tier: 1 にする。
// 昆虫のページでは、その植物を使うほかの昆虫も tier: 2 として加える
export const buildFoodWebGraph = ({
  currentPlantName,
  currentInsect,
  plantInsectMeta,
  visitedPlantsByInsect,
  visitorsByPlant,
  hostPlantsMap,
  insectLookup,
  plantDetails,
  plantImageCandidates,
  insectImageCandidates,
  linkDistance,
  isCompactPanel,
  isEnglish
}) => {
  const nodes = [];
  const links = [];
  const summary = {
    primaryLabel: isEnglish
      ? (currentPlantName ? 'Insects' : currentInsect ? 'Plants' : 'Related')
      : (currentPlantName ? '昆虫' : currentInsect ? '植物' : '関連'),
    primaryTotal: 0
  };
  if (!hostPlantsMap || (!currentInsect && !currentPlantName)) return { nodes, links, summary };

  const addNode = (id, name, type, raw, extra) => {
    if (!nodes.find(n => n.id === id)) {
      const imgCandidates = type.includes('plant')
        ? plantImageCandidates(name)
        : insectImageCandidates(raw || { name });
      nodes.push({ id, name, type, raw, imgCandidates, ...(extra || {}) });
    }
  };

  if (currentPlantName) {
    const centerId = `plant:${currentPlantName}`;
    addNode(centerId, currentPlantName, 'plant-current', plantDetails[currentPlantName]);
    const related = [...plantInsectMeta];
    summary.primaryTotal = related.length;
    const ringLayout = computeRingLayout(related.length, linkDistance, {
      arcSpacing: isCompactPanel ? 30 : 36,
      ringGap: isCompactPanel ? 42 : 52
    });
    related.forEach(([name, { detail, hasHost, hasFlowerVisit: hasFlower }], index) => {
      const insectId = `insect:${name}`;
      const insectType = hasHost && hasFlower
        ? 'insect-both'
        : hasFlower
          ? 'insect-flower'
          : hasHost
            ? 'insect-host'
            : 'insect';
      const distance = ringLayout.distanceFor(index);
      addNode(insectId, name, insectType, detail, { radialDistance: distance, tier: 1 });
      links.push({ source: centerId, target: insectId, relation: getRelationType(hasHost, hasFlower), distance });
    });
  } else if (currentInsect) {
    const centerId = `insect:${currentInsect.name}`;
    addNode(centerId, currentInsect.name, 'insect-current', currentInsect);

    const { plantOrder, hostSet, flowerSet } = getInsectPlantItems(currentInsect, visitedPlantsByInsect);
    summary.primaryTotal = plantOrder.length;
    const plantRingLayout = computeRingLayout(plantOrder.length, linkDistance, {
      arcSpacing: isCompactPanel ? 30 : 38,
      ringGap: isCompactPanel ? 38 : 52
    });
    // 関連昆虫は所属する植物の近くにまとまるよう、中心リンクより短めにする
    const relatedInsectDistance = Math.max(40, Math.round(linkDistance * 0.7));

    plantOrder.forEach((plantName, plantIndex) => {
      const isHost = hostSet.has(plantName);
      const isFlower = flowerSet.has(plantName);
      const plantType = isHost && isFlower
        ? 'plant-both'
        : isFlower
          ? 'plant-flower'
          : 'plant-host';
      const plantId = `plant:${plantName}`;
      const plantDistance = plantRingLayout.distanceFor(plantIndex);
      addNode(plantId, plantName, plantType, plantDetails[plantName], { radialDistance: plantDistance, tier: 1 });
      links.push({ source: centerId, target: plantId, relation: getRelationType(isHost, isFlower), distance: plantDistance });

      getPlantInsects(plantName, { hostPlantsMap, visitorsByPlant, insectLookup }).forEach((name) => {
        if (name === currentInsect.name) return;
        const insectDetail = insectLookup.get(name) || null;
        const insectId = `insect:${name}`;
        addNode(insectId, name, 'insect', insectDetail, { tier: 2 });
        const relatedHasHost = insectDetail ? hasLarvalHostForPlant(insectDetail, plantName) : false;
        const relatedHasFlowerVisit = insectDetail ? hasFlowerVisitForPlant(insectDetail, plantName, visitorsByPlant) : false;
        links.push({
          source: plantId,
          target: insectId,
          relation: getRelationType(relatedHasHost, relatedHasFlowerVisit),
          distance: relatedInsectDistance
        });
      });
    });
  }

  return { nodes, links, summary };
};

// 選んだ関係の線と、その両端のノードだけを残す。中心の種は線が無くなっても残す。
// 「すべて」のときは元の図をそのまま返す（別のオブジェクトを渡すと、図の動きが最初からやり直しになる）
export const filterGraphByRelation = (graph, relationFilter, centerNodeId) => {
  if (relationFilter === 'all') return graph;

  const links = graph.links.filter((link) => relationMatchesFilter(link?.relation || 'unknown', relationFilter));
  const keepIds = new Set();
  if (centerNodeId) keepIds.add(centerNodeId);
  links.forEach((link) => {
    const sId = endpointId(link.source);
    const tId = endpointId(link.target);
    if (sId) keepIds.add(sId);
    if (tId) keepIds.add(tId);
  });
  const nodes = graph.nodes.filter((node) => keepIds.has(node.id));
  return {
    nodes,
    links,
    summary: graph.summary
  };
};

// あるノードに直接つながる線と、その両端のノード（そのノード自身を含む）
export const collectNeighborhood = (links, nodeId) => {
  const nodeIds = new Set();
  const connectedLinks = new Set();
  if (!nodeId) return { nodeIds, links: connectedLinks };

  nodeIds.add(nodeId);
  for (const link of links) {
    const sId = endpointId(link.source);
    const tId = endpointId(link.target);
    if (sId !== nodeId && tId !== nodeId) continue;
    connectedLinks.add(link);
    nodeIds.add(sId);
    nodeIds.add(tId);
  }
  return { nodeIds, links: connectedLinks };
};
