import { useCallback, useMemo } from 'react';
import { PLANT_FILTER_QUERY_KEYS } from '../utils/explorerQueryParams';
import { PER_PAGE_OPTIONS } from '../utils/pagination';
import useSearchParamsUpdater from './useSearchParamsUpdater';

// 植物一覧のURLクエリ（p*系パラメータと q）の読み取り・更新を集約するフック。
// 検索語 q は更新だけで、読むのは親（explorer）が行い、initialSearchTerm で一覧へ渡す。
// 履歴に積むかどうかの方針は昆虫一覧（useInsectListParams）と同じ。
// 条件や並べ替えを増やすときに直す場所も昆虫一覧と同じ（utils/plantListQuery、
// components/HostPlantList の activeFilters・hasFilterCriteria・criteria・sortOptions）。
export default function usePlantListParams() {
  const [searchParams, updateSearchParams] = useSearchParamsUpdater();

  const currentPage = useMemo(() => {
    const raw = searchParams.get('ppage');
    const n = parseInt(raw || '', 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }, [searchParams]);

  const familyFilter = useMemo(() => searchParams.get('pfamily') || '', [searchParams]);
  const orderFilter = useMemo(() => searchParams.get('porder') || '', [searchParams]);
  const visitFilter = useMemo(() => searchParams.get('pvisit') || 'all', [searchParams]);
  const hostOnlyFilter = useMemo(() => searchParams.get('phost') === 'has', [searchParams]);
  // 既定では昆虫（食草・訪花）の記録がある植物だけを並べ、トップのタブの件数と一致させる。
  // pall=1 のときは図鑑の説明だけの植物も含める（検索中は常に含め、名前で探せるようにする）
  const showAllPlants = useMemo(() => searchParams.get('pall') === '1', [searchParams]);
  const photoFilter = useMemo(() => (searchParams.get('pphoto') === 'has' ? 'has' : 'all'), [searchParams]);
  const viewMode = useMemo(() => (searchParams.get('pview') === 'compact' ? 'compact' : 'cards'), [searchParams]);
  const sortMode = useMemo(() => {
    const v = searchParams.get('psort') || 'image';
    return ['image', 'name', 'family', 'related'].includes(v) ? v : 'image';
  }, [searchParams]);
  const requestedItemsPerPage = useMemo(() => {
    const n = parseInt(searchParams.get('pper') || '', 10);
    return PER_PAGE_OPTIONS.includes(n) ? n : null;
  }, [searchParams]);

  // フィルタ変更に伴う自動リセット setPPage(1) は replace、
  // ユーザーのページ送りは push（handlePageChange 側で { push: true } を渡す）。
  const setPPage = useCallback((page, opts) => {
    updateSearchParams((p) => {
      const n = parseInt(page, 10);
      if (Number.isFinite(n) && n > 1) p.set('ppage', String(n));
      else p.delete('ppage');
    }, opts);
  }, [updateSearchParams]);

  // 内容フィルタの変更はユーザーの明示的操作なので push（戻るで解除前に戻せる）
  const setPFamilyFilter = useCallback((value) => {
    updateSearchParams((p) => {
      const v = (value || '').trim();
      if (v) p.set('pfamily', v);
      else p.delete('pfamily');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPOrderFilter = useCallback((value) => {
    updateSearchParams((p) => {
      const v = (value || '').trim();
      if (v) p.set('porder', v);
      else p.delete('porder');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPVisitFilter = useCallback((value) => {
    updateSearchParams((p) => {
      const v = (value || '').trim();
      if (v && v !== 'all') p.set('pvisit', v);
      else p.delete('pvisit');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPHostOnlyFilter = useCallback((value) => {
    updateSearchParams((p) => {
      if (value === 'has') p.set('phost', 'has');
      else p.delete('phost');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPShowAllPlants = useCallback((value) => {
    updateSearchParams((p) => {
      if (value) p.set('pall', '1');
      else p.delete('pall');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPPhotoFilter = useCallback((value) => {
    updateSearchParams((p) => {
      if (value === 'has') p.set('pphoto', 'has');
      else p.delete('pphoto');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPViewMode = useCallback((value) => {
    updateSearchParams((p) => {
      if (value === 'compact') p.set('pview', 'compact');
      else p.delete('pview');
    });
  }, [updateSearchParams]);

  const setPSortMode = useCallback((value) => {
    updateSearchParams((p) => {
      if (value && value !== 'image') p.set('psort', value);
      else p.delete('psort');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const setPItemsPerPage = useCallback((value) => {
    updateSearchParams((p) => {
      const n = parseInt(value, 10);
      if (PER_PAGE_OPTIONS.includes(n)) p.set('pper', String(n));
      else p.delete('pper');
      p.delete('ppage');
      // ppageを消す＝表示内容が変わる明示的操作なのでpush（戻るで復帰可能に）
    }, { push: true });
  }, [updateSearchParams]);

  const clearFilters = useCallback(() => {
    updateSearchParams((p) => {
      [...PLANT_FILTER_QUERY_KEYS, 'pall', 'ppage'].forEach((key) => p.delete(key));
    }, { push: true });
  }, [updateSearchParams]);

  // 空状態の検索例から検索する（検索の確定なので push）
  const setSearch = useCallback((value) => {
    updateSearchParams((p) => {
      p.set('q', value);
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  // 「検索をクリア」「すべてリセット」はユーザーの明示的操作なので
  // clearFiltersと同様にpushし、戻るで直前の絞り込み状態へ復帰できるようにする
  const clearSearch = useCallback(() => {
    updateSearchParams((p) => {
      p.delete('q');
      p.delete('ppage');
    }, { push: true });
  }, [updateSearchParams]);

  const resetAll = useCallback(() => {
    updateSearchParams((p) => {
      [...PLANT_FILTER_QUERY_KEYS, 'pall', 'q', 'ppage'].forEach((key) => p.delete(key));
    }, { push: true });
  }, [updateSearchParams]);

  return {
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
  };
}
