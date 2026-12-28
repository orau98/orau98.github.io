import { useId } from 'react';
import HostPlantDetailCard from './HostPlantDetailCard';
import PlantUseList from './PlantUseList';
import { getPlantRecordRole } from '../utils/flowerVisitPlants.js';
import { extractFamily, formatPlantCount, groupPlantsByName, splitGroupsByUsage } from '../utils/hostPlantUsage.js';
import { isEnglishLocale } from '../utils/locale';
import { getObservationTypeCategory, getObservationTypePriority } from '../utils/observationType';
import { getCollectionPlantList } from '../utils/plantCollectionPresentation.js';
import { isSourceNonfeedingEvidence } from '../utils/sourceNonfeedingEvidence.js';

/**
 * 統合食草情報表示コンポーネント
 *
 * children に関数を渡すと、欄の見出しに要る情報と一覧の本体を受け取って配置できる。
 * 食草の一覧だけのとき（訪花・採集の記録がないとき）は、欄の見出し1つで「食草・食樹」と件数を兼ねる。
 *  - headingId: 欄の見出しの文言に付ける id
 *  - hasFlowerVisits: 訪花の記録があるか
 *  - countLabel: 欄の見出しに添える食草の件数（小見出しを兼ねるときだけ）
 */
const EnhancedHostPlantDisplay = ({ 
  hostPlants = [], 
  hostPlantsDetailed = [], 
  locale = 'ja',
  plantDetails = {},
  resourcesLabelled = false,
  children = null,
}) => {
  const isEnglish = isEnglishLocale(locale);
  const headingId = useId();
  
  // 詳細情報がある場合はそれを優先、なければ従来形式を使用
  let plantsToDisplay = hostPlantsDetailed && hostPlantsDetailed.length > 0 
    ? hostPlantsDetailed 
    : hostPlants.map(plant => ({
        name: typeof plant === 'string' ? plant.replace(/（.*）$/, '') : plant.name || plant,
        family: typeof plant === 'string' ? extractFamily(plant) : plant.family || '',
        displayName: typeof plant === 'string' ? plant : plant.displayName || plant.name || plant,
        observationType: '',
        plantPart: '',
        lifeStage: '',
        reference: '',
        notes: '',
        isDetailed: false
      }));

  // 野外での訪花や採集だけでは、食草が「不明」の記録を消さない。
  const hasWildPlants = plantsToDisplay.some(plant =>
    plant.name && plant.name !== '不明' && getPlantRecordRole(plant) === 'host' &&
    getObservationTypeCategory(plant.observationType) === 'field'
  );
  
  if (hasWildPlants) {
    plantsToDisplay = plantsToDisplay.filter(plant => plant.name !== '不明');
  }

  // 同じ植物名の記録をグループ化
  const collectionGroups = getCollectionPlantList(plantsToDisplay, plantDetails, locale)
    .map((group) => ({ ...group, family: group.records[0]?.family || '', usageCategory: 'collection' }));
  const substrateGroupsByName = new Map();
  for (const record of plantsToDisplay.filter(isSourceNonfeedingEvidence)) {
    if (!substrateGroupsByName.has(record.name)) {
      substrateGroupsByName.set(record.name, { name: record.name, resourceType: 'substrate', records: [] });
    }
    substrateGroupsByName.get(record.name).records.push(record);
  }
  const substrateGroups = [...substrateGroupsByName.values()];
  const groupedPlants = groupPlantsByName(plantsToDisplay.filter((record) => !isSourceNonfeedingEvidence(record) && getPlantRecordRole(record) !== 'collection'));

  // グループを「野外（国内）」を優先してソート
  const sortedGroups = groupedPlants.sort((a, b) => {
    // 各グループの最優先観察タイプを取得
    const priorityA = Math.min(...a.records.map(r => getObservationTypePriority(r.observationType)));
    const priorityB = Math.min(...b.records.map(r => getObservationTypePriority(r.observationType)));
    
    // 優先度が同じ場合は植物名でソート
    if (priorityA === priorityB) {
      return (a.name || '').localeCompare(b.name || '', 'ja');
    }
    
    return priorityA - priorityB;
  });

  if (!plantsToDisplay || plantsToDisplay.length === 0) {
    const empty = (
      <div className="text-sm text-slate-500 dark:text-slate-400">
        {isEnglish ? 'No plant-use records available.' : '食草情報なし'}
      </div>
    );
    return children ? children({ body: empty, headingId, hasFlowerVisits: false, countLabel: '' }) : empty;
  }

  const { hostGroups, flowerGroups, resourceGroups } = splitGroupsByUsage(sortedGroups);
  const isHostOnly = Boolean(children) && hostGroups.length > 0 && flowerGroups.length === 0 && collectionGroups.length === 0;
  
  const body = (
    <div className="space-y-4">
      {hostGroups.length > 0 && (
        <PlantUseList groups={hostGroups} kind="host" locale={locale} plantDetails={plantDetails} labelledBy={isHostOnly ? headingId : ''} />
      )}

      {flowerGroups.length > 0 && (
        <PlantUseList groups={flowerGroups} kind="flower" locale={locale} plantDetails={plantDetails} />
      )}

      {collectionGroups.length > 0 && (
        <PlantUseList groups={collectionGroups} kind="collection" locale={locale} plantDetails={plantDetails} />
      )}

      {substrateGroups.length > 0 && (
        <section id="nonfeeding-substrates" aria-labelledby="nonfeeding-substrates-heading" className="space-y-2">
          <h3 id="nonfeeding-substrates-heading" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            {isEnglish ? 'Substrate records (feeding unconfirmed)' : '基質記録（摂食未確認）'}
          </h3>
          {substrateGroups.map((plantGroup, index) => (
            <HostPlantDetailCard key={`${plantGroup.name}-substrate-${index}`} plantGroup={plantGroup} locale={locale} plantDetails={plantDetails} />
          ))}
        </section>
      )}
      {resourceGroups.length > 0 && (
        <div className="space-y-2">
          {!resourcesLabelled && (
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              {isEnglish ? 'Other resources used' : 'その他の利用資源'}
            </div>
          )}
          <div className="space-y-2">
            {resourceGroups.map((plantGroup, index) => (
              <HostPlantDetailCard
                key={`${plantGroup.name}-resource-${index}`}
                plantGroup={plantGroup}
                locale={locale}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
  return children ? children({
    body,
    headingId,
    hasFlowerVisits: flowerGroups.length > 0,
    countLabel: isHostOnly ? formatPlantCount(hostGroups.length, isEnglish) : '',
  }) : body;
};

export default EnhancedHostPlantDisplay;
