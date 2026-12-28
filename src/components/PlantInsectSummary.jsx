import { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDownIcon } from '@heroicons/react/20/solid';
import { isEnglishLocale } from '../utils/locale';
import { getPrimaryEnglishName } from '../utils/englishNaming';
import { formatInsectScientificNameReact } from '../utils/scientificNameFormatter.jsx';
import { makeDetailLinkState } from '../utils/navState';
import { scrollToSection } from '../utils/sectionNavigation';
import { getInsectSectionConfig } from '../utils/siteTaxonomy';
import { buildPlantInsectEntries, getInsectGroups } from '../utils/plantInsectFilters';
import { getPlantRecordRole } from '../utils/flowerVisitPlants';
import { createTargetPlantMatcher } from '../utils/plantInsectRelations';
import { getPlantSources } from '../utils/hostPlantUsage';
import { loadPlantInsectRecord } from '../services/dataLiteAssets';
import { RecordRow, RecordToggle } from './ui/RecordRow';
import { PlantUseSources } from './PlantUseList';
import RelationshipHeader from './ui/RelationshipHeader';

export function PlantInsectLink({ target = 'related-insects', children }) {
  return (
    <a href={`#${target}`}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && scrollToSection(target)) {
          event.preventDefault();
        }
      }}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-300">
      {children}
      <ArrowDownIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
    </a>
  );
}

function InsectRow({ entry, matches, role, isEnglish }) {
  const { insect, family, group } = entry;
  const section = getInsectSectionConfig(group);
  const location = useLocation();
  const panel = useId();
  const [expanded, setExpanded] = useState(false);
  const [loaded, setLoaded] = useState(null);
  const { id, hostPlantsDetailed } = insect;
  // 静的HTMLには完全な記録がある。軽量版は冒頭の最大3種だけ補う。
  useEffect(() => {
    if (hostPlantsDetailed?.length || !id) return;
    let current = true;
    loadPlantInsectRecord(section.collectionKey, id)
      .then(record => { if (current) setLoaded(record); })
      .catch(() => { /* 取得できないときも種へのリンクは残す */ });
    return () => { current = false; };
  }, [hostPlantsDetailed, id, section.collectionKey]);

  const records = hostPlantsDetailed?.length ? hostPlantsDetailed : loaded?.hostPlantsDetailed || [];
  const sources = getPlantSources(records.filter(record =>
    record && matches(record.name || record.displayName || record.plant || record.plant_name) && getPlantRecordRole(record) === role
  )).filter(source => source.key);
  const label = isEnglish ? `Sources (${sources.length})` : `出典 ${sources.length}件`;
  const japaneseName = insect.name || insect.japaneseName;
  const name = isEnglish ? getPrimaryEnglishName({ scientificName: insect.scientificName, japaneseName, fallback: japaneseName }) : japaneseName;
  return (
    <li className="min-w-0">
      <RecordRow action={sources.length > 0 && (
        <RecordToggle expanded={expanded} controls={panel} label={`${name}${isEnglish ? ': ' : 'の'}${label}`} onToggle={() => setExpanded(!expanded)}>
          {label}
        </RecordToggle>
      )}>
        <Link to={insect.path} state={makeDetailLinkState(location)}
          className="min-w-0 text-sm font-semibold text-emerald-800 underline-offset-2 hover:underline [overflow-wrap:anywhere] dark:text-emerald-300">
          {isEnglish ? formatInsectScientificNameReact(name, { allowWrap: true }) : name}
        </Link>
        <span className="rounded border border-emerald-200/50 bg-emerald-100 px-1.5 text-xs leading-5 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
          {isEnglish ? section.labelEn : section.label}
        </span>
        {family && <span className="text-xs text-ink-muted [overflow-wrap:anywhere]">{family}</span>}
      </RecordRow>
      {sources.length > 0 && (
        <div id={panel} hidden={!expanded}>
          {expanded && <PlantUseSources sources={sources} label={label} isEnglish={isEnglish} />}
        </div>
      )}
    </li>
  );
}

export default function PlantInsectSummary({ relations, total, targetNames, normalizedTargets, locale }) {
  const isEnglish = isEnglishLocale(locale);
  const count = n => isEnglish ? `${n} species` : `${n}種`;
  const single = relations.length === 1 ? relations[0] : null;
  const label = single ? `${single.label}　${count(single.count)}` : count(total);
  // 一覧と同じ分類順で、各分類の写真がある種を先に出す。
  const entries = single?.groups ? buildPlantInsectEntries(single.groups, locale) : [];
  const rows = getInsectGroups(entries).flatMap(({ type }) => entries.filter(row => row.group === type)).slice(0, 3);
  const matches = createTargetPlantMatcher(targetNames, normalizedTargets);
  return (
    <section data-insect-summary className="overflow-hidden rounded-card border border-line bg-surface shadow-e1">
      <RelationshipHeader countLabel={label}>{isEnglish ? 'Related insects' : '関連昆虫'}</RelationshipHeader>
      <div className="p-4">
        {single ? (
          <>
            {rows.length > 0 && (
              <ul className="divide-y divide-line">
                {rows.map(entry => (
                  <InsectRow key={entry.insect.id || entry.insect.path} entry={entry} role={single.role} matches={matches} isEnglish={isEnglish} />
                ))}
              </ul>
            )}
            <PlantInsectLink target={single.role === 'namedSubstrate' ? single.id : 'related-insects'}>{isEnglish ? 'View insect list' : '昆虫一覧へ'}</PlantInsectLink>
          </>
        ) : (
          <ul className="divide-y divide-line">
            {relations.map(item => (
              <li key={item.role}>
                <PlantInsectLink target={item.id}>{item.label}　{count(item.count)}</PlantInsectLink>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
