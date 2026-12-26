// 生成した HTML から読んだ文字列の、5種類の文字参照を元の文字へ戻す。
// &amp; は最後に戻す（先に戻すと、&amp;lt; が < まで二重に戻る）。
// 公開物の検査（smoke-dist・audit-seo・smoke-browser）は、生成とは別の読み方で確かめるため使わない。
export const decodeHtmlEntities = (value = '') => String(value)
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');
