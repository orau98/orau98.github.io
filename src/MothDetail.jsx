import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import ImageModal from './components/ImageModal';
import InsectNotFound from './components/InsectNotFound';
import InsectPhotoPanel from './components/InsectPhotoPanel';
import RouteLoadingFallback from './components/RouteLoadingFallback';
import InsectDetailNoteList from './components/InsectDetailNoteList';
import InsectHostRemarks from './components/InsectHostRemarks';
import { formatInsectScientificNameReact } from './utils/scientificNameFormatter.jsx';
import { insectHeadingName, splitInsectScientificName } from './utils/insectScientificName.js';
import { InsectStructuredData } from './components/StructuredData';
import useSeoMeta from './hooks/useSeoMeta';
import useShareLinkCopy from './hooks/useShareLinkCopy';
import DeferredFoodWebGraph from './components/DeferredFoodWebGraph';
import { hasFoodWebPlants } from './utils/foodWebRelations.js';
import useReleasePrerenderedSnapshot from './hooks/useReleasePrerenderedSnapshot';
import { getPrerenderedSnapshotFor } from './utils/prerenderedSnapshot';
import {
  EN_SITE_NAME,
  buildLocalizedTaxonomyChip,
  buildJapaneseReferenceLabel,
  getPrimaryEnglishName,
} from './utils/englishNaming';
import { isEnglishLocale, localizePath } from './utils/locale';
import { absUrl } from './utils/origin';
import { isPrerenderedHeadFor } from './utils/prerenderedHead';
import { buildInsectPath } from './utils/insectSlug';
import { getInsectDetailRoute, resolveInsectDetail } from './utils/insectDetailRoute.js';
import { getDetailHostNames, groupRelatedInsects } from './utils/relatedInsects.js';
import { parseLegacyHostPlantsCsv, shouldFetchLegacyHostPlants } from './utils/legacyHostFallback.js';
import useInsectDetailPhotos from './hooks/useInsectDetailPhotos';
import useInsectImageIndex from './hooks/useInsectImageIndex';
import { splitJapaneseNameAliases } from './utils/insectNameAliases';
import { getInsectSectionConfig } from './utils/siteTaxonomy';
import EmergenceTimeDisplay from './components/EmergenceTimeDisplay';
import ObservationMapSection from './components/ObservationMapSection';
import { hostMapOptions } from './utils/observationMapSubjects';
import EnhancedHostPlantDisplay from './components/EnhancedHostPlantDisplay';
import { isCollectionPlantRecord } from './utils/hostResource.js';
import RelatedInsectsSection from './components/RelatedInsectsSection';
import DetailBackLink from './components/DetailBackLink';
import DetailNavigation from './components/DetailNavigation';
import DetailShareSection from './components/DetailShareSection';
import ManualAdSlot from './components/ManualAdSlot';
import { buildInsectDetailNotes } from './utils/insectDetailNotes.js';
import { orderTaxonomyRanks, sortInsectsTaxonomically } from './utils/taxonomicOrder';
import {
  INDEX_FOLLOW_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS,
  setRobotsMetaContent,
} from './utils/robotsMeta';
import Breadcrumb from './components/Breadcrumb';
import TaxonomyNav from './components/TaxonomyNav';

const INSECT_ORDER_LABELS = Object.freeze({
  moth: { ja: 'チョウ目', en: 'Lepidoptera' },
  butterfly: { ja: 'チョウ目', en: 'Lepidoptera' },
  beetle: { ja: 'コウチュウ目', en: 'Coleoptera' },
  longhornbeetle: { ja: 'コウチュウ目', en: 'Coleoptera' },
  barkbeetle: { ja: 'コウチュウ目', en: 'Coleoptera' },
  leafbeetle: { ja: 'コウチュウ目', en: 'Coleoptera' },
  aphid: { ja: 'カメムシ目', en: 'Hemiptera' },
});

