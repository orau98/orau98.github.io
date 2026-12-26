import SourceCitation from './ui/SourceCitation';
import { formatFloraOccurrence } from '../utils/floraOccurrences.js';
import { isEnglishLocale } from '../utils/locale';
import { buildSourceLabel } from '../utils/plantProfileText';
import { formatPlantScientificNameReact } from '../utils/scientificNameFormatter.jsx';

const ProfileFactList = ({ facts }) => (
  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
    {facts.map((fact) => (
      <div
        key={fact.key}
        className={`border-b border-slate-200/70 pb-3 dark:border-slate-800 ${fact.key === 'distinguishingFeatures' ? 'sm:col-span-2' : ''}`}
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

/**
 * 植物ページの解説（植物情報・植物相調査の記録・出典上の別プロフィール）。ある分だけを順に並べる。
 * facts と additionalEntries は utils/plantProfileFacts.js で作る。
 */
const PlantProfileSections = ({ facts, profile, floraOccurrences, additionalEntries, locale }) => {
  const isEnglish = isEnglishLocale(locale);
  return (
    <>
      {facts.length > 0 && (
        <section id="plant-profile" className="scroll-mt-24" aria-labelledby="plant-profile-heading">
          <div className="rounded-card border border-line bg-surface p-5 shadow-e1">
            <h2 id="plant-profile-heading" className="mb-4 text-xl font-bold text-slate-800 dark:text-slate-100">
              {isEnglish ? 'Plant Profile' : '解説・植物情報'}
            </h2>
            {/* 解説文（テンプレート生成の要約）は下の項目一覧と同一情報の再掲で
                冗長だったため表示しない。項目のdlと出典のみを出す */}
            <ProfileFactList facts={facts} />
            <SourceCitation
              sources={buildSourceLabel(profile)}
              isEnglish={isEnglish}
              collapsible
              className="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800"
            />
          </div>
        </section>
      )}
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
