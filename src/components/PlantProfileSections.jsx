import { BookOpenIcon } from '@heroicons/react/24/outline';
import SourceCitation from './ui/SourceCitation';
import { formatFloraOccurrence } from '../utils/floraOccurrences.js';
import { isEnglishLocale } from '../utils/locale';
import { buildSourceLabel } from '../utils/plantProfileText';
import { formatPlantScientificNameReact } from '../utils/scientificNameFormatter.jsx';

const ProfileFactList = ({ facts, compact = false }) => (
  <dl className={`grid gap-x-6 gap-y-4 ${compact || facts.length === 1 ? '' : 'sm:grid-cols-2'}`}>
    {facts.map((fact) => (
      <div
        key={fact.key}
        className={`min-w-0 [overflow-wrap:anywhere] ${!compact && facts.length > 1 && fact.key === 'distinguishingFeatures' ? 'sm:col-span-2' : ''}`}
      >
        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {fact.label}
        </dt>
        <dd className="mt-1 text-pretty text-sm leading-6 text-slate-800 [word-break:auto-phrase] dark:text-slate-100">
          {fact.isScientificName ? formatPlantScientificNameReact(fact.value) : fact.value}
        </dd>
      </div>
    ))}
  </dl>
);

export function PlantFeatures({ facts, profile, isEnglish, compact = false }) {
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
        <ProfileFactList facts={facts} compact={compact} />
      </div>
      <SourceCitation
        sources={buildSourceLabel(profile)}
        isEnglish={isEnglish}
        collapsible
        className="mx-4 border-t border-line py-1"
      />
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
