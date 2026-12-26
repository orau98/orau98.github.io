import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { Navigate, Routes, Route, matchPath, useLocation, useNavigationType } from 'react-router-dom';
import lazyWithRetry from './utils/lazyWithRetry';
import ChunkErrorBoundary from './components/ChunkErrorBoundary';
const InsectsHostPlantExplorer = lazyWithRetry(() => import('./InsectsHostPlantExplorer'));
const MothDetail = lazyWithRetry(() => import('./MothDetail'));
const HostPlantDetail = lazyWithRetry(() => import('./HostPlantDetail'));
const QuizPage = lazyWithRetry(() => import('./QuizPage'));
import SkeletonLoader from './components/SkeletonLoader';
import RouteLoadingFallback from './components/RouteLoadingFallback';
import PrerenderedSnapshot from './components/PrerenderedSnapshot';
import Footer from './components/Footer';
import Header from './components/Header';
import FloatingActionButton from './components/FloatingActionButton';
import LoadingBar from './components/LoadingBar';
import NotFoundPage from './components/NotFoundPage';
import ManualAdSlot from './components/ManualAdSlot';
import useCatalogDataset from './hooks/useCatalogDataset';
import useInsectImageIndexWarmup from './hooks/useInsectImageIndexWarmup';
import useRouteRobots from './hooks/useRouteRobots';
import useRouteScroll from './hooks/useRouteScroll';
import useScrollingBodyClass from './hooks/useScrollingBodyClass';
import useStaticDocumentNavigation from './hooks/useStaticDocumentNavigation';
import useThemePreference from './hooks/useThemePreference';
import { prefetchPlantProfile } from './services/dataLiteAssets';
import { trackError } from './utils/analytics';
import { decodeRouteParam } from './utils/urlEncoding';
import { getLocaleFromPath, isEnglishLocale, stripLocalePrefix } from './utils/locale';
import {
  getPrerenderedSnapshotFor,
  releasePrerenderedSnapshot,
  subscribePrerenderedSnapshot,
} from './utils/prerenderedSnapshot';
import { buildCurrentHashHref, scrollElementWithOffset } from './utils/sectionNavigation';
import {
  buildPlantPath,
  EXPLORER_ROUTE_CONFIGS,
  getFormerPlantTarget,
  INSECT_DETAIL_ROUTE_PATTERNS,
  isExplorerRoutePath,
} from './utils/siteTaxonomy';
import { getInsectDetailCollectionKey } from './utils/insectDataLoading';

// トップ・一覧ページでは、起動直後（データを待つ間）に一覧画面の JS を読み始める。
// 画面を描く時まで待つと、遅い回線では全分類のデータと帯域を取り合ってトップの表示が遅れる。
// HTML の modulepreload にすると最初の描画と CPU・帯域を取り合うため、アプリの起動時に始める。
const prefetchExplorerRoute = () => {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (!isExplorerRoutePath(pathname)) return;
  import('./InsectsHostPlantExplorer').catch(() => {});
  const tab = new URLSearchParams(search).get('tab')
    || (/\/plant\/?$/.test(pathname) ? 'plants' : 'insects');
  if (tab === 'plants') import('./components/HostPlantList').catch(() => {});
  else import('./components/MothList').catch(() => {});
};
prefetchExplorerRoute();

// 個別ページ（昆虫・植物）を直接開いたときも、起動直後に画面の JS を読み始める。
// 以前はデータ（植物データ約300KBなど）が届いてから読み始めていたため、遅い回線では
// その分だけ本文の表示が遅れていた。データの到着待ちの間は静的HTMLの本文を出している。
const prefetchDetailRoute = () => {
  if (typeof window === 'undefined') return;
  const { pathname } = window.location;
  if (getInsectDetailCollectionKey(pathname)) {
    import('./MothDetail').catch(() => {});
  } else if (/^\/plant\/[^/]+/.test(stripLocalePrefix(pathname))) {
    import('./HostPlantDetail').catch(() => {});
  }
};
prefetchDetailRoute();

