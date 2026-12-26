// 日本語の種・植物ページに共通の枠: head、サイトのヘッダー、よくある疑問。
import { SITE_LOGO_SRC } from '../../../../src/utils/siteBrand.js';
import { GA_HEAD_TAGS, JA_DEFERRED_ADS_SCRIPT } from '../ads.mjs';
import { ADSENSE_CLIENT, BASE_ORIGIN, DEFAULT_SOCIAL_IMAGE_PATH, META_STYLE_PATH } from '../config.mjs';
import { escapeHtml, renderJsonLd } from '../html.mjs';

// 写真のないページの共有画像はサイト共通の蛾の写真。その種・植物の写真と誤解させない説明にする
const DEFAULT_SOCIAL_IMAGE_ALT = '昆虫植物図鑑のサイト共通画像（アオモンギンセダカモクメ）';

export function buildExplorerSearchPath(tab, query) {
  const params = new URLSearchParams();
  params.set('tab', tab);
  if (query) params.set('q', query);
  return `/?${params.toString()}`;
}

export function buildWebPageData({ url, title, description, entityId, imageObject = null }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url,
    name: title,
    description,
    inLanguage: 'ja',
    isPartOf: {
      '@type': 'WebSite',
      name: '昆虫植物図鑑',
      url: `${BASE_ORIGIN}/`,
    },
    mainEntity: {
      '@id': entityId,
    },
  };

  if (imageObject) {
    data.primaryImageOfPage = imageObject;
  }

  return data;
}

/**
 * 種・植物ページの head。文章はそのまま受け取り、ここでエスケープする。
 * pageUrl だけは渡された表記で出す（種のURLには「D'Anthoine」のような「'」を含む公開済みのものがある）。
 * photoPath が空のページの共有画像は、サイト共通の画像になる（photoAlt は使わない）。
 * heroPreloadHtml を渡すと、中身が空でも1行分の場所を取る。
 */
export function renderProfileHead({
  robotsContent,
  title,
  description,
  keywords,
  ogDescription,
  pageUrl,
  enAlternateHtml,
  heroPreloadHtml = null,
  photoPath,
  photoAlt,
  webPageData,
  entityData,
  breadcrumbData,
  faqData,
}) {
  const safeTitle = escapeHtml(title);
  const safeOgDescription = escapeHtml(ogDescription);
  const socialImageUrl = `${BASE_ORIGIN}${photoPath || DEFAULT_SOCIAL_IMAGE_PATH}`;
  const safeImageAlt = escapeHtml(photoPath ? photoAlt : DEFAULT_SOCIAL_IMAGE_ALT);
  const preloadLine = heroPreloadHtml === null ? '' : `\n  ${heroPreloadHtml}`;
  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${robotsContent}">
  ${GA_HEAD_TAGS}
  <!-- Google AdSense account verification -->
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  ${JA_DEFERRED_ADS_SCRIPT}
  <title>${safeTitle}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="keywords" content="${escapeHtml(keywords)}">
  <link rel="canonical" href="${pageUrl}">
  <link rel="alternate" hreflang="ja" href="${pageUrl}">
  ${enAlternateHtml}<link rel="alternate" hreflang="x-default" href="${pageUrl}">
  <link rel="stylesheet" href="${META_STYLE_PATH}">${preloadLine}

  <!-- Open Graph -->
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeOgDescription}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:image" content="${socialImageUrl}">
  <meta property="og:image:alt" content="${safeImageAlt}">
  <meta property="og:site_name" content="昆虫植物図鑑">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeOgDescription}">
  <meta name="twitter:image" content="${socialImageUrl}">
  <meta name="twitter:image:alt" content="${safeImageAlt}">
  
  <!-- Enhanced Structured Data -->
  ${webPageData ? `<script type="application/ld+json">${renderJsonLd(webPageData)}</script>` : ''}
  <script type="application/ld+json">${renderJsonLd(entityData)}</script>
  <script type="application/ld+json">${renderJsonLd(breadcrumbData)}</script>
  ${faqData ? `<script type="application/ld+json">${renderJsonLd(faqData)}</script>` : ''}
</head>`;
}

// 図鑑への入口のリンクは、行き先を渡したページにだけ出す（一覧ページには無い）
export function renderSiteHeader({ linkHref = '', linkLabel = '' } = {}) {
  const linkHtml = linkHref
    ? `\n      <a href="${escapeHtml(linkHref)}" class="meta-site-header-link">${escapeHtml(linkLabel)}</a>`
    : '';
  return `  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/" class="meta-site-logo" aria-label="昆虫植物図鑑 トップへ">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">昆虫植物図鑑</span>
      </a>${linkHtml}
    </div>
  </header>`;
}

export function renderFaqSection(items) {
  if (items.length === 0) return '';
  return `
      <section class="description">
        <h3>よくある疑問</h3>
        <dl>
          ${items.map((item) => `
          <dt>${escapeHtml(item.question)}</dt>
          <dd>${escapeHtml(item.answer)}</dd>`).join('')}
        </dl>
      </section>`;
}
