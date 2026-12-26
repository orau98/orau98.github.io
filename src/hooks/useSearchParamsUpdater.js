import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

// 一覧の条件をURLクエリで持つための useSearchParams。更新には、クエリを書き換える関数を渡す。
// 書き換える元は描画時の値ではなく今のURL（続けて更新しても、前の変更を消さない）。
export default function useSearchParamsUpdater() {
  const [searchParams, setSearchParams] = useSearchParams();

  // push:true でブラウザ履歴に積む（＝「戻る」で直前の絞り込み状態に戻せる）。
  // 既定は replace（逐次検索・プログラム的リセット・表示専用の切替はエントリを増やさない）。
  const updateSearchParams = useCallback((mutate, { push = false } = {}) => {
    let next;
    try {
      next = new URLSearchParams(window.location.search || '');
    } catch {
      next = new URLSearchParams(searchParams);
    }
    try {
      mutate(next);
    } catch {}
    setSearchParams(next, { replace: !push });
  }, [searchParams, setSearchParams]);

  return [searchParams, updateSearchParams];
}
