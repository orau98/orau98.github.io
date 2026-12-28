// 植物ページに載せる昆虫が、食草・訪花・枯れ葉・採集のどの記録でその植物に関わるかの整理。
import { getCollectionPresentation } from '../../../../src/utils/plantCollectionPresentation.js';
import { INSECT_SECTION_CONFIGS } from '../../../../src/utils/siteTaxonomy.js';
import { getStaticPlantRelation } from '../../collectionMeta.mjs';
import { namedSubstrateMetaRecordsForPlant } from '../../namedSubstrateMeta.mjs';
import { buildJapaneseInsectPath, getReviewedPlantNames } from './dataLite.mjs';
import { plantPageKey } from './plantNames.mjs';

// サイトの種別の順に { label, insects } を並べ、該当の無い種別は除く。
// 科名に「アブラムシ」を含む種は、記録された種別にかかわらずアブラムシに入れる
function groupByInsectType(insects) {
  const getGroupType = (insect) => {
    const family = (insect.familyJapanese || insect.family || '').trim();
    if (family.includes('アブラムシ')) return 'aphid';
    return insect.type;
  };
  return INSECT_SECTION_CONFIGS
    .map(({ type, label }) => ({ label, insects: insects.filter((insect) => getGroupType(insect) === type) }))
    .filter((group) => group.insects.length > 0);
}

/**
 * relatedInsects は採集記録だけの種も含む。plantUseInsects はそのうち植物を利用した記録のある種で、
 * insectGroups はその種別ごとの内訳。
 */
export function describePlantRelations({ plantName, relatedInsects, plantDetail }) {
  const reviewedNames = getReviewedPlantNames(plantName);
  const relationById = new Map(relatedInsects.map((insect) => {
    const relation = getStaticPlantRelation(insect, plantName, plantDetail, plantPageKey, reviewedNames);
    const substrateRecords = namedSubstrateMetaRecordsForPlant(insect, plantName, plantPageKey);
    const { host, flower, deadLeaf } = relation.usage;
    return [insect.id, substrateRecords.length
      ? { ...relation, substrateRecords, isUse: Boolean(host || flower || deadLeaf) }
      : relation];
  }));
  const usageById = new Map([...relationById].map(([id, relation]) => [id, relation.usage]));
  const collectionEntries = relatedInsects.flatMap((insect) => {
    const { records } = relationById.get(insect.id);
    if (!records.length) return [];
    return [{ name: insect.japaneseName, href: buildJapaneseInsectPath(insect), records }];
  });
  const substrateEntries = relatedInsects.flatMap((insect) => {
    const records = relationById.get(insect.id).substrateRecords;
    return records?.length ? [{ name: insect.japaneseName, href: buildJapaneseInsectPath(insect), records }] : [];
  });
  const hostInsects = relatedInsects.filter((insect) => usageById.get(insect.id).host);
  const flowerInsects = relatedInsects.filter((insect) => usageById.get(insect.id).flower);
  const deadLeafInsects = relatedInsects.filter((insect) => usageById.get(insect.id).deadLeaf);
  const plantUseInsects = relatedInsects.filter((insect) => relationById.get(insect.id).isUse);
  const hasCollection = collectionEntries.length > 0;
  const collectionCopy = getCollectionPresentation('ja', collectionEntries.flatMap(entry => entry.records));
  const unknownFlowerStage = flowerInsects.some(insect => relationById.get(insect.id).unknownFlowerStage);
  const relationSummary = [`食草・寄主記録${hostInsects.length}種`, `${unknownFlowerStage ? '訪花' : '成虫の訪花'}記録${flowerInsects.length}種`,
    deadLeafInsects.length ? `枯れ葉の利用記録${deadLeafInsects.length}種` : '',
    hasCollection ? `${collectionCopy.summaryLabel || '採集記録'}${collectionEntries.length}種` : '',
    substrateEntries.length ? `枯死木等の利用記録${substrateEntries.length}種（摂食未確認）` : ''].filter(Boolean).join('、');
  const relationLabel = (insect) => [usageById.get(insect.id).host ? '食草・寄主記録' : '', usageById.get(insect.id).flower ? (relationById.get(insect.id).unknownFlowerStage ? '訪花' : '成虫の訪花') : '', usageById.get(insect.id).deadLeaf ? '枯れ葉を利用' : ''].filter(Boolean).join(' / ');
  return {
    collectionEntries,
    ...(substrateEntries.length ? { substrateEntries, hasSubstrate: true } : {}),
    hasCollection,
    hostInsects,
    insectGroups: groupByInsectType(plantUseInsects),
    plantUseInsects,
    relationLabel,
    relationSummary,
    ...(unknownFlowerStage ? { unknownFlowerStage: true } : {}),
    usageById,
  };
}
