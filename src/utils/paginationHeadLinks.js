const appendPageLink = (rel, page, pageParam) => {
  const url = new URL(window.location.href);
  // 1ページ目のURLにはページ番号を付けない
  url.searchParams.delete(pageParam);
  if (page > 1) url.searchParams.set(pageParam, String(page));
  const link = document.createElement('link');
  link.rel = rel;
  link.href = url.toString();
  document.head.appendChild(link);
};

/** 前後のページを検索エンジンに伝える link 要素（rel="prev" / "next"）を、今のURLから作り直す */
export const updatePrevNextLinks = ({ pageParam, activePage, totalPages }) => {
  document
    .querySelectorAll('link[rel="prev"], link[rel="next"]')
    .forEach((n) => n.remove());
  if (activePage > 1) appendPageLink('prev', activePage - 1, pageParam);
  if (activePage < totalPages) appendPageLink('next', activePage + 1, pageParam);
};
