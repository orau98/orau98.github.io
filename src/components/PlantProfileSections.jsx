import { BookOpenIcon } from '@heroicons/react/24/outline';
import { ChevronDownIcon } from '@heroicons/react/20/solid';
import SourceCitation from './ui/SourceCitation';
import { formatFloraOccurrence } from '../utils/floraOccurrences.js';
import { isEnglishLocale } from '../utils/locale';
import { buildSourceLabel } from '../utils/plantProfileText';
import { formatPlantScientificNameReact } from '../utils/scientificNameFormatter.jsx';

const ProfileFactList = ({ facts, compact = false }) => (
  <dl className={`grid gap-x-6 gap-y-4 ${compact ? (facts.length === 2 && facts.every(f => f.value.length <= 24) ? 'grid-cols-2' : '') : 'sm:grid-cols-2'}`}>
    {facts.map((fact) => (
      <div
        key={fact.key}
        className={`min-w-0 [overflow-wrap:anywhere] ${compact ? '' : 'border-b border-slate-200/70 pb-3 dark:border-slate-800'} ${!compact && fact.key === 'distinguishingFeatures' ? 'sm:col-span-2' : ''}`}
      >
        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {fact.label}
        </dt>
        <dd className="mt-1 text-sm leading-6 text-slate-800 dark:text-slate-100">
          {fact.isScientificName ? formatPlantScientificNameReact(fact.value) : fact.value}
        </dd>
      </div>
    ))}
  </dl>
);

export function PlantFeatures({ facts, profile, isEnglish, compact = false }) {
  const sources = buildSourceLabel(profile);
  const visible = compact ? facts.slice(0, facts[0].key === 'habit' && facts[1]?.key === 'height' ? 2 : 1) : facts;
  const rest = facts.slice(visible.length);
  const isTree = facts.some(fact => fact.key === 'habit' && /[高低小亜]木/.test(fact.value));
  const overview = visible.map(fact => (
    !isEnglish && isTree && fact.key === 'height' && /^幹の高さ(?=\d)/.test(fact.value)
      ? { ...fact, label: '樹高', value: fact.value.replace(/^幹の高さ/, '') }
      : fact
  ));
  const detailLabel = rest.some(f => f.key === 'distribution') ? (isEnglish ? 'Distribution' : '分布') : (isEnglish ? 'Details' : '詳細');
  return (
    <section id="plant-profile" className="min-w-0 scroll-mt-24 overflow-hidden rounded-card border border-line bg-surface shadow-e1" aria-labelledby="plant-profile-heading">
      <div className="flex items-center gap-3 border-b border-orange-200/30 bg-orange-500/10 p-4 dark:border-orange-700/30 dark:bg-orange-500/20">
        <div className="rounded-lg bg-orange-500 p-2">
          <BookOpenIcon className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <h2 id="plant-profile-heading" className="text-xl font-bold text-orange-600 dark:text-orange-400">
          {isEnglish ? 'Plant Profile' : '特徴'}
        </h2>
      </div>
      <div className="p-4">
        <ProfileFactList facts={overview} compact={compact} />
        {rest.length > 0 ? (
          <details className="group mt-2">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline dark:text-emerald-300 [&::-webkit-details-marker]:hidden">
              {detailLabel}{sources && (isEnglish ? ' and sources' : 'と出典')}
              <ChevronDownIcon className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ProfileFactList facts={rest} compact />
            <SourceCitation sources={sources} isEnglish={isEnglish} className="mt-3 border-t border-line pt-3" />
          </details>
        ) : (
          <SourceCitation sources={sources} isEnglish={isEnglish} collapsible className="mt-3 border-t border-line pt-3" />
        )}
      </div>
    </section>
  );
}

/**
 * 植物ページの解説（植物情報・植物相調査の記録・出典上の別プロフィール）。ある分だけを順に並べる。
 * facts と additionalEntries は utils/plantProfileFacts.js で作る。
 */
const PlantProfileSections = ({ facts, profile, floraOccurrences, additionalEntries, locale }) => {
  const isEnglish = isEnglishLocale(locale);
  return (
    <>
      {facts.length > 0 && <PlantFeatures facts={facts} profile={profile} isEnglish={isEnglish} />}
      {floraOccurrences?.length > 0 && (
        <section className="rounded-card border border-line bg-surface p-5 shadow-e1" aria-labelledby="flora-occurrences-heading">
          <h2 id="flora-occurrences-heading" className="mb-3 text-xl font-bold text-slate-800 dark:text-slate-100">
            {isEnglish ? 'Flora survey records' : '植物相調査の記録'}
          </h2>
          <ul className="space-y-3 text-sm leading-6">
            {floraOccurrences.map(record => (
              <li key={record.id}>
                <span>{formatFloraOccurrence(record, locale)}</span>
                <a className="block text-emerald-800 underline dark:text-emerald-300" href={record.url}>{record.citation}</a>
                {record.supplementaryUrl && (
                  <a className="text-emerald-800 underline dark:text-emerald-300" href={record.supplementaryUrl}>
                    {isEnglish ? 'Additional source' : '補足資料'}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {additionalEntries.map((entry, index) => (
        <section
          id={`plant-profile-additional-${index + 1}`}
          key={entry.key}
          className="scroll-mt-24"
        >
          <div className="rounded-card border border-line bg-surface p-5 shadow-e1">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isEnglish ? 'Source-specific profile' : '出典上の別プロフィール'}
            </p>
            <h2 className="mb-4 text-xl font-bold text-slate-800 dark:text-slate-100">
              {isEnglish
                ? `Profile recorded as ${entry.sourcePlantName}`
                : `「${entry.sourcePlantName}」としての植物情報`}
            </h2>
            <ProfileFactList facts={entry.facts} />
            <SourceCitation
              sources={buildSourceLabel(entry.profile)}
              isEnglish={isEnglish}
              collapsible
              className="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800"
            />
          </div>
        </section>
      ))}
    </>
  );
};

export default PlantProfileSections;
