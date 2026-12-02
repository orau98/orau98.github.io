import { memo, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import {
  getPrerenderedSnapshot,
  normalizeSnapshotPath,
  subscribePrerenderedSnapshot,
} from '../utils/prerenderedSnapshot';

/**
 * 最初に開いた個別ページ（昆虫・植物）の、静的HTMLに入っていた本文の写し。
 * App の main の先頭（読み込み中の画面とページの画面で共通の位置）に置き、
 * そのページの画面を描くまで出し続ける。位置を変えずに出し続けるので、
 * データ待ち → 画面のJS待ちと切り替わっても作り直されず、写真もちらつかない。
 * ページの画面（data-route-page）が前に入ったら CSS（index.css）ですぐ隠し、
 * hooks/useReleasePrerenderedSnapshot が描画の後に片付ける。
 */
const PrerenderedSnapshot = () => {
  const { pathname } = useLocation();
  const snapshot = useSyncExternalStore(
    subscribePrerenderedSnapshot,
    getPrerenderedSnapshot,
    getPrerenderedSnapshot,
  );
  if (!snapshot || normalizeSnapshotPath(pathname) !== snapshot.path) return null;
  return (
    <div
      data-prerendered-snapshot={snapshot.profile}
      // 専用のラッパーには、ビルド時に描いた詳細本文だけが入っている。
      // 同じオブジェクトを渡し続け、App の描き直しのたびに innerHTML を入れ直させない
      dangerouslySetInnerHTML={snapshot.markup}
    />
  );
};

export default memo(PrerenderedSnapshot);