function App({ onProfileHydrated } = {}) {
  const [hydratingProfile, setHydratingProfile] = useState(Boolean(onProfileHydrated));
  useEffect(() => {
    if (onProfileHydrated) {
      onProfileHydrated();
      setHydratingProfile(false);
    }
  }, [onProfileHydrated]);

  const location = useLocation();
  const navigationType = useNavigationType();
  const locale = getLocaleFromPath(location.pathname);
  const isEnglish = isEnglishLocale(locale);
  const skipToMainHref = buildCurrentHashHref(location, 'main-content');

  const handleSkipToMainContent = (event) => {
    if (typeof document === 'undefined') return;
    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;
    event.preventDefault();
    try {
      mainContent.focus({ preventScroll: true });
    } catch {}
    scrollElementWithOffset(mainContent, {
      behavior: 'auto',
      extraOffset: 0,
      updateHashId: 'main-content',
    });
  };

  useScrollingBodyClass();
  useRouteRobots(location);
  useRouteScroll(location, navigationType);
  const shouldForceDocumentNavigation = useStaticDocumentNavigation(location);
  const { theme, setTheme } = useThemePreference();
  useInsectImageIndexWarmup();
  const {
    dataset,
    summaryCounts,
    homePreview,
    loading,
    loadProgress,
    visibleLoadError,
    routeDataReady,
    keepPlantSearch,
    insectPartitionsReady,
    plantPartitionsReady,
    plantProfilesStatus,
    triggerInsectsDataLoad,
    triggerPlantsDataLoad,
    retryDataLoad,
  } = useCatalogDataset(location);
  const {
    moths, butterflies, beetles, longhornbeetles, barkbeetles, leafbeetles, aphids, hostPlants, plantDetails,
  } = dataset;

  // 先読みを出したトップは、全データ到着前に検索語の入力等でURLが変わっても一覧を外さない
  // （外すと入力中の検索窓ごと消える）。一覧側が条件つきの間はスケルトンを出す
  const showHomePreview = Boolean(homePreview) && !routeDataReady && !isEnglish &&
    isExplorerRoutePath(location.pathname);

  // 植物ページ: 画面用の植物データが届いたら、全データを待たずに解説本文の取得を始める
  // （ページを描く時点で揃っていれば、解説が後から差し込まれて表示がずれない）
  const plantRoute = matchPath('/plant/:plantName', stripLocalePrefix(location.pathname));
  const requestedPlantName = decodeRouteParam(plantRoute?.params?.plantName).trim();
  const correctedPlantName = getFormerPlantTarget(requestedPlantName, locale);
  const plantProfileName = correctedPlantName || requestedPlantName;
  useEffect(() => {
    if (plantProfileName) prefetchPlantProfile(plantProfileName, plantDetails?.[plantProfileName]?.profile);
  }, [plantProfileName, plantDetails]);

  // 「データの読み込みに失敗しました」が表示され続けたら、件数をアクセス解析へ送る。
  // 分割ファイルの失敗は一括ファイルへの切り替えで数秒以内に復旧することがあるため、
  // 4秒たっても消えないものだけを数える（復旧した一時的な失敗は数えない）
  useEffect(() => {
    if (!visibleLoadError || typeof window === 'undefined') return undefined;
    const timerId = window.setTimeout(() => {
      trackError({ kind: 'data_load', error: visibleLoadError, fatal: true });
    }, 4000);
    return () => window.clearTimeout(timerId);
  }, [visibleLoadError]);

  // fallbackはルートのレイアウトに合わせて出し分ける
  // （詳細ページに一覧用スケルトンを出すと、実レイアウトとの差でシフトが大きい）
  const renderWithChunkBoundary = (element, fallback = <SkeletonLoader />) => (
    <ChunkErrorBoundary>
      <React.Suspense fallback={fallback}>
        {element}
      </React.Suspense>
    </ChunkErrorBoundary>
  );

  const explorerBaseProps = {
    ...dataset,
    theme,
    setTheme,
    summaryCounts,
    locale,
    onNeedInsectsData: triggerInsectsDataLoad,
    onNeedPlantsData: triggerPlantsDataLoad,
    plantPartitionsReady,
    plantProfilesStatus,
    insectPreview: homePreview,
    // 全分類のデータが揃ったか（揃うまでトップは先読みの48件のまま出し、届いた分ごとに組み直さない）
    insectDataComplete: routeDataReady,
  };

  const detailBaseProps = {
    ...dataset,
    theme,
    locale,
    // /plant系ランディングでは昆虫パーティションが遅延読み込みのため、
    // 「まだ届いていない」と「本当に関連昆虫が0」を詳細ページ側で区別できるようにする
    insectPartitionsReady,
    relatedDataError: visibleLoadError,
  };

  const routeConfigs = [
    ...EXPLORER_ROUTE_CONFIGS.map(({ path, initialTab }) => ({
      path,
      element: (
        <InsectsHostPlantExplorer
          {...explorerBaseProps}
          initialTab={initialTab}
        />
      ),
    })),
    {
      path: '/quiz',
      element: <QuizPage {...detailBaseProps} />,
    },
    {
      path: '/en/quiz',
      element: <QuizPage {...detailBaseProps} />,
    },
    ...INSECT_DETAIL_ROUTE_PATTERNS.map((path) => ({
      path,
      element: <MothDetail {...detailBaseProps} />,
      fallback: <RouteLoadingFallback />,
    })),
    {
      path: '/plant/:plantName',
      element: <HostPlantDetail {...detailBaseProps} />,
      fallback: <RouteLoadingFallback />,
    },
    {
      path: '/en/plant/:plantName',
      element: <HostPlantDetail {...detailBaseProps} />,
      fallback: <RouteLoadingFallback />,
    },
    {
      path: '*',
      element: <NotFoundPage locale={locale} />,
    },
  ];

  // どの画面にも当たらないURL（404）はデータを使わないので、読み込みを待たずにすぐ案内を出す
  // （以前は一覧用の骨組みを出してから404に切り替わり、画面が大きくずれていた）
  const isCatchAllRoute = !routeConfigs.some(
    ({ path }) => path !== '*' && matchPath({ path, end: true }, location.pathname),
  );
  const showRouteLoading = !isCatchAllRoute &&
    (loading || (!routeDataReady && !((showHomePreview || keepPlantSearch) && !visibleLoadError)));
  const isDetailRoute = routeConfigs.some(
    ({ path, fallback }) => fallback && matchPath({ path, end: true }, location.pathname),
  );
  const readOpeningProfile = () => getPrerenderedSnapshotFor(location.pathname);
  const openingProfile = useSyncExternalStore(subscribePrerenderedSnapshot, readOpeningProfile, readOpeningProfile);
  const keepOpeningHeader = openingProfile && (hydratingProfile || showRouteLoading);
  // 最初に開いたページの静的HTMLの本文の写しは、別のページへ移ったら片付ける
  // （そのページの画面を描いたときは hooks/useReleasePrerenderedSnapshot が片付ける）
  useEffect(() => {
    if (!getPrerenderedSnapshotFor(location.pathname)) releasePrerenderedSnapshot();
  }, [location.pathname]);

  if (correctedPlantName) {
    return <Navigate replace state={location.state} to={{
      pathname: buildPlantPath(correctedPlantName, locale),
      search: location.search,
      hash: location.hash,
    }} />;
  }

  if (shouldForceDocumentNavigation) {
    return (
      <div className={theme === 'dark' ? 'dark' : ''}>
        <LoadingBar isLoading={true} locale={locale} />
        <main
          id="main-content"
          role="main"
          className="min-h-[40vh] px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 bg-white/85 px-6 py-8 text-center shadow-lg backdrop-blur dark:border-slate-700/70 dark:bg-slate-900/80">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isEnglish
                ? 'Opening the requested page...'
                : 'ページを開いています...'}
            </p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {isEnglish
                ? 'Switching from the app view to the standalone page.'
                : 'アプリ画面から個別ページへ切り替えています。'}
            </p>
          </div>
        </main>
      </div>
    );
  }
  
  return (
    <div className={!hydratingProfile && theme === 'dark' ? 'dark' : ''}>
      {/* グローバルローディングバー */}
      {!hydratingProfile && (
        <>
          <LoadingBar isLoading={loading || (!routeDataReady && !visibleLoadError)} progress={routeDataReady ? 100 : Math.min(loadProgress, 90)} locale={locale} />
          <a
            href={skipToMainHref}
            onClick={handleSkipToMainContent}
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-white focus:text-slate-900 focus:shadow-lg"
          >
            {isEnglish ? 'Skip to main content' : '本文へスキップ'}
          </a>
        </>
      )}
      {keepOpeningHeader ? (
        <div data-profile-header="" dangerouslySetInnerHTML={openingProfile.header} />
      ) : (
        <Header
          locale={locale}
          theme={theme}
          setTheme={setTheme}
          moths={moths}
          butterflies={butterflies}
          beetles={beetles}
          longhornbeetles={longhornbeetles}
          barkbeetles={barkbeetles}
          leafbeetles={leafbeetles}
          aphids={aphids}
          hostPlants={hostPlants}
          plantDetails={plantDetails}
        />
      )}

      {visibleLoadError && (
        <div className="px-4 sm:px-6 lg:px-8 mt-4">
          <div
            role="alert"
            className="max-w-6xl mx-auto rounded-2xl border border-red-200/70 dark:border-red-700/60 bg-red-50/90 dark:bg-red-900/30 px-4 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="text-sm text-red-700 dark:text-red-200">
              {isEnglish
                ? 'Failed to load the dataset. Check the network connection and retry.'
                : 'データの読み込みに失敗しました。通信状態を確認して再試行してください。'}
            </div>
            <button
              type="button"
              onClick={retryDataLoad}
              className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors shadow-sm"
            >
              {isEnglish ? 'Retry' : '再読み込み'}
            </button>
          </div>
        </div>
      )}

      <main id="main-content" data-profile-body={openingProfile ? '' : undefined} role="main" tabIndex={-1}>
        {showRouteLoading ? (
          // 個別ページは、最初に開いたページなら静的HTMLの本文をそのまま出し続ける。
          // データの読み込みに失敗したときも、本文があれば消さずに残す
          isDetailRoute
            ? <RouteLoadingFallback showSkeleton={!visibleLoadError} />
            : (visibleLoadError ? null : <SkeletonLoader />)
        ) : (
        <Routes>
          {routeConfigs.map(({ path, element, fallback }) => (
            <Route
              key={path}
              path={path}
              element={renderWithChunkBoundary(element, fallback)}
            />
          ))}
        </Routes>
      )}
        {/* 最初に開いた個別ページの本文（静的HTMLの写し）。ページの画面を描くまで同じ位置に出し続ける。
            ページの画面（data-route-page）が前に入った瞬間に CSS で隠し（index.css）、描画の後に片付ける */}
        <PrerenderedSnapshot />
      </main>
      {!hydratingProfile && (
        <>
          {!plantRoute && <FloatingActionButton />}
          {/* 404ページには広告を掲載しない */}
          {!isCatchAllRoute && (
            <ManualAdSlot
              placement="footer"
              locale={locale}
              waitForContent={isDetailRoute && Boolean(openingProfile || showRouteLoading)}
              className="mx-auto mt-10 w-[min(100%-1rem,64rem)] sm:mt-12"
              minHeight="min-h-[96px]"
            />
          )}
          <Footer locale={locale} />
        </>
      )}
    </div>
  );
}
export default App;
