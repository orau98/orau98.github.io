import { useId, useMemo, useState } from 'react';
import { RecordPlantLink, RecordRow, RecordToggle } from './ui/RecordRow';
import { SourceReferenceList } from './ui/SourceCitation';
import { getPrimaryEnglishName } from '../utils/englishNaming';
import { hasFlowerVisitWithoutAdultStage, isFlowerVisitRecord } from '../utils/flowerVisitPlants.js';
import {
  formatPlantCount,
  getLifeStageLabel,
  getObservationLabel,
  getPlantPartStyle,
  getPlantSourceDetails,
  getPlantSourceObservations,
  getPlantSources,
  getUsageLabel,
} from '../utils/hostPlantUsage.js';
import { HOST_STYLE, FLOWER_STYLE, buildShowMoreLabel } from '../utils/hostVisitStyle';
import { isEnglishLocale } from '../utils/locale';
import { groupObservationEvidence, summarizeObservationEvidence } from '../utils/observationType';
import { getCollectionPresentation, getCollectionRecordLabel } from '../utils/plantCollectionPresentation.js';
import { getPlantPartLabel } from '../utils/plantPartLabels.js';
import { buildPlantUseSummary } from '../utils/plantUseSummary';
import { getPublicHostPlantEvidenceNotes } from '../utils/publicHostPlantNotes';
import { formatPlantScientificNameReact } from '../utils/scientificNameFormatter.jsx';

const INITIAL_PLANT_LIMIT = 30;

const observationBadges = (evidence, isEnglish) => (
  <span className="inline-flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label={isEnglish ? 'Observation setting' : '観察条件'}>
    {evidence.map(({ key, presentation }) => (
      <span key={key} className={`inline-flex min-h-5 items-center rounded border px-1.5 text-xs font-medium leading-5 ${presentation.borderColor} ${presentation.textColor} ${presentation.bgColor}`}>
        {getObservationLabel(presentation, isEnglish)}
      </span>
    ))}
  </span>
);

const sourceNotes = (notes) => notes.map((note) => (
  <p className="break-words text-ink-muted" key={note}>{note}</p>
));

export const PlantUseSources = ({ sources, label, isEnglish, isCollection = false }) => (
  <SourceReferenceList
    label={label}
    isEnglish={isEnglish}
    items={getPlantSourceDetails(sources)}
    renderDetails={(source) => {
      if (isCollection) return { notes: sourceNotes(source.notes) };
      const observations = getPlantSourceObservations(source, isEnglish);
      if (observations.length === 1) {
        return { badges: observationBadges(observations, isEnglish), notes: sourceNotes(observations[0].notes) };
      }
      return {
        notes: observations.map((group) => (
          <div key={group.key} className="space-y-1 pt-1">
            {observationBadges([group], isEnglish)}
            {sourceNotes(group.notes)}
          </div>
        )),
      };
    }}
  />
);

const PlantUseRow = ({ item, label, familyLabel, locale, sharedUsage, isCollection }) => {
  const isEnglish = isEnglishLocale(locale);
  const sourcePanelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const plantParts = [...new Set(item.group.records
    .filter((record) => !isFlowerVisitRecord(record))
    .map((record) => record.plantPart?.trim())
    .filter((part) => part && !['記載なし', '未記載', '不明'].includes(part)))];
  const sources = getPlantSources(item.group.records);
  const sourceCount = sources.filter(({ key }) => key).length;
  const hasDetails = sourceCount > 0 || item.notes.length > 0;
  const sourceLabel = sourceCount
    ? (isEnglish ? `Sources (${sourceCount})` : `出典 ${sourceCount}件`)
    : (isEnglish ? 'Record details' : '記録の詳細');
  return (
    <li className="min-w-0">
      <RecordRow action={hasDetails && (
        <RecordToggle
          expanded={isOpen}
          controls={sourcePanelId}
          label={`${item.name}${isEnglish ? ': ' : 'の'}${sourceLabel}`}
          onToggle={() => setIsOpen(!isOpen)}
        >
          {sourceLabel}
        </RecordToggle>
      )}>
        {item.name === '不明' ? (
          <span className="text-sm font-semibold text-ink">{isEnglish ? 'Unknown plant' : '不明'}</span>
        ) : (
          <RecordPlantLink name={item.group.canonical || item.name} locale={locale}>{label}</RecordPlantLink>
        )}
        {plantParts.length > 0 && (
          <span className="inline-flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label={isCollection
            ? (isEnglish ? 'Plant parts noted' : '記録された部位')
            : (isEnglish ? 'Plant parts used' : '利用部位')}>
            {plantParts.map((part) => {
              const { color, bgColor } = getPlantPartStyle(part);
              return (
                <span key={part} className={`min-w-0 break-words rounded border border-line px-1.5 text-xs font-medium leading-5 ${color} ${bgColor}`}>
                  {getPlantPartLabel(part, isEnglish)}
                </span>
              );
            })}
          </span>
        )}
        {!isCollection && observationBadges(summarizeObservationEvidence(item.observation.evidence), isEnglish)}
        {item.familyKey && !item.isFamilyRecord && (
          <RecordPlantLink name={item.familyKey} locale={locale} family>{familyLabel}</RecordPlantLink>
        )}
        {!sharedUsage && item.usage && <span className="text-xs text-ink-muted">{item.usage}</span>}
      </RecordRow>
      {hasDetails && (
        <div id={sourcePanelId} hidden={!isOpen}>
          {isOpen && (
            <PlantUseSources sources={sources} label={sourceLabel} isEnglish={isEnglish} isCollection={isCollection} />
          )}
        </div>
      )}
    </li>
  );
};

