import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getPrimaryEnglishName } from '../utils/englishNaming';
import { isEnglishLocale } from '../utils/locale';
import { makeDetailLinkState } from '../utils/navState';
import { formatInsectScientificNameReact } from '../utils/scientificNameFormatter.jsx';

// 写真の無い関連昆虫はカードではなくコンパクトな名前チップで一覧する
// （大きな空カードの羅列を避ける。RelatedInsectsSectionのチップと同スタイル）
const InsectNameChip = React.memo(({ insect, locale = 'ja' }) => {
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  const href = insect.path || '#';
  const name = insect.name || insect.japaneseName || (isEnglish ? '(Unknown name)' : '（名称不明）');
  const primaryName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: insect.scientificName,
        japaneseName: name,
        fallback: name,
      })
    : name;
  return (
    <Link
      to={href}
      state={href && href !== '#' ? makeDetailLinkState(location) : undefined}
      className="inline-block max-w-full [overflow-wrap:anywhere] rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
    >
      {isEnglish && insect.scientificName
        ? formatInsectScientificNameReact(primaryName, { allowWrap: true })
        : primaryName}
    </Link>
  );
});

export default InsectNameChip;
