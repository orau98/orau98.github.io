// 静的HTML（SPAルーター外）として配信されるパスの判定。
// 静的パスに入ったら location.replace するセーフティネット（hooks/useStaticDocumentNavigation.js）と、
// 静的パスへのリンクだけフル遷移にするクリックの判定（utils/documentNavigation.js）で共有する。
const STATIC_DOCUMENT_PATHS = new Set(['/sitemap.html']);
const STATIC_DOCUMENT_PREFIXES = ['/meta/', '/en/meta/', '/sitemap/'];

export const isStaticDocumentPath = (pathname = '') => {
  const value = String(pathname || '').trim();
  if (!value) return false;
  if (STATIC_DOCUMENT_PATHS.has(value)) return true;
  return STATIC_DOCUMENT_PREFIXES.some((prefix) => value.startsWith(prefix));
};
