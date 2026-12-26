import { useEffect, useMemo, useRef, useState } from "react";
import { getAssetBase } from "../utils/assetPaths";
import {
  buildInstagramWidgetSrcDoc,
  isInstagramUrl,
  parseInstagramPostCards,
  parseInstagramPostUrls,
  selectInstagramEmbedUrls,
  selectInstagramTimelinePosts,
} from "../utils/instagramPosts";

// 投稿リストの更新頻度は低いため、定期リフェッチは30分間隔で十分
// （タブ復帰時は focus/visibilitychange で即時再取得される）
const DEFAULT_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 60 * 1000;

/**
 * Instagram 欄に出す投稿（public/instagram_* の4つのファイル）。
 * sectionRef の要素が画面に近づいてから読み込み、その後は定期的に取り直す。
 * どのファイルが無くても残りだけで表示できるよう、1つずつ読んで失敗は無視する。
 */
export default function useInstagramFeed(sectionRef) {
  const [instagramUrl, setInstagramUrl] = useState("");
  const [postCards, setPostCards] = useState([]);
  const [postUrls, setPostUrls] = useState([]);
  const [widgetHtml, setWidgetHtml] = useState("");
  const [inView, setInView] = useState(false);
  const refreshInFlightRef = useRef(false);

  useEffect(() => {
    if (!sectionRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [sectionRef]);

  useEffect(() => {
    if (!inView) return;
    if (typeof window === "undefined") return;

    let active = true;
    const base = import.meta.env.BASE_URL || "/";
    const cacheMode = "no-store";
    const fallbackInstagramUrl = import.meta.env.VITE_INSTAGRAM_URL || "";
    const rawInterval = Number(import.meta.env.VITE_INSTAGRAM_REFRESH_INTERVAL_MS);
    const refreshIntervalMs =
      Number.isFinite(rawInterval) && rawInterval >= MIN_REFRESH_INTERVAL_MS
        ? rawInterval
        : DEFAULT_REFRESH_INTERVAL_MS;

    const loadInstagramResources = async () => {
      if (refreshInFlightRef.current) return;
      refreshInFlightRef.current = true;
      try {
        const cacheBust = Date.now();
        const withCacheBust = (path) => `${base}${path}?t=${cacheBust}`;

        // Latest profile/post
        try {
          const res = await fetch(withCacheBust("instagram_latest.txt"), {
            cache: cacheMode,
          });
          if (res.ok) {
            const text = (await res.text()).trim();
            if (!active) return;
            if (isInstagramUrl(text)) {
              setInstagramUrl(text);
            } else if (fallbackInstagramUrl) {
              setInstagramUrl(fallbackInstagramUrl);
            }
          }
        } catch {
          if (active && fallbackInstagramUrl) {
            setInstagramUrl(fallbackInstagramUrl);
          }
        }

        // Timeline posts (JSON preferred)
        try {
          const res = await fetch(withCacheBust("instagram_posts.json"), {
            cache: cacheMode,
          });
          if (res.ok) {
            const data = await res.json();
            if (!active) return;
            const cards = parseInstagramPostCards(data);
            if (cards.length > 0) {
              setPostCards(cards.slice(0, 12));
            }
          }
        } catch {
          // ignore
        }

        // Timeline posts (URL list fallback)
        try {
          const res = await fetch(withCacheBust("instagram_posts.txt"), {
            cache: cacheMode,
          });
          if (res.ok) {
            const text = await res.text();
            if (!active) return;
            const urls = parseInstagramPostUrls(text);
            if (urls.length > 0) {
              setPostUrls(urls.slice(0, 24));
            }
          }
        } catch {
          // ignore
        }

        // Optional widget
        try {
          const res = await fetch(withCacheBust("instagram_widget.html"), {
            cache: cacheMode,
          });
          if (res.ok) {
            const html = (await res.text()).trim();
            if (active && html) {
              setWidgetHtml(html);
            }
          }
        } catch {
          // ignore
        }
      } finally {
        refreshInFlightRef.current = false;
      }
    };

    const handleResumeFetch = () => {
      if (document.visibilityState === "visible") {
        loadInstagramResources();
      }
    };

    loadInstagramResources();
    const intervalId = window.setInterval(() => {
      // 非表示タブでは通信しない（復帰時に visibilitychange で再取得される）
      if (document.visibilityState !== "visible") return;
      loadInstagramResources();
    }, refreshIntervalMs);
    window.addEventListener("focus", handleResumeFetch);
    document.addEventListener("visibilitychange", handleResumeFetch);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleResumeFetch);
      document.removeEventListener("visibilitychange", handleResumeFetch);
      refreshInFlightRef.current = false;
    };
  }, [inView]);

  const timelinePosts = useMemo(
    () => selectInstagramTimelinePosts(postCards),
    [postCards],
  );
  const embedUrls = useMemo(
    () => selectInstagramEmbedUrls(timelinePosts, postUrls),
    [timelinePosts, postUrls],
  );
  const widgetSrcDoc = useMemo(
    () => buildInstagramWidgetSrcDoc(widgetHtml, getAssetBase()),
    [widgetHtml],
  );

  return { instagramUrl, timelinePosts, embedUrls, widgetSrcDoc };
}