const MothDetail = ({ moths, butterflies = [], beetles = [], longhornbeetles = [], barkbeetles = [], leafbeetles = [], aphids = [], hostPlants, flowerVisitPlants = {}, plantDetails = {}, theme, locale = 'ja', insectPartitionsReady = true, relatedDataError = null, firstPaint = null }) => {
  const isEnglish = isEnglishLocale(locale);
  const { routeType, rawRouteParam } = getInsectDetailRoute(useParams());
  const navigate = useNavigate();
  const location = useLocation();
  const [fallbackHostPlants, setFallbackHostPlants] = useState([]);
  const allInsects = React.useMemo(
    () => [...moths, ...butterflies, ...beetles, ...longhornbeetles, ...barkbeetles, ...leafbeetles, ...aphids],
    [moths, butterflies, beetles, longhornbeetles, barkbeetles, leafbeetles, aphids],
  );
  const { insect: moth, resolvedInsectId } = React.useMemo(
    () => resolveInsectDetail(allInsects, rawRouteParam, routeType),
    [allInsects, rawRouteParam, routeType],
  );
  // 一覧用のデータを個別種の完全なレコードに差し替えるまで詳細骨格を維持する。
  const isDataLoading = allInsects.length === 0 || moth?._detail === false;

  // 前後ナビ用の並び順。五十音順ではなく分類順（グループ→科→亜科→族→属→種）にして、
  // 「次の種」で近縁種へ移動できるようにする
  const sortedInsects = React.useMemo(() => {
    return sortInsectsTaxonomically(allInsects);
  }, [allInsects]);

  // URL を和名スラグに正規化（idでアクセスされた場合でも置き換え）
  useEffect(() => {
    if (!moth || !rawRouteParam) return;
    const expectedPath = buildInsectPath(moth, locale);
    if (expectedPath && location.pathname !== expectedPath) {
      navigate(expectedPath, { replace: true, state: location.state });
    }
  }, [locale, moth, rawRouteParam, navigate, location.pathname, location.state]);

  // Legacy CSV fallback only when host data is not explicitly complete.
  useEffect(() => {
    if (!shouldFetchLegacyHostPlants(moth)) {
      setFallbackHostPlants([]);
      return;
    }
    let aborted = false;
    // フェッチ完了を待たず、種の切り替わり時点で前種の値を消しておく
    setFallbackHostPlants([]);
    const v = import.meta.env.DEV ? `?v=${Date.now()}` : '';
    fetch(`${import.meta.env.BASE_URL}hostplants.csv${v}`)
      .then(res => res.ok ? res.text() : '')
      .then(text => {
        if (aborted || !text) return;
        const records = parseLegacyHostPlantsCsv(text, resolvedInsectId);
        // 0件でも必ず反映する: 前の種のフォールバック食草(出典付き)が
        // 食草記録の無い種のページに残留すると、誤った学術情報の提示になる
        if (records) setFallbackHostPlants(records);
      })
      .catch(() => {})
    return () => { aborted = true; };
  }, [moth, resolvedInsectId]);
  
  // 画像インデックスは共有フックから取得（読み込み・正規化・キャッシュを集約）
  const insectImageIndex = useInsectImageIndex(firstPaint?.insectImageIndex);
  const { isReady: isImageIndexReady, resolved: imageIndexResolved } = insectImageIndex;
  const hasOpeningSnapshot = Boolean(getPrerenderedSnapshotFor(location.pathname));
  const waitForOpeningPhoto = hasOpeningSnapshot && !imageIndexResolved;
  useReleasePrerenderedSnapshot(!isDataLoading && !waitForOpeningPhoto);
  const {
    mainImageProps,
    fallbackImageCandidates,
    additionalImageProps,
    hasRealPhoto,
  } = useInsectDetailPhotos(moth, insectImageIndex);

  const hasInstagramPost = Boolean(moth?.instagramUrl && moth.instagramUrl.trim());

  // 写真ライトボックスの開閉状態（画像リストはprimaryName確定後にlightboxImagesとして構築）
  const [lightboxState, setLightboxState] = useState({ open: false, index: 0 });
  // ライトボックスを開いたまま別種のページへ遷移(戻る/進む含む)しても、
  // Routeのkeyがパターン単位でstateが持ち越されるため、開いたままだと
  // 別種の写真へ無言ですり替わった全画面表示になる。種が変わったら必ず閉じる
  useEffect(() => {
    setLightboxState({ open: false, index: 0 });
  }, [resolvedInsectId]);
  const openLightbox = useCallback((index) => {
    setLightboxState({ open: true, index });
  }, []);
  const closeLightbox = useCallback(() => {
    setLightboxState((prev) => ({ ...prev, open: false }));
  }, []);
  // 写真パネルを出すか。写真のない種が約9割なので、有無が分かるまで空の枠を出さず、
  // 写真がなければ案内も出さずに種名から始める（索引を取得できなかったときは、従来どおり写真を探す）
  const showPhotoPanel = hasInstagramPost || (imageIndexResolved && (hasRealPhoto || !isImageIndexReady));

  const nameAliasInfo = React.useMemo(() => {
    return splitJapaneseNameAliases(moth?.name || '');
  }, [moth?.name]);

  const scientific = splitInsectScientificName(moth?.scientificName);
  const displayName = insectHeadingName(nameAliasInfo?.name || moth?.name, moth?.scientificName);

  // Filter alternative names to exclude duplicates of the primary name
  const alternativeNamesFiltered = React.useMemo(() => {
    const raw = (moth?.alternativeNames || '').trim();
    const items = raw
      ? raw.split(/[、,，]/).map(s => s.trim()).filter(Boolean)
      : [];
    const combined = new Set([...(nameAliasInfo?.aliases || []), ...items]);
    if (displayName) combined.delete(displayName);
    if (moth?.name) combined.delete(moth.name);
    return Array.from(combined).join('、');
  }, [moth?.alternativeNames, moth?.name, nameAliasInfo?.aliases, displayName]);

  const larvalHostPlants = React.useMemo(() => getDetailHostNames(moth), [moth]);
  const relatedMothsByPlant = React.useMemo(
    () => moth && insectPartitionsReady ? groupRelatedInsects(
      larvalHostPlants, hostPlants,
      allInsects.some(insect => insect.name === moth.name && insect.id !== moth.id) ? null : moth.name,
    ) : {},
    [moth, insectPartitionsReady, larvalHostPlants, hostPlants, allInsects],
  );

  // SEO（メタ/カノニカル/パンくず）を共通フックで設定
  const insectTypeLabel = moth
    ? (isEnglish
      ? getInsectSectionConfig(moth.type, routeType || 'moth').labelEn
      : getInsectSectionConfig(moth.type, routeType || 'moth').label)
    : isEnglish
      ? 'Insect'
      : '昆虫';
  const hostPlantsText = larvalHostPlants.length > 0
    ? larvalHostPlants.join(isEnglish ? ', ' : '、')
    : (isEnglish ? 'not recorded' : '不明');
  const primaryName = moth
    ? (isEnglish
      ? getPrimaryEnglishName({
          scientificName: scientific.name,
          japaneseName: displayName || moth.name,
          fallback: moth.id,
        })
      : displayName || moth.name)
    : '';
  const scientificHeading = Boolean(scientific.name && primaryName === scientific.name);
  const japaneseReference = isEnglish && displayName !== scientific.name
    ? buildJapaneseReferenceLabel(displayName)
    : '';

  // 写真ライトボックス用の画像リスト（植物詳細と同じImageModalを共用）
  const lightboxImages = React.useMemo(() => {
    if (!moth || !hasRealPhoto || hasInstagramPost) return [];
    const speciesLabel = isEnglish ? primaryName : moth.name;
    const main = {
      id: 'main',
      src: mainImageProps.src,
      originalCandidates: [mainImageProps.src, ...fallbackImageCandidates].filter(Boolean),
      alt: isEnglish
        ? `${primaryName} photograph`
        : `${moth.name}（${moth.scientificName}）の写真`,
      label: speciesLabel,
    };
    const extras = additionalImageProps.map((image, index) => ({
      id: image.base,
      src: image.src,
      alt: isEnglish
        ? `${primaryName} photograph ${index + 2}`
        : `${moth.name}（${moth.scientificName}）の写真 ${index + 2}`,
      label: isEnglish ? `${speciesLabel} (${index + 2})` : `${speciesLabel}（${index + 2}枚目）`,
    }));
    return [main, ...extras];
  }, [moth, hasRealPhoto, hasInstagramPost, isEnglish, primaryName, mainImageProps.src, fallbackImageCandidates, additionalImageProps]);
  const familyChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: moth?.classification?.familyJapanese,
    scientificName: moth?.classification?.family,
    fallback: moth?.family,
  });
  const orderChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: INSECT_ORDER_LABELS[moth?.type || routeType]?.ja,
    scientificName: INSECT_ORDER_LABELS[moth?.type || routeType]?.en,
  });
  const genusChipLabel = String(
    moth?.classification?.genus ||
      moth?.scientificName?.trim().split(/\s+/)[0] ||
      '',
  ).trim();
  const subfamilyChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: moth?.classification?.subfamilyJapanese,
    scientificName: moth?.classification?.subfamily,
  });
  const tribeChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: moth?.classification?.tribeJapanese,
    scientificName: moth?.classification?.tribe,
  });
  const subtribeChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: moth?.classification?.subtribeJapanese,
    scientificName: moth?.classification?.subtribe,
  });
  const toClassification = ({ queryValue }) =>
    queryValue ? localizePath(`/?classification=${encodeURIComponent(queryValue)}`, locale) : '';
  // 亜科・族・亜族はこれまでどおり広い画面だけに出し、スマホの冒頭を短く保つ
  const taxonomyItems = orderTaxonomyRanks([
    { rank: 'order', ...orderChip },
    { rank: 'family', ...familyChip, to: toClassification(familyChip) },
    { rank: 'subfamily', ...subfamilyChip, to: toClassification(subfamilyChip), displayClassName: 'hidden lg:flex' },
    { rank: 'tribe', ...tribeChip, to: toClassification(tribeChip), displayClassName: 'hidden xl:flex' },
    { rank: 'subtribe', ...subtribeChip, to: toClassification(subtribeChip), displayClassName: 'hidden xl:flex' },
    { rank: 'genus', label: genusChipLabel, italic: true, to: localizePath(`/?tab=insects&igenus=${encodeURIComponent(genusChipLabel)}`, locale) },
  ])
    .filter((item) => item.label && (item.to || item.rank === 'order'))
    .map((item) => ({
      ...item,
      key: item.rank,
      referenceClassName: 'hidden sm:inline',
    }));
  const canonicalHref = moth
    ? absUrl(buildInsectPath(moth, locale))
    : undefined;
  const alternateJaHref = moth
    ? absUrl(buildInsectPath(moth, 'ja'))
    : absUrl(localizePath(location.pathname, 'ja'));
  const alternateEnHref = moth
    ? absUrl(buildInsectPath(moth, 'en'))
    : absUrl(localizePath(location.pathname, 'en'));
  const pageTitle = moth
    ? (isEnglish
      ? `${primaryName} | ${insectTypeLabel} profile from Japan`
      : `${displayName || moth.name} (${moth.scientificName}) | ${insectTypeLabel}の詳細 - 昆虫植物図鑑`)
    : isEnglish
      ? `Insect profile | ${EN_SITE_NAME}`
      : '昆虫詳細 - 昆虫植物図鑑';
  const pageDesc = moth
    ? (isEnglish
      ? `${primaryName}. ${japaneseReference || 'Japanese common names are shown only as local references.'} Recorded host plants: ${hostPlantsText}.`
      : `${displayName || moth.name}（${moth.scientificName}）の詳細情報。食草: ${hostPlantsText}。昆虫植物図鑑で${insectTypeLabel}と植物の関係を詳しく学ぼう。`)
    : isEnglish
      ? 'Detailed profile for an insect recorded in Japan.'
      : '昆虫の詳細情報。';
  const shareUrl =
    canonicalHref ||
    (typeof window !== 'undefined' && window.location?.href) ||
    '';
  const shareTitle = moth
    ? (isEnglish ? primaryName : `${displayName || moth.name}（${moth.scientificName}）`)
    : isEnglish ? EN_SITE_NAME : '昆虫植物図鑑';
  const shareText = isEnglish ? `${shareTitle} | ${EN_SITE_NAME}` : `${shareTitle}｜昆虫植物図鑑`;
  const quizFocusHref = moth && (moth.type === 'moth' || moth.type === 'butterfly')
    ? `${localizePath('/quiz', locale)}?mode=insect-to-plant&style=photo&focusInsect=${encodeURIComponent(moth.id || moth.name)}`
    : '';
  const { showSeason, seasonRecords, ecologyNotes, distributionNotes } = React.useMemo(
    () => buildInsectDetailNotes(moth),
    [moth]
  );
  const { copyFeedback, copyShareLink } = useShareLinkCopy(shareUrl);

  const { setOgTwitterImage } = useSeoMeta({
    title: pageTitle,
    description: pageDesc,
    ogType: 'article',
    url: canonicalHref,
    locale: isEnglish ? 'en_US' : 'ja_JP',
    htmlLang: locale,
    siteName: isEnglish ? EN_SITE_NAME : '昆虫植物図鑑',
    alternates: [
      { hreflang: 'ja', href: alternateJaHref },
      { hreflang: 'en', href: alternateEnHref },
      // 静的ページと同じく x-default は日本語版
      { hreflang: 'x-default', href: alternateJaHref },
    ],
    breadcrumbItems: moth ? [
      { name: isEnglish ? EN_SITE_NAME : '昆虫植物図鑑', url: absUrl(localizePath('/', locale)) },
      { name: insectTypeLabel, url: absUrl(localizePath(`/?tab=insects`, locale)) },
      { name: primaryName || displayName || moth.name, url: canonicalHref }
    ] : undefined,
    resetCanonicalTo: absUrl(localizePath('/', locale))
  });

  useEffect(() => {
    if (!moth) return;
    if (hasRealPhoto && mainImageProps.src) {
      setOgTwitterImage(
        mainImageProps.src,
        isEnglish
          ? `${moth.scientificName || moth.name} photograph`
          : `${moth.name}（${moth.scientificName}）の写真`,
      );
    }
  }, [hasRealPhoto, isEnglish, mainImageProps.src, moth, setOgTwitterImage]);

  // ソフト404対策: 存在しない種のURLは検索エンジンにインデックスさせない
  // （データ読み込み完了後に判定。植物詳細のthin-contentガードと同じ方式）
  // 静的HTMLにあるページはビルド時の判定（全データで決めた robots）をそのまま使う。
  // 画面用データの読み込みに失敗したときに、実在する種を noindex にしないため。
  useEffect(() => {
    try {
      if (isDataLoading) return;
      if (isPrerenderedHeadFor(canonicalHref)) return;
      setRobotsMetaContent(moth ? INDEX_FOLLOW_ROBOTS : NOINDEX_FOLLOW_ROBOTS);
    } catch {}
  }, [canonicalHref, isDataLoading, moth]);

  // Show loading state if data is still loading
  // （最初に開いたページなら静的HTMLの本文を出し続け、それ以外は実レイアウトに合わせたスケルトン）
  if (isDataLoading || waitForOpeningPhoto) {
    return <RouteLoadingFallback />;
  }

  if (!moth) return <InsectNotFound locale={locale} />;

  const explicitPlantEvidence = Array.isArray(moth.hostPlantsDetailed) ? moth.hostPlantsDetailed
    : (Array.isArray(moth.hostPlantDetails) ? moth.hostPlantDetails : []);
  const plantEvidence = explicitPlantEvidence.length > 0 ? explicitPlantEvidence : (fallbackHostPlants || []);
  const hasCollectionEvidence = plantEvidence.some(isCollectionPlantRecord);

  const renderFoodWebCard = () => (
    <div id="food-web" data-section-id="food-web" className="mt-6 scroll-mt-28">
      <div className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/90 text-white flex items-center justify-center shadow-md">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              {isEnglish ? 'Plants used by this species' : '食草ネットワーク'}
            </h2>
          </div>
        </div>

        {/* 凡例はグラフ内ツールバーの表示（絞り込みに追従する）に一本化し、二重表示を避ける */}
        {!insectPartitionsReady ? (
          <p role="status" className="min-h-[16rem] p-6 text-sm text-slate-500">
            {relatedDataError
              ? (isEnglish ? 'Related data could not be loaded. Please retry above.' : '関連データを取得できませんでした。上の再読み込みをお試しください。')
              : (isEnglish ? 'Loading all insect groups...' : '全分類の関連データを読み込み中...')}
          </p>
        ) : (
          <DeferredFoodWebGraph
            currentInsect={moth}
            allInsects={allInsects}
            plantDetails={plantDetails}
            hostPlantsMap={hostPlants}
            flowerVisitPlants={flowerVisitPlants}
            height={500}
            theme={theme}
            locale={locale}
          />
        )}
      </div>
    </div>
  );

  return (
    <div data-route-page className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 sm:pt-6">
      {/* 構造化データ（静的HTMLにあるページでは静的なものを使い、二重にしない） */}
      {!firstPaint && !isPrerenderedHeadFor(canonicalHref) && routeType && resolvedInsectId && (
        <InsectStructuredData insect={moth} routeType={routeType} />
      )}
      {/* モバイルはヘッダー直下の余白を詰める（pt-3）。sm以上は従来の余白 */}
      <div className="max-w-7xl mx-auto px-4 pt-4 pb-8 sm:pt-8">
        {/* パンくずリスト */}
        <div className="hidden md:block">
          <Breadcrumb
            locale={locale}
            items={[
              { label: isEnglish ? 'Home' : 'ホーム', path: localizePath('/', locale) },
              { label: insectTypeLabel, path: localizePath(`/?tab=insects`, locale) },
              {
                label: scientificHeading
                  ? <span className="whitespace-nowrap break-keep">{formatInsectScientificNameReact(primaryName)}</span>
                  : (primaryName || moth.name),
              }
            ]}
          />
        </div>
        {/* 科はパンくずと重ねず、下の分類リンクだけに出す（植物ページと同じ） */}
        <div className="mb-4 flex flex-wrap items-center gap-x-3 sm:mb-6 lg:mb-8">
          <DetailBackLink
            fallback={localizePath('/?tab=insects', locale)}
            isEnglish={isEnglish}
            className="ui-btn ui-btn-secondary whitespace-nowrap px-3 py-2 text-xs shadow-sm transition-transform hover:shadow-md active:scale-95 sm:text-sm"
          >
            <svg className="mr-1.5 h-4 w-4 sm:mr-2 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </DetailBackLink>
          <TaxonomyNav items={taxonomyItems} label={isEnglish ? 'Insect taxonomy' : '昆虫の分類'} />
        </div>


        {/* モバイルは写真ファーストの1カラム。lg以上は写真を左に固定した2カラムにして、
            初期表示で種名・食草情報が写真と同時に見えるようにする。
            写真が無い種では2カラムをやめ、種名を先頭にした1カラムに畳む */}
        <div className={showPhotoPanel ? 'space-y-6 lg:grid lg:grid-cols-5 lg:items-start lg:gap-6 lg:space-y-0' : 'space-y-6'}>
          {showPhotoPanel && (
            <InsectPhotoPanel
              moth={moth}
              routeType={routeType}
              primaryName={primaryName}
              japaneseReference={japaneseReference}
              hasInstagramPost={hasInstagramPost}
              mainImageProps={mainImageProps}
              fallbackImageCandidates={fallbackImageCandidates}
              additionalImageProps={additionalImageProps}
              canEnlarge={lightboxImages.length > 0}
              onEnlarge={openLightbox}
              initiallyVisible={Boolean(firstPaint) || hasOpeningSnapshot}
              isEnglish={isEnglish}
            />
          )}

          {/* 写真ライトボックス */}
          <ImageModal
            image={lightboxImages[lightboxState.index] || null}
            isOpen={lightboxState.open}
            onClose={closeLightbox}
            images={lightboxImages}
            currentIndex={lightboxState.index}
            onNavigate={(nextIndex) => setLightboxState({ open: true, index: nextIndex })}
            onReopen={(nextIndex) => setLightboxState({ open: true, index: nextIndex })}
            locale={locale}
          />

          {/* 情報セクション */}
          <div className={`space-y-4 ${showPhotoPanel ? 'lg:col-span-2' : ''}`}>
            
            {/* 種名情報 */}
            <div id="basic-info" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden p-6">
              <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-3 [overflow-wrap:anywhere]">
                {scientificHeading ? formatInsectScientificNameReact(primaryName, { allowWrap: true }) : primaryName}
              </h1>
              {isEnglish && japaneseReference && (
                <p className="text-base text-slate-600 dark:text-slate-400 mb-2">
                  {japaneseReference}
                </p>
              )}
              {!isEnglish && alternativeNamesFiltered && (
                <p className="text-lg text-slate-600 dark:text-slate-400 mb-2">
                  別名: {alternativeNamesFiltered}
                </p>
              )}
              {scientificHeading && scientific.authority && (
                <p className="text-xl text-slate-600 dark:text-slate-400">
                  <span className="sci-author">{scientific.authority}</span>
                </p>
              )}
              {!isEnglish && !scientificHeading && moth.scientificName && (
                <p className="text-xl text-slate-600 dark:text-slate-400 font-medium [overflow-wrap:anywhere]">
                  {formatInsectScientificNameReact(moth.scientificName, { allowWrap: true })}
                </p>
              )}
            </div>

            {/* 食草情報 */}
            <div id="host-plants" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
              <EnhancedHostPlantDisplay
                key={resolvedInsectId || 'unknown'}
                hostPlants={Array.isArray(moth.hostPlants)
                  ? moth.hostPlants
                  : (typeof moth.hostPlants === 'string' && moth.hostPlants.trim()
                      ? moth.hostPlants.split(/[;；、,]/).map(p => p.trim()).filter(Boolean)
                      : [])}
                hostPlantsDetailed={plantEvidence}
                locale={locale}
                plantDetails={plantDetails}
              >
                {({ body, headingId, hasFlowerVisits, countLabel }) => (
                  <>
                    <div className="p-4 bg-emerald-500/10 dark:bg-emerald-500/20 border-b border-emerald-200/30 dark:border-emerald-700/30">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-emerald-500 rounded-lg">
                          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z"/>
                          </svg>
                        </div>
                        <h2 className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                          {/* 訪花の記録がない種は「食草・食樹」だけにし、下の小見出しと件数もここにまとめる */}
                          <span id={headingId}>
                            {hasCollectionEvidence ? (isEnglish ? 'Plant relationships' : '植物との関係')
                              : hasFlowerVisits ? (isEnglish ? 'Host plants and flower visits' : '食草・食樹 / 訪花')
                              : (isEnglish ? 'Host plants' : '食草・食樹')}
                          </span>
                          {moth.isMonophagous && (
                            <span className="ml-2 inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                              {isEnglish ? 'Monophagous' : '単食性'}
                            </span>
                          )}
                        </h2>
                        {countLabel && (
                          <span className="flex-1 whitespace-nowrap text-right text-xs tabular-nums text-ink-muted">{countLabel}</span>
                        )}
                      </div>
                    </div>
                    <div className="px-4 pt-4">{body}</div>
                  </>
                )}
              </EnhancedHostPlantDisplay>

              <InsectHostRemarks
                moth={moth}
                fallbackHostPlants={fallbackHostPlants}
                hostPlants={hostPlants}
                plantDetails={plantDetails}
                locale={locale}
              />
            </div>

            {showSeason && (
              <div id="adult-season" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden scroll-mt-28">
                <div className="p-4 bg-orange-500/10 dark:bg-orange-500/20 border-b border-orange-200/30 dark:border-orange-700/30">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-orange-500 rounded-lg">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold text-orange-600 dark:text-orange-400">
                      {isEnglish ? 'Adult season' : '発生時期'}
                    </h2>
                  </div>
                </div>
                
                <div className="p-4">
                  <EmergenceTimeDisplay
                    seasonRecords={seasonRecords}
                    locale={locale}
                  />
                </div>
              </div>
            )}

            {!firstPaint && <>
            {/* 生態情報（general_notes.csv） */}
            {ecologyNotes.length > 0 && (
              <div id="ecology" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden scroll-mt-28">
                <div className="p-4 bg-orange-500/10 dark:bg-orange-500/20 border-b border-orange-200/30 dark:border-orange-700/30">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-orange-500 rounded-lg">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6c-1.657 0-3 1.343-3 3 0 2.25 3 6 3 6s3-3.75 3-6c0-1.657-1.343-3-3-3z" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold text-orange-600 dark:text-orange-400">
                      {isEnglish ? 'Ecology' : '生態情報'}
                    </h2>
                  </div>
                </div>
                <div className="p-4">
                  <InsectDetailNoteList notes={ecologyNotes} isEnglish={isEnglish} />
                </div>
              </div>
            )}

            {distributionNotes.length > 0 && (
              <section id="distribution" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden scroll-mt-28">
                <div className="p-4 bg-orange-500/10 dark:bg-orange-500/20 border-b border-orange-200/30 dark:border-orange-700/30">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-orange-500 rounded-lg">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z M14.5 9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold text-orange-600 dark:text-orange-400">
                      {isEnglish ? 'Distribution records' : '分布記録'}
                    </h2>
                  </div>
                </div>
                <div className="p-4">
                  <InsectDetailNoteList notes={distributionNotes} isEnglish={isEnglish} />
                </div>
              </section>
            )}

            {/* 保全応援セクション（テストページ専用のためSPAには含めない） */}

            {/* 関連種情報 - 横スクロール式カードデザイン
                （アンカーで包み、関連ゼロで非表示のときは目次からも消えるようにする） */}
            <div id="related-insects">
              {!insectPartitionsReady ? (
                <p role="status" className="p-4 text-sm text-slate-500">
                  {relatedDataError
                    ? (isEnglish ? 'Related data could not be loaded. Please retry above.' : '関連データを取得できませんでした。上の再読み込みをお試しください。')
                    : (isEnglish ? 'Loading related insects from all groups...' : '全分類の関連昆虫を読み込み中...')}
                </p>
              ) : <RelatedInsectsSection
                relatedMothsByPlant={relatedMothsByPlant}
                allInsects={allInsects}
                currentInsectId={moth.id}
                locale={locale}
                plantDetails={plantDetails}
              />}
            </div>

            <ManualAdSlot
              placement="detail"
              locale={locale}
              className="mt-10"
              minHeight="min-h-[120px]"
              instanceKey={resolvedInsectId || ''}
            />

            </>}
          </div>
        </div>

        {!firstPaint && <>
        <ObservationMapSection
          key={moth.id}
          subject={{ key: moth.id, kind: 'insect', label: displayName || moth.name, scientificName: moth.scientificName }}
          related={() => hostMapOptions(moth, fallbackHostPlants, plantDetails)}
          isEnglish={isEnglish}
        />

        {/* 食草ネットワーク（全幅）。描く植物が1つもない種では欄ごと出さない */}
        {hasFoodWebPlants(moth, flowerVisitPlants) && renderFoodWebCard()}

        {/* 前後の種へのナビゲーション */}
        <DetailNavigation allItems={sortedInsects} currentId={moth.id} type="insect" locale={locale} />

        <DetailShareSection
          shareUrl={shareUrl}
          title={shareTitle}
          text={shareText}
          name={isEnglish ? primaryName : moth.name}
          isEnglish={isEnglish}
          copyFeedback={copyFeedback}
          onCopy={copyShareLink}
        />

        {quizFocusHref && (
          <Link
            to={quizFocusHref}
            className="mt-6 inline-flex min-h-11 items-center px-1 text-sm text-slate-600 underline underline-offset-4 hover:text-emerald-800 dark:text-slate-300 dark:hover:text-emerald-200"
          >
            {isEnglish ? 'Review this insect in quiz' : 'この昆虫をクイズで復習'}
          </Link>
        )}
        </>}
      </div>
    </div>
  );
};

export default MothDetail;
