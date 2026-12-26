import { useCallback, useState } from 'react';

/** まだ幅を測っていないとき（ビルド時の描画や、一覧の外で使うカード）の値 */
export const UNMEASURED_COLUMN = { width: 0, isWide: false };

const measureColumn = (grid) => {
  const card = grid.firstElementChild;
  if (!card || !card.offsetWidth) return UNMEASURED_COLUMN;
  const rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
  return { width: card.offsetWidth / rem, isWide: window.matchMedia('(min-width: 640px)').matches };
};

/**
 * 一覧の1列の幅（rem）と、sm以上の画面かどうか。どのカードも同じ幅なので、先頭の1枚だけを測る。
 * 返した ref を一覧の grid に付ける。描画の前に測るため、名前の数があとから変わって見えることはない。
 */
export default function useCardColumn() {
  const [column, setColumn] = useState(UNMEASURED_COLUMN);
  const gridRef = useCallback((grid) => {
    if (!grid) return undefined;
    const update = () => {
      const next = measureColumn(grid);
      setColumn((prev) => (prev.width === next.width && prev.isWide === next.isWide ? prev : next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);
  return [gridRef, column];
}
