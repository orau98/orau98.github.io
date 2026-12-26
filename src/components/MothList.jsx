import React, { useState, useMemo, useEffect, useRef, useCallback, useId } from 'react';
import { trackSearchNoResults } from '../utils/analytics';
import { hasPlantScientificSearch } from '../utils/insectDataLoading';
import useAutoItemsPerPage from '../hooks/useAutoItemsPerPage';
import useDebounce from '../hooks/useDebounce';
import useInsectImageMap from '../hooks/useInsectImageMap';
import useInsectListParams from '../hooks/useInsectListParams';
import useCardColumn from '../hooks/useCardColumn';
import usePostponedValue from '../hooks/usePostponedValue';
import useResetPageOnCriteriaChange from '../hooks/useResetPageOnCriteriaChange';
import MothListItem from './MothListItem';
import { buildPlantSearchText } from '../utils/insectCardData';
import {
  filterInsectsByCriteria,
  getInsectFamilyOptions,
  getInsectGenusOptions,
  sortInsects,
} from '../utils/insectListQuery';
import Pagination from './Pagination';
import ListEmptyState from './ListEmptyState';
import ListFilterPanel from './ListFilterPanel';
import ListSkeletonGrid, { LIST_GRID_CLASS } from './ListSkeletonGrid';
import MobileFilterSheet from './MobileFilterSheet';
import logger from '../utils/logger';
import { normalizeNFKC } from '../utils/text';
import { getHistoricalInsectSearchTerms, getExactHistoricalInsectSearchOwner } from '../utils/historicalInsectSearchTerms.js';
import { filterBySearchQuery, parseSearchQuery, INSECT_PLANT_QUERY_ALIASES } from '../utils/searchQuery';
import SearchableSelect from './SearchableSelect';
import { ListDisplayControls, PresetFilterChips } from './ListToolbar';
import ManualAdSlot from './ManualAdSlot';
import { INSECT_SECTION_CONFIGS } from '../utils/siteTaxonomy';
import { buildListLabels } from '../utils/listLabels';
import { scrollToListTop } from '../utils/listScroll';
import { isEnglishLocale } from '../utils/locale';
import { getPageRange } from '../utils/pagination';
import { updatePrevNextLinks } from '../utils/paginationHeadLinks';

const EMPTY_INSECT_LIST = [];

