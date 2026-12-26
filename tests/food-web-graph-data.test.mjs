import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFoodWebGraph, collectNeighborhood, filterGraphByRelation } from '../src/utils/foodWebGraphData.js';
import { buildInsectLookup, buildPlantInsectMeta, buildVisitedPlantsByInsect, buildVisitorsByPlant } from '../src/utils/foodWebRecords.js';

const insects = [
  { name: 'ア', hostPlantsDetailed: [{ name: 'クサギ', plantPart: '葉' }] },
  { name: 'イ', hostPlantsDetailed: [{ name: 'クサギ', lifeStage: '成虫', plantPart: '花' }] },
  { name: 'ウ', hostPlantsDetailed: [{ name: 'クサギ', plantPart: '葉' }, { name: 'クサギ', lifeStage: '成虫', plantPart: '花' }] },
];

const buildGraph = ({ currentPlantName, currentInsect, allInsects = insects, hostPlantsMap = { クサギ: ['ア', 'ウ'] }, flowerVisitPlants = {} }) => {
  const insectLookup = buildInsectLookup(allInsects);
  const visitorsByPlant = buildVisitorsByPlant(flowerVisitPlants, allInsects);
  return buildFoodWebGraph({
    currentPlantName,
    currentInsect,
    plantInsectMeta: buildPlantInsectMeta({ currentPlantName, allInsects, hostPlantsMap, insectLookup, visitorsByPlant }),
    visitedPlantsByInsect: buildVisitedPlantsByInsect(flowerVisitPlants),
    visitorsByPlant,
    hostPlantsMap,
    insectLookup,
    plantDetails: {},
    plantImageCandidates: () => [],
    insectImageCandidates: () => [],
    linkDistance: 100,
    isCompactPanel: false,
    isEnglish: false,
  });
};
const nodeTypes = ({ nodes }) => nodes.map(({ id, type, tier }) => [id, type, tier]);
const relations = ({ links }) => links.map(({ source, target, relation }) => [source, target, relation]);

test('植物のページは、その植物を中心に、関係の種類を分けて昆虫をつなぐ', () => {
  const graph = buildGraph({ currentPlantName: 'クサギ' });
  assert.deepEqual(nodeTypes(graph), [
    ['plant:クサギ', 'plant-current', undefined],
    ['insect:ア', 'insect-host', 1],
    ['insect:ウ', 'insect-both', 1],
    ['insect:イ', 'insect-flower', 1],
  ]);
  assert.deepEqual(relations(graph), [
    ['plant:クサギ', 'insect:ア', 'host'],
    ['plant:クサギ', 'insect:ウ', 'both'],
    ['plant:クサギ', 'insect:イ', 'flower'],
  ]);
  assert.equal(graph.summary.primaryLabel, '昆虫');
  assert.equal(graph.summary.primaryTotal, 3);
});

test('昆虫のページは、食草・訪花の植物と、その植物を使うほかの昆虫をつなぐ', () => {
  const graph = buildGraph({
    currentInsect: insects[0],
    hostPlantsMap: { クサギ: ['ア', 'ウ'], ハギ: ['ウ'] },
    flowerVisitPlants: { ハギ: ['ア', 'イ'] },
  });
  // 主役（ア）はもう一度加えず、両方の植物を使うイも1つにまとめる。
  // ウは「ハギ」の一覧にあっても、種の記録に無いのでつながない
  assert.deepEqual(nodeTypes(graph), [
    ['insect:ア', 'insect-current', undefined],
    ['plant:クサギ', 'plant-host', 1],
    ['insect:ウ', 'insect', 2],
    ['insect:イ', 'insect', 2],
    ['plant:ハギ', 'plant-flower', 1],
  ]);
  assert.deepEqual(relations(graph), [
    ['insect:ア', 'plant:クサギ', 'host'],
    ['plant:クサギ', 'insect:ウ', 'both'],
    ['plant:クサギ', 'insect:イ', 'flower'],
    ['insect:ア', 'plant:ハギ', 'flower'],
    ['plant:ハギ', 'insect:イ', 'flower'],
  ]);
  assert.equal(graph.summary.primaryLabel, '植物');
  assert.equal(graph.summary.primaryTotal, 2);
});

test('食草の一覧がまだ無いときは、空の図にする', () => {
  const { nodes, links } = buildGraph({ currentPlantName: 'クサギ', hostPlantsMap: null });
  assert.deepEqual([nodes, links], [[], []]);
});

test('関係を絞り込んでも中心の種は残し、「すべて」では元の図をそのまま返す', () => {
  const graph = buildGraph({ currentPlantName: 'クサギ' });
  assert.equal(filterGraphByRelation(graph, 'all', 'plant:クサギ'), graph);

  const both = filterGraphByRelation(graph, 'both', 'plant:クサギ');
  assert.deepEqual(both.nodes, [graph.nodes[0], graph.nodes[2]]);
  assert.deepEqual(both.links, [graph.links[1]]);

  const onlyHosts = buildGraph({ currentPlantName: 'クサギ', allInsects: [insects[0]] });
  assert.deepEqual(nodeTypes(filterGraphByRelation(onlyHosts, 'flower', 'plant:クサギ')), [['plant:クサギ', 'plant-current', undefined]]);
});

test('ノードにつながる線と相手を集める。線の端は、図が動き出して名前からノードに変わっても扱える', () => {
  const links = [{ source: 'a', target: 'b' }, { source: { id: 'b' }, target: { id: 'c' } }, { source: 'c', target: 'd' }];
  const neighborhood = collectNeighborhood(links, 'b');
  assert.deepEqual([...neighborhood.nodeIds].sort(), ['a', 'b', 'c']);
  assert.deepEqual([...neighborhood.links], links.slice(0, 2));
  assert.equal(collectNeighborhood(links, null).nodeIds.size, 0);
});
