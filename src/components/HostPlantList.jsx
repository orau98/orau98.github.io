import React, { useState, useMemo, useEffect, useCallback, useRef, useId } from "react";
import { trackSearchNoResults } from "../utils/analytics";
import logger from "../utils/logger";
import useAutoItemsPerPage from "../hooks/useAutoItemsPerPage";
import useDebounce from "../hooks/useDebounce";
import { PLANT_QUERY_ALIASES, getRelevanceTerm, parseSearchQuery } from "../utils/searchQuery";
import usePlantImageFilenames from "../hooks/usePlantImageFilenames";
import usePlantListParams from "../hooks/usePlantListParams";
import useResetPageOnCriteriaChange from "../hooks/useResetPageOnCriteriaChange";
import useCardColumn from "../hooks/useCardColumn";
import Pagination from "./Pagination";
import ListEmptyState from "./ListEmptyState";
import ListFilterPanel from "./ListFilterPanel";
import ListSkeletonGrid, { LIST_GRID_CLASS } from "./ListSkeletonGrid";
import MobileFilterSheet from "./MobileFilterSheet";
import { buildListLabels } from "../utils/listLabels";
import { scrollToListTop } from "../utils/listScroll";
import { isEnglishLocale } from "../utils/locale";
import { getPageRange } from "../utils/pagination";
import { updatePrevNextLinks } from "../utils/paginationHeadLinks";
import { buildPlantImageMap } from "../utils/plantImageMap";
import { buildPlantCanonicalMaps, countInsectLinkedPlants, mergePlantEntries } from "../utils/plantListMerge";
import {
  filterPlantEntries,
  getPlantInsectCount,
  getPlantInsectNames,
  hasPlantEntry,
  sortPlantEntries,
} from "../utils/plantListQuery";
import {
  getPlantTaxonOptions,
  getTopPlantFamilies,
  localizePlantTaxon,
} from "../utils/plantTaxonLabels";
import HostPlantListItem from "./HostPlantListItem";
import SearchableSelect from "./SearchableSelect";
import { ListDisplayControls, PresetFilterChips } from "./ListToolbar";
import ManualAdSlot from "./ManualAdSlot";

