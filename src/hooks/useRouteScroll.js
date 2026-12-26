import { useEffect } from 'react';
import {
  findSectionTarget,
  isVisibleSectionTarget,
  scrollElementWithOffset,
} from '../utils/sectionNavigation';

// ページを移ったあとの表示位置とフォーカスを決める
export default function useRouteScroll(location, navigationType) {
  // SPA遷移（リンククリック等のPUSH）でページが変わったら先頭から表示する。
  // POP（戻る/進む）は除外: Explorerが一覧のスクロール位置を復元するのを妨げない。
  // REPLACE（URL正規化リダイレクト）も除外: 表示中の位置を動かさない。
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (navigationType !== 'PUSH') return;
    if (location.hash) return;
    window.scrollTo(0, 0);
    // スクリーンリーダー・キーボード利用者にページ遷移を伝えるため本文へフォーカスを移す
    // （フォーカスが前ページのリンク位置に残ったままにならないように）
    const mainContent = document.getElementById('main-content');
    if (mainContent) {
      try {
        mainContent.focus({ preventScroll: true });
      } catch {
        mainContent.focus();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // #セクションID 付きURLの直リンク・リロード・戻る/進むで該当セクションへ
  // スクロールする（目次ジャンプが書き込むハッシュURLを開き直しても先頭に
  // 留まってしまう穴を塞ぐ）。セクションは非同期データの描画後に現れるため、
  // 可視ターゲットが見つかるまでリトライして待つ。ユーザーが自分で
  // スクロールし始めたら奪わずに中止する
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const id = (location.hash || '').slice(1);
    if (!id || id === 'main-content') return undefined;
    let cancelled = false;
    let attempts = 0;
    let timer = null;
    const cancel = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchmove', cancel);
    };
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchmove', cancel, { passive: true });
    const tryScroll = () => {
      if (cancelled) return;
      const target = findSectionTarget(id);
      // 静的な本文の写しでは、植物の解説などがまだ最終位置にない。
      if (target && !target.closest('[data-prerendered-snapshot]') && isVisibleSectionTarget(target)) {
        scrollElementWithOffset(target, { behavior: 'auto', extraOffset: 16 });
        cancel();
        return;
      }
      attempts += 1;
      if (attempts < 12) {
        timer = setTimeout(tryScroll, 500);
      } else {
        cancel();
      }
    };
    timer = setTimeout(tryScroll, 100);
    return cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
}
