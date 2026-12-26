// 日本語の一覧ページ（/meta/{種別}/）に共通の枠と、載せるページの条件・並び順。
import fs from 'fs';
import { hasNoindexRobotsMeta } from '../../metaPageLinks.mjs';
import { ADSENSE_HEAD_TAGS, GA_HEAD_TAGS } from '../ads.mjs';
import { BASE_ORIGIN, META_STYLE_PATH } from '../config.mjs';
import { renderSiteHeader } from './pageShell.mjs';

const HUB_STYLES = `  <style>
    .family-group { margin-bottom: 1.5rem; }
    .family-group h2, .family-group h3 { font-size: 1rem; font-weight: bold; padding: 0.4rem 0.75rem; background: var(--color-bg-secondary, #f5f5f5); border-left: 4px solid var(--color-accent, #4caf50); margin-bottom: 0.5rem; }
    .species-list { list-style: none; columns: 3; gap: 1rem; line-height: 1.85; padding: 0; }
    @media (max-width: 600px) { .species-list { columns: 2; } }
    .species-list li a { text-decoration: none; color: var(--color-link, #1976d2); }
    .species-list li a:hover { text-decoration: underline; }
    .index-summary { margin-bottom: 1.5rem; padding: 0.75rem 1rem; background: var(--color-bg-card, #fff); border: 1px solid var(--color-border, #ddd); border-radius: 8px; }
    .lookup-section { margin: 0 0 2rem; }
    .lookup-section > h2 { margin: 0 0 0.65rem; font-size: 1.35rem; }
    .lookup-lead { margin: 0 0 1rem; line-height: 1.75; }
    .record-scope-note { margin: 0 0 1.25rem; padding: 0.75rem 1rem; border-left: 4px solid #c78b19; background: #fff8e7; line-height: 1.7; }
    .featured-host-plants { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.65rem; padding: 0; margin: 0 0 1.5rem; }
    .featured-host-plants a { display: flex; justify-content: space-between; gap: 0.75rem; height: 100%; padding: 0.75rem; border: 1px solid var(--color-border, #ddd); border-radius: 8px; color: var(--color-link, #1976d2); text-decoration: none; background: var(--color-bg-card, #fff); }
    .featured-host-plants a:hover { text-decoration: underline; border-color: var(--color-accent, #4caf50); }
    .host-plant-count { white-space: nowrap; color: var(--color-text-secondary, #555); font-variant-numeric: tabular-nums; }
    .host-plant-filter-label { display: block; margin-bottom: 0.35rem; font-weight: bold; }
    .host-plant-filter { width: min(100%, 32rem); min-height: 44px; padding: 0.65rem 0.75rem; border: 1px solid var(--color-border, #bbb); border-radius: 7px; font: inherit; }
    .host-plant-filter:focus { outline: 3px solid rgba(25, 118, 210, 0.25); border-color: var(--color-link, #1976d2); }
    .host-plant-result-count { margin: 0.65rem 0; color: var(--color-text-secondary, #555); }
    .host-plant-directory { max-height: 34rem; overflow: auto; border: 1px solid var(--color-border, #ddd); border-radius: 8px; background: var(--color-bg-card, #fff); }
    .host-plant-directory-list { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; margin: 0; padding: 0; }
    .host-plant-directory-item { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.55rem 0.7rem; border-bottom: 1px solid var(--color-border, #eee); }
    .host-plant-directory-item a { color: var(--color-link, #1976d2); text-decoration: none; }
    .host-plant-directory-item a:hover { text-decoration: underline; }
    .pager { margin: 1.5rem 0; }
    .pager-inner { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; }
    .pager a, .pager span { min-width: 2rem; text-align: center; padding: 0.3rem 0.55rem; border: 1px solid var(--color-border, #ddd); border-radius: 6px; text-decoration: none; font-size: 0.9rem; color: var(--color-link, #1976d2); }
    .pager span[aria-current="page"] { font-weight: 700; background: var(--color-accent, #4caf50); color: #fff; border-color: var(--color-accent, #4caf50); }
    @media (max-width: 760px) {
      .featured-host-plants, .host-plant-directory-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 480px) {
      .featured-host-plants, .host-plant-directory-list { grid-template-columns: 1fr; }
    }
  </style>`;

// 50音順比較
export const compareJapanese = (a, b) => a.localeCompare(b, 'ja');

// 書き出し済みのページを読んで確かめる。無いページと noindex のページは一覧に載せない
export function isGeneratedMetaPageIndexable(filePath) {
  try {
    if (!fs.existsSync(filePath)) return false;
    return !hasNoindexRobotsMeta(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return false;
  }
}

// 構造化データに入れるのは、そのページの先頭100件まで
function buildListData({ name, description, url, items, totalCount, startPosition }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
    inLanguage: 'ja',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: totalCount,
      itemListElement: items.slice(0, 100).map((item, index) => ({
        '@type': 'ListItem',
        position: startPosition + index + 1,
        item: {
          '@type': 'WebPage',
          name: item.name,
          url: `${BASE_ORIGIN}${item.href}`,
        },
      })),
    },
  };
}

/**
 * 一覧ページの文書全体。文章とHTMLは受け取った表記のまま出す。
 * listItems はそのページに載せる { name, href }。分割した一覧では totalCount に全体の件数、
 * startPosition に前のページまでの件数を渡す。
 * scriptHtml を渡すと、中身が空でも1行分の場所を取る。
 */
export function renderHubDocument({
  title,
  heading,
  description,
  url,
  prevUrl = '',
  nextUrl = '',
  listItems,
  totalCount = listItems.length,
  startPosition = 0,
  summary,
  mainHtml,
  scriptHtml = null,
}) {
  const listData = buildListData({ name: heading, description, url, items: listItems, totalCount, startPosition });
  const prevLink = prevUrl ? `\n  <link rel="prev" href="${prevUrl}">` : '';
  const nextLink = nextUrl ? `\n  <link rel="next" href="${nextUrl}">` : '';
  const bodyEnd = scriptHtml === null ? '' : `\n${scriptHtml}`;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="index, follow">
  ${GA_HEAD_TAGS}
  ${ADSENSE_HEAD_TAGS}
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${url}">${prevLink}${nextLink}
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="昆虫植物図鑑">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <script type="application/ld+json">${JSON.stringify(listData, null, 2)}</script>
  <link rel="stylesheet" href="${META_STYLE_PATH}">
${HUB_STYLES}
</head>
<body>
${renderSiteHeader()}
  <div class="meta-page">
    <header class="meta-header">
      <h1>${heading}</h1>
    </header>
    <main>
      <p class="index-summary">${summary}</p>
${mainHtml}
    </main>
    <section class="navigation">
      <a href="/" class="back-link">図鑑トップへ</a>
    </section>
  </div>${bodyEnd}
</body>
</html>`;
}