const HostPlantList = ({
  hostPlants = {},
  flowerVisitPlants = {},
  deadLeafPlants = {},
  plantDetails = {},
  insectDisplayNameMap = null,
  preloadedImageFilenames = [],
  initialSearchTerm = "",
  plantInsectStats = null,
  locale = "ja",
}) => {
  const isEnglish = isEnglishLocale(locale);
  const ui = useMemo(
    () => ({
      ...buildListLabels(isEnglish),
      order: isEnglish ? 'Order' : '目',
      flowerVisit: isEnglish ? 'Flower visit' : '訪花',
      flowerOnly: isEnglish ? 'Flower visits only' : '訪花のみ',
      hostPlantsOnly: isEnglish ? 'Host plants' : '食草あり',
      // 昆虫の記録がなく『日本の野生植物』等の説明だけがある植物（既定では一覧に出さない）
      includeProfileOnly: isEnglish ? 'Also plants without insect records' : '昆虫の記録がない植物も表示',
      profileOnlyFilterType: isEnglish ? 'Showing' : '表示',
      familyLabel: isEnglish ? 'Family:' : '科で絞り込み:',
      allFamilies: isEnglish ? 'All' : 'すべて',
      sortRelated: isEnglish ? 'Linked insects' : '関連昆虫数順',
      emptyTitle: isEnglish ? 'No matching plants found' : '結果が見つかりませんでした',
      tryAnother: isEnglish ? 'Try another keyword or family.' : '別のキーワードや科名でお試しください。',
      examples: isEnglish ? 'Examples:' : '例えば:',
      exampleSearches: isEnglish
        ? ['Quercus', 'Rosaceae', 'Salix', 'Fabaceae']
        : ['サクラ', 'クヌギ', 'バラ科', 'ススキ'],
      emptyHintSearchAndFilters: isEnglish
        ? 'The current search plus filters may be too restrictive.'
        : '検索語とフィルター条件を同時に絞り込んでいるため、結果が0件になっている可能性があります。',
      emptyHintSearch: isEnglish
        ? 'Try searching again with a scientific name, genus, family, alias, or Japanese name.'
        : '和名・学名・別名のいずれかで再検索すると見つかる場合があります。',
    }),
    [isEnglish],
  );
  const safeHostPlants = useMemo(() => hostPlants || {}, [hostPlants]);
  const safePlantDetails = useMemo(() => plantDetails || {}, [plantDetails]);
  // 別名・表記ゆれの統合規則はトップのタブ件数・ビルド時の件数と共通（utils/plantListMerge）
  const plantCanonicalMaps = useMemo(() => buildPlantCanonicalMaps(safePlantDetails), [safePlantDetails]);
  const mergedHostPlants = useMemo(
    () => mergePlantEntries({
      hostPlants: safeHostPlants,
      flowerVisitPlants,
      deadLeafPlants,
      plantDetails: safePlantDetails,
      maps: plantCanonicalMaps,
    }),
    [safeHostPlants, flowerVisitPlants, deadLeafPlants, safePlantDetails, plantCanonicalMaps],
  );

  const plantCount = Object.keys(mergedHostPlants).length;
  const linkedPlantCount = useMemo(() => countInsectLinkedPlants(mergedHostPlants), [mergedHostPlants]);
  const profileOnlyPlantCount = plantCount - linkedPlantCount;
  // 植物画像ファイル名は共有フックで取得し、親から事前供給があればそちらを優先
  const loadedPlantImageFilenames = usePlantImageFilenames();
  const plantImageFilenames =
    preloadedImageFilenames && preloadedImageFilenames.length > 0
      ? preloadedImageFilenames
      : loadedPlantImageFilenames;
  
  // State for filters
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const {
    currentPage,
    familyFilter,
    orderFilter,
    visitFilter,
    hostOnlyFilter,
    showAllPlants,
    photoFilter,
    viewMode,
    sortMode,
    requestedItemsPerPage,
    setPPage,
    setPFamilyFilter,
    setPOrderFilter,
    setPVisitFilter,
    setPHostOnlyFilter,
    setPShowAllPlants,
    setPPhotoFilter,
    setPViewMode,
    setPSortMode,
    setPItemsPerPage,
    clearFilters,
    setSearch,
    clearSearch,
    resetAll,
  } = usePlantListParams();
  const listTopRef = useRef(null);
  // 空状態の例示チップ。q を URL に載せると親（explorer）が activeSearchTerm を
  // 同期し直し、initialSearchTerm 経由で本コンポーネントに戻ってくる。
  const applyExampleSearch = useCallback((value) => {
    const nextValue = String(value || '').trim();
    if (!nextValue) return;
    setSearch(nextValue);
  }, [setSearch]);

  // 実際の絞り込みに使う値（debouncedPlantSearch）から表示用の検索状態を導出し、
  // フィルタと検索チップ/空状態表示が常に一致するようにする（URL q との二系統ずれを解消）
  const debouncedPlantSearch = useDebounce(initialSearchTerm, 300);
  // 既定の並び（写真あり優先）で検索中は、名前の一致度を最優先にする
  const plantSearchQuery = useMemo(
    () => parseSearchQuery(debouncedPlantSearch, PLANT_QUERY_ALIASES),
    [debouncedPlantSearch],
  );
  // 一致度の並べ替えは読み替え後の語で行う（例:「桜」→「サクラ」本体を先頭に）
  const relevancePlantSearch = getRelevanceTerm(plantSearchQuery);
  const isRelevanceSort = sortMode === "image" && relevancePlantSearch.length > 0;
  const [cardGridRef, cardColumn] = useCardColumn();
  const searchQuery = useMemo(() => (debouncedPlantSearch || '').trim(), [debouncedPlantSearch]);
  const hasSearchQuery = searchQuery.length > 0;
  const hasFilterCriteria = !!familyFilter || !!orderFilter || visitFilter !== 'all' || hostOnlyFilter || photoFilter === 'has' || showAllPlants;
  const hasAnyCriteria = hasFilterCriteria || hasSearchQuery;
  // URLパラメータの科/目は選択時のロケール表記のまま残るため、表示前に
  // 現在ロケールの表記へ解決する（照合は元々ゆれ耐性がある。表示だけの問題）
  const familyFilterDisplay = useMemo(
    () => localizePlantTaxon(safePlantDetails, 'family', familyFilter, isEnglish),
    [familyFilter, safePlantDetails, isEnglish],
  );
  const orderFilterDisplay = useMemo(
    () => localizePlantTaxon(safePlantDetails, 'order', orderFilter, isEnglish),
    [orderFilter, safePlantDetails, isEnglish],
  );

  const activeFilters = useMemo(() => {
    const filters = [];
    if (hasSearchQuery) filters.push({ type: isEnglish ? 'Search' : '検索', value: searchQuery, clear: clearSearch });
    if (familyFilter) filters.push({ type: ui.family, value: familyFilterDisplay, clear: () => setPFamilyFilter('') });
    if (orderFilter) filters.push({ type: ui.order, value: orderFilterDisplay, clear: () => setPOrderFilter('') });
    if (visitFilter !== 'all') filters.push({ type: ui.flowerVisit, value: isEnglish ? 'Only' : 'のみ', clear: () => setPVisitFilter('all') });
    if (hostOnlyFilter) filters.push({ type: isEnglish ? 'Host plant' : '食草', value: isEnglish ? 'Yes' : 'あり', clear: () => setPHostOnlyFilter('all') });
    if (photoFilter === 'has') filters.push({ type: ui.photo, value: ui.withPhoto, clear: () => setPPhotoFilter('all') });
    if (showAllPlants) filters.push({ type: ui.profileOnlyFilterType, value: ui.includeProfileOnly, clear: () => setPShowAllPlants(false) });
    return filters;
  }, [
    hasSearchQuery,
    searchQuery,
    familyFilter,
    familyFilterDisplay,
    orderFilter,
    orderFilterDisplay,
    visitFilter,
    hostOnlyFilter,
    photoFilter,
    showAllPlants,
    clearSearch,
    setPFamilyFilter,
    setPOrderFilter,
    setPVisitFilter,
    setPHostOnlyFilter,
    setPPhotoFilter,
    setPShowAllPlants,
    isEnglish,
    ui.family,
    ui.flowerVisit,
    ui.order,
    ui.photo,
    ui.withPhoto,
    ui.includeProfileOnly,
    ui.profileOnlyFilterType,
  ]);
  const filterIdBase = useId();
  const orderFilterId = `${filterIdBase}-order`;
  const familyFilterId = `${filterIdBase}-family`;
  const filtersPanelId = `${filterIdBase}-filters`;

  const itemsPerPage = useAutoItemsPerPage({ serverDefault: 12, setPage: setPPage, resetOnFirstMeasure: true });
  const effectiveItemsPerPage = requestedItemsPerPage || itemsPerPage;

  // Pre-calculate plant image mapping to avoid O(N^2) during sort
  const plantImageMap = useMemo(
    () => buildPlantImageMap({
      plantNames: Object.keys(mergedHostPlants),
      plantDetails: safePlantDetails,
      plantImageFilenames,
      canonicalMaps: plantCanonicalMaps,
    }),
    [plantImageFilenames, mergedHostPlants, safePlantDetails, plantCanonicalMaps],
  );

  // Generate filter options
  const familyOptions = useMemo(
    () => getPlantTaxonOptions(safePlantDetails, 'family', isEnglish),
    [safePlantDetails, isEnglish],
  );
  const orderOptions = useMemo(
    () => getPlantTaxonOptions(safePlantDetails, 'order', isEnglish),
    [safePlantDetails, isEnglish],
  );

  // 出現頻度の高い科をワンタップチップにする（ドロップダウンを開かず主要な科を絞れるように）
  const topFamilies = useMemo(
    () => getTopPlantFamilies(Object.keys(mergedHostPlants), safePlantDetails, isEnglish),
    [mergedHostPlants, safePlantDetails, isEnglish],
  );

  const filteredHostPlants = useMemo(() => {
    logger.debug(
      "DEBUG: Filtering plants (summary only)",
      Object.keys(mergedHostPlants).length,
    );
    if (!mergedHostPlants || Object.keys(mergedHostPlants).length === 0) {
      logger.debug("DEBUG: No host plants available");
      return [];
    }
    const matchingPlants = filterPlantEntries(mergedHostPlants, {
      plantDetails: safePlantDetails,
      hostPlants: safeHostPlants,
      flowerVisitPlants,
      imageMap: plantImageMap,
      familyFilter,
      orderFilter,
      visitFilter,
      hostOnlyFilter,
      photoFilter,
      includeProfileOnly: showAllPlants || Boolean(plantSearchQuery),
      searchQuery: plantSearchQuery,
    });
    return sortPlantEntries(matchingPlants, {
      isEnglish,
      plantDetails: safePlantDetails,
      imageMap: plantImageMap,
      plantInsectStats,
      sortMode,
      relevanceTerm: isRelevanceSort ? relevancePlantSearch : '',
    });
  }, [
    mergedHostPlants,
    flowerVisitPlants,
    safeHostPlants,
    safePlantDetails,
    plantSearchQuery,
    plantImageMap,
    familyFilter,
    orderFilter,
    visitFilter,
    hostOnlyFilter,
    photoFilter,
    showAllPlants,
    sortMode,
    isRelevanceSort,
    relevancePlantSearch,
    plantInsectStats,
    isEnglish,
  ]);

  // The image index arrives asynchronously on cold entry. It can change the
  // resulting sort order, but must not erase a requested/restored ppage.
  // Only explicit filter/sort actions and existing resize rules reset the page.

  // Add rel=prev/next for plant list pagination
  useEffect(() => {
    try {
      const range = getPageRange({ total: filteredHostPlants.length, itemsPerPage: effectiveItemsPerPage, currentPage });
      updatePrevNextLinks({ pageParam: "ppage", activePage: range.effectivePage, totalPages: range.totalPages });
    } catch (error) {
      logger.debug(
        "Failed to update rel prev/next links for plant list:",
        error,
      );
    }
  }, [currentPage, effectiveItemsPerPage, filteredHostPlants.length]);
  // 絞り込みなしで検索して0件だった語を1回だけ記録する（データ読み込み完了後のみ）
  const reportedNoResultRef = useRef('');
  useEffect(() => {
    const term = String(debouncedPlantSearch || '').trim();
    if (!term || hasFilterCriteria || plantCount === 0 || filteredHostPlants.length > 0) return;
    if (reportedNoResultRef.current === term) return;
    reportedNoResultRef.current = term;
    trackSearchNoResults({ query: term, scope: 'plants' });
  }, [debouncedPlantSearch, hasFilterCriteria, plantCount, filteredHostPlants.length]);

  const { totalPages, effectivePage } = getPageRange({ total: filteredHostPlants.length, itemsPerPage: effectiveItemsPerPage, currentPage });
  const currentHostPlants = useMemo(() => {
    const startIndex = (effectivePage - 1) * effectiveItemsPerPage;
    const endIndex = startIndex + effectiveItemsPerPage;
    return filteredHostPlants.slice(startIndex, endIndex);
  }, [filteredHostPlants, effectivePage, effectiveItemsPerPage]);

  const handlePageChange = (page) => {
    const nextPage = parseInt(page, 10);
    if (!Number.isFinite(nextPage)) return;
    const clampedPage = Math.min(Math.max(nextPage, 1), Math.max(totalPages, 1));
    if (clampedPage === effectivePage) return;
    setPPage(clampedPage, { push: true });
    scrollToListTop(listTopRef);
  };

  useResetPageOnCriteriaChange({
    criteria: {
      debouncedPlantSearch,
      familyFilter,
      orderFilter,
      visitFilter,
      hostOnlyFilter,
      photoFilter,
      showAllPlants,
      sortMode,
    },
    currentPage,
    setPage: setPPage,
    listTopRef,
  });

  const renderFilters = () => {
    const presetChips = [
      { key: "host", label: ui.hostPlantsOnly, active: hostOnlyFilter, onClick: () => setPHostOnlyFilter(hostOnlyFilter ? "all" : "has") },
      { key: "flower", label: ui.flowerOnly, active: visitFilter === "flower", onClick: () => setPVisitFilter(visitFilter === "flower" ? "all" : "flower") },
      { key: "photo", label: ui.withPhoto, active: photoFilter === "has", onClick: () => setPPhotoFilter(photoFilter === "has" ? "all" : "has") },
      { key: "all", label: ui.includeProfileOnly, count: profileOnlyPlantCount, active: showAllPlants, onClick: () => setPShowAllPlants(!showAllPlants) },
    ];
    const familyChips = topFamilies.length > 0
      ? [
          {
            key: "fam-all",
            label: ui.allFamilies,
            active: !familyFilter,
            onClick: () => setPFamilyFilter(""),
          },
          ...topFamilies.map((fam) => ({
            key: `fam-${fam}`,
            label: fam,
            active: familyFilter === fam,
            onClick: () => setPFamilyFilter(familyFilter === fam ? '' : fam),
          })),
        ]
      : [];
    const sortOptions = [
      { value: "image", label: isRelevanceSort ? ui.sortRelevance : ui.sortImage },
      { value: "name", label: ui.sortName },
      { value: "family", label: ui.sortFamily },
      { value: "related", label: ui.sortRelated },
    ];
    const resultCountValue = filteredHostPlants?.length ?? 0;
    const resultsLabel = ui.resultCount(resultCountValue);
    const renderFullControls = ({ showResultsLabel = true, mobileInline = false } = {}) => {
      const idSuffix = mobileInline ? "-mobile" : "";
      const panelId = `${filtersPanelId}${idSuffix}`;
      const orderId = `${orderFilterId}${idSuffix}`;
      const familyId = `${familyFilterId}${idSuffix}`;

      return (
        <ListFilterPanel
          title={ui.filterTitle}
          isOpen={mobileInline || isFiltersOpen}
          onToggle={() => setIsFiltersOpen(!isFiltersOpen)}
          panelId={panelId}
          hideHeader={mobileInline}
          hasAnyCriteria={hasAnyCriteria}
          filteredByLabel={ui.filteredBy}
          activeFilters={activeFilters}
          onResetAll={mobileInline || currentHostPlants.length > 0 ? resetAll : undefined}
          resetAllLabel={ui.resetAll}
          getClearFilterLabel={ui.clearFilterLabel}
          controlsClassName={`${mobileInline ? "mt-2" : "mt-4"} grid grid-cols-1 gap-4 sm:grid-cols-2`}
          resultsLabel={showResultsLabel ? resultsLabel : ""}
          displayControls={
            <ListDisplayControls
              viewMode={viewMode}
              onViewModeChange={setPViewMode}
              sortMode={sortMode}
              onSortModeChange={setPSortMode}
              sortOptions={sortOptions}
              itemsPerPageValue={requestedItemsPerPage || 'auto'}
              autoItemsPerPage={itemsPerPage}
              onItemsPerPageChange={setPItemsPerPage}
              labels={ui}
            />
          }
          // クイック絞り込み（食草あり/訪花のみ/写真あり）は結果を押し下げないよう絞り込みの中へ
          beforeControls={<PresetFilterChips label={ui.presetLabel} chips={presetChips} />}
        >
          <SearchableSelect
            id={orderId}
            label={ui.order}
            value={orderFilterDisplay}
            options={orderOptions}
            onChange={setPOrderFilter}
            placeholder={ui.any}
            locale={locale}
          />

          <SearchableSelect
            id={familyId}
            label={ui.family}
            value={familyFilterDisplay}
            options={familyOptions}
            onChange={setPFamilyFilter}
            placeholder={ui.any}
            locale={locale}
          />
        </ListFilterPanel>
      );
    };
    return (
      <>
        {/* 主要な科はドロワーを開かず1タップで絞れるよう常時表示（昆虫グループチップと同じ思想）。
            スマホでは横スクロールの1行にして結果を押し下げない */}
        {familyChips.length > 0 && (
          <div className="mb-2 sm:mb-3">
            <PresetFilterChips label={ui.familyLabel} chips={familyChips} scrollable locale={locale} />
          </div>
        )}
        {/* スマホの絞り込みは下から出るシート（結果を押し下げない）。sm以上は一覧の上の絞り込み欄 */}
        <MobileFilterSheet
          locale={locale}
          resultsLabel={resultsLabel}
          resultCount={resultCountValue}
          activeCount={activeFilters.length}
          buttonLabel={ui.filtersButton}
        >
          {renderFullControls({ showResultsLabel: false, mobileInline: true })}
        </MobileFilterSheet>
        <div className="hidden sm:block">
          {renderFullControls()}
        </div>
      </>
    );
  };

  return (
    <div className="">
      {/* 操作帯と結果の間は詰める（sm以上の下余白は結果側の上余白だけにする） */}
      <div className="p-3 sm:p-6 sm:pb-0">
        {renderFilters()}
      </div>

      <div className="p-3 pt-1 sm:p-6">
        {/* ページ送り時のscrollIntoView先。スティッキーヘッダーに先頭行が隠れないようオフセットを確保 */}
        <div ref={listTopRef} className="scroll-mt-24" />
        <div>
          {plantCount === 0 && !hasAnyCriteria ? (
            /* データ未着（検索・フィルタなしで0件はロード中）: 昆虫リストと同じスケルトンを出し、
               「結果が見つかりませんでした」との誤認を防ぐ */
            <ListSkeletonGrid label={isEnglish ? 'Loading plant list…' : '植物リストを読み込み中…'} />
          ) : currentHostPlants.length > 0 ? (
            <div ref={cardGridRef} className={viewMode === "compact" ? "grid grid-cols-1 gap-3" : LIST_GRID_CLASS}>
              {currentHostPlants.map(([plant, mothList], index) => {
                const insectNames = getPlantInsectNames(plantInsectStats, plant, mothList);
                return (
                <React.Fragment key={plant}>
                  {!hasAnyCriteria && effectivePage === 1 && index === 8 && viewMode !== "compact" && (
                    <ManualAdSlot
                      placement="inFeed"
                      locale={locale}
                      className="animate-fadeIn h-full col-span-2 md:col-span-1"
                      minHeight="min-h-[220px]"
                    />
                  )}
                  {/* 行内でカード高さを揃える（短いカードの下に空白ができないように） */}
                  <div
                    className="animate-fadeIn h-full"
                    style={{ animationDelay: `${Math.min(index, 12) * 0.03}s` }}
                  >
                    <HostPlantListItem
                      plant={plant}
                      mothNames={insectNames}
                      relatedCount={getPlantInsectCount(plantInsectStats, plant) ?? insectNames.length}
                      plantDetails={safePlantDetails}
                      insectDisplayNameMap={insectDisplayNameMap}
                      imageFilename={plantImageMap.get(plant)}
                      hasLarvalHost={hasPlantEntry(safeHostPlants, plant)}
                      hasFlowerVisit={hasPlantEntry(flowerVisitPlants, plant)}
                      locale={locale}
                      viewMode={viewMode}
                      column={cardColumn}
                    />
                  </div>
                </React.Fragment>
                );
              })}
            </div>
          ) : (
            <ListEmptyState
              labels={ui}
              activeFilters={activeFilters}
              hasSearch={hasSearchQuery}
              hasFilters={hasFilterCriteria}
              haloClassName="from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30"
              onExampleSearch={applyExampleSearch}
              onResetAll={resetAll}
              onClearSearch={clearSearch}
              onClearFilters={clearFilters}
            />
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-6 pt-4 border-t border-emerald-200/30 dark:border-emerald-700/30 overflow-x-hidden">
            <Pagination
              currentPage={effectivePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              locale={locale}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default HostPlantList;
