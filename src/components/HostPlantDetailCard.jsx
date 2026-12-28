import { memo } from 'react';
import { Link } from 'react-router-dom';
import { buildPlantPath } from '../utils/siteTaxonomy.js';
import { isNamedSubstrateEvidence, isSourceNonfeedingEvidence } from '../utils/sourceNonfeedingEvidence.js';
import SourceCitation from './ui/SourceCitation';
import { buildJapaneseReferenceLabel, getPrimaryEnglishName } from '../utils/englishNaming';
import { isFlowerVisitRecord } from '../utils/flowerVisitPlants.js';
import { getLifeStageLabel, getLifeStageTextColor, getObservationLabel } from '../utils/hostPlantUsage.js';
import { isEnglishLocale } from '../utils/locale';
import { groupObservationEvidence } from '../utils/observationType';
import { getPlantPartLabel } from '../utils/plantPartLabels.js';
import { getPublicHostPlantEvidenceNotes } from '../utils/publicHostPlantNotes';

// Repair Latin binomials for display (only when needed)
const repairPlantLatinBinomial = (plant) => {
  if (!plant || typeof plant !== 'string') return plant;
  const t = plant.trim();
  if (!t) return t;
  // Skip when Japanese present
  if (/[\u3040-\u30FF\u3400-\u9FFF]/.test(t)) return t;
  // If already a binomial, normalize to a single space
  const spaced = t.match(/^([A-Z][a-z]+)\s+([a-z-]{3,})(.*)$/);
  if (spaced) return `${spaced[1]} ${spaced[2]}${spaced[3] || ''}`.trim();
  return t;
};