const MothList = ({ moths: mothsProp, title = "蛾", initialSearchTerm = "", plantDetails = {}, plantProfilesStatus = 'ready', locale = 'ja', preview = null, dataComplete = true }) => {
  // 先読み（トップの最初の48件）があるときは、最初の描画を空の一覧で行って先読みのカードを先に出し、
  // 約1万種の絞り込み・並べ替え（スマホでは数秒かかる）はその後の描画に回す
  const moths = usePostponedValue(
    mothsProp,
    Array.isArray(preview?.records) && !isEnglishLocale(locale) ? EMPTY_INSECT_LIST : mothsProp,
  );
  const isEnglish = isEnglishLocale(locale);
  // 画像ファイル名の解決は useInsectImageMap に集約
  // （インデックス取得・全種の事前解決・再マウント間キャッシュ込み）
  const {
    insectImageMap: mothImageMap,
    isImageIndexReady,
    imageIndexResolved,
    isImageMapCurrent,
  } = useInsectImageMap(moths);
  // 全分類のデータが揃うまで（分類ごとに届く途中を含む）は、先読みの1ページ目を出し続ける。
  // 届いた分だけで一覧を組み直すと、カードが何度も入れ替わって画面がずれる。
  // 「揃った」の合図（dataComplete）は一覧の配列より先に届くことがあるため、件数が先読みの
  // 全件数（ビルド時に数えた値）に達し、描画を後回しにした値（usePostponedValue）も追いつき、
  // 写真の解決（写真あり優先の並びに使う）も済んでから切り替える。
  // 一度切り替えたら、その後の追加読み込みで先読みに戻さない
  const expectedInsectTotal = Number(preview?.total) || 0;
  const loadedInsectCount = moths?.length ?? 0;
  const fullInsectDataShown = dataComplete && moths === mothsProp && isImageMapCurrent &&
    loadedInsectCount > 0 && loadedInsectCount >= expectedInsectTotal;
  const [previewReleased, setPreviewReleased] = useState(false);
  useEffect(() => {
    if (fullInsectDataShown && !previewReleased) setPreviewReleased(true);
  }, [fullInsectDataShown, previewReleased]);
  // 保険: 件数が合わないまま先読みに留まらないよう、揃った合図から5秒で切り替える
  useEffect(() => {
    if (!dataComplete || previewReleased) return undefined;
    const timer = setTimeout(() => setPreviewReleased(true), 5000);
    return () => clearTimeout(timer);
  }, [dataComplete, previewReleased]);
  const insectDataPending = !(previewReleased || fullInsectDataShown);
  const ui = useMemo(
    () => ({
      ...buildListLabels(isEnglish),
      hasHostPlant: isEnglish ? 'Has host plant' : '食草あり',
      unregisteredOnly: isEnglish ? 'No host plant data' : '食草情報なし',
      genus: isEnglish ? 'Genus' : '属',
      emergence: isEnglish ? 'Adult season' : '出現期',
      season: isEnglish ? 'Season' : '季節',
      groupLabel: isEnglish ? 'Insect group:' : '昆虫グループ:',
      allGroups: isEnglish ? 'All' : 'すべて',
      group: isEnglish ? 'Group' : 'グループ',
      spring: isEnglish ? 'Spring' : '春',
      summer: isEnglish ? 'Summer' : '夏',
      autumn: isEnglish ? 'Autumn' : '秋',
      winter: isEnglish ? 'Winter' : '冬',
      seasonGroup: isEnglish ? 'Season' : '季節',
      monthGroup: isEnglish ? 'Month' : '月',
      sortPlantCount: isEnglish ? 'Plant links' : '植物数順',
      sortSeason: isEnglish ? 'Adult season' : '出現期順',
      renderError: (name) =>
        isEnglish ? `Render error: ${name}` : `表示エラー: ${name}`,
      emptyTitle: isEnglish ? `No matching ${title.toLowerCase()} found` : `該当する${title}が見つかりません`,
      tryAnother: isEnglish ? 'Try another keyword.' : '別のキーワードで検索してみてください',
      examples: isEnglish
        ? 'Examples: scientific name, family, host plant, or Japanese name'
        : '例：「オオミズアオ」「ヤナギ」「ヤガ科」など',
      exampleSearches: isEnglish
        ? ['Quercus', 'Prunus', 'Noctuidae', 'Papilionidae']
        : ['オオミズアオ', 'ヤナギ', 'ヤガ科', 'アゲハチョウ科'],
      emptyHintSearchAndFilters: isEnglish
        ? 'The current search plus filters may be too restrictive.'
        : '検索語とフィルターの組み合わせが絞り込みすぎている可能性があります。',
      emptyHintSearch: isEnglish
        ? 'Try a shorter query or search again with a scientific name, family, host plant, or Japanese name.'
        : '検索語を短くするか、別の表記（和名/学名）で再検索してください。',
    }),
    [isEnglish, title],
  );
  // URLクエリ（i*系・q・classification）の読み書きはフックに集約
  const {
    currentPage,
    hostFilter,
    familyFilter,
    genusFilter,
    emergenceFilter,
    seasonFilter,
    photoFilter,
    groupFilter,
    viewMode,
    sortMode,
    requestedItemsPerPage,
    classificationFilter,
    searchQuery,
    setIPage,
    setIHostFilter,
    setIFamilyFilter,
    setIGenusFilter,
    setIEmergenceFilter,
    setISeasonFilter,
    setIPhotoFilter,
    setIGroupFilter,
    setIViewMode,
    setISortMode,
    setIItemsPerPage,
    clearClassification,
    clearFilters,
    setSearch,
    clearSearch,
    resetAll,
  } = useInsectListParams();
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const applyExampleSearch = useCallback((value) => {
    const nextValue = String(value || '').trim();
    if (!nextValue) return;
    setSearchTerm(nextValue);
    setSearch(nextValue);
  }, [setSearch]);

  const allowDebugLogs = (import.meta.env?.DEV || (typeof window !== 'undefined' && !!window.DEBUG_LOGS));

  // Debug log
  useEffect(() => {
    if (allowDebugLogs && moths && moths.length > 0) {
      const sample = moths[0];
      const genus = sample.genus || sample.classification?.genus;
      if (!genus && sample.scientificName) {
        console.log('DEBUG: Moth missing genus, will fallback to scientificName:', sample.name, sample.scientificName);
      }
    }
  }, [allowDebugLogs, moths]);

  const familyOptions = useMemo(() => getInsectFamilyOptions(moths, locale), [moths, locale]);
  const genusOptions = useMemo(() => getInsectGenusOptions(moths, locale), [moths, locale]);

  const emergenceOptions = useMemo(
    () =>
      isEnglish
        ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        : ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    [isEnglish],
  );

  const filterIdBase = useId();
  const familyFilterId = `${filterIdBase}-family`;
  const genusFilterId = `${filterIdBase}-genus`;
  const emergenceFilterId = `${filterIdBase}-emergence`;
  const filtersPanelId = `${filterIdBase}-filters`;

  const hasSearchQuery = searchQuery.length > 0;
  // 「フィルター解除」で外れる条件。昆虫のグループの切替は含まない
  const hasNonGroupFilter = hostFilter !== 'all' || !!familyFilter || !!genusFilter || !!emergenceFilter || !!seasonFilter || photoFilter === 'has' || !!classificationFilter;
  const hasFilterCriteria = hasNonGroupFilter || !!groupFilter;
  const hasAnyCriteria = hasFilterCriteria || hasSearchQuery;
  const seasonLabels = useMemo(() => ({
    spring: ui.spring,
    summer: ui.summer,
    autumn: ui.autumn,
    winter: ui.winter,
  }), [ui.autumn, ui.spring, ui.summer, ui.winter]);
  const groupLabelMap = useMemo(() => {
    const map = {};
    INSECT_SECTION_CONFIGS.forEach((section) => {
      map[section.type] = isEnglish ? section.labelEn : section.label;
    });
    return map;
  }, [isEnglish]);
  // 一覧に複数グループが混在している場合のみグループ切替チップを出す
  const availableGroups = useMemo(() => {
    // 先読み表示中（全データ未着）はビルド時に数えたグループ別件数で切替チップを出す
    const present = insectDataPending && preview?.groupCounts
      ? new Set(Object.keys(preview.groupCounts).filter((type) => preview.groupCounts[type] > 0))
      : new Set((moths || []).map((m) => m?.type || 'moth'));
    return INSECT_SECTION_CONFIGS.filter((section) => present.has(section.type));
  }, [insectDataPending, moths, preview]);
  const activeFilters = useMemo(() => {
    const filters = [];
    if (hasSearchQuery) filters.push({ type: isEnglish ? 'Search' : '検索', value: searchQuery, clear: clearSearch });
    if (groupFilter) filters.push({ type: ui.group, value: groupLabelMap[groupFilter] || groupFilter, clear: () => setIGroupFilter('') });
    if (hostFilter !== 'all') filters.push({ type: isEnglish ? 'Host plant' : '食草', value: hostFilter === 'has' ? ui.hasHostPlant : ui.unregisteredOnly, clear: () => setIHostFilter('all') });
    if (familyFilter) filters.push({ type: isEnglish ? 'Family' : '科', value: familyFilter, clear: () => setIFamilyFilter('') });
    if (genusFilter) filters.push({ type: isEnglish ? 'Genus' : '属', value: genusFilter, clear: () => setIGenusFilter('') });
    if (emergenceFilter) filters.push({ type: isEnglish ? 'Season' : '出現期', value: emergenceFilter, clear: () => setIEmergenceFilter('') });
    if (seasonFilter) filters.push({ type: ui.season, value: seasonLabels[seasonFilter] || seasonFilter, clear: () => setISeasonFilter('') });
    if (photoFilter === 'has') filters.push({ type: ui.photo, value: ui.withPhoto, clear: () => setIPhotoFilter('all') });
    if (classificationFilter) filters.push({ type: isEnglish ? 'Taxonomy' : '分類', value: classificationFilter, clear: clearClassification });
    return filters;
  }, [
    hasSearchQuery,
    searchQuery,
    hostFilter,
    familyFilter,
    genusFilter,
    emergenceFilter,
    seasonFilter,
    photoFilter,
    classificationFilter,
    groupFilter,
    groupLabelMap,
    clearSearch,
    clearClassification,
    setIGroupFilter,
    setIHostFilter,
    setIFamilyFilter,
    setIGenusFilter,
    setIEmergenceFilter,
    setISeasonFilter,
    setIPhotoFilter,
    isEnglish,
    ui.group,
    ui.hasHostPlant,
    ui.photo,
    ui.season,
    ui.unregisteredOnly,
    ui.withPhoto,
    seasonLabels,
  ]);
  // classification指定でマウントした場合も最初から適用する。
  // effect経由の後追い同期だけだと、デバウンス着弾(約300ms後)が
  // 「ユーザーの新規検索」と誤検知されてページリセットの原因になる
  const [searchTerm, setSearchTerm] = useState(
    () => classificationFilter || initialSearchTerm || '',
  );
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const waitingForPlantProfiles = !classificationFilter && hasPlantScientificSearch(debouncedSearchTerm) && plantProfilesStatus === 'loading';
  const plantProfilesUnavailable = !classificationFilter && hasPlantScientificSearch(debouncedSearchTerm) && plantProfilesStatus === 'error';
  // 既定の並び（写真あり優先）で検索中は、名前の一致度を最優先にする（分類リンク経由の絞り込みは対象外）
  const rawRelevanceTerm = !classificationFilter ? String(debouncedSearchTerm || '').trim() : '';
  const normalizedRelevanceTerm = normalizeNFKC(rawRelevanceTerm).trim();
  const relevanceSearchTerm = Object.hasOwn(INSECT_PLANT_QUERY_ALIASES, normalizedRelevanceTerm)
    ? INSECT_PLANT_QUERY_ALIASES[normalizedRelevanceTerm] : rawRelevanceTerm;
  const isRelevanceSort = sortMode === 'image' && relevanceSearchTerm.length > 0;
  const listTopRef = useRef(null);

  // Scroll restoration is handled by the explorer (hooks/useExplorerScrollRestore.js)

  // Sync search term with classification filter and clear when filter removed
  useEffect(() => {
    if (classificationFilter) {
      setSearchTerm(classificationFilter);
    } else {
      setSearchTerm(initialSearchTerm || '');
    }
  }, [classificationFilter, initialSearchTerm]);

  const itemsPerPage = useAutoItemsPerPage({ serverDefault: 48, setPage: setIPage, resetOnFirstMeasure: false });
  const effectiveItemsPerPage = requestedItemsPerPage || itemsPerPage;

  // 食草名での検索用インデックス。UI（プレースホルダ・検索例）は食草検索を
  // 案内しているのに実装が未対応で「サクラ/ヤナギ/Quercus」等が0件になる
  // 行き止まりを解消するため、各昆虫の食草・訪花植物名を小文字連結して事前計算する。
  // データロード時に1度だけ構築し、毎打鍵の再計算を避ける（キーは安定した moth.id）。
  const hostSearchIndex = useMemo(() => {
    const map = new Map();
    (moths || []).forEach((moth) => {
      if (!moth || moth.id == null) return;
      const joined = buildPlantSearchText(moth, plantDetails);
      if (joined) map.set(moth.id, joined);
    });
    return map;
  }, [moths, plantDetails]);

  const parsedSearch = useMemo(() => parseSearchQuery(debouncedSearchTerm, INSECT_PLANT_QUERY_ALIASES), [debouncedSearchTerm]);
  const [cardGridRef, cardColumn] = useCardColumn();

  // 食草・科・属・出現期・分類名の条件で絞った結果。検索語・写真・グループはこの後で順に絞る
  const nonSearchFilteredMoths = useMemo(
    () => filterInsectsByCriteria(moths, {
      hostFilter,
      familyFilter,
      genusFilter,
      emergenceFilter,
      seasonFilter,
      // 分類名のリンクで来た直後、検索語へ反映されるまでの間は分類名そのもので絞る
      classificationTerm: parsedSearch ? '' : classificationFilter,
    }),
    [moths, parsedSearch, classificationFilter, hostFilter, familyFilter, genusFilter, emergenceFilter, seasonFilter],
  );

  // 検索語での絞り込み。和名・別名・学名・分類名に加えて食草・訪花植物名も対象にする
  // （UIの案内どおり「サクラ/ヤナギ/Quercus」等でその植物を食べる昆虫がヒットするようにする）。
  // 空白で区切った語はすべて含むもの（例:「コナラ クヌギ」→ 両方を食べる昆虫）、無ければどれかを含むもの
  const criteriaFilteredMoths = useMemo(() => filterBySearchQuery(
    getExactHistoricalInsectSearchOwner(parsedSearch?.text)
      ? nonSearchFilteredMoths.filter(moth=>moth.id===getExactHistoricalInsectSearchOwner(parsedSearch.text))
      : nonSearchFilteredMoths,
    parsedSearch,
    (moth) => [
      moth.name,
      moth.alternativeNames,
      moth.scientificName,
      ...getHistoricalInsectSearchTerms(moth.id).japanese,
      ...getHistoricalInsectSearchTerms(moth.id).scientific,
      moth.classification?.familyJapanese,
      moth.classification?.subfamilyJapanese,
      moth.classification?.tribeJapanese,
      moth.classification?.genus,
      moth.classification?.family,
      moth.classification?.subfamily,
      moth.classification?.tribe,
    ].map((value) => String(value || '').toLowerCase()).concat(hostSearchIndex.get(moth.id) || ''),
  ), [nonSearchFilteredMoths, parsedSearch, hostSearchIndex]);

  // グループ以外の全条件で絞った結果。グループ切替チップの件数はここから数える。
  // 写真の索引が届くまでは「写真あり」で絞らない
  const photoFilteredMoths = useMemo(
    () => (photoFilter === 'has' && isImageIndexReady
      ? criteriaFilteredMoths.filter((moth) => mothImageMap.has(moth.id))
      : criteriaFilteredMoths),
    [criteriaFilteredMoths, photoFilter, isImageIndexReady, mothImageMap],
  );
  const filteredMoths = useMemo(
    () => (groupFilter
      ? photoFilteredMoths.filter((moth) => (moth.type || 'moth') === groupFilter)
      : photoFilteredMoths),
    [photoFilteredMoths, groupFilter],
  );

  // 先読み（トップの最初の48件）: 全分類のデータと画像索引が揃うまでの間だけ、
  // ビルド時に同じ並び（写真あり優先→五十音順）で作った1ページ目をそのまま出す。
  // 検索・絞り込み・2ページ目以降は全データが要るので、その間はスケルトンにする
  const previewRecords = !isEnglish && Array.isArray(preview?.records) ? preview.records : null;
  // 写真の索引が届いた後も、全種の写真の割り当て（useInsectImageMap）は1タスク遅れて終わる。
  // その前にカードを出すと「写真なし」の形で並んだ後に写真つきへ切り替わり、画面が大きくずれていた
  // （英語トップ・検索結果のURLを直接開いたとき）。最初の割り当てが済むまでは骨組みを出す
  const [imageMapSettled, setImageMapSettled] = useState(isImageMapCurrent);
  useEffect(() => {
    if (isImageMapCurrent && !imageMapSettled) setImageMapSettled(true);
  }, [isImageMapCurrent, imageMapSettled]);
  const isImageIndexPending = (!isImageIndexReady && !imageIndexResolved)
    || (isImageIndexReady && !imageMapSettled && (moths?.length ?? 0) > 0);
  const isPreviewMode = Boolean(previewRecords) && (insectDataPending || isImageIndexPending);
  const hasPreviewData = Boolean(previewRecords) && insectDataPending;

  // グループ切替チップの件数
  const groupCounts = useMemo(() => {
    if (hasPreviewData && preview?.groupCounts) return preview.groupCounts;
    const counts = {};
    photoFilteredMoths.forEach((moth) => {
      const type = moth.type || 'moth';
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  }, [photoFilteredMoths, hasPreviewData, preview]);

  // 写真の索引は一覧を開いた後に届くことがあるが、届いてもURLは書き換えない（植物一覧と同じ）。
  // 並びが決まるまでは骨組みか先読みを出しているので、1ページ目へ戻す必要は無い。
  // 戻すと、2ページ目以降のURLを直接開いた人が1ページ目へ移され、
  // 一覧が出てすぐ種を押した人は、種のページから一覧へ引き戻される

  // Sort moths prioritizing those with images; render deferred until index is ready
  const sortedMoths = useMemo(
    () => sortInsects(filteredMoths, {
      locale,
      sortMode,
      relevanceTerm: isRelevanceSort ? relevanceSearchTerm : '',
      isSearching: Boolean(debouncedSearchTerm?.trim() || classificationFilter),
      imageMap: mothImageMap,
    }),
    [
      filteredMoths,
      debouncedSearchTerm,
      classificationFilter,
      sortMode,
      isRelevanceSort,
      relevanceSearchTerm,
      mothImageMap,
      locale,
    ],
  );

  // 絞り込みなしで検索して0件だった語を1回だけ記録する（データ読み込み完了後のみ）
  const reportedNoResultRef = useRef('');
  useEffect(() => {
    const term = String(debouncedSearchTerm || '').trim();
    if (waitingForPlantProfiles || plantProfilesUnavailable || !term || hasFilterCriteria || !(moths?.length > 0) || (sortedMoths?.length ?? 0) > 0) return;
    if (reportedNoResultRef.current === term) return;
    reportedNoResultRef.current = term;
    trackSearchNoResults({ query: term, scope: 'insects' });
  }, [debouncedSearchTerm, hasFilterCriteria, moths?.length, sortedMoths?.length, waitingForPlantProfiles, plantProfilesUnavailable]);

  const listTotal = hasPreviewData ? Number(preview?.total) || 0 : (sortedMoths?.length || 0);
  const { totalPages, effectivePage } = getPageRange({ total: listTotal, itemsPerPage: effectiveItemsPerPage, currentPage });
  const showPreviewCards = isPreviewMode && !hasAnyCriteria && effectivePage === 1 &&
    effectiveItemsPerPage <= previewRecords.length;
  // 先読み中に2ページ目以降へ進んだ人には、全種が揃うまで骨組みを出す。届いた分だけで並べると、
  // 別の種が出てから入れ替わったり、後ろのページで「見つかりません」と出たりする
  const waitingForAllInsects = hasPreviewData && !hasAnyCriteria && !showPreviewCards;
  const currentMoths = useMemo(() => {
    if (showPreviewCards) return previewRecords.slice(0, effectiveItemsPerPage);
    try {
      if (!sortedMoths || sortedMoths.length === 0) {
        return [];
      }

      const startIndex = (effectivePage - 1) * effectiveItemsPerPage;
      const endIndex = startIndex + effectiveItemsPerPage;
      return sortedMoths.slice(startIndex, endIndex);
    } catch (error) {
      logger.error('Error calculating currentMoths:', error);
      return [];
    }
  }, [sortedMoths, effectivePage, effectiveItemsPerPage, showPreviewCards, previewRecords]);

  const handlePageChange = (page) => {
    const nextPage = parseInt(page, 10);
    if (!Number.isFinite(nextPage)) return;
    const clampedPage = Math.min(Math.max(nextPage, 1), Math.max(totalPages, 1));
    if (clampedPage === effectivePage) return;
    setIPage(clampedPage, { push: true });
    scrollToListTop(listTopRef);
  };

  // Add rel=prev/next for crawlers (hint)
  useEffect(() => {
    try {
      updatePrevNextLinks({ pageParam: 'ipage', activePage: effectivePage, totalPages });
    } catch (error) {
      logger.debug('Failed to update rel prev/next links for moth list:', error);
    }
  }, [effectivePage, totalPages]);

  useResetPageOnCriteriaChange({
    criteria: {
      debouncedSearchTerm,
      hostFilter,
      familyFilter,
      genusFilter,
      emergenceFilter,
      seasonFilter,
      photoFilter,
      sortMode,
    },
    currentPage,
    setPage: setIPage,
    listTopRef,
  });

  const renderFilters = () => {
    // グループ切替は件数付き。件数は「グループ以外の現在の条件」での該当数なので、
    // 検索中は「蝶 25」のように押した後の件数がそのまま分かる
    const groupChips = availableGroups.length > 1
      ? [
          {
            key: 'all',
            label: ui.allGroups,
            count: availableGroups.reduce((total, section) => total + (groupCounts[section.type] || 0), 0),
            active: !groupFilter,
            onClick: () => setIGroupFilter(''),
          },
          ...availableGroups.map((section) => ({
            key: section.type,
            label: groupLabelMap[section.type] || section.label,
            count: groupCounts[section.type] || 0,
            active: groupFilter === section.type,
            onClick: () => setIGroupFilter(groupFilter === section.type ? '' : section.type),
          })),
        ]
      : [];
    const presetChips = [
      { key: 'host', label: ui.hasHostPlant, active: hostFilter === 'has', onClick: () => setIHostFilter(hostFilter === 'has' ? 'all' : 'has') },
      { key: 'photo', label: ui.withPhoto, active: photoFilter === 'has', onClick: () => setIPhotoFilter(photoFilter === 'has' ? 'all' : 'has') },
      { key: 'unknown', label: ui.unregisteredOnly, active: hostFilter === 'none', onClick: () => setIHostFilter(hostFilter === 'none' ? 'all' : 'none') },
    ];
    const sortOptions = [
      { value: 'image', label: isRelevanceSort ? ui.sortRelevance : ui.sortImage },
      { value: 'name', label: ui.sortName },
      { value: 'family', label: ui.sortFamily },
      { value: 'plantCount', label: ui.sortPlantCount },
      { value: 'season', label: ui.sortSeason },
    ];
    const resultCountValue = hasPreviewData ? listTotal : (sortedMoths?.length ?? filteredMoths?.length ?? 0);
    const resultsLabel = waitingForPlantProfiles ? (isEnglish ? 'Loading plant names…' : '植物名を照合中…') : ui.resultCount(resultCountValue);
    const renderFullControls = ({ showResultsLabel = true, mobileInline = false } = {}) => {
      const idSuffix = mobileInline ? '-mobile' : '';
      const panelId = `${filtersPanelId}${idSuffix}`;
      const familyId = `${familyFilterId}${idSuffix}`;
      const genusId = `${genusFilterId}${idSuffix}`;
      const emergenceId = `${emergenceFilterId}${idSuffix}`;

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
          onResetAll={mobileInline || currentMoths.length > 0 ? resetAll : undefined}
          resetAllLabel={ui.resetAll}
          getClearFilterLabel={ui.clearFilterLabel}
          controlsClassName={`${mobileInline ? 'mt-2' : 'mt-4'} grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`}
          resultsLabel={showResultsLabel ? resultsLabel : ''}
          displayControls={
            <ListDisplayControls
              viewMode={viewMode}
              onViewModeChange={setIViewMode}
              sortMode={sortMode}
              onSortModeChange={setISortMode}
              sortOptions={sortOptions}
              itemsPerPageValue={requestedItemsPerPage || 'auto'}
              autoItemsPerPage={itemsPerPage}
              onItemsPerPageChange={setIItemsPerPage}
              labels={ui}
            />
          }
          // クイック絞り込み（食草あり/写真あり/食草情報なし）は結果を押し下げないよう絞り込みの中へ
          beforeControls={<PresetFilterChips label={ui.presetLabel} chips={presetChips} />}
        >
          <SearchableSelect
            id={familyId}
            label={ui.family}
            value={familyFilter}
            options={familyOptions}
            onChange={setIFamilyFilter}
            placeholder={ui.any}
            locale={locale}
          />

          <SearchableSelect
            id={genusId}
            label={ui.genus}
            value={genusFilter}
            options={genusOptions}
            onChange={setIGenusFilter}
            placeholder={ui.any}
            locale={locale}
          />

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1" htmlFor={emergenceId}>{ui.emergence}</label>
            <div className="relative">
              {/* 季節（春夏秋冬）と月は同じ「出現期」の選択肢にまとめる（以前は季節のチップと月の選択欄が別々にあった） */}
              <select
                id={emergenceId}
                value={seasonFilter ? `season:${seasonFilter}` : emergenceFilter}
                onChange={(e) => {
                  // 季節と月は片方を選ぶともう片方が外れる（useInsectListParams）
                  const { value } = e.target;
                  if (value.startsWith('season:')) setISeasonFilter(value.slice('season:'.length));
                  else setIEmergenceFilter(value);
                }}
                className="w-full appearance-none bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-lg px-3 py-2 pr-8 focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-sm"
              >
                <option value="">{ui.any}</option>
                <optgroup label={ui.seasonGroup}>
                  {['spring', 'summer', 'autumn', 'winter'].map((season) => (
                    <option key={season} value={`season:${season}`}>{ui[season]}</option>
                  ))}
                </optgroup>
                <optgroup label={ui.monthGroup}>
                  {emergenceOptions.map((em) => (
                    <option key={em} value={em}>{em}</option>
                  ))}
                </optgroup>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </ListFilterPanel>
      );
    };
    return (
      <>
        {/* グループ切替は主要導線なので常時表示。スマホでは横スクロールの1行にして結果を押し下げない */}
        {groupChips.length > 0 && (
          <div className="mb-2 sm:mb-3">
            <PresetFilterChips label={ui.groupLabel} chips={groupChips} scrollable locale={locale} />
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
          {/* データ未着(moths=[])かつ条件なしのときも、空状態ではなくスケルトンを出す。
              画像インデックスは即時解決するため、これが無いと初回ロード中に一瞬
              「該当する昆虫が見つかりません」「昆虫(0)」が出てしまう（植物一覧と対称化）。 */}
          {plantProfilesUnavailable && (
            <p role="status" className="mb-3 text-sm text-slate-600 dark:text-slate-300">{isEnglish ? 'Plant names could not be loaded; these results may omit matching plant records.' : '植物学名を取得できなかったため、一部の植物に一致する昆虫が検索結果に含まれていない可能性があります。'}</p>
          )}
          {!showPreviewCards && (waitingForPlantProfiles || waitingForAllInsects || isImageIndexPending || ((moths?.length ?? 0) === 0 && (!hasAnyCriteria || previewRecords))) ? (
            <ListSkeletonGrid />
          ) : currentMoths.length > 0 ? (
            <div ref={cardGridRef} className={viewMode === 'compact' ? 'grid grid-cols-1 gap-3' : LIST_GRID_CLASS}>
              {currentMoths.map((moth, index) => {
                try {
                  return (
                    <React.Fragment key={moth?.id || `moth-${index}`}>
                      {!hasAnyCriteria && effectivePage === 1 && index === 8 && viewMode !== 'compact' && (
                        <ManualAdSlot
                          placement="inFeed"
                          locale={locale}
                          className="animate-fadeIn h-full col-span-2 md:col-span-1"
                          minHeight="min-h-[220px]"
                        />
                      )}
                      {/* 行内でカード高さを揃える（短いカードの下に空白ができないように） */}
                      <div className="animate-fadeIn h-full" style={{ animationDelay: `${Math.min(index, 12) * 0.03}s` }}>
                        <MothListItem
                          moth={moth} 
                          isPriority={index < 12} 
                          imageFilename={showPreviewCards ? (moth.imageFilename || undefined) : mothImageMap.get(moth.id)}
                          plantDetails={plantDetails}
                          locale={locale}
                          viewMode={viewMode}
                          searchQuery={parsedSearch}
                          column={cardColumn}
                        />
                      </div>
                    </React.Fragment>
                  );
                } catch (error) {
                  logger.error('Error rendering moth item:', error, moth);
                  return (
                    <div key={`error-${index}`} className="p-4 bg-red-50 dark:bg-red-900/20 rounded-xl border-2 border-red-200 dark:border-red-600">
                      <div className="text-red-600 dark:text-red-400 text-sm">
                        {ui.renderError(moth?.name || (isEnglish ? `Insect #${index}` : `昆虫 #${index}`))}
                      </div>
                    </div>
                  );
                }
              })}
            </div>
          ) : (
            <ListEmptyState
              labels={ui}
              activeFilters={activeFilters}
              hasSearch={hasSearchQuery}
              hasFilters={hasNonGroupFilter}
              hasGroup={Boolean(groupFilter)}
              haloClassName="from-blue-100 to-emerald-100 dark:from-blue-900/30 dark:to-emerald-900/30"
              onExampleSearch={applyExampleSearch}
              onResetAll={resetAll}
              onClearSearch={clearSearch}
              onClearFilters={clearFilters}
            />
          )}
        </div>
        
        {!waitingForPlantProfiles && totalPages > 1 && (
          <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 overflow-x-hidden">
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

export default MothList;
