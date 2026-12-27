import { Suspense, memo, useEffect, useState, useMemo } from "react";
import { useLocation } from "react-router-dom";
import ExplorerHero from "./components/ExplorerHero";
import SiteInfoSection from "./components/SiteInfoSection";
import StickyHeader from "./components/StickyHeader";
import { ExplorerStructuredData } from "./components/StructuredData";
import logger from "./utils/logger";
import useSeoMeta from "./hooks/useSeoMeta";
import useExplorerSearch from "./hooks/useExplorerSearch";
import useInsectImageIndex from "./hooks/useInsectImageIndex";
import usePlantImageFilenames from "./hooks/usePlantImageFilenames";
import useSearchFocusShortcut from "./hooks/useSearchFocusShortcut";
import lazyWithRetry from "./utils/lazyWithRetry";
import { absUrl } from "./utils/origin";
import { EN_SITE_NAME } from "./utils/englishNaming";
import {
  isEnglishLocale,
  localizeDirectoryPath,
  stripLocalePrefix,
} from "./utils/locale";
import { isPrerenderedHeadFor } from "./utils/prerenderedHead";
import {
  buildAdultFlowerRecordMap,
  buildInsectDisplayNameMap,
  mergeFlowerVisitPlants,
  pickFeaturedPlants,
} from "./utils/explorerCatalog";
import { buildExplorerListSeo } from "./utils/explorerSeo";
import { buildExplorerSuggestions } from "./utils/explorerSuggestions";
import { groupPlantImageFilesByBase } from "./utils/filename";
import { buildPlantInsectStats } from "./utils/plantInsectStats";
import { countInsectLinkedPlants, mergePlantEntries } from "./utils/plantListMerge";

const MothList = lazyWithRetry(() => import("./components/MothList"));
const HostPlantList = lazyWithRetry(() => import("./components/HostPlantList"));

// 全昆虫の結合配列を再マウントをまたいで参照安定化するキャッシュ。
// useMemoだけだと詳細ページから戻った再マウントで参照が変わり、
// MothList側の画像解決マップやフィルタのキャッシュが全て無効化されてしまう。
let lastCombinedInsectParts = null;
let lastCombinedInsects = [];
const combineInsectsStable = (parts) => {
  if (
    lastCombinedInsectParts &&
    lastCombinedInsectParts.length === parts.length &&
    lastCombinedInsectParts.every((part, index) => part === parts[index])
  ) {
    return lastCombinedInsects;
  }
  lastCombinedInsectParts = parts;
  lastCombinedInsects = parts.flat();
  return lastCombinedInsects;
};

