import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import EmergenceTimeDisplay from './EmergenceTimeDisplay';
import ImageWithFallback from './ImageWithFallback';
import InsectNameChip from './InsectNameChip';
import PlantInsectFilterBar from './PlantInsectFilterBar';
import { getAssetBase, getAssetVersionQuery } from '../utils/assetPaths';
import { buildJapaneseReferenceLabel, getPrimaryEnglishName } from '../utils/englishNaming';
import {
  buildResponsivePicture,
  buildResizedImageUrl,
} from '../utils/imageSrcset';
import { getInsectSeasonText } from '../utils/insectDetailNotes.js';
import { buildNormalizedEntriesCached } from '../utils/insectImageResolver';
import { isEnglishLocale } from '../utils/locale';
import { makeDetailLinkState, readHistoryView, saveHistoryView } from '../utils/navState';
import { resolvePlaceholderSubject } from '../utils/placeholderSubject';
import {
  EMPTY_INSECT_FILTERS,
  buildPlantInsectEntries,
  countDetailFilters,
  filterPlantInsects,
  getInsectGroups,
  switchInsectGroup,
} from '../utils/plantInsectFilters';
import { resolvePlantInsectPhotoBase } from '../utils/plantInsectPhotos.js';
import { formatInsectScientificNameReact } from '../utils/scientificNameFormatter.jsx';

