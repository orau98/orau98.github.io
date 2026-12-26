// 英語ページに共通の枠: head とサイトのヘッダー。文章はそのまま受け取り、ここでエスケープする。
import { SITE_LOGO_SRC } from '../../../../src/utils/siteBrand.js';
import { EN_SITE_NAME } from '../../englishNaming.mjs';
import { ADSENSE_HEAD_TAGS, EN_DEFERRED_ADS_SCRIPT, GA_HEAD_TAGS } from '../ads.mjs';
import { ADSENSE_CLIENT, BASE_ORIGIN, DEFAULT_SOCIAL_IMAGE_PATH, META_STYLE_PATH } from '../config.mjs';
import { buildRobotsContent, escapeHtml, renderJsonLd } from '../html.mjs';
import { sitePathExists } from './siteFiles.mjs';

// 写真のないページの共有画像はサイト共通の蛾の写真。その種・植物の写真と誤解させない説明にする
const DEFAULT_SOCIAL_IMAGE_ALT = 'Default image of Insects and Host Plants of Japan (Cucullia argentea)';

// 日本語ページが無いときは、英語ページを既定の言語（x-default）にする
function renderAlternateLinks(japanesePath, englishPath) {
  return [
    japanesePath
      ? `<link rel="alternate" hreflang="ja" href="${BASE_ORIGIN}${escapeHtml(japanesePath)}">`
      : '',
    `<link rel="alternate" hreflang="en" href="${BASE_ORIGIN}${escapeHtml(englishPath)}">`,
    `<link rel="alternate" hreflang="x-default" href="${BASE_ORIGIN}${escapeHtml(japanesePath || englishPath)}">`,
  ].filter(Boolean).join('\n  ');
}

/**
 * 種・植物ページの head。
 * photoPath が空のページの共有画像は、サイト共通の画像になる（photoAlt は使わない）。
 */
export function renderProfileHead({
  robotsContent,
  title,
  description,
  keywords,
  englishPagePath,
  japanesePagePath,
  photoPath,
  photoAlt,
  structuredData,
}) {
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const existingJapanesePath = japanesePagePath && sitePathExists(japanesePagePath) ? japanesePagePath : '';
  const socialImageUrl = `${BASE_ORIGIN}${photoPath || DEFAULT_SOCIAL_IMAGE_PATH}`;
  const socialImageAlt = photoPath ? photoAlt : DEFAULT_SOCIAL_IMAGE_ALT;
  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${escapeHtml(robotsContent)}">
  ${GA_HEAD_TAGS}
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="keywords" content="${escapeHtml(keywords)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  ${renderAlternateLinks(existingJapanesePath, englishPagePath)}
  <link rel="stylesheet" href="${META_STYLE_PATH}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(socialImageUrl)}">
  <meta property="og:image:alt" content="${escapeHtml(socialImageAlt)}">
  <meta property="og:site_name" content="${escapeHtml(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(socialImageUrl)}">
  <meta name="twitter:image:alt" content="${escapeHtml(socialImageAlt)}">
  ${structuredData.map((data) => `<script type="application/ld+json">${renderJsonLd(data)}</script>`).join('\n  ')}
  ${EN_DEFERRED_ADS_SCRIPT}
</head>`;
}

// トップと一覧ページの head。言語違いのページへのリンクは、japanesePagePath を渡したとき（トップ）だけ入れる
export function renderListHead({ title, description, englishPagePath, japanesePagePath = '', structuredData }) {
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const alternateLines = japanesePagePath ? `\n  ${renderAlternateLinks(japanesePagePath, englishPagePath)}` : '';
  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${buildRobotsContent(true)}">
  ${GA_HEAD_TAGS}
  ${ADSENSE_HEAD_TAGS}
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">${alternateLines}
  <link rel="stylesheet" href="${META_STYLE_PATH}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:site_name" content="${escapeHtml(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <script type="application/ld+json">${renderJsonLd(structuredData)}</script>
</head>`;
}

// 日本語ページへのリンクは、行き先を渡したページにだけ出す（一覧ページには無い）
export function renderSiteHeader({ linkHref = '', linkLabel = '' } = {}) {
  const linkHtml = linkHref
    ? `\n      <a href="${escapeHtml(linkHref)}" class="meta-site-header-link">${escapeHtml(linkLabel)}</a>`
    : '';
  return `  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/en/" class="meta-site-logo" aria-label="${escapeHtml(EN_SITE_NAME)} home">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">${escapeHtml(EN_SITE_NAME)}</span>
      </a>${linkHtml}
    </div>
  </header>`;
}

// 食草ガイドは廃止したため、種・植物ページからガイドへの逆リンクは生成しない（no-op）。
// 本文の差し込み位置は残す。行ごと消すと、公開済みの全ページの空白が変わる。
export const renderHostPlantGuideLinks = () => '';
