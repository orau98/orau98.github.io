import React, { useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  formatInsectScientificNameReact,
  renderLocalizedScientificNameListReact,
  repairScientificBinomial,
} from '../utils/scientificNameFormatter.jsx';
import EmergenceTimeDisplay from './EmergenceTimeDisplay';
import logger from '../utils/logger';
import { getInsectSeasonText } from '../utils/insectDetailNotes.js';
import ImageWithFallback from './ImageWithFallback';
import NoPhotoPlaceholder, { SubjectSilhouette } from './ui/NoPhotoPlaceholder';
import { resolvePlaceholderSubject } from '../utils/placeholderSubject';
import { Card, Badge } from './ui';
import {
  buildResponsivePicture,
  LIST_CARD_IMAGE_SIZES,
  buildResizedImageUrl,
} from '../utils/imageSrcset';
import {
  getAssetBase,
  getAssetVersionQuery,
  getPlaceholderImageUrl,
} from '../utils/assetPaths';
import useNearViewport from '../hooks/useNearViewport';
import {
  buildJapaneseReferenceLabel,
  getPrimaryEnglishName,
} from '../utils/englishNaming';
import { buildInsectPath, slugifyInsectName } from '../utils/insectSlug';
import { isEnglishLocale, localizePath } from '../utils/locale';
import { makeDetailLinkState } from '../utils/navState';
import { buildMoreLabel } from '../utils/hostVisitStyle';
import {
  CARD_PLANT_PREVIEW_CAP,
  buildPlantDisplayData,
  orderPlantsByQuery,
  getPlantSearchScientificName,
} from '../utils/insectCardData';
import { countFittingNames, getNameLineWidths } from '../utils/cardNameFit';
import { cleanPlantName } from '../utils/hostResource.js';

