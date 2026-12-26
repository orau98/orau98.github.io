import { useEffect, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';
import { scrollToListTop } from '../utils/listScroll';

// 一覧の条件（criteria の値のどれか）が変わったら、結果の先頭を見せて1ページ目に戻す。
export default function useResetPageOnCriteriaChange({ criteria, currentPage, setPage, listTopRef }) {
  const navigationType = useNavigationType();
  const knownCriteriaRef = useRef(criteria);

  // criteria は描画のたびに新しいオブジェクトになるため、依存配列は使わず中の値を比べる
  useEffect(() => {
    const known = knownCriteriaRef.current;
    if (Object.keys(criteria).every((key) => known[key] === criteria[key])) return;
    knownCriteriaRef.current = criteria;

    // 戻る/進む(POP)・初期ロードによる変化は「復元」であって新しい絞り込みでは
    // ない。ここでリセットすると、履歴から復元されたページ番号を即座に
    // 1へ書き戻し(しかもreplaceで元エントリを恒久破壊)、復元済みのスクロール
    // 位置も先頭へ引き戻してしまう。基準値の同期だけ行い早期リターンする
    if (navigationType === 'POP') return;

    // 下までスクロールした状態で「新しい並びの中盤」が表示される混乱を防ぐ
    scrollToListTop(listTopRef, { onlyIfAbove: true });

    if (currentPage === 1) return;
    setPage(1);
  });
}
