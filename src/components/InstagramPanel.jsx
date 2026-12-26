import { useEffect, useState } from "react";
import useInstagramFeed from "../hooks/useInstagramFeed";
import { isInstagramProfileUrl } from "../utils/instagramPosts";
import InstagramGallery from "./InstagramGallery";
import InstagramIcon from "./InstagramIcon";
import InstagramTimeline from "./InstagramTimeline";

const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * Instagram の最新投稿。スマートフォンでは閉じられ、PC の横幅では常に開いておく。
 * sectionRef は投稿を読み込み始める目印（この要素が画面に近づいたら読み込む）。
 */
const InstagramPanel = ({ isEnglish, sectionRef }) => {
  const [isDesktopLayout, setIsDesktopLayout] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia(DESKTOP_QUERY).matches;
  });
  const [isExpanded, setIsExpanded] = useState(true);
  const [galleryFailed, setGalleryFailed] = useState(false);
  const ui = {
    iconAlt: isEnglish ? "Instagram icon" : "Instagramアイコン",
    tagline: isEnglish ? "Field notes and wildlife observation posts" : "野生生物の観察記録を投稿しています",
    toggle: (open) => (isEnglish ? (open ? "Close Instagram" : "Open Instagram") : (open ? "Instagramを閉じる" : "Instagramを開く")),
    unavailable: isEnglish ? "Instagram posts are unavailable right now" : "Instagramの投稿を表示できません",
    profile: isEnglish ? "Open profile" : "プロフィールへ移動",
  };

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia(DESKTOP_QUERY);
    const updateLayout = (event) => {
      const desktop = Boolean(event?.matches);
      setIsDesktopLayout(desktop);
      if (desktop) {
        setIsExpanded(true);
      }
    };
    updateLayout(mediaQuery);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateLayout);
      return () => mediaQuery.removeEventListener("change", updateLayout);
    }
    mediaQuery.addListener(updateLayout);
    return () => mediaQuery.removeListener(updateLayout);
  }, []);

  const { instagramUrl, timelinePosts, embedUrls, widgetSrcDoc } = useInstagramFeed(sectionRef);

  // 投稿が新しくなったら、写真の一覧をもう一度試す
  useEffect(() => {
    setGalleryFailed(false);
  }, [timelinePosts]);

  // 使えるデータのうち、見やすい形から順に選ぶ
  const renderPosts = () => {
    // 1) timeline from JSON (custom gallery)
    if (timelinePosts.length > 0 && !galleryFailed) {
      return (
        <InstagramGallery
          posts={timelinePosts}
          className="p-3 lg:grid-cols-3"
          onAllFailed={() => setGalleryFailed(true)}
        />
      );
    }
    // 2) Embed timeline (when image gallery is unavailable)
    if (embedUrls.length > 0) {
      return (
        <InstagramTimeline
          urls={embedUrls}
          className="p-3"
        />
      );
    }
    // 3) third-party widget
    if (widgetSrcDoc) {
      return (
        <iframe
          title="Instagram widget"
          className="bg-white dark:bg-slate-800 w-full min-h-[360px] h-[60vh] border-0"
          sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          srcDoc={widgetSrcDoc}
        />
      );
    }
    // 4) single URL fallback
    if (instagramUrl) {
      return (
        <a
          href={instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full group"
        >
          <div className="bg-white dark:bg-slate-800 p-4 border border-slate-200 dark:border-slate-600 group-hover:border-purple-300 transition-colors">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-full">
                <InstagramIcon className="w-5 h-5 text-slate-400 group-hover:text-purple-500 transition-colors" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-400 dark:text-slate-500 truncate">
                  {instagramUrl.replace(
                    /^https?:\/\//,
                    "",
                  )}
                </p>
              </div>
              <span className="text-slate-400 group-hover:translate-x-1 transition-transform">
                →
              </span>
            </div>
          </div>
        </a>
      );
    }
    // 5) nothing configured
    return (
      <div className="text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-8 bg-slate-100 dark:bg-slate-800/50 rounded-lg">
        {ui.unavailable}
      </div>
    );
  };

  return (
    <div className="space-y-6 lg:sticky lg:top-24">
      <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-slate-700/50 dark:to-slate-700/30 rounded-xl p-5 border border-purple-100 dark:border-slate-600">
        {/* Instagram最新投稿 */}
        <div className="flex flex-col">
          <div className="mb-4">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center space-x-3">
                <div className="p-1.5 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 rounded-lg flex-shrink-0 shadow-sm">
                  <InstagramIcon
                    className="w-4 h-4 text-white"
                    alt={ui.iconAlt}
                  />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  Official Instagram
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              {ui.tagline}
            </p>
            {!isDesktopLayout && (
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                aria-expanded={isExpanded}
              >
                <span>{ui.toggle(isExpanded)}</span>
                <span className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}>⌄</span>
              </button>
            )}
          </div>

          {(isDesktopLayout || isExpanded) ? (
            <>
              {/* Instagram埋め込み */}
              <div className="overflow-hidden rounded-lg shadow-sm">
                <div className="instagram-wrapper w-full bg-white dark:bg-slate-800 max-h-[55vh] lg:max-h-[60vh] overflow-y-auto overscroll-contain scrollbar-thin">
                  {renderPosts()}
                </div>
              </div>

              {/* アカウントリンク */}
              {isInstagramProfileUrl(instagramUrl) && (
                <div className="mt-4 text-center">
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-purple-600 dark:hover:text-purple-400 transition-all shadow-sm"
                  >
                    <InstagramIcon className="w-4 h-4" />
                    <span>{ui.profile}</span>
                  </a>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default InstagramPanel;
