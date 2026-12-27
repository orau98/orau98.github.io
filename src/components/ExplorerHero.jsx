import { InsectIcon, PlantIcon } from "./CatalogTabIcons";
import SearchInput from "./SearchInput";

const formatCount = (value, isEnglish) =>
  Number(value || 0).toLocaleString(isEnglish ? "en-US" : "ja-JP");

/**
 * トップのヒーロー（検索ファースト）。
 * 「何ができるサイトか」を1行で示し、昆虫／植物の切り替え（タブ）を検索窓の横に置く。
 * 切り替えと検索対象が同じ場所にあるので、どちらを検索しているかが分かりやすく、
 * 一覧側のタブ行が不要になって結果が初期画面の上寄りに来る。
 * タブの操作（ARIA Tabs パターン）は従来どおりで、対応するパネルは一覧側にある。
 */
const ExplorerHero = ({
  activeSearchTerm,
  activeTab,
  commitSearchValue,
  handleGlobalSearch,
  handleSelectSuggestion,
  heroSearchInputRef,
  isEnglish,
  locale,
  onTabChange,
  onTabListKeyDown,
  plantCount = 0,
  insectCount = 0,
  suggestions,
  suggestionQuery,
  ui,
}) => {
  const tabs = [
    {
      key: "insects",
      id: "tab-insects",
      panelId: "panel-insects",
      Icon: InsectIcon,
      label: isEnglish ? "Insects" : "昆虫",
      longLabel: isEnglish ? "Find by insect" : "昆虫から探す",
      count: insectCount,
    },
    {
      key: "plants",
      id: "tab-plants",
      panelId: "panel-plants",
      Icon: PlantIcon,
      label: isEnglish ? "Plants" : "植物",
      longLabel: isEnglish ? "Find by plant" : "植物から探す",
      count: plantCount,
    },
  ];

  return (
    <div
      id="hero-section"
      className="relative w-full rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-900/70 to-slate-900 shadow-xl sm:rounded-3xl dark:from-slate-950 dark:via-emerald-950/70 dark:to-slate-950"
    >
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_55%)] sm:rounded-3xl" />

      <div className="relative z-10 flex flex-col gap-2.5 p-3.5 sm:gap-3.5 sm:p-5 md:p-6">
        <h1 className="sr-only" data-explorer-heading>
          {isEnglish
            ? activeTab === "plants"
              ? "Find insects by host plant"
              : "Find host plants by insect"
            : activeTab === "plants"
              ? "食草・寄主植物から昆虫を探す"
              : "昆虫から食草・寄主植物を探す"}
        </h1>

        {/* 初めて来た人にもサイトの目的が伝わる1行の説明 */}
        <p className="text-[13px] font-semibold leading-snug text-emerald-50/90 sm:text-[15px]">
          {isEnglish ? (
            <>
              <span className="sm:hidden">Explore how insects and their host plants connect</span>
              <span className="hidden sm:inline">
                {`Explore the links between ${formatCount(insectCount, true)} insect species and ${formatCount(plantCount, true)} host plants in Japan`}
              </span>
            </>
          ) : (
            <>
              <span className="sm:hidden">昆虫と食草・寄主植物の「つながり」を調べる図鑑</span>
              <span className="hidden sm:inline">
                {`日本の昆虫 ${formatCount(insectCount, false)}種と、食草・寄主植物 ${formatCount(plantCount, false)}種の「つながり」を調べられる図鑑です`}
              </span>
            </>
          )}
        </p>

        <div className="flex flex-col gap-2.5 md:flex-row md:items-stretch">
          <div
            role="tablist"
            aria-label={isEnglish ? "Switch between insects and plants" : "昆虫/植物の切り替え"}
            onKeyDown={onTabListKeyDown}
            className="flex shrink-0 rounded-2xl border border-white/20 bg-white/10 p-1"
          >
            {tabs.map(({ key, id, panelId, Icon, label, longLabel, count }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  id={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={panelId}
                  tabIndex={active ? 0 : -1}
                  onClick={() => onTabChange?.(key)}
                  className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 md:min-h-[46px] md:flex-none md:px-4 ${
                    active
                      ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-100 dark:text-emerald-800"
                      : "text-emerald-50/90 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="md:hidden">{label}</span>
                  <span className="hidden md:inline">{longLabel}</span>
                  <span className={`text-xs font-medium tabular-nums ${active ? "text-emerald-800" : "text-emerald-50/80"}`}>
                    {formatCount(count, isEnglish)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="min-w-0 flex-1">
            <SearchInput
              ref={heroSearchInputRef}
              placeholder={ui.searchPlaceholder}
              value={activeSearchTerm}
              onChange={handleGlobalSearch}
              suggestions={suggestions} suggestionQuery={suggestionQuery}
              onSelectSuggestion={handleSelectSuggestion}
              onSubmit={commitSearchValue}
              ariaLabel={isEnglish ? `Search ${ui.searchTargetLabel.toLowerCase()}` : `${ui.searchTargetLabel}を検索`}
              historyScope={activeTab}
              locale={locale}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExplorerHero;