const InsectsHostPlantExplorer = memo(
  ({
    moths,
    butterflies,
    beetles,
    longhornbeetles,
    barkbeetles = [],
    leafbeetles,
    aphids = [],
    hostPlants,
    flowerVisitPlants: flowerVisitPlantsProp = {},
    deadLeafPlants = {},
    plantDetails,
    theme,
    setTheme,
    summaryCounts,
    locale = "ja",
    onNeedInsectsData,
    onNeedPlantsData,
    plantProfilesStatus,
    plantPartitionsReady,
    initialTab = "insects",
    insectPreview = null,
    insectDataComplete = true,
  }) => {
    const location = useLocation();
    const isEnglish = isEnglishLocale(locale);
    const strippedPathname = stripLocalePrefix(location.pathname || "/");
    // 一覧ハブ（"/moth"・"/plant"・トップ "/"）の判定。実際のURLは /moth/ のように
    // 末尾スラッシュ付きなので、比較の前に外す
    const explorerHubPath = strippedPathname.replace(/\/+$/, "") || "/";
    // 画像インデックスは共有フックから取得（再マウント時も同期初期化される）
    const plantImageFilenames = usePlantImageFilenames();
    const { imageNames, imageExtensions, normalizedEntries } = useInsectImageIndex();
    // 検索語・タブ・URL（?tab= と ?q=）、詳細ページから戻ったときのスクロール位置の復元
    const {
      activeTab,
      activeSearchTerm,
      debouncedSuggestionTerm,
      handleGlobalSearch,
      commitSearchValue,
      setActiveTabWithUrl,
      crossSearchOtherTab,
      handleSelectSuggestion,
    } = useExplorerSearch(initialTab);
    const [isStickyHeaderVisible, setIsStickyHeaderVisible] = useState(false);
    const ui = useMemo(
      () => ({
        searchPlaceholder:
          activeTab === "plants"
            ? isEnglish
              ? "Search plants by scientific name, family, genus, or Japanese name"
              : "植物を検索 (和名・学名・分類)"
            : isEnglish
              ? "Search insects by scientific name, family, host plant, or Japanese name"
              : "昆虫を検索 (和名・学名・分類)",
        searchTargetLabel:
          activeTab === "plants"
            ? isEnglish
              ? "Plants"
              : "植物"
            : isEnglish
              ? "Insects"
              : "昆虫",
        insectsTab: isEnglish ? "Insects" : "昆虫",
        loadingInsects: isEnglish ? "Loading insect data..." : "昆虫データを読み込んでいます…",
        loadingPlants: isEnglish ? "Loading plant data..." : "植物データを読み込んでいます…",
      }),
      [activeTab, isEnglish],
    );

    // DEBUG: Log the actual data received (dev only)
    if (import.meta && import.meta.env && import.meta.env.DEV)
      logger.debug("DEBUG InsectsHostPlantExplorer received:", {
        moths: moths.length,
        butterflies: butterflies.length,
        beetles: beetles.length,
        longhornbeetles: longhornbeetles.length,
        barkbeetles: barkbeetles.length,
        leafbeetles: leafbeetles.length,
        aphids: aphids.length,
        total:
          moths.length +
          butterflies.length +
          beetles.length +
          longhornbeetles.length +
          barkbeetles.length +
          leafbeetles.length +
          aphids.length,
      });

    useEffect(() => {
      if (activeTab === "insects" && typeof onNeedInsectsData === "function") {
        onNeedInsectsData();
      }
      if (activeTab === "plants" && typeof onNeedPlantsData === "function") {
        onNeedPlantsData();
      }
    }, [activeTab, onNeedInsectsData, onNeedPlantsData]);

    // 全昆虫の結合配列。inline spreadだと毎レンダーで参照が変わり、
    // MothList側のフィルタ再計算やサジェスト計算が毎打鍵で走ってしまう。
    // さらにモジュールレベルのキャッシュを併用し、詳細ページから戻った
    // 再マウントでも同一データなら同一参照を返す（画像解決キャッシュが効く）
    const allInsects = useMemo(
      () =>
        combineInsectsStable([
          moths,
          butterflies,
          beetles,
          longhornbeetles,
          barkbeetles,
          leafbeetles,
          aphids,
        ]),
      [moths, butterflies, beetles, longhornbeetles, barkbeetles, leafbeetles, aphids],
    );

    const recordedFlowerPlants = useMemo(
      () => buildAdultFlowerRecordMap(allInsects),
      [allInsects],
    );
    const flowerVisitPlants = useMemo(
      () => mergeFlowerVisitPlants(flowerVisitPlantsProp, recordedFlowerPlants),
      [flowerVisitPlantsProp, recordedFlowerPlants],
    );
    const plantInsectStats = useMemo(() => {
      if (allInsects.length === 0) return null;
      return buildPlantInsectStats(
        allInsects,
        plantDetails,
        hostPlants,
        flowerVisitPlants,
        deadLeafPlants,
      );
    }, [allInsects, plantDetails, hostPlants, flowerVisitPlants, deadLeafPlants]);
    // 植物の件数は植物一覧と同じ規則（別名・表記ゆれを正規名へ統合し、昆虫の記録がある植物だけ数える）で
    // 数える。データ読み込み前はビルド時に同じ規則で数えた件数（manifest）を使う。
    const mergedHostPlantCount = useMemo(() => {
      const hasPlantData = Object.keys(hostPlants || {}).length > 0 || Object.keys(flowerVisitPlants || {}).length > 0
        || Object.keys(deadLeafPlants).length > 0
        || Object.values(plantDetails || {}).some((detail) => detail?.collectionInsects?.length);
      if (plantPartitionsReady === false || !hasPlantData) return Number(summaryCounts?.hostPlants) || 0;
      return countInsectLinkedPlants(mergePlantEntries({ hostPlants, flowerVisitPlants, deadLeafPlants, plantDetails }));
    }, [hostPlants, flowerVisitPlants, deadLeafPlants, plantDetails, summaryCounts?.hostPlants, plantPartitionsReady]);
    // 逆引き動線のラベル: 検索語を保持して反対カテゴリへ誘導する。
    // 件数は親側では正確に算出できない（各リストが内部に独自フィルタ＋別名正規化マージを持ち、
    // 植物詳細は遅延ロード）ため、誤った数字を出さないよう数字なしの行動リンクにしている。
    const crossLinkLabel = useMemo(() => {
      const term = (activeSearchTerm || "").trim();
      if (!term) return "";
      const shortTerm = term.length > 12 ? `${term.slice(0, 12)}…` : term;
      const other =
        activeTab === "insects"
          ? isEnglish
            ? "plants"
            : "植物"
          : isEnglish
            ? "insects"
            : "昆虫";
      return isEnglish
        ? `Search ${other} for "${shortTerm}"`
        : `${other}でも「${shortTerm}」を探す`;
    }, [activeSearchTerm, activeTab, isEnglish]);
    // SEO for list pages (トップ/昆虫/植物)
    const counts = useMemo(
      () => ({
        moths: summaryCounts?.moths ?? moths.length,
        butterflies: summaryCounts?.butterflies ?? butterflies.length,
        beetles: summaryCounts?.beetles ?? beetles.length,
        longhornbeetles: summaryCounts?.longhornbeetles ?? longhornbeetles.length,
        barkbeetles: summaryCounts?.barkbeetles ?? barkbeetles.length,
        leafbeetles: summaryCounts?.leafbeetles ?? leafbeetles.length,
        aphids: summaryCounts?.aphids ?? aphids.length,
        hostPlants: mergedHostPlantCount,
      }),
      [
        summaryCounts,
        moths.length,
        butterflies.length,
        beetles.length,
        longhornbeetles.length,
        barkbeetles.length,
        leafbeetles.length,
        aphids.length,
        mergedHostPlantCount,
      ],
    );
    const insectDisplayNameMap = useMemo(
      () => buildInsectDisplayNameMap(allInsects),
      [allInsects],
    );
    const featuredInsects = useMemo(
      () => allInsects.filter(Boolean).slice(0, 10),
      [allInsects],
    );
    const featuredPlants = useMemo(
      () => pickFeaturedPlants({ hostPlants, flowerVisitPlants, deadLeafPlants, plantInsectStats }),
      [hostPlants, flowerVisitPlants, deadLeafPlants, plantInsectStats],
    );

    const listSeo = useMemo(
      () => buildExplorerListSeo({ explorerHubPath, counts, locale }),
      [explorerHubPath, counts, locale],
    );

    const { setOgTwitterImage } = useSeoMeta({
      title: listSeo.title,
      description: listSeo.description,
      ogType: "website",
      url: listSeo.canonical,
      locale: isEnglish ? "en_US" : "ja_JP",
      htmlLang: locale,
      siteName: isEnglish ? EN_SITE_NAME : "昆虫植物図鑑",
      // 静的ページと同じく末尾スラッシュ付きURLを使い、x-default は日本語版にする
      alternates: [
        { hreflang: "ja", href: absUrl(localizeDirectoryPath(explorerHubPath, "ja")) },
        { hreflang: "en", href: absUrl(localizeDirectoryPath(explorerHubPath, "en")) },
        { hreflang: "x-default", href: absUrl(localizeDirectoryPath(explorerHubPath, "ja")) },
      ],
      breadcrumbItems: listSeo.breadcrumbItems,
      resetCanonicalTo: absUrl("/"),
    });

    const { heroSearchInputRef, stickySearchInputRef } = useSearchFocusShortcut(isStickyHeaderVisible);

    // ヒーローからインライン写真は撤去したが、OG/Twitter の共有画像には署名の蛾写真を維持する
    useEffect(() => {
      try {
        setOgTwitterImage(
          "images/resized/insects/Cucullia_argentea.1024.jpg",
          isEnglish
            ? "Hero image for Insects and Host Plants of Japan"
            : "昆虫植物図鑑 メインビジュアル",
        );
      } catch {}
    }, [isEnglish, setOgTwitterImage]);

    const baseToPlantFiles = useMemo(
      () => groupPlantImageFilesByBase(plantImageFilenames),
      [plantImageFilenames],
    );

    const suggestions = useMemo(
      () =>
        buildExplorerSuggestions({
          searchTerm: debouncedSuggestionTerm,
          activeTab,
          locale,
          allInsects,
          insectImageIndex: { imageNames, imageExtensions, normalizedEntries },
          hostPlants,
          flowerVisitPlants,
          deadLeafPlants,
          plantDetails,
          baseToPlantFiles,
        }),
      [
        debouncedSuggestionTerm,
        activeTab,
        locale,
        allInsects,
        imageNames,
        imageExtensions,
        normalizedEntries,
        hostPlants,
        flowerVisitPlants,
        deadLeafPlants,
        plantDetails,
        baseToPlantFiles,
      ],
    );

    // ARIA Tabsパターン: 矢印キーでタブを移動し、フォーカスも追従させる
    const handleTabListKeyDown = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const nextTab = activeTab === 'insects' ? 'plants' : 'insects';
      setActiveTabWithUrl(nextTab);
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          document.getElementById(nextTab === 'insects' ? 'tab-insects' : 'tab-plants')?.focus();
        });
      }
    };

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
        <StickyHeader 
          activeTab={activeTab} 
          setActiveTab={setActiveTabWithUrl} 
          searchTerm={activeSearchTerm} 
          onSearchChange={handleGlobalSearch}
          suggestions={suggestions} suggestionQuery={debouncedSuggestionTerm}
          onSelectSuggestion={handleSelectSuggestion}
          onSubmitSearch={commitSearchValue}
          onNeedInsectsData={onNeedInsectsData}
          onNeedPlantsData={onNeedPlantsData}
          theme={theme}
          setTheme={setTheme}
          inputRef={stickySearchInputRef}
          locale={locale}
          onVisibilityChange={setIsStickyHeaderVisible}
        />
        {/* 構造化データ（静的HTMLにあるページでは静的なものを使い、二重にしない） */}
        {!isPrerenderedHeadFor(listSeo.canonical) && (
          <ExplorerStructuredData
            pathname={explorerHubPath}
            pageTitle={listSeo.title}
            pageDescription={listSeo.description}
            counts={counts}
            featuredInsects={featuredInsects}
            featuredPlants={featuredPlants}
          />
        )}
        <div className="max-w-6xl mx-auto space-y-2 p-2 sm:space-y-6 sm:p-4 md:p-8">
          <ExplorerHero
            activeSearchTerm={activeSearchTerm}
            activeTab={activeTab}
            commitSearchValue={commitSearchValue}
            handleGlobalSearch={handleGlobalSearch}
            handleSelectSuggestion={handleSelectSuggestion}
            heroSearchInputRef={heroSearchInputRef}
            isEnglish={isEnglish}
            locale={locale}
            onTabChange={setActiveTabWithUrl}
            onTabListKeyDown={handleTabListKeyDown}
            insectCount={
              counts.moths +
              counts.butterflies +
              counts.beetles +
              counts.longhornbeetles +
              counts.barkbeetles +
              counts.leafbeetles +
              counts.aphids
            }
            plantCount={mergedHostPlantCount}
            suggestions={suggestions} suggestionQuery={debouncedSuggestionTerm}
            ui={ui}
          />

          {/* 検索結果（昆虫/植物の切り替えタブはヒーロー内の検索窓の横にある） */}
          <div id="explorer-results" className="scroll-mt-24 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-emerald-200/30 dark:border-emerald-700/30 overflow-hidden sm:rounded-3xl">
            {/* 逆引き動線: 検索語があるとき、反対のカテゴリで同じ語を探すリンクを1本だけ出す
                （件数を出さない理由は crossLinkLabel を参照） */}
            {activeSearchTerm.trim() && (
              <div className="flex justify-center border-b border-line bg-surface-raised px-4 py-0.5 text-sm">
                <button
                  type="button"
                  onClick={crossSearchOtherTab}
                  className="inline-flex min-h-[36px] items-center gap-1 font-medium text-brand-700 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
                >
                  {crossLinkLabel}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}

            {/* タブコンテンツ */}
            <div className="relative">
              <div
                id="panel-insects"
                role="tabpanel"
                aria-labelledby="tab-insects"
                aria-hidden={activeTab !== "insects"}
                className={`transition-all duration-300 ease-in-out ${
                  activeTab === "insects"
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 translate-x-4 absolute inset-0 pointer-events-none"
                }`}
              >
                {activeTab === "insects" && (
                  <div className="p-0">
                    <Suspense
                      fallback={
                        <div className="min-h-[150vh] p-6 text-center text-slate-500 dark:text-slate-300">
                          {ui.loadingInsects}
                        </div>
                      }
                    >
                      <MothList
                        moths={allInsects}
                        title={ui.insectsTab}
                        initialSearchTerm={activeSearchTerm}
                        plantDetails={plantDetails}
                        plantProfilesStatus={plantProfilesStatus}
                        locale={locale}
                        preview={insectPreview}
                        dataComplete={insectDataComplete}
                      />
                    </Suspense>
                  </div>
                )}
              </div>

              <div
                id="panel-plants"
                role="tabpanel"
                aria-labelledby="tab-plants"
                aria-hidden={activeTab !== "plants"}
                className={`transition-all duration-300 ease-in-out ${
                  activeTab === "plants"
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 -translate-x-4 absolute inset-0 pointer-events-none"
                }`}
              >
                {activeTab === "plants" && (
                  <div className="p-0">
                    <Suspense
                      fallback={
                        <div className="min-h-[150vh] p-6 text-center text-slate-500 dark:text-slate-300">
                          {ui.loadingPlants}
                        </div>
                      }
                    >
                      <HostPlantList
                        hostPlants={hostPlants}
                        flowerVisitPlants={flowerVisitPlants}
                        deadLeafPlants={deadLeafPlants}
                        plantDetails={plantDetails}
                        insectDisplayNameMap={insectDisplayNameMap}
                        preloadedImageFilenames={plantImageFilenames}
                        initialSearchTerm={activeSearchTerm}
                        plantInsectStats={plantInsectStats}
                        locale={locale}
                      />
                    </Suspense>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* サイトについて / Instagram セクション */}
          <SiteInfoSection isEnglish={isEnglish} />
        </div>
      </div>
    );
  },
);

export default InsectsHostPlantExplorer;
