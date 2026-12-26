import { useEffect } from 'react';
import { hasExplorerResultQuery } from '../utils/explorerQueryParams';
import { getPrerenderedRobots, isPrerenderedHeadFor } from '../utils/prerenderedHead';
import {
  INDEX_FOLLOW_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS,
  setRobotsMetaContent,
} from '../utils/robotsMeta';

// SEO: 検索結果（クエリ付きURL）と404は検索エンジンに登録させない
export default function useRouteRobots(location) {
  useEffect(() => {
    try {
      const isSpa404Fallback =
        typeof window !== 'undefined' &&
        (window.__SEO_FORCE_NOINDEX__ === true || location.pathname === '/404.html');
      const params = new URLSearchParams(location.search);
      const hasSearch = hasExplorerResultQuery(params);
      // 検索結果・404 以外で静的HTMLにあるページは、ビルド時の robots（noindex の別名ページなど）を使う
      if (!isSpa404Fallback && !hasSearch && isPrerenderedHeadFor(location.pathname)) {
        const prerenderedRobots = getPrerenderedRobots();
        if (prerenderedRobots) setRobotsMetaContent(prerenderedRobots);
        return;
      }
      setRobotsMetaContent(
        isSpa404Fallback || hasSearch ? NOINDEX_FOLLOW_ROBOTS : INDEX_FOLLOW_ROBOTS,
      );
    } catch {}
  }, [location.pathname, location.search]);
}