// カードコンポーネント（昆虫詳細ページのデザインに近い表現）
// isStatic: 静的HTML用。写真は表示枠を確保し、成虫の時期は文字で示す
const InsectCard = React.memo(({ insect, imageFilenames = new Set(), imageExtensions = {}, locale = 'ja', isStatic = false }) => {
  const [imgError, setImgError] = React.useState(false);
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  // 正規化エントリはインデックス参照ごとの共有キャッシュを使う
  // （カードごとにuseMemoで再構築すると関連昆虫の数だけ全件正規化が走る）
  const normalizedImageEntries = buildNormalizedEntriesCached(imageFilenames, imageExtensions);
  // Resolve the best image basename for this insect
  const filename = React.useMemo(
    () => resolvePlantInsectPhotoBase(insect, {
      imageNames: imageFilenames,
      imageExtensions,
      normalizedEntries: normalizedImageEntries,
    }),
    [imageExtensions, imageFilenames, insect, normalizedImageEntries],
  );
  const hasImage = Boolean(filename);
  const normalizedBase = getAssetBase();
  const assetVer = getAssetVersionQuery();
  const responsive = filename
    ? buildResponsivePicture({
        folder: 'insects',
        filename,
        sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
      })
    : {};
  const resizedSrc = filename
    ? buildResizedImageUrl({
        baseUrl: normalizedBase,
        folder: 'insects',
        filename,
        width: 640,
        query: assetVer,
      })
    : '';
  const imgSrc = responsive.src || resizedSrc;
  const href = insect.path || '#';
  const name = insect.name || insect.japaneseName || (isEnglish ? '(Unknown name)' : '（名称不明）');
  const primaryName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: insect.scientificName,
        japaneseName: name,
        fallback: name,
      })
    : name;
  const secondaryName = isEnglish ? buildJapaneseReferenceLabel(name) : '';
  const linkState = href && href !== '#' ? makeDetailLinkState(location) : undefined;
  
  const seasonText = getInsectSeasonText(insect);

  return (
    <Link to={href} state={linkState} className="block bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-xl sm:rounded-2xl shadow-md sm:shadow-lg overflow-hidden border border-slate-200/70 dark:border-slate-700/50 hover:shadow-xl hover:-translate-y-0.5 transition h-full flex flex-col">
      <div className="relative aspect-[4/3] bg-blue-50 dark:bg-blue-900/20 overflow-hidden flex-shrink-0">
        {isStatic ? null : !imgError && hasImage ? (
          <div className="relative h-full w-full">
            <ImageWithFallback
              src={imgSrc}
              srcSet={responsive.srcSet}
              sizes={responsive.sizes}
              sources={responsive.sources}
              subject={resolvePlaceholderSubject(insect?.type)}
              alt={isEnglish ? `${primaryName} photograph` : name}
              width="1200"
              height="900"
              className="w-full h-full"
              imgClassName="transition-all duration-700 hover:scale-105"
              fit="cover"
              onError={() => {
                setImgError(true);
              }}
              loading="lazy"
              decoding="async"
              errorLabel={isEnglish ? 'No image' : '画像なし'}
            />
            {/* Hover gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent hidden"></div>
          </div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center">
              <div className="w-16 h-16 bg-blue-400 rounded-full flex items-center justify-center shadow-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 002 2v12a2 2 0 002 2z" />
                </svg>
              </div>
          </div>
        )}
      </div>
      
      <div className="p-3 sm:p-4 flex flex-col flex-grow">
        <h3 className="text-slate-800 dark:text-slate-100 font-bold text-[15px] sm:text-lg mb-1 leading-tight [overflow-wrap:anywhere]">
          {isEnglish && insect.scientificName
            ? formatInsectScientificNameReact(primaryName, { allowWrap: true })
            : primaryName}
        </h3>
        {isEnglish ? (
          secondaryName && (
            <p className="text-slate-600 dark:text-slate-400 text-sm mb-3">{secondaryName}</p>
          )
        ) : insect.scientificName && (
          <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm mb-2 sm:mb-3 line-clamp-2">{formatInsectScientificNameReact(insect.scientificName, { allowWrap: true })}</p>
        )}
        
        <EmergenceTimeDisplay
          emergenceTime={seasonText}
          source={insect.source}
          compact
          isStatic={isStatic}
          locale={locale}
          className="mt-auto hidden border-t border-slate-100 pt-2 dark:border-slate-700/50 sm:block"
        />
      </div>
    </Link>
  );
});

// 植物ページの「この植物を利用する昆虫」。種数の多い植物（クヌギ 289種など）では、
// 以前は1列の大きなカード（スマホ1画面に約2種）の後に、写真のない種の名前が見出しなしで約180個並んでいた。
// 昆虫のグループ（蛾・カミキリムシなど）ごとに見出しを付け、スマホでも2列のカードにし、グループで絞り込めるようにする
const PHOTO_LIMIT_PER_GROUP = 6;
const CHIP_LIMIT_PER_GROUP = 18;
const PHOTO_LIMIT_FILTERED = 24;
const CHIP_LIMIT_FILTERED = 48;

const PlantInsectList = ({
  title,
  titleClassName = '',
  groups,
  total,
  expanded = false,
  onToggleExpanded,
  imageFilenames,
  imageExtensions,
  isPending = false,
  photosPending = false,
  photosUnavailable = false,
  locale = 'ja',
  cardKeyPrefix = 'insect',
  isStatic = false,
}) => {
  const isEnglish = isEnglishLocale(locale);
  // 絞り込みはURLに出さず、種のページから戻ったときに復元できるよう履歴に残す
  const historyKey = `${cardKeyPrefix}InsectFilters`;
  const [savedFilters, setFilters] = useState(() => ({ ...EMPTY_INSECT_FILTERS, ...readHistoryView(historyKey) }));
  // 写真索引の取得失敗を「該当なし」と誤認させない。ほかの条件はそのまま使える。
  const filters = photosUnavailable && savedFilters.photo ? { ...savedFilters, photo: false } : savedFilters;
  const changeFilters = (next) => {
    setFilters(next);
    saveHistoryView(historyKey, next);
    // 条件を変えたら「他N種を表示」の展開は戻す（昆虫一覧で1ページ目に戻るのと同じ）
    if (expanded) onToggleExpanded();
  };
  const entries = useMemo(() => buildPlantInsectEntries(groups, locale), [groups, locale]);
  const matchedEntries = filterPlantInsects(entries, filters);
  const visibleSections = getInsectGroups(matchedEntries).map(({ type, label, labelEn }) => {
    const members = matchedEntries.filter((entry) => entry.group === type);
    const pick = (hasPhoto) => members.filter((entry) => entry.hasPhoto === hasPhoto).map(({ insect }) => insect);
    return { type, label: isEnglish ? labelEn : label, count: members.length, withPhoto: pick(true), withoutPhoto: pick(false) };
  });

  const showGroupHeadings = getInsectGroups(entries).length > 1;
  // 分類群を1つに絞ったとき、または結果が少ないときは、分類群ごとの省略をやめて多めに出す
  const isFiltered = Boolean(filters.group) || visibleSections.length <= 1 ||
    (countDetailFilters(filters) > 0 && matchedEntries.length <= PHOTO_LIMIT_FILTERED + CHIP_LIMIT_FILTERED);
  const photoLimit = expanded ? Infinity : (isFiltered ? PHOTO_LIMIT_FILTERED : PHOTO_LIMIT_PER_GROUP);
  const chipLimit = expanded ? Infinity : (isFiltered ? CHIP_LIMIT_FILTERED : CHIP_LIMIT_PER_GROUP);
  const hiddenCount = visibleSections.reduce(
    (sum, section) => sum
      + Math.max(0, section.withPhoto.length - photoLimit)
      + Math.max(0, section.withoutPhoto.length - chipLimit),
    0,
  );
  const canCollapse = expanded && visibleSections.some(
    (section) => section.withPhoto.length > (isFiltered ? PHOTO_LIMIT_FILTERED : PHOTO_LIMIT_PER_GROUP)
      || section.withoutPhoto.length > (isFiltered ? CHIP_LIMIT_FILTERED : CHIP_LIMIT_PER_GROUP),
  );
  const countText = (count) => (isEnglish ? `${count}` : `${count}種`);

  return (
    <div id={`${cardKeyPrefix}-insects`} data-plant-relation={cardKeyPrefix} className="scroll-mt-24">
      <h2 className={`mb-4 text-xl font-bold sm:text-2xl ${titleClassName}`}>
        {title}{' '}
        <span className="whitespace-nowrap text-base font-medium">({countText(total)})</span>
      </h2>
      <PlantInsectFilterBar
        entries={entries}
        filters={filters}
        matchedCount={matchedEntries.length}
        onChange={changeFilters}
        isPending={isPending}
        photosPending={photosPending}
        photosUnavailable={photosUnavailable}
        isEnglish={isEnglish}
      />
      <div className="space-y-8">
        {visibleSections.map((section) => {
          const sectionHidden = Math.max(0, section.withPhoto.length - photoLimit) + Math.max(0, section.withoutPhoto.length - chipLimit);
          return (
            <section key={section.type} aria-label={showGroupHeadings ? section.label : undefined}>
              {showGroupHeadings && (
                <h3 className="mb-3 flex flex-wrap items-baseline gap-x-2 border-b border-slate-200 pb-1 text-base font-bold text-slate-800 dark:border-slate-700 dark:text-slate-100">
                  {section.label}
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{countText(section.count)}</span>
                </h3>
              )}
              {section.withPhoto.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {section.withPhoto.slice(0, photoLimit).map((insect, idx) => (
                    <InsectCard key={`${cardKeyPrefix}-${insect.id || idx}`} insect={insect} imageFilenames={imageFilenames} imageExtensions={imageExtensions} locale={locale} isStatic={isStatic} />
                  ))}
                </div>
              )}
              {section.withoutPhoto.length > 0 && (
                <div className={section.withPhoto.length > 0 ? 'mt-4' : ''}>
                  <div className="flex flex-wrap gap-1.5">
                    {section.withoutPhoto.slice(0, chipLimit).map((insect, idx) => (
                      <InsectNameChip key={`${cardKeyPrefix}-chip-${insect.id || idx}`} insect={insect} locale={locale} />
                    ))}
                  </div>
                </div>
              )}
              {!isFiltered && sectionHidden > 0 && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => changeFilters(switchInsectGroup(entries, filters, section.type))}
                    className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-emerald-900/30"
                  >
                    {isEnglish ? `Filter to ${section.label} (${section.count})` : `${section.label}の${section.count}種に絞る`}
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {isFiltered && (hiddenCount > 0 || canCollapse) && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center px-4 py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-200/70 dark:hover:bg-emerald-800/50 transition-colors"
          >
            {expanded
              ? (isEnglish ? 'Show less' : '簡略表示')
              : (isEnglish ? `Show ${hiddenCount} more` : `他${hiddenCount}種を表示`)}
          </button>
        </div>
      )}
    </div>
  );
};

export default PlantInsectList;
