import { groupObservationEvidence } from './observationType.js';
import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { isPlantHostRecord } from './hostResource.js';
import { getPublicHostPlantEvidenceNotes } from './publicHostPlantNotes.js';
import { getCompactReferenceMeta } from './sourceLinks.js';

// 昆虫ページの食草欄で使う、利用記録のまとめ方・文言・配色

/** 「クヌギ（ブナ科）」のような植物名から科名を取り出す */
export const extractFamily = (plantText) => {
  const match = plantText.match(/（([^）]+科)）/);
  return match ? match[1] : '';
};

/** 利用記録を名前ごとにまとめる。名前が同じでも、植物（plant）と、枯れ葉などの資源（substrate）は分ける */
export const groupPlantsByName = (plants) => {
  const groups = {};

  plants.forEach(plant => {
    const resourceType = isPlantHostRecord(plant) ? 'plant' : 'substrate';
    const key = `${resourceType}:${plant.name}`;
    if (!groups[key]) {
      groups[key] = {
        name: plant.name,
        family: plant.family || '',
        resourceType,
        records: []
      };
    }
    groups[key].records.push({
      isFlowerVisit: plant.isFlowerVisit,
      recordId: plant.recordId,
      observationType: plant.observationType,
      plantPart: plant.plantPart,
      lifeStage: plant.lifeStage,
      reference: plant.reference,
      notes: plant.notes,
      resourceType
    });
  });

  return Object.values(groups);
};

/** 名前ごとのまとまりを、食草・訪花・その他の利用資源に分ける。食草と訪花の両方の記録がある植物は両方に入れる */
export const splitGroupsByUsage = (groups) => {
  const hostGroups = [];
  const flowerGroups = [];
  const resourceGroups = [];
  groups.forEach((group) => {
    if (group.resourceType === 'substrate') {
      resourceGroups.push(group);
      return;
    }
    const flowerRecords = group.records.filter(isFlowerVisitRecord);
    const hostRecords = group.records.filter((record) => !isFlowerVisitRecord(record));
    if (hostRecords.length > 0) hostGroups.push({ ...group, records: hostRecords, usageCategory: 'host' });
    if (flowerRecords.length > 0) flowerGroups.push({ ...group, records: flowerRecords, usageCategory: 'flower' });
  });
  return { hostGroups, flowerGroups, resourceGroups };
};

export const getLifeStageLabel = (lifeStage, isEnglish = false) => {
  if (['記載なし', '未記載', '不明'].includes(lifeStage)) return '';
  if (!isEnglish) return lifeStage;
  return ({
    幼虫: 'Larva',
    成虫: 'Adult',
    蛹: 'Pupa',
    卵: 'Egg',
  })[lifeStage] || lifeStage;
};

export const getObservationLabel = ({ label, regionLabel }, isEnglish) =>
  regionLabel ? (isEnglish ? `${label} (${regionLabel})` : `${label}（${regionLabel}）`) : label;

/** 利用のしかたの文言（例:「成虫・後食」）。訪花の記録は空にし、幼虫の段階は書かない */
export const getUsageLabel = (record, isEnglish) => {
  if (isFlowerVisitRecord(record)) return '';
  const usage = {
    後食: isEnglish ? 'Adult feeding' : '後食',
    採集植物: isEnglish ? 'Collection plant' : '採集植物',
    摂食未確認: isEnglish ? 'Feeding unconfirmed' : '摂食未確認',
  }[record.observationType];
  const stage = record.lifeStage === '幼虫' ? '' : getLifeStageLabel(record.lifeStage, isEnglish);
  return [stage, usage]
    .filter(Boolean)
    .join(isEnglish ? ' / ' : '・');
};

export const formatPlantCount = (count, isEnglish) => (isEnglish ? `${count} plants` : `${count}件`);

/** 生活史段階のバッジの文字色 */
export const getLifeStageTextColor = (lifeStage) => {
  switch (lifeStage) {
    case '幼虫':
      return 'text-green-600 dark:text-green-400';
    case '成虫':
      return 'text-purple-600 dark:text-purple-400';
    case '蛹':
      return 'text-amber-600 dark:text-amber-400';
    case '卵':
      return 'text-yellow-600 dark:text-yellow-400';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
};

/** 利用部位のバッジの配色 */
export const getPlantPartStyle = (plantPart) => {
  switch (plantPart) {
    case '葉':
      return {
        color: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-100 dark:bg-emerald-900/30'
      };
    case '花':
      return {
        color: 'text-pink-600 dark:text-pink-400',
        bgColor: 'bg-pink-100 dark:bg-pink-900/30'
      };
    case '実':
    case '果実':
      return {
        color: 'text-red-600 dark:text-red-400',
        bgColor: 'bg-red-100 dark:bg-red-900/30'
      };
    case '樹皮':
    case '茎':
      return {
        color: 'text-orange-600 dark:text-orange-400',
        bgColor: 'bg-orange-100 dark:bg-orange-900/30'
      };
    case '根':
      return {
        color: 'text-yellow-700 dark:text-yellow-500',
        bgColor: 'bg-yellow-100 dark:bg-yellow-900/30'
      };
    case '新芽':
    case '芽':
      return {
        color: 'text-lime-600 dark:text-lime-400',
        bgColor: 'bg-lime-100 dark:bg-lime-900/30'
      };
    default:
      return {
        color: 'text-slate-600 dark:text-slate-400',
        bgColor: 'bg-slate-100 dark:bg-slate-900/30'
      };
  }
};

/** 利用記録を出典ごとにまとめる。出典のない記録は、key が空の1件にまとめる */
export const getPlantSources = (records) => {
  const sources = new Map();
  for (const record of records) {
    const references = String(record.reference || '').split(/[;；]/).map((value) => value.trim()).filter(Boolean);
    for (const reference of references.length ? references : ['']) {
      const meta = getCompactReferenceMeta(reference);
      if (!sources.has(meta.key)) sources.set(meta.key, { ...meta, records: [] });
      const source = sources.get(meta.key);
      if (!source.records.includes(record)) source.records.push(record);
    }
  }
  return [...sources.values()];
};

const sourcePagePattern = /該当頁\s*([0-9０-９]+(?:\s*[、,–〜-]\s*[0-9０-９]+)*)/g;

const getSourceNotes = (records) => getPublicHostPlantEvidenceNotes(records)
  .map((note) => note.replace(sourcePagePattern, '').replace(/（\s*）|\(\s*\)/g, '').trim())
  .filter(Boolean);

// 同じ文献で同じ植物の野外・飼育が報告されても、各記述と観察条件の対応を保つ。
export const getPlantSourceObservations = (source, isEnglish = false) => {
  const groups = groupObservationEvidence(source.records, isEnglish);
  return groups.map((group) => ({
    ...group,
    notes: groups.length === 1 ? source.notes : getSourceNotes(group.records),
  }));
};

/** 出典ごとに、公開用の備考と、備考に書かれた該当頁を添える。出典も備考もないものは省く */
export const getPlantSourceDetails = (sources) => sources.flatMap((source) => {
  const notes = getSourceNotes(source.records);
  if (!source.key && notes.length === 0) return [];
  const recordPages = [...new Set(source.records.flatMap((record) =>
    Array.from(String(record.notes || '').matchAll(sourcePagePattern), (match) => match[1])
  ))].join('、');
  return [{ ...source, pages: recordPages || source.pages, notes }];
});