// labelledBy: 欄の見出しがこの一覧の見出しを兼ねるときの、その見出しの id（小見出しと件数は欄側に出す）
const PlantUseList = ({ groups, kind = 'host', locale = 'ja', plantDetails = {}, labelledBy = '' }) => {
  const isEnglish = isEnglishLocale(locale);
  const [showAll, setShowAll] = useState(false);
  const headingId = useId();
  const style = kind === 'flower' ? FLOWER_STYLE : HOST_STYLE;
  const isCollection = kind === 'collection';
  const collectionText = getCollectionPresentation(locale, isCollection ? groups.flatMap(group => group.records) : []);
  const unknownFlowerStage = kind === 'flower' && hasFlowerVisitWithoutAdultStage(groups.flatMap(group => group.records));
  const title = isCollection ? collectionText.insectHeading : kind === 'flower'
    ? (unknownFlowerStage ? (isEnglish ? 'Flower visits' : '訪花記録') : (isEnglish ? 'Adult flower visits' : '成虫の訪花'))
    : (isEnglish ? 'Host plants' : '食草・食樹');

  const summary = useMemo(() => buildPlantUseSummary(groups, {
    usageLabelOf: (record) => isCollection
      ? [record.observationType === '採集植物' ? '' : getCollectionRecordLabel(record, locale),
        getLifeStageLabel(record.lifeStage, isEnglish)].filter(Boolean).join(isEnglish ? ' / ' : '・')
      : getUsageLabel(record, isEnglish),
    observationOf: (group) => {
      const evidence = groupObservationEvidence(group.records, isEnglish);
      return {
        key: evidence.map((entry) => entry.key).sort().join('|'),
        priority: evidence[0].priority,
        evidence,
      };
    },
    notesOf: (group) => getPublicHostPlantEvidenceNotes(group.records),
  }), [groups, isCollection, isEnglish, locale]);

  if (summary.plantCount === 0) return null;

  const plantLabel = (name, canonical) => {
    const detail = plantDetails?.[canonical || name] || {};
    if (!isEnglish) return name;
    const primary = getPrimaryEnglishName({ scientificName: detail.scientificName, japaneseName: name, fallback: name });
    return detail.scientificName ? formatPlantScientificNameReact(primary, { allowWrap: true }) : primary;
  };

  const items = summary.families.flatMap((family) => family.hasFamilyRecord
    ? [summary.items.find((item) => item.isFamilyRecord && item.familyKey === family.key), ...family.items]
    : family.items);
  const visibleItems = showAll ? items : items.slice(0, INITIAL_PLANT_LIMIT);

  return (
    <section data-plant-relation={kind} aria-labelledby={labelledBy || headingId} className="min-w-0">
      {!labelledBy && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line pb-2">
          <h3 id={headingId} className={`text-sm font-semibold ${style.headingText}`}>{title}</h3>
          <span className="text-xs tabular-nums text-ink-muted">{formatPlantCount(summary.plantCount, isEnglish)}</span>
        </div>
      )}
      {isCollection && <p className="mt-1.5 text-xs text-ink-muted">{collectionText.qualifier}</p>}
      {summary.commonUsage && <p className="mt-1.5 text-xs text-ink-muted">{summary.commonUsage}</p>}
      <ul className="divide-y divide-line">
        {visibleItems.map((item) => (
          <PlantUseRow
            key={item.name}
            item={item}
            label={plantLabel(item.name, item.group.canonical)}
            familyLabel={plantLabel(item.familyKey)}
            sharedUsage={summary.commonUsage}
            isCollection={isCollection}
            locale={locale}
          />
        ))}
      </ul>
      {items.length > INITIAL_PLANT_LIMIT && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${style.labelText}`}
        >
          {showAll ? (isEnglish ? 'Show less' : '簡略表示') : buildShowMoreLabel(items.length - visibleItems.length, isEnglish)}
        </button>
      )}
    </section>
  );
};

export default PlantUseList;
