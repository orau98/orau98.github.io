import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isEnglishLocale } from '../utils/locale';
import { makeDetailLinkState } from '../utils/navState';
import { formatPlantScientificNameReact } from '../utils/scientificNameFormatter.jsx';
import { buildPlantPath } from '../utils/siteTaxonomy';

const INITIAL_MEMBER_LIMIT = 48;

const groupMembersByFamily = (members, plantDetails, fallbackFamily) => {
  const grouped = new Map();
  members.forEach(name => {
    const detail = plantDetails[name] || {};
    const family = detail.family || detail.familyName || fallbackFamily || '不明';
    if (!grouped.has(family)) grouped.set(family, []);
    grouped.get(family).push(name);
  });
  return Array.from(grouped.entries()).map(([family, familyMembers]) => ({
    family,
    members: familyMembers.sort((a, b) => a.localeCompare(b, 'ja'))
  })).sort((a, b) => a.family.localeCompare(b.family, 'ja'));
};

const MemberLink = ({ name, locale }) => {
  const location = useLocation();
  return (
    <Link to={buildPlantPath(name, locale)} state={makeDetailLinkState(location)} title={name} className="inline-flex items-center px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors">
      <span className="truncate">{name}</span>
    </Link>
  );
};

/**
 * 科・目・属のページに出す、その分類に属する植物の一覧。目のページでは科ごとに分ける
 * （科の分からない植物は fallbackFamily に入れる）。taxonKind は getPlantTaxonKind の値。
 */
const PlantTaxonMembers = ({ members, taxonKind, primaryName, plantDetails, fallbackFamily, showAll, onToggleShowAll, locale }) => {
  const isEnglish = isEnglishLocale(locale);
  const isFamily = taxonKind === 'family';
  const isOrder = taxonKind === 'order';
  const familyGroups = useMemo(
    () => (isOrder ? groupMembersByFamily(members, plantDetails, fallbackFamily) : []),
    [isOrder, members, plantDetails, fallbackFamily],
  );
  const hiddenCount = members.length - INITIAL_MEMBER_LIMIT;

  return (
    <section id="classification-members" className="mb-12 md:mb-16 lg:mb-20 scroll-mt-24">
      <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">
        {isEnglish
          ? (
              <>
                {(!isFamily && !isOrder && /[A-Za-z]/.test(primaryName))
                  ? formatPlantScientificNameReact(primaryName)
                  : primaryName}
                {` group plants (${members.length})`}
              </>
            )
          : `${isFamily ? 'この科に属する植物一覧' : isOrder ? 'この目に属する植物一覧' : 'この属に属する植物一覧'}（${members.length}種）`}
      </h2>
      {familyGroups.length > 0 ? (
        <div className="space-y-6">
          {familyGroups.map(group => (
            <div key={group.family}>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 mb-3">{group.family}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {group.members.map(name => <MemberLink key={name} name={name} locale={locale} />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {(showAll ? members : members.slice(0, INITIAL_MEMBER_LIMIT)).map(name => (
              <MemberLink key={name} name={name} locale={locale} />
            ))}
          </div>
          {hiddenCount > 0 && (
            <div className="mt-4 text-center">
              <button
                onClick={onToggleShowAll}
                className="inline-flex items-center px-4 py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-200/70 dark:hover:bg-emerald-800/50 transition-colors"
              >
                {showAll
                  ? (isEnglish ? 'Show less' : '簡略表示')
                  : (isEnglish ? `Show ${hiddenCount} more` : `他${hiddenCount}種を表示`)}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default PlantTaxonMembers;
