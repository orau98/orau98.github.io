/** 一覧の先頭までスクロールする。onlyIfAbove なら、先頭が画面の上に隠れているときだけ動かす */
export const scrollToListTop = (listTopRef, { onlyIfAbove = false } = {}) => {
  window.requestAnimationFrame(() => {
    const target = listTopRef.current || document.getElementById('explorer-results');
    if (!target) return;
    if (onlyIfAbove && target.getBoundingClientRect().top >= 0) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
};
