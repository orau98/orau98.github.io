import { useEffect, useRef, useState } from 'react';

const computeItemsPerPage = (serverDefault) => {
  if (typeof window === 'undefined') return serverDefault;
  const w = window.innerWidth;
  // 一覧の列数（スマホ2列・タブレット3列・PC4列）に合わせ、最終行が埋まる件数にする
  const cols = w >= 1024 ? 4 : w >= 768 ? 3 : 2;
  return cols * 12;
};

/**
 * 表示件数「自動」の値。画面の幅が変わって列数が変わると、件数を変えて1ページ目に戻す。
 *  - serverDefault: 画面の幅が分からないときの件数
 *  - resetOnFirstMeasure: 表示直後の計測で件数が変わったときも1ページ目に戻すか
 */
export default function useAutoItemsPerPage({ serverDefault, setPage, resetOnFirstMeasure }) {
  const [itemsPerPage, setItemsPerPage] = useState(computeItemsPerPage(serverDefault));
  const canResetPageRef = useRef(resetOnFirstMeasure);

  useEffect(() => {
    const onResize = () => {
      const next = computeItemsPerPage(serverDefault);
      setItemsPerPage((prev) => {
        // Reset pagination only when the breakpoint changes (mobile address bar resize shouldn't).
        if (prev === next) return prev;
        if (canResetPageRef.current) setPage(1);
        return next;
      });
    };
    window.addEventListener('resize', onResize);
    onResize();
    canResetPageRef.current = true;
    return () => window.removeEventListener('resize', onResize);
  }, [serverDefault, setPage]);

  return itemsPerPage;
}
