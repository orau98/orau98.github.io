import { countFittingNames, getNameLineWidths } from '../utils/cardNameFit';
import { FLOWER_STYLE, HOST_STYLE, buildMoreLabel } from '../utils/hostVisitStyle';
import { CARD_PLANT_PREVIEW_CAP } from '../utils/insectCardData';
import { renderLocalizedScientificNameListReact } from '../utils/scientificNameFormatter.jsx';

// 食草・訪花のラベルと、その幅（右の余白を含む。rem）
const PLANT_LABELS = {
  host: {
    ja: { text: '食草', title: '幼虫の食草・食樹', width: 2.65 },
    en: { text: 'Host', title: 'Larval host plants', width: 2.85 },
    chip: HOST_STYLE.badge,
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  flower: {
    ja: { text: '訪花', title: '成虫の訪花植物', width: 2.65 },
    en: { text: 'Flower', title: 'Flower-visit plants (adults)', width: 3.5 },
    chip: FLOWER_STYLE.badge,
    text: 'text-rose-700 dark:text-rose-300',
  },
};

// カードの食草・訪花の1欄。名前は lines 行に入るだけ出し、残りは「他N種」にまとめる（どちらも途中で切らない）。
// 2列に並ぶスマホでは幅が狭いので、2行目はラベルの下から始めて行の幅を使い切る
export const CardPlantRow = ({ kind, names, lines, column, isEnglish, locale }) => {
  const label = PLANT_LABELS[kind][isEnglish ? 'en' : 'ja'];
  const moreLabel = (count) => buildMoreLabel(count, isEnglish);
  const visibleCount = countFittingNames(names, {
    lineWidths: getNameLineWidths(column.width, {
      lines,
      chrome: column.isWide ? 1.625 : 1.375,
      lead: label.width,
      indent: column.isWide,
      textSize: column.isWide ? 0.875 : 0.75,
    }),
    max: CARD_PLANT_PREVIEW_CAP,
    separator: isEnglish ? ', ' : '、',
    moreLabel,
  });
  return (
    <div className="leading-snug sm:flex sm:items-start sm:space-x-2">
      {/* マークだけでは意味が伝わらないため「食草」と文字で示す */}
      <span
        className={`mr-1.5 inline-flex flex-shrink-0 items-center rounded-full px-1.5 py-px text-[11px] font-bold leading-4 sm:mr-0 sm:mt-0.5 ${PLANT_LABELS[kind].chip}`}
        title={label.title}
      >
        {label.text}
      </span>
      <span className="leading-snug text-slate-600 dark:text-slate-300">
        {names.length > 0
          ? renderLocalizedScientificNameListReact(names.slice(0, visibleCount), locale)
          : (isEnglish ? 'No plant record' : '情報なし')}
        {names.length > visibleCount && (
          <>
            {' '}
            <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{moreLabel(names.length - visibleCount)}</span>
          </>
        )}
      </span>
    </div>
  );
};

// コンパクト表示の食草・訪花の1行
export const CompactPlantRow = ({ kind, names, max, column, isEnglish, locale }) => {
  const label = PLANT_LABELS[kind][isEnglish ? 'en' : 'ja'];
  const moreLabel = (count) => `${isEnglish ? ' ' : '…'}${buildMoreLabel(count, isEnglish)}`;
  const visibleCount = countFittingNames(names, {
    lineWidths: getNameLineWidths(column.width, {
      lines: 1,
      chrome: column.isWide ? 8.375 : 7.375,
      lead: label.width,
      textSize: 0.875,
    }),
    max,
    separator: isEnglish ? ', ' : '、',
    moreLabel,
  });
  return (
    <p>
      <span className={`font-semibold ${PLANT_LABELS[kind].text}`}>{label.text}:</span>{' '}
      {renderLocalizedScientificNameListReact(names.slice(0, visibleCount), locale)}
      {names.length > visibleCount && <span className="whitespace-nowrap">{moreLabel(names.length - visibleCount)}</span>}
    </p>
  );
};