/** 「その他の利用資源」（枯れ木・地衣類・植物の枯れ葉など）1件のカード */
const HostPlantDetailCard = memo(({ plantGroup, locale = 'ja', plantDetails = {} }) => {
  const isEnglish = isEnglishLocale(locale);
  const namedSubstrate = plantGroup.records.every(isNamedSubstrateEvidence);
  const substrateTarget = namedSubstrate && Object.hasOwn(plantDetails, plantGroup.name) ? buildPlantPath(plantGroup.name, locale) : null;
  const evidence = groupObservationEvidence(plantGroup.records, isEnglish);
  const { presentation: obsStyle } = evidence[0];
  const isDomesticWild = obsStyle.category === 'field' && obsStyle.region === 'domestic';
  
  // 利用情報をグループ化
  const usageInfo = plantGroup.records.reduce((acc, record) => {
    const key = `${record.lifeStage || ''}|${record.plantPart || ''}`;
    if (!acc[key]) {
      acc[key] = {
        isFlowerVisit: isFlowerVisitRecord(record),
        lifeStage: record.lifeStage,
        plantPart: record.plantPart,
      };
    }
    return acc;
  }, {});
  
  const usageInfoArray = Object.values(usageInfo);
  // インライン用バッジを事前計算（上限2件 + 余剰表示）
  const badges = usageInfoArray.map((usage) => {
    const color = usage.lifeStage ? getLifeStageTextColor(usage.lifeStage) : '';
    const isFlowerVisit = usage.isFlowerVisit;
    const label = isFlowerVisit
      ? (isEnglish ? 'Flower visit' : '訪花')
      : ([getLifeStageLabel(usage.lifeStage, isEnglish), (isEnglish && usage.plantPart === '樹皮下' && plantGroup.records.every(isSourceNonfeedingEvidence) ? 'Under bark' : getPlantPartLabel(usage.plantPart, isEnglish))].filter(Boolean).join(isEnglish ? ' / ' : '・') || '');
    return { label, color };
  }).filter(b => b.label);
  const maxBadges = 2;
  const shownBadges = badges.slice(0, maxBadges);
  const extra = badges.length - shownBadges.length;

  const displayPlantName = repairPlantLatinBinomial(plantGroup.name);
  const primaryPlantName = isEnglish
    ? getPrimaryEnglishName({ japaneseName: displayPlantName, fallback: displayPlantName })
    : displayPlantName;
  const japaneseReference = isEnglish && /[\u3040-\u30FF\u3400-\u9FFF]/.test(displayPlantName)
    ? buildJapaneseReferenceLabel(displayPlantName)
    : '';

  return (
    <div className={`rounded-lg border ${obsStyle.borderColor} ${obsStyle.bgColor} p-3 transition-all duration-200`}>
      {/* 基本情報行（名前 + 利用バッジ + 観察タイプ）。
          名前はこの一覧の主役なので、固定幅で「…」省略せず必ず全文を出す（長ければ折り返す）。
          スマホでは利用バッジを2行目へ回して名前の幅を確保する */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="col-start-1 row-start-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 leading-6">
            <span
              className={`min-w-0 break-words font-medium ${isDomesticWild ? 'text-emerald-700 dark:text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`}
            >
              {substrateTarget ? <Link to={substrateTarget} className="underline underline-offset-2">{primaryPlantName}</Link> : primaryPlantName}
            </span>
          </div>
          {japaneseReference && (
            <div className="mt-0.5 break-words text-[11px] leading-4 text-slate-500 dark:text-slate-400">
              {japaneseReference}
            </div>
          )}
        </div>
        {/* 利用バッジ（極小・横並び）。スマホは2行目（2列ぶち抜き）、sm以上は名前と観察タイプの間 */}
        {shownBadges.length > 0 && (
          <div className="col-span-2 row-start-2 flex min-w-0 flex-wrap items-center gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:justify-end">
            {shownBadges.map((b, i) => (
              <span
                key={i}
                className={`inline-flex items-center gap-1 h-6 text-[11px] px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/30 ${b.color}`}
                title={b.label}
              >
                <span className="truncate max-w-[8rem]">{b.label}</span>
              </span>
            ))}
            {extra > 0 && (
              <span className="inline-flex items-center h-6 text-[11px] px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {isEnglish ? `+${extra} more` : `他+${extra}`}
              </span>
            )}
          </div>
        )}
        {/* カード背景と同じ bgColor だとバッジが地の文に埋没するため白系の面+枠線にし、
            縦ずれ防止のため h-6 固定・行頭揃え(#63/#69)も維持する */}
        {evidence.length === 1 && (
          <span className={`col-start-2 row-start-1 justify-self-end inline-flex items-center h-6 text-xs px-2 rounded shrink-0 border ${obsStyle.borderColor} bg-white/80 dark:bg-slate-900/50 ${obsStyle.textColor} font-medium sm:col-start-3`}>
            {getObservationLabel(obsStyle, isEnglish)}
          </span>
        )}
      </div>

      {/* 出典情報（必要時のみ下段に表示） */}
      {evidence.map(({ key, presentation, records }) => {
        const references = records.map((record) => record.reference).filter(Boolean);
        const notes = records.every(isSourceNonfeedingEvidence)
          ? [...new Set(records.map(record => record.notes).filter(Boolean))]
          : getPublicHostPlantEvidenceNotes(records);
        if (evidence.length === 1 && references.length === 0 && notes.length === 0) return null;
        return (
          <div key={key} className="mt-2 pt-2 border-t border-emerald-200/30 dark:border-emerald-700/30 space-y-1.5">
            {evidence.length > 1 && <p className={`text-xs font-medium ${presentation.textColor}`}>{getObservationLabel(presentation, isEnglish)}</p>}
            <SourceCitation sources={references} isEnglish={isEnglish} collapsible />
            {notes.length > 0 && (
              <div className="flex items-start space-x-2">
                <svg className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16h6m2 5H7a2 2 0 01-2-2V7a2 2 0 012-2h5l2 2h5a2 2 0 012 2v10a2 2 0 01-2 2z" />
                </svg>
                <div className="text-sm text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-medium">{isEnglish ? 'Notes:' : '備考:'}</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

export default HostPlantDetailCard;
