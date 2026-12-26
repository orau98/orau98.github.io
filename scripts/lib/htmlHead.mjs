// SEO 監査（audit-seo）が HTML の head を読む関数。値が無いときは空文字か空の配列を返す。
// ページを作る側では使わない。監査は、生成とは別の読み方で確かめるためにある。

export const getTags = (html, tagName) =>
  html.match(new RegExp(`<${tagName}\\b[^>]*>`, 'gi')) || [];

export const decodeHtmlAttribute = (value) =>
  String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number.parseInt(code, 10)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');

export const parseAttributes = (tag) => {
  const attrs = {};
  tag.replace(/([:@\w-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, key, _quoted, dq, sq) => {
    attrs[key.toLowerCase()] = decodeHtmlAttribute(dq ?? sq ?? '');
    return '';
  });
  return attrs;
};

export const getTitle = (html) => {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? match[1].trim() : '';
};

export const getMetaContent = (html, attrName, attrValue) => {
  const needleName = String(attrName || '').toLowerCase();
  const needleValue = String(attrValue || '');
  for (const tag of getTags(html, 'meta')) {
    const attrs = parseAttributes(tag);
    if (attrs[needleName] === needleValue) {
      return String(attrs.content || '').trim();
    }
  }
  return '';
};

export const getLinkHref = (html, relValue) => {
  const targetRel = String(relValue || '').toLowerCase();
  for (const tag of getTags(html, 'link')) {
    const attrs = parseAttributes(tag);
    if (String(attrs.rel || '').toLowerCase() === targetRel) {
      return String(attrs.href || '').trim();
    }
  }
  return '';
};

export const getAlternateLinks = (html) => {
  const links = [];
  for (const tag of getTags(html, 'link')) {
    const attrs = parseAttributes(tag);
    if (String(attrs.rel || '').toLowerCase() !== 'alternate') continue;
    const hreflang = String(attrs.hreflang || '').trim().toLowerCase();
    const href = String(attrs.href || '').trim();
    if (hreflang && href) links.push({ hreflang, href });
  }
  return links;
};

export const getMetaHttpEquivContent = (html, httpEquivValue) => {
  const targetEquiv = String(httpEquivValue || '').toLowerCase();
  for (const tag of getTags(html, 'meta')) {
    const attrs = parseAttributes(tag);
    if (String(attrs['http-equiv'] || '').toLowerCase() === targetEquiv) {
      return String(attrs.content || '').trim();
    }
  }
  return '';
};

export const getJsonLdCount = (html) =>
  (html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>/gi) || []).length;

export const getJsonLdBlocks = (html) =>
  Array.from(html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi))
    .map((match) => match[1].trim())
    .filter(Boolean);
