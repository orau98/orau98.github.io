import { useRef, useState } from "react";
import { SITE_POLICY_PATH } from "../utils/siteContact";
import BibliographyList from "./BibliographyList";
import InstagramPanel from "./InstagramPanel";

/** 一覧の下に置く「サイトについて」。サイトポリシー・出典一覧と、Instagram の最新投稿を並べる */
const SiteInfoSection = ({ isEnglish }) => {
  const sectionRef = useRef(null);
  const [showBibliography, setShowBibliography] = useState(false);
  const ui = {
    title: isEnglish ? "Site information" : "サイトについて",
    policyTitle: isEnglish ? "Site policy" : "サイトポリシー",
    policySummary: isEnglish
      ? "This site publishes curated insect-plant relationship data compiled from field guides and academic literature. Please verify the original references for academic use."
      : "図鑑・文献ベースで整理した「昆虫と植物の関係データ」を公開しています。学術利用時は必ず原典をご確認ください。",
    // 免責事項・写真の利用・お問い合わせの本文は privacy.html（英語は #english）に一本化している
    policyLink: isEnglish ? "About this site / Privacy policy" : "サイトについて・プライバシーポリシー",
    referencesTitle: isEnglish ? "Bibliography" : "出典一覧",
    bibliographyToggle: (open) => (isEnglish
      ? (open ? "Hide bibliography" : "Show bibliography")
      : (open ? "引用文献一覧を閉じる" : "引用文献一覧を表示")),
  };

  return (
    <div
      ref={sectionRef}
      className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 dark:border-slate-700/50 overflow-hidden"
    >
      <div className="p-4 bg-slate-500/10 dark:bg-slate-500/20 border-b border-slate-200/30 dark:border-slate-700/30">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-slate-600 rounded-lg">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-slate-700 dark:text-slate-300">
              {ui.title}
            </h2>
          </div>
        </div>
      </div>

      <div className="p-6 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* 左側：サイトポリシーと出典一覧 (wider on desktop) */}
          <div className="lg:col-span-3 space-y-8">
            {/* サイトポリシー */}
            <section>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="bg-slate-200 dark:bg-slate-700 w-1 h-6 mr-3 rounded-full"></span>
                {ui.policyTitle}
              </h3>
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40 p-4">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ui.policySummary}
                </p>
                <a
                  href={`${import.meta.env.BASE_URL}${SITE_POLICY_PATH}${isEnglish ? "#english" : ""}`}
                  className="mt-3 inline-flex min-h-[32px] items-center text-sm font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                >
                  {ui.policyLink}
                </a>
              </div>
            </section>

            {/* 出典一覧 */}
            <section>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="bg-slate-200 dark:bg-slate-700 w-1 h-6 mr-3 rounded-full"></span>
                {ui.referencesTitle}
              </h3>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowBibliography((v) => !v)}
                  aria-expanded={showBibliography}
                  aria-controls="bibliography-list"
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <span>{ui.bibliographyToggle(showBibliography)}</span>
                  <span
                    className={`ml-3 transform transition-transform duration-300 ${showBibliography ? "rotate-90" : ""}`}
                  >
                    ▶
                  </span>
                </button>
                {showBibliography && (
                  <div className="mt-3 pl-2 border-l-2 border-slate-200 dark:border-slate-700">
                    <BibliographyList isEnglish={isEnglish} />
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 右側：Instagram (give it more room on desktop) */}
          <div className="lg:col-span-2">
            <InstagramPanel isEnglish={isEnglish} sectionRef={sectionRef} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SiteInfoSection;