// 食草・訪花のラベルと、その幅（右の余白を含む。rem）
const PLANT_LABELS = {
  host: {
    ja: { text: '食草', title: '幼虫の食草・食樹', width: 2.65 },
    en: { text: 'Host', title: 'Larval host plants', width: 2.85 },
    chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  flower: {
    ja: { text: '訪花', title: '成虫の訪花植物', width: 2.65 },
    en: { text: 'Flower', title: 'Flower-visit plants (adults)', width: 3.5 },
    chip: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
  },
};

// カードの食草・訪花の1欄。名前は lines 行に入るだけ出し、残りは「他N種」にまとめる（どちらも途中で切らない）。
// 2列に並ぶスマホでは幅が狭いので、2行目はラベルの下から始めて行の幅を使い切る
const CardPlantRow = ({ kind, names, lines, column, isEnglish, locale }) => {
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
const CompactPlantRow = ({ kind, names, max, column, isEnglish, locale }) => {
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

const UNMEASURED_COLUMN = { width: 0, isWide: false };

// 一覧の1カード（カード/コンパクト両表示）。
// 表示用データ整形は utils/insectCardData、画像ファイル名の解決は
// 親（useInsectImageMap）が済ませたものを imageFilename として受け取る。
// searchQuery は一覧の検索語の解釈結果、column は1列の幅（useCardColumn）
const MothListItem = React.memo(({ moth, baseRoute = "/moth", isPriority = false, imageFilename, plantDetails = {}, locale = 'ja', viewMode = 'cards', searchQuery = null, column = UNMEASURED_COLUMN }) => {
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  const imgRef = useRef(null);
  const assetVersionQuery = getAssetVersionQuery();
  const normalizedBase = getAssetBase();

  // 交差したら即座に可視化する。実際の帯域制御は loading=lazy に任せ、
  // ここではビューポート近傍到達で早めにマウントだけ済ませる。
  // 優先カード(isPriority)は判定を待たず初回から可視。
  const isNearViewport = useNearViewport(imgRef, {
    rootMargin: '600px 0px', // スクロール到達前に読み込みを開始する先読み幅
    disabled: isPriority,
  });
  const isVisible = isPriority || isNearViewport;
  // Determine the correct route based on insect type
  const route = baseRoute === ""
    ? buildInsectPath(moth, locale)
    : `${localizePath(baseRoute, locale).replace(/\/+$/, '')}/${slugifyInsectName(moth.routeName || moth.name) || moth.id}/`;
  const primaryName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: moth.scientificName,
        japaneseName: moth.name,
        fallback: moth.id,
      })
    : moth.name;
  const secondaryName = isEnglish
    ? buildJapaneseReferenceLabel(moth.name)
    : moth.scientificName;
  // 和名が未登録の種は name に学名（著者名つき）が入っており、カードで同じ学名が2回並んでいた
  const lacksJapaneseName = !isEnglish && /^[\x20-\x7E]+$/.test(String(moth.name || '').trim());
  
  // 画像ファイル名を動的に解決（学名表記ゆれ・著者名付きファイル名にも対応）
  const finalImageFilename = React.useMemo(() => imageFilename || null, [imageFilename]);

  const imageFolder = 'insects';
  const hasImageFilename = !!finalImageFilename;
  const responsiveImage = hasImageFilename
    ? buildResponsivePicture({
        folder: 'insects',
        filename: finalImageFilename,
        // 一覧の実際の2/3/4列幅に合わせて過大な候補を避ける。
        sizes: LIST_CARD_IMAGE_SIZES,
        query: assetVersionQuery,
      })
    : null;
  const imageFallbackCandidates = hasImageFilename
    ? [
        buildResizedImageUrl({
          baseUrl: normalizedBase,
          folder: imageFolder,
          filename: finalImageFilename,
          width: 640,
          query: assetVersionQuery,
        }),
        buildResizedImageUrl({
          baseUrl: normalizedBase,
          folder: imageFolder,
          filename: finalImageFilename,
          width: 320,
          query: assetVersionQuery,
        }),
      ].filter((url, index, list) => url && url !== responsiveImage?.src && list.indexOf(url) === index)
    : [];
  const placeholderFallbackSrc = getPlaceholderImageUrl();
  
  const plantDisplay = useMemo(() => buildPlantDisplayData(moth), [moth]);
  const localizedPlantDisplay = useMemo(() => {
    const toDisplayName = (name) => {
      const normalized = cleanPlantName(name);
      const detail = plantDetails[normalized] || plantDetails[name] || {};
      if (!isEnglish) return normalized;
      return getPrimaryEnglishName({
        scientificName: detail.scientificName,
        japaneseName: normalized,
        fallback: normalized,
      });
    };
    // 植物名で検索したときは、その植物が「他N種」に隠れないよう先頭に出す
    const toDisplayNames = (names) => orderPlantsByQuery(
      names.map((name) => ({ name, label: toDisplayName(name), scientificName: getPlantSearchScientificName(name, plantDetails) })).filter(({ label }) => label),
      searchQuery,
    ).map(({ label }) => label);
    return {
      hostNames: toDisplayNames(plantDisplay.hostNames),
      flowerNames: toDisplayNames(plantDisplay.flowerNames),
    };
  }, [plantDetails, plantDisplay.flowerNames, plantDisplay.hostNames, isEnglish, searchQuery]);
  const { hostNames, flowerNames } = localizedPlantDisplay;
  const seasonText = useMemo(() => getInsectSeasonText(moth), [moth]);
  const linkedPlantCount = plantDisplay.hostNames.length + plantDisplay.flowerNames.length;

  // Error boundary for individual moth items
  if (!moth) {
    return null;
  }

  const titleText = isEnglish ? formatInsectScientificNameReact(primaryName) : lacksJapaneseName ? '和名なし' : moth.name;
  const titleAttr = isEnglish ? primaryName : moth.name;
  const scientificTitle = isEnglish ? secondaryName : repairScientificBinomial(moth.scientificName);
  const scientificText = isEnglish
    ? secondaryName
    : formatInsectScientificNameReact(repairScientificBinomial(moth.scientificName));
  
  try {
    if (viewMode === 'compact') {
      return (
        <Card as="article" ref={imgRef} interactive className="group list-none overflow-hidden hover:border-emerald-400/60 dark:hover:border-emerald-500/60">
          <Link
            to={route}
            state={makeDetailLinkState(location, { setFromList: true })}
            className="flex gap-3 p-3"
          >
            <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-700 sm:h-24 sm:w-24">
              {hasImageFilename && isVisible ? (
                <ImageWithFallback
                  src={responsiveImage?.src}
                  srcSet={responsiveImage?.srcSet}
                  sizes="96px"
                  sources={responsiveImage?.sources}
                  candidates={imageFallbackCandidates}
                  fallbackSrc={placeholderFallbackSrc}
                  subject={resolvePlaceholderSubject(moth.type)}
                  errorLabel={isEnglish ? 'No image' : '画像なし'}
                  alt={isEnglish ? `${primaryName} photograph` : `${moth.name}（${moth.scientificName}）の写真`}
                  width="120"
                  height="120"
                  className="h-full w-full"
                  imgClassName="transition duration-300 group-hover:scale-105"
                  fit="cover"
                  loading={isPriority ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={isPriority ? 'high' : 'auto'}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-500">
                  <NoPhotoPlaceholder subject={resolvePlaceholderSubject(moth.type)} size="sm" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className={`line-clamp-1 font-bold ${lacksJapaneseName ? 'text-sm text-slate-500 dark:text-slate-400' : 'text-base text-slate-800 dark:text-slate-100'}`}>
                    {isEnglish ? formatInsectScientificNameReact(primaryName) : lacksJapaneseName ? '和名なし' : moth.name}
                  </h3>
                  {secondaryName && (
                    <p className="line-clamp-1 text-sm text-slate-600 dark:text-slate-400">
                      {isEnglish ? secondaryName : formatInsectScientificNameReact(repairScientificBinomial(moth.scientificName))}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  <Badge tone={hasImageFilename ? 'info' : 'neutral'}>
                    {hasImageFilename ? (isEnglish ? 'Photo' : '写真') : (isEnglish ? 'No image listed' : '画像未掲載')}
                  </Badge>
                  <Badge tone="brand">
                    {isEnglish ? `${linkedPlantCount} plants` : `植物 ${linkedPlantCount}`}
                  </Badge>
                </div>
              </div>
              <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {hostNames.length > 0 && (
                  <CompactPlantRow kind="host" names={hostNames} max={3} column={column} isEnglish={isEnglish} locale={locale} />
                )}
                {flowerNames.length > 0 && (
                  <CompactPlantRow kind="flower" names={flowerNames} max={2} column={column} isEnglish={isEnglish} locale={locale} />
                )}
                {seasonText && (
                  <p className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                    {isEnglish ? 'Season:' : '出現期:'} {seasonText}
                  </p>
                )}
              </div>
            </div>
          </Link>
        </Card>
      );
    }

    return (
      <article ref={imgRef} className="group relative h-full overflow-hidden rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-400/60 dark:hover:border-emerald-500/60 transition-all duration-300 ease-out hover:shadow-xl hover:shadow-emerald-500/15 dark:hover:shadow-emerald-500/10 hover:-translate-y-1 transform shadow-sm list-none">
        {/* ホバー時のグラデーションオーバーレイ */}
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10 rounded-xl" />
        <Link
        to={route}
        state={makeDetailLinkState(location, { setFromList: true })}
        className="block relative z-0 h-full"
      >
        <div className="flex flex-col h-full">
          {/* 写真は、ある種だけカードの幅いっぱいに出す。写真のない種は名前から始める */}
          {hasImageFilename && (
            <div className="w-full relative overflow-hidden rounded-t-[10px] -mx-[2px] -mt-[2px]">
              <div className="relative w-full aspect-[4/3]">
                {isVisible ? (
                  <ImageWithFallback
                    src={responsiveImage?.src}
                    srcSet={responsiveImage?.srcSet}
                    sizes={responsiveImage?.sizes}
                    sources={responsiveImage?.sources}
                    candidates={imageFallbackCandidates}
                    fallbackSrc={placeholderFallbackSrc}
                    subject={resolvePlaceholderSubject(moth.type)}
                    // 名前を写真に重ねるので、読み込み失敗時の「画像なし」の文字は出さない（名前と重なるため）
                    errorLabel={null}
                    alt={
                      isEnglish
                        ? `${primaryName} photograph`
                        : `${moth.name}（${moth.scientificName}）の写真`
                    }
                    width="800"
                    height="600"
                    className="w-full h-full"
                    imgClassName="transition-all duration-500 ease-out group-hover:scale-110 gpu-accelerated"
                    fit="cover"
                    style={{
                      imageRendering: 'auto',
                      contain: 'layout style paint',
                    }}
                    loading={isPriority ? "eager" : "lazy"}
                    decoding="async"
                    fetchPriority={isPriority ? "high" : "auto"}
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 dark:bg-slate-700 animate-pulse flex items-center justify-center">
                    <SubjectSilhouette subject={resolvePlaceholderSubject(moth.type)} className="w-8 h-8 text-slate-400" />
                  </div>
                )}
                {/* 写真のあるカードは名前を写真の下端に重ね、カード本体を短くする（1画面に見える種を増やす） */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2.5 pb-2 pt-7 sm:px-4 sm:pb-3 sm:pt-10">
                  <h3
                    className={`line-clamp-1 font-bold leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.6)] ${lacksJapaneseName ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'}`}
                    title={titleAttr}
                  >
                    {titleText}
                  </h3>
                  {secondaryName && (
                    <p
                      className="mt-0.5 line-clamp-1 text-[11px] text-white/85 [text-shadow:0_1px_2px_rgba(0,0,0,0.6)] sm:text-sm"
                      title={scientificTitle}
                    >
                      {scientificText}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* Enhanced Content section */}
          <div className="flex flex-col flex-grow p-2.5 sm:p-3">
            {/* 写真のない種は名前を本文に出す。和名・学名は各1行に固定し、高さを揃えて食草欄の開始位置を一致させる */}
            {!hasImageFilename && (
              <div className="mb-1.5 min-h-[2.4rem] sm:mb-2 sm:min-h-[3rem]">
                <h3
                  className={`mb-1 line-clamp-1 font-bold leading-tight ${lacksJapaneseName ? 'text-xs text-slate-500 dark:text-slate-400 sm:text-base' : 'text-sm text-slate-800 dark:text-slate-100 sm:text-lg'}`}
                  title={titleAttr}
                >
                  {titleText}
                </h3>
                {secondaryName && (
                  <p
                    className="line-clamp-1 text-[11px] text-slate-600 dark:text-slate-400 sm:text-sm"
                    title={scientificTitle}
                  >
                    {scientificText}
                  </p>
                )}
              </div>
            )}

            {/* 食草・訪花はヘッダー直下に上詰めで配置（下詰めだと行数差で開始位置がカードごとにずれる） */}
            <div className="mb-1 space-y-1 text-xs sm:mb-2 sm:space-y-1.5 sm:text-sm">
              {(hostNames.length > 0 || flowerNames.length === 0) && (
                <CardPlantRow kind="host" names={hostNames} lines={2} column={column} isEnglish={isEnglish} locale={locale} />
              )}
              {flowerNames.length > 0 && (
                <CardPlantRow
                  kind="flower"
                  names={flowerNames}
                  lines={column.isWide || hostNames.length === 0 ? 2 : 1}
                  column={column}
                  isEnglish={isEnglish}
                  locale={locale}
                />
              )}
            </div>

            {/* 成虫発生時期表示（ガントチャートのみ）。mt-autoでカード下端にピン留めし、行内で位置を揃える */}
            <EmergenceTimeDisplay
              emergenceTime={seasonText}
              source={moth.source}
              compact
              dense
              locale={locale}
              className="mt-auto hidden border-t border-slate-100 pt-1.5 dark:border-slate-700/50 sm:block sm:pt-2"
            />
          </div>
        </div>
      </Link>
    </article>
    );
  } catch (error) {
    logger.error('Error rendering MothListItem:', error, moth);
    return (
      <article className="group relative overflow-hidden rounded-xl bg-red-50 dark:bg-red-900/20 backdrop-blur-sm border-2 border-red-200 dark:border-red-600 p-4">
        <div className="text-red-600 dark:text-red-400 text-sm">
          {isEnglish
            ? `Render error: ${moth?.name || 'Unknown insect'}`
            : `表示エラーが発生しました: ${moth?.name || '不明な昆虫'}`}
        </div>
      </article>
    );
  }
});

export default MothListItem;
