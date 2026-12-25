#!/usr/bin/env node
// Remove non-public/development artifacts from the built output to keep Pages lean
import fs from 'fs';
import path from 'path';
import { getReservedInsectRouteOwner } from '../src/utils/insectScientificName.js';
import { stripPrerenderedAds } from '../src/utils/prerenderedSnapshot.js';
import { RETAINED_INSECT_JPEGS as RETAINED_INSECT_JPEG_LIST } from './lib/imageAssetConstants.mjs';
import { ROUTE_PRELOAD_ATTRIBUTE, stripHomeOnlyPreloads } from './lib/earlyRouteResources.mjs';
import { mergePlantEntries } from '../src/utils/plantListMerge.js';
import { buildPlantPath, FORMER_PLANT_ROUTES, getFormerPlantTarget, getFormerPlantMetaPaths } from '../src/utils/siteTaxonomy.js';
import { loadProfileRenderer } from './lib/loadProfileRenderer.mjs';
import { createProfileRenderData } from './lib/profileRenderData.mjs';
import { createProfileIconSprite } from './lib/profileIconSprite.mjs';
import { createProfileMarkupCompactor } from './lib/compactProfileMarkup.mjs';
import { compactLegacyProfileHead, compactSocialCards } from './lib/compactLegacyProfileHead.mjs';
import { isIndexablePlantProfile } from './lib/dataLiteBuilders.mjs';
import { hasReviewedAodamoIdentity } from './lib/aodamoReviewedRoutes.mjs';

// Keep a small margin below GitHub Pages' 1 GiB published-site limit.
const MAX_PAGES_DIST_BYTES = 980 * 1024 * 1024;
const BASE_ORIGIN = process.env.BASE_ORIGIN || 'https://orau98.github.io';
const EN_SITE_NAME = 'Insects and Host Plants of Japan';
const EN_HOME_DESCRIPTION = 'Explore insects and host plants recorded in Japan. Search moths, butterflies, beetles, bark beetles, aphids, and host plants by scientific name, Japanese name, plant name, or taxonomy.';
const EN_HOME_KEYWORDS = 'Japanese insects, host plants, larval host plants, moths, butterflies, beetles, bark beetles, aphids, plant-insect relationships, Japan biodiversity, scientific names';
const DEFAULT_SOCIAL_IMAGE_URL = `${BASE_ORIGIN}/images/resized/insects/Cucullia_argentea.1024.jpg`;
const RETAINED_INSECT_JPEGS = new Set(RETAINED_INSECT_JPEG_LIST);
const DEFAULT_SOCIAL_IMAGE_ALT_EN = 'Cucullia argentea on Insects and Host Plants of Japan';
const ADSENSE_CLIENT = process.env.VITE_ADSENSE_CLIENT || 'ca-pub-6982051533473293';
const ADSENSE_SCRIPT_URL = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
const EN_HOME_NOSCRIPT = `    <noscript>
      <section style="max-width: 960px; margin: 24px auto; padding: 16px; border: 1px solid #dbe4ea; border-radius: 8px; background: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.7;">
        <h1 style="font-size: 1.4rem; margin: 0 0 8px; color: #047857;">Insects and Host Plants of Japan</h1>
        <p style="margin: 0 0 10px; color: #0f172a;">Explore insects and host plants recorded in Japan. The full interactive search needs JavaScript, but static English entry pages are available below.</p>
        <section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px;">
          <div>
            <h2 style="font-size: 1rem; margin: 0 0 6px; color: #064e3b;">Browse insects</h2>
            <ul style="margin: 0 0 0 18px; padding: 0;">
              <li><a href="/en/moth/">Insect search</a></li>
            </ul>
          </div>
          <div>
            <h2 style="font-size: 1rem; margin: 0 0 6px; color: #064e3b;">Browse plants</h2>
            <ul style="margin: 0 0 0 18px; padding: 0;">
              <li><a href="/en/plant/">Plant search</a></li>
            </ul>
          </div>
          <div>
            <h2 style="font-size: 1rem; margin: 0 0 6px; color: #064e3b;">Interactive tools</h2>
            <ul style="margin: 0 0 0 18px; padding: 0;">
              <li><a href="/en/moth/">Insect search</a></li>
              <li><a href="/en/plant/">Plant search</a></li>
              <li><a href="/en/quiz/">Four-choice quiz</a></li>
            </ul>
          </div>
        </section>
      </section>
    </noscript>`;
const EN_HOME_STRUCTURED_DATA = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${BASE_ORIGIN}/en/#website`,
    name: EN_SITE_NAME,
    alternateName: ['InsectPlantDB', 'Japanese insects and host plants'],
    description: EN_HOME_DESCRIPTION,
    url: `${BASE_ORIGIN}/en/`,
    image: DEFAULT_SOCIAL_IMAGE_URL,
    inLanguage: 'en',
    isAccessibleForFree: true,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${BASE_ORIGIN}/en/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: EN_SITE_NAME,
    alternateName: ['InsectPlantDB'],
    url: `${BASE_ORIGIN}/en/`,
    logo: `${BASE_ORIGIN}/favicon-192.png`,
    sameAs: [
      'https://www.instagram.com/onychodactylus_nipponoborealis/',
    ],
  },
  {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'SiteNavigationElement', name: 'Insects', url: `${BASE_ORIGIN}/en/moth/` },
      { '@type': 'SiteNavigationElement', name: 'Plants', url: `${BASE_ORIGIN}/en/plant/` },
      { '@type': 'SiteNavigationElement', name: 'Four-choice quiz', url: `${BASE_ORIGIN}/en/quiz/` },
    ],
  },
];
const SPA_ROUTE_INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const SPA_ROUTE_NOINDEX_ROBOTS = 'noindex, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const SPA_ROUTE_SHELLS = [
  {
    segments: ['en'],
    lang: 'en',
    title: EN_SITE_NAME,
    description: EN_HOME_DESCRIPTION,
    canonicalPath: '/en/',
    alternates: [
      { hreflang: 'ja', path: '/' },
      { hreflang: 'en', path: '/en/' },
      { hreflang: 'x-default', path: '/' },
    ],
    appName: EN_SITE_NAME,
    appleTitle: EN_SITE_NAME,
    ogTitle: EN_SITE_NAME,
    ogDescription: EN_HOME_DESCRIPTION,
    siteName: EN_SITE_NAME,
    author: EN_SITE_NAME,
    keywords: EN_HOME_KEYWORDS,
    ogLocale: 'en_US',
    imageAlt: DEFAULT_SOCIAL_IMAGE_ALT_EN,
    noscriptHtml: EN_HOME_NOSCRIPT,
    structuredData: EN_HOME_STRUCTURED_DATA,
    requireAdsenseScript: true,
  },
  // 一覧ハブ（SPAの実ルート）。シェルが無いと GitHub Pages は noindex の
  // 404.html で応答し、検索エンジンからの着地ページとして機能しない。
  // 実体はディレクトリ（配下に種別シェルが入る）のため、canonical・hreflang は
  // quiz と同様に末尾スラッシュ付きへ統一する。
  {
    segments: ['moth'],
    lang: 'ja',
    title: '昆虫から食草を検索｜蛾・蝶・甲虫・アブラムシ | 昆虫植物図鑑',
    description: '日本産の蛾・蝶・タマムシ・カミキリムシ・キクイムシ・ハムシ・アブラムシを和名・学名から検索し、幼虫の食草・食樹・寄主植物を調べられます。',
    canonicalPath: '/moth/',
    alternates: [
      { hreflang: 'ja', path: '/moth/' },
      { hreflang: 'en', path: '/en/moth/' },
      { hreflang: 'x-default', path: '/moth/' },
    ],
    ogTitle: '昆虫から食草を検索 | 昆虫植物図鑑',
    ogDescription: '日本産昆虫を和名・学名から検索し、幼虫の食草・寄主植物を調べられます。',
    robotsContent: SPA_ROUTE_INDEX_ROBOTS,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: '昆虫から食草を検索 | 昆虫植物図鑑',
        description: '日本産の蛾・蝶・タマムシ・カミキリムシ・キクイムシ・ハムシ・アブラムシを検索し、幼虫の食草・寄主植物を調べられる検索ページ。',
        url: `${BASE_ORIGIN}/moth/`,
        inLanguage: 'ja',
        isPartOf: { '@type': 'WebSite', name: '昆虫植物図鑑', url: `${BASE_ORIGIN}/` },
      },
    ],
    requireAdsenseScript: true,
  },
  {
    segments: ['plant'],
    lang: 'ja',
    title: '植物から昆虫を逆引き検索｜この植物につく虫 | 昆虫植物図鑑',
    description: '植物名・科名から、その植物を食草・食樹・寄主として利用する蛾・蝶・カミキリムシ・ハムシ・アブラムシなどの昆虫を逆引き検索できます。庭木や野草につく虫調べにも。',
    canonicalPath: '/plant/',
    alternates: [
      { hreflang: 'ja', path: '/plant/' },
      { hreflang: 'en', path: '/en/plant/' },
      { hreflang: 'x-default', path: '/plant/' },
    ],
    ogTitle: '植物から昆虫を逆引き検索 | 昆虫植物図鑑',
    ogDescription: '植物名から、その植物を食草・寄主として利用する昆虫を逆引き検索できます。',
    robotsContent: SPA_ROUTE_INDEX_ROBOTS,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: '植物から昆虫を逆引き検索 | 昆虫植物図鑑',
        description: '植物名・科名から、その植物を利用する昆虫を逆引き検索できる検索ページ。',
        url: `${BASE_ORIGIN}/plant/`,
        inLanguage: 'ja',
        isPartOf: { '@type': 'WebSite', name: '昆虫植物図鑑', url: `${BASE_ORIGIN}/` },
      },
    ],
    requireAdsenseScript: true,
  },
  {
    segments: ['en', 'moth'],
    lang: 'en',
    title: `Insect Search | ${EN_SITE_NAME}`,
    description: 'Search Japanese moths, butterflies, beetles, bark beetles, leaf beetles, and aphids by name and find their larval host plants.',
    canonicalPath: '/en/moth/',
    alternates: [
      { hreflang: 'ja', path: '/moth/' },
      { hreflang: 'en', path: '/en/moth/' },
      { hreflang: 'x-default', path: '/moth/' },
    ],
    appName: EN_SITE_NAME,
    appleTitle: EN_SITE_NAME,
    ogTitle: `Insect Search | ${EN_SITE_NAME}`,
    ogDescription: 'Search Japanese insects by name and find their larval host plants.',
    siteName: EN_SITE_NAME,
    author: EN_SITE_NAME,
    ogLocale: 'en_US',
    imageAlt: DEFAULT_SOCIAL_IMAGE_ALT_EN,
    robotsContent: SPA_ROUTE_INDEX_ROBOTS,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `Insect Search | ${EN_SITE_NAME}`,
        description: 'Search Japanese insects by name and find their larval host plants.',
        url: `${BASE_ORIGIN}/en/moth/`,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: EN_SITE_NAME, url: `${BASE_ORIGIN}/en/` },
      },
    ],
    requireAdsenseScript: true,
  },
  {
    segments: ['en', 'plant'],
    lang: 'en',
    title: `Plant Search | ${EN_SITE_NAME}`,
    description: 'Look up a plant to find the moths, butterflies, beetles, and aphids recorded from it in Japan.',
    canonicalPath: '/en/plant/',
    alternates: [
      { hreflang: 'ja', path: '/plant/' },
      { hreflang: 'en', path: '/en/plant/' },
      { hreflang: 'x-default', path: '/plant/' },
    ],
    appName: EN_SITE_NAME,
    appleTitle: EN_SITE_NAME,
    ogTitle: `Plant Search | ${EN_SITE_NAME}`,
    ogDescription: 'Look up a plant to find the Japanese insects recorded from it.',
    siteName: EN_SITE_NAME,
    author: EN_SITE_NAME,
    ogLocale: 'en_US',
    imageAlt: DEFAULT_SOCIAL_IMAGE_ALT_EN,
    robotsContent: SPA_ROUTE_INDEX_ROBOTS,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `Plant Search | ${EN_SITE_NAME}`,
        description: 'Look up a plant to find the Japanese insects recorded from it.',
        url: `${BASE_ORIGIN}/en/plant/`,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: EN_SITE_NAME, url: `${BASE_ORIGIN}/en/` },
      },
    ],
    requireAdsenseScript: true,
  },
  {
    segments: ['quiz'],
    lang: 'ja',
    title: '4択図鑑 | 昆虫植物図鑑',
    description: '蛾・蝶の幼虫食草を4択で学べる昆虫植物図鑑のクイズ。昆虫から食草、食草から昆虫の双方向で検索練習できます。',
    // 実体は dist/quiz/index.html で、200 を返すのは末尾スラッシュ付きURL。
    // スラッシュなしは GitHub Pages が 301 を返すため、canonical/hreflang は
    // sitemap の登録URL（/quiz/）と同じ形に揃える。
    canonicalPath: '/quiz/',
    alternates: [
      { hreflang: 'ja', path: '/quiz/' },
      { hreflang: 'en', path: '/en/quiz/' },
      { hreflang: 'x-default', path: '/quiz/' },
    ],
    ogTitle: '4択図鑑 | 昆虫植物図鑑',
    ogDescription: '蛾・蝶の幼虫食草を4択で学べるクイズです。',
  },
  {
    segments: ['en', 'quiz'],
    lang: 'en',
    title: 'Four-choice Quiz | Insects and Host Plants of Japan',
    description: 'A four-choice quiz for learning larval host plants of Japanese moths and butterflies in both insect-to-plant and plant-to-insect modes.',
    canonicalPath: '/en/quiz/',
    alternates: [
      { hreflang: 'ja', path: '/quiz/' },
      { hreflang: 'en', path: '/en/quiz/' },
      { hreflang: 'x-default', path: '/quiz/' },
    ],
    ogTitle: 'Four-choice Quiz | Insects and Host Plants of Japan',
    ogDescription: 'Practice moth and butterfly larval host plants with immediate feedback.',
  },
];
const PLANT_PROFILE_ROUTE_SHELL_MARKER = 'window.__PLANT_ROUTE_SHELL__';
const INSECT_PROFILE_ROUTE_SHELL_MARKER = 'window.__INSECT_ROUTE_SHELL__';
const LEGACY_META_COMPATIBILITY_MARKER = 'window.__LEGACY_META_COMPATIBILITY__';
const targets = [
  // Serve only generated responsive insect images on GitHub Pages.
  path.join('dist', 'images', 'insects'),
  // Serve plant photos from responsive derivatives; full-size originals push
  // Pages artifacts over the limit without changing the visible page content.
  path.join('dist', 'images', 'plants'),
  // Development CSV snapshots should remain in the repository, not in Pages output.
  path.join('dist', 'backup'),
  path.join('dist', 'insects.csv.bak.butterfly_subfamily_fix_20260114125318'),
];

// 日本語のトップ・昆虫検索・植物検索だけに、初期HTMLの名前一覧を残す。
const stripDirectoryNavigation = (html) =>
  html.replace(/<nav id="species-directory-nav"[^>]*>[\s\S]*?<\/nav>/, '');

const ensureSpa404 = () => {
  try {
    const indexPath = path.join('dist', 'index.html');
    const targetPath = path.join('dist', '404.html');
    if (!fs.existsSync(indexPath)) return;
    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    const noindexMeta = '    <meta name="robots" content="noindex, follow, max-image-preview:none">\n';
    const fallbackFlag = '    <script>window.__SEO_FORCE_NOINDEX__ = true; window.__IS_SPA_404__ = true;</script>\n';
    const htmlWithNoindex = stripDirectoryNavigation(indexHtml).replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*>/i,
      noindexMeta.trimEnd(),
    );
    // 404 ではトップ専用のデータ（最初の48件）を使わないので先読みしない
    const targetHtml = stripHomeOnlyPreloads(
      htmlWithNoindex.replace('</head>', `${fallbackFlag}  </head>`),
    );
    fs.writeFileSync(targetPath, targetHtml, 'utf8');
    console.log('[postbuild] Synced SPA 404.html from index.html (no redirect hop).');
  } catch (error) {
    console.warn('[postbuild] Failed to sync SPA 404:', error?.message || error);
  }
};

const escapeHtmlAttr = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const escapeHtmlText = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const decodeHtmlEntities = (value = '') => String(value)
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&');

const extractProfileHead = (html = '') => {
  const title = decodeHtmlEntities(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '');
  const readMeta = (attribute, key) => {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const first = new RegExp(`<meta\\s+[^>]*${attribute}=["']${escapedKey}["'][^>]*content=["']([^"']*)["'][^>]*>`, 'i');
    const second = new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*${attribute}=["']${escapedKey}["'][^>]*>`, 'i');
    return decodeHtmlEntities(html.match(first)?.[1] || html.match(second)?.[1] || '');
  };
  const alternateLinks = Array.from(
    html.matchAll(/<link\s+rel=["']alternate["'][^>]*hreflang=["'][^"']+["'][^>]*>/gi),
    (match) => match[0],
  ).join('\n    ');
  const jsonLdScripts = Array.from(
    html.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi),
    ([tag]) => tag.replace(/>([\s\S]*?)<\/script>/i, (_, value) =>
      '>' + JSON.stringify(JSON.parse(value)).replace(/</g, '\\u003c') + '</script>'),
  ).join('\n    ');
  const resourceLinks = Array.from(
    html.matchAll(/<link\b[^>]*\brel=["'](?:stylesheet|preload)["'][^>]*>/gi),
    (match) => match[0],
  )
    // Vite's hashed bundle tags are reinserted from dist/index.html below.
    // Keeping them here as profile resources would duplicate one tag on every
    // postbuild rerun and gradually inflate the Pages artifact.
    .filter((tag) => (
      !/\bhref=["'](?:https:\/\/orau98\.github\.io)?\/assets\/index-[^"']+\.css/i.test(tag) &&
      !/\bhref=["'][^"']*\/meta-styles\.css(?:[?#][^"']*)?["']/i.test(tag) &&
      !/\bdata-profile-styles\b/i.test(tag) &&
      !/\brel=["']preload["']/i.test(tag)
    ))
    .join('\n    ');
  return {
    title,
    description: readMeta('name', 'description'),
    ogTitle: readMeta('property', 'og:title'),
    ogDescription: readMeta('property', 'og:description'),
    ogType: readMeta('property', 'og:type'),
    ogLocale: readMeta('property', 'og:locale'),
    ogImage: readMeta('property', 'og:image'),
    ogImageAlt: readMeta('property', 'og:image:alt'),
    twitterCard: readMeta('name', 'twitter:card'),
    twitterTitle: readMeta('name', 'twitter:title'),
    twitterDescription: readMeta('name', 'twitter:description'),
    twitterImage: readMeta('name', 'twitter:image'),
    twitterImageAlt: readMeta('name', 'twitter:image:alt'),
    alternateLinks,
    jsonLdScripts,
    resourceLinks,
  };
};

// Keep the reference lists, literature and full plant profiles accessible without
// JavaScript. Only the detail components themselves supply the visible opening.
const extractProfileSupplement = (html = '') => {
  const existing = html.match(/<noscript data-profile-supplement>([\s\S]*?)<\/noscript>/i);
  if (existing) return existing[0];
  if (html.includes('data-profile-body=')) return '';
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
  const copy = stripPrerenderedAds(main)
    .replace(/<section class="basic-info">[\s\S]*?<\/section>/gi, section => section.replace(
      /<dt>(?:和名|学名|分類|種類|Scientific name|Japanese name|Family|Order|Genus|Insect group|Group)<\/dt>\s*<dd>[\s\S]*?<\/dd>/gi, ''))
    .replace(/<header\b[^>]*class=["']meta-header["'][^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<section\b[^>]*class=["'](?:image-section|image-gallery)["'][^>]*>[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="description">\s*<h3>(?:よくある疑問|Frequently asked questions|Summary)<\/h3>[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="navigation">[\s\S]*?<\/section>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .trim();
  if (!copy) return '';
  const english = /<html\b[^>]*lang=["']en["']/i.test(html);
  const label = english ? 'Records and references' : '記録と出典';
  const references = copy.replace(/<section class="(?:co-occurring|host-plants|flower-visits|related-insects)">[\s\S]*?<\/section>/gi, compactProfileUrls);
  return `<noscript data-profile-supplement><details class="profile-supplement"><summary>${label}</summary>${references}</details></noscript>`;
};

let profileData;
let profileRenderer;
let profileMarkup;

// Non-ASCII UTF-8 characters in an HTML URL resolve to exactly the same request
// URL as their percent escapes. Reserved ASCII delimiters are never decoded.
const compactProfileUrls = html => html.replace(/\b(href|src|srcset|imagesrcset)="([^"]*)"/gi, (_attr, key, value) =>
  `${key}="${value.replace(/(?:%[89a-f][0-9a-f])+/gi, encoded => {
    try { return decodeURIComponent(encoded); } catch { return encoded; }
  })}"`);

const getProfileMarkup = () => {
  if (profileMarkup) return profileMarkup;
  const indexHtml = fs.readFileSync('dist/index.html', 'utf8');
  const cssPath = indexHtml.match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*href="(\/assets\/index-[^"]+\.css)"/i)?.[1];
  const entry = indexHtml.match(/<script\b[^>]*src="\/assets\/index-([\w-]+)\.js"/i)?.[1];
  if (!cssPath || !entry) throw new Error('Missing built profile CSS or application entry');
  const stylesheet = `/assets/profile-first-paint-${entry}.css`;
  const spritePath = `/assets/i-${entry}.svg`;
  const icons = createProfileIconSprite(spritePath);
  const aliases = createProfileMarkupCompactor(fs.readFileSync(path.join('dist', cssPath), 'utf8'));
  profileMarkup = {
    assetTags: tags => tags.replace(`href="${cssPath}"`, `data-profile-styles href="${stylesheet}"`),
    compact: html => aliases.compact(icons.compact(compactProfileUrls(html
      // The eager <picture> is in the HTML already. React also emits a copy
      // of its URL list as an inline preload when rendering to a string.
      .replace(/<link\b[^>]*\brel="preload"[^>]*\bas="image"[^>]*\/?>/gi, '')
      .replace(/ data-discover="true"/g, ''))))
      .replace(/ class="([A-Za-z_][\w-]*)"(?=[\s>])/g, ' class=$1')
      .replace(/ (aria-hidden|fill|stroke|height|width|stroke-width)="([\w.#-]+)"(?=[\s>])/g, ' $1=$2'),
    writeAssets() {
      fs.writeFileSync(path.join('dist', stylesheet), aliases.stylesheet());
      fs.writeFileSync(path.join('dist', spritePath), icons.svg());
    },
  };
  return profileMarkup;
};

// Strip only inter-tag padding in the head. Spaces in species names, text
// nodes and executable scripts remain significant.
const compactProfileDocument = html => html.replace(/<head>[\s\S]*?<\/head>/i, head =>
  compactSocialCards(head).replace(/(<script\b[^>]*>[\s\S]*?<\/script>|<[^>]+>)\s+(?=<)/gi, '$1'));

const renderProfileRoot = (pathname, kind, profileHtml) => {
  profileData ??= createProfileRenderData('dist');
  const data = profileData.getProfileData(pathname);
  if (!data) throw new Error(`No first-paint data for ${pathname}`);
  const { header, body } = profileRenderer.renderProfileFirstPaint(pathname, data);
  if (!header.includes('<header') || !body.includes('id="basic-info"') || !body.includes('<h1')) {
    throw new Error(`No species detail in the first paint for ${pathname}`);
  }
  const markup = `<div id="root" data-static-profile="${kind}"><div class=""><div data-profile-header="">${header}</div><main id="main-content" data-profile-body="" role="main" tabindex="-1"><div data-prerendered-snapshot="${kind}">${body}</div></main></div></div>`;
  return getProfileMarkup().compact(markup) + extractProfileSupplement(profileHtml);
};

const replaceMetaContent = (html, attr, key, content) => {
  const pattern = new RegExp(
    `<meta\\s+${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+content="[^"]*"\\s*\\/?>`,
    'i',
  );
  const replacement = `<meta ${attr}="${key}" content="${escapeHtmlAttr(content)}">`;
  return html.replace(pattern, replacement);
};

const replaceOrInsertMetaContent = (html, attr, key, content) => {
  const nextHtml = replaceMetaContent(html, attr, key, content);
  if (nextHtml !== html) return nextHtml;
  const replacement = `    <meta ${attr}="${key}" content="${escapeHtmlAttr(content)}">\n  </head>`;
  return html.replace('</head>', replacement);
};

const ensureAdsenseScript = (html) => {
  let nextHtml = replaceOrInsertMetaContent(html, 'name', 'google-adsense-account', ADSENSE_CLIENT);
  if (nextHtml.includes(ADSENSE_SCRIPT_URL)) return nextHtml;
  return nextHtml.replace(
    '</head>',
    `    <script async src="${ADSENSE_SCRIPT_URL}" crossorigin="anonymous"></script>\n  </head>`,
  );
};

const renderJsonLdScript = (payload) =>
  `    <script type="application/ld+json">\n${JSON.stringify(payload, null, 2).replace(/</g, '\\u003c')}\n    </script>`;

const extractSpaAssetTags = (indexHtml) => {
  const headMatch = String(indexHtml || '').match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch?.[1] || '';
  return Array.from(headHtml.matchAll(
    /<link\b[^>]+href="\/assets\/[^"]+"[^>]*>|<script\b[^>]+src="\/assets\/[^"]+"[^>]*>\s*<\/script>/gi,
  ))
    // トップ専用データ（最初の48件）の先読みは詳細ページでは使わない
    .filter((match) => !match[0].includes(`${ROUTE_PRELOAD_ATTRIBUTE}=`))
    .map((match) => `    ${match[0].trim()}`)
    .join('\n');
};

// GA計測は index.html のインラインローダ（gtagスタブ+遅延ロード）が唯一のソース。
// 種・植物のルートシェルは index.html を継承しない独自テンプレートのため、
// これを抽出して埋め込まないと、詳細URL直リンクのセッションが丸ごと未計測になる。
const extractAnalyticsLoaderScript = (indexHtml) => {
  if (!String(indexHtml || '').includes('G-MFEQF99G0H')) return '';
  return '<script defer src="/assets/analytics-loader.js" data-measurement-id="G-MFEQF99G0H" data-send-page-view="false"></script>';
};

const extractThemeBootstrap = (indexHtml) => {
  const script = indexHtml.match(/<script data-theme-bootstrap>[\s\S]*?<\/script>/i)?.[0] || '';
  return script.replace(/^[ \t]+/gm, '');
};

const extractSiteIconTags = (indexHtml) => {
  const headMatch = String(indexHtml || '').match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch?.[1] || '';
  return Array.from(headHtml.matchAll(/<link\b[^>]*>/gi))
    .map((match) => match[0].trim())
    .filter((tag) =>
      /\brel=["'](?:icon|alternate icon|shortcut icon|apple-touch-icon|manifest)["']/i.test(tag),
    )
    .map(tag => tag.replace(/ type="(?:image\/png|image\/svg\+xml)"/i, '').replace(/\s*\/>$/, '>'))
    .join('\n');
};

const replaceJsonLdBlocks = (html, structuredData) => {
  if (!Array.isArray(structuredData) || structuredData.length === 0) return html;
  const scripts = structuredData.map(renderJsonLdScript).join('\n');
  const withoutExistingJsonLd = html.replace(
    /\s*<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi,
    '\n',
  );
  if (/<!-- OGP設定 -->/.test(withoutExistingJsonLd)) {
    return withoutExistingJsonLd.replace(/(\s*<!-- OGP設定 -->)/, `\n${scripts}\n$1`);
  }
  return withoutExistingJsonLd.replace('</head>', `${scripts}\n  </head>`);
};

// index.html には Google Fonts 用の <head><noscript> と、JavaScript 無効時の
// コンテンツ用 <body><noscript> がある。先頭の noscript を単純置換すると
// EN_HOME_NOSCRIPT の <section> が head 内へ入り、それ以降の title/canonical/
// hreflang が HTML パーサーから head metadata として扱われなくなる。
const replaceBodyNoscript = (html, noscriptHtml) => {
  const bodyStart = html.search(/<body\b[^>]*>/i);
  if (bodyStart === -1) return html;

  const beforeBody = html.slice(0, bodyStart);
  const body = html.slice(bodyStart);
  const bodyNoscriptPattern = /<noscript>[\s\S]*?<\/noscript>/i;
  if (bodyNoscriptPattern.test(body)) {
    return `${beforeBody}${body.replace(bodyNoscriptPattern, noscriptHtml)}`;
  }
  return `${beforeBody}${body.replace('</body>', `${noscriptHtml}\n  </body>`)}`;
};

const buildSpaRouteShell = (indexHtml, route) => {
  const canonicalUrl = `${BASE_ORIGIN}${route.canonicalPath}`;
  const alternateLinks = route.alternates
    .map(({ hreflang, path: routePath }) =>
      `    <link rel="alternate" hreflang="${escapeHtmlAttr(hreflang)}" href="${escapeHtmlAttr(`${BASE_ORIGIN}${routePath}`)}">`)
    .join('\n');

  const template = ['/moth/', '/plant/'].includes(route.canonicalPath)
    ? indexHtml
    : stripDirectoryNavigation(indexHtml);
  let html = template
    .replace(/<html\s+lang="[^"]*"/i, `<html lang="${escapeHtmlAttr(route.lang)}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(route.title)}</title>`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*>/i, `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">`)
    .replace(
      /(?:\s*<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="[^"]+"\s*>\n?)+/i,
      `\n${alternateLinks}\n`,
    );

  html = replaceMetaContent(html, 'name', 'description', route.description);
  if (route.robotsContent) {
    html = replaceOrInsertMetaContent(html, 'name', 'robots', route.robotsContent);
  }
  html = replaceMetaContent(html, 'property', 'og:title', route.ogTitle);
  html = replaceMetaContent(html, 'property', 'og:description', route.ogDescription);
  html = replaceMetaContent(html, 'property', 'og:url', canonicalUrl);
  html = replaceMetaContent(html, 'name', 'twitter:title', route.ogTitle);
  html = replaceMetaContent(html, 'name', 'twitter:description', route.ogDescription);
  if (route.keywords) {
    html = replaceMetaContent(html, 'name', 'keywords', route.keywords);
  }
  if (route.author) {
    html = replaceMetaContent(html, 'name', 'author', route.author);
  }
  if (route.appName) {
    html = replaceMetaContent(html, 'name', 'application-name', route.appName);
  }
  if (route.appleTitle) {
    html = replaceMetaContent(html, 'name', 'apple-mobile-web-app-title', route.appleTitle);
  }
  if (route.ogLocale) {
    html = replaceMetaContent(html, 'property', 'og:locale', route.ogLocale);
  }
  if (route.siteName) {
    html = replaceMetaContent(html, 'property', 'og:site_name', route.siteName);
  }
  if (route.imageAlt) {
    html = replaceMetaContent(html, 'property', 'og:image:alt', route.imageAlt);
    html = replaceMetaContent(html, 'name', 'twitter:image:alt', route.imageAlt);
  }
  if (route.noscriptHtml) {
    html = replaceBodyNoscript(html, route.noscriptHtml);
  }
  html = replaceJsonLdBlocks(html, route.structuredData);
  if (route.requireAdsenseScript) {
    html = ensureAdsenseScript(html);
  }
  return html;
};

const ensureSpaRouteShells = () => {
  try {
    const indexPath = path.join('dist', 'index.html');
    if (!fs.existsSync(indexPath)) return;
    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    let count = 0;

    for (const route of SPA_ROUTE_SHELLS) {
      const routeDir = path.join('dist', ...route.segments);
      fs.mkdirSync(routeDir, { recursive: true });
      // 最初の48件の先読みはトップ専用
      fs.writeFileSync(
        path.join(routeDir, 'index.html'),
        stripHomeOnlyPreloads(buildSpaRouteShell(indexHtml, route)),
        'utf8',
      );
      count++;
    }

    console.log(`[postbuild] Synced ${count} SPA route shell(s).`);
  } catch (error) {
    console.warn('[postbuild] Failed to sync SPA route shells:', error?.message || error);
  }
};

const INSECT_PROFILE_ROUTE_SEGMENTS = [
  'moth',
  'butterfly',
  'beetle',
  'longhornbeetle',
  'barkbeetle',
  'leafbeetle',
  'aphid',
];

const INSECT_PROFILE_COLLECTION_KEYS = {
  moth: 'moths',
  butterfly: 'butterflies',
  beetle: 'beetles',
  longhornbeetle: 'longhornbeetles',
  barkbeetle: 'barkbeetles',
  leafbeetle: 'leafbeetles',
  aphid: 'aphids',
};

// 種の静的ページ（メタページ）が宣言する正規URL。同じ言語の昆虫詳細URLのときだけ使う。
const resolveInsectProfileCanonicalUrl = (profileHtml, locale) => {
  const declared = extractCanonicalHref(profileHtml);
  if (!declared) return '';
  let url;
  try {
    url = new URL(declared, BASE_ORIGIN);
  } catch {
    return '';
  }
  if (url.origin !== BASE_ORIGIN) return '';
  const localePrefix = locale === 'en' ? '/en' : '';
  const routePattern = new RegExp(
    `^${localePrefix}/(?:${INSECT_PROFILE_ROUTE_SEGMENTS.join('|')})/[^/]+/$`,
  );
  return routePattern.test(url.pathname) ? url.href : '';
};

const buildInsectProfileRouteShell = ({
  indexHtml,
  routeName,
  routeSegment,
  locale,
  canonicalIndexable,
  profileHtml,
}) => {
  const isEnglish = locale === 'en';
  const siteName = isEnglish ? EN_SITE_NAME : '昆虫植物図鑑';
  const profileHead = extractProfileHead(profileHtml);
  const fallbackTitle = isEnglish
    ? `${routeName} | Insect profile | ${siteName}`
    : `${routeName} | 昆虫詳細 - ${siteName}`;
  const fallbackDescription = isEnglish
    ? `Interactive insect profile for ${routeName}, including host plants, adult season, photographs, and ecological links.`
    : `${routeName}の食草・食樹、発生時期、写真、生態情報、植物との関係を表示する昆虫詳細ページ。`;
  const title = profileHead.title || fallbackTitle;
  const description = profileHead.description || fallbackDescription;
  const canonicalPath = `/${isEnglish ? 'en/' : ''}${routeSegment}/${encodeURIComponent(routeName)}/`;
  // 別名やID違いのURL（同じ種への別の入口）は、その種の静的ページが宣言する正規URLを
  // canonical にする。自分自身を canonical にすると、同じ内容のページが2つの正規URLを持つ。
  const canonicalUrl = resolveInsectProfileCanonicalUrl(profileHtml, locale)
    || new URL(canonicalPath, BASE_ORIGIN).href;
  const robotsContent = canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS;
  const assetTags = getProfileMarkup().assetTags(extractSpaAssetTags(indexHtml));
  if (!assetTags) {
    throw new Error('SPA asset tags are missing from dist/index.html');
  }
  const siteIconTags = extractSiteIconTags(indexHtml);
  if (!siteIconTags) {
    throw new Error('Site icon tags are missing from dist/index.html');
  }
  const analyticsScript = extractAnalyticsLoaderScript(indexHtml);
  if (!analyticsScript) {
    throw new Error('Analytics loader script is missing from dist/index.html');
  }
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: canonicalUrl,
    inLanguage: locale,
    isPartOf: {
      '@type': 'WebSite',
      name: siteName,
      url: `${BASE_ORIGIN}${isEnglish ? '/en/' : '/'}`,
    },
  };

  return compactProfileDocument(`<!doctype html>
<html lang="${escapeHtmlAttr(locale)}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
${extractThemeBootstrap(indexHtml)}
${siteIconTags}
    <title>${escapeHtmlText(title)}</title>
    <meta name="description" content="${escapeHtmlAttr(description)}">
    <meta name="robots" content="${escapeHtmlAttr(robotsContent)}">
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">
    ${profileHead.alternateLinks}
    <meta property="og:title" content="${escapeHtmlAttr(profileHead.ogTitle || title)}">
    <meta property="og:description" content="${escapeHtmlAttr(profileHead.ogDescription || description)}">
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}">
    <meta property="og:type" content="${escapeHtmlAttr(profileHead.ogType || 'article')}">
    ${profileHead.ogLocale ? `<meta property="og:locale" content="${escapeHtmlAttr(profileHead.ogLocale)}">` : ''}
    ${profileHead.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(profileHead.ogImage)}">` : ''}
    ${profileHead.ogImageAlt ? `<meta property="og:image:alt" content="${escapeHtmlAttr(profileHead.ogImageAlt)}">` : ''}
    <meta name="twitter:card" content="${escapeHtmlAttr(profileHead.twitterCard || 'summary_large_image')}">
    <meta name="twitter:title" content="${escapeHtmlAttr(profileHead.twitterTitle || title)}">
    <meta name="twitter:description" content="${escapeHtmlAttr(profileHead.twitterDescription || description)}">
    ${profileHead.twitterImage ? `<meta name="twitter:image" content="${escapeHtmlAttr(profileHead.twitterImage)}">` : ''}
    ${profileHead.twitterImageAlt ? `<meta name="twitter:image:alt" content="${escapeHtmlAttr(profileHead.twitterImageAlt)}">` : ''}
${profileHead.jsonLdScripts || renderJsonLdScript(structuredData)}
    ${profileHead.resourceLinks}
    <script>${canonicalIndexable ? '' : 'window.__SEO_FORCE_NOINDEX__ = true; '}${INSECT_PROFILE_ROUTE_SHELL_MARKER} = true;</script>
    ${analyticsScript}
${assetTags}
  </head>
  <body>
    ${renderProfileRoot(canonicalPath, 'insect', profileHtml)}
  </body>
</html>
`);
};

// The generators create route inventories before Vite knows the hashed asset
// names. Replace those intermediate redirect files with lightweight SPA entry
// shells so a direct visit or reload keeps the same React detail experience.
const extractCanonicalHref = (html = '') => String(html || '').match(
  /<link\s+rel=["']canonical["']\s+href=(?:"([^"]+)"|'([^']+)')/i,
)?.slice(1).find(Boolean) || '';

const ensureInsectProfileRouteShells = () => {
  try {
    const indexPath = path.join('dist', 'index.html');
    if (!fs.existsSync(indexPath)) return;
    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    const routeGroups = [
      ...INSECT_PROFILE_ROUTE_SEGMENTS.map((segment) => ({
        baseDir: path.join('dist', segment),
        locale: 'ja',
        routeSegment: segment,
        collectionKey: INSECT_PROFILE_COLLECTION_KEYS[segment],
      })),
      ...INSECT_PROFILE_ROUTE_SEGMENTS.map((segment) => ({
        baseDir: path.join('dist', 'en', segment),
        locale: 'en',
        routeSegment: segment,
        collectionKey: INSECT_PROFILE_COLLECTION_KEYS[segment],
      })),
    ];
    let englishLegacyRouteMap = {};
    try {
      englishLegacyRouteMap = JSON.parse(
        readTextIfExists(path.join('dist', 'seo-route-map.insects.json')) || '{}',
      );
    } catch {}
    let count = 0;
    let preservedTaxonomyRedirects = 0;

    for (const { baseDir, locale, routeSegment, collectionKey } of routeGroups) {
      if (!fs.existsSync(baseDir)) continue;
      let routeInventory = [];
      try {
        routeInventory = JSON.parse(
          readTextIfExists(
            path.join('dist', 'assets', 'data-lite', `${collectionKey}.json`),
          ) || '[]',
        );
      } catch {}
      const routeToId = new Map();
      for (const insect of routeInventory) {
        for (const candidate of [insect.routeName, insect.name, insect.id]) {
          const key = String(candidate || '').trim();
          const reservedId = getReservedInsectRouteOwner(routeSegment,key);
          if (reservedId && insect.id !== reservedId) continue;
          if (key && !routeToId.has(key)) routeToId.set(key, insect.id);
        }
      }
      const entries = fs.readdirSync(baseDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const decodedName = decodeRouteSegment(entry.name);
        if (!isSafeRouteSegment(decodedName)) continue;

        const sourceDir = path.join(baseDir, entry.name);
        const sourceIndex = path.join(sourceDir, 'index.html');
        if (!fs.existsSync(sourceIndex)) continue;

        const sourceHtml = fs.readFileSync(sourceIndex, 'utf8');
        if (sourceHtml.includes('name="x-redirect-kind" content="taxonomy-merge"')) {
          preservedTaxonomyRedirects++;
          continue;
        }
        let canonicalIndexable = false;
        let profileHtml = '';
        const canonicalHref = extractCanonicalHref(sourceHtml);
        if (canonicalHref) {
          const canonicalUrl = new URL(canonicalHref, BASE_ORIGIN);
          if (canonicalUrl.origin === BASE_ORIGIN) {
            let canonicalFile = path.join(
              'dist',
              ...canonicalUrl.pathname
                .replace(/^\/+/, '')
                .split('/')
                .filter(Boolean)
                .map((segment) => decodeRouteSegment(segment)),
            );
            if (canonicalUrl.pathname.endsWith('/')) {
              canonicalFile = path.join(canonicalFile, 'index.html');
            }
            const canonicalHtml = readTextIfExists(canonicalFile);
            profileHtml = canonicalHtml;
            canonicalIndexable = Boolean(
              canonicalHtml && !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(canonicalHtml),
            );
          }
        }
        // Prefer the generated meta source on every run. A previously written
        // canonical shell is useful as a fallback, but it should never become
        // the source of truth for profile styles or structured content.
        {
          const insectId = routeToId.get(decodedName);
          const mappedLegacyPath = locale === 'en' && insectId
            ? englishLegacyRouteMap[insectId]
            : insectId
              ? `/meta/${routeSegment}/${insectId}.html`
              : '';
          if (mappedLegacyPath) {
            const legacyProfileFile = path.join(
              'dist',
              ...String(mappedLegacyPath)
                .replace(/^\/+/, '')
                .split('/')
                .filter(Boolean)
                .map((segment) => decodeRouteSegment(segment)),
            );
            const legacyProfileHtml = readTextIfExists(legacyProfileFile);
            if (legacyProfileHtml && !legacyProfileHtml.includes(LEGACY_META_COMPATIBILITY_MARKER)) {
              profileHtml = legacyProfileHtml;
              canonicalIndexable = !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i
                .test(legacyProfileHtml);
            }
          }
        }

        const targetDir = path.join(baseDir, decodedName);
        const targetIndex = path.join(targetDir, 'index.html');
        const shellHtml = buildInsectProfileRouteShell({
          indexHtml,
          routeName: decodedName,
          routeSegment,
          locale,
          canonicalIndexable,
          profileHtml,
        });
        fs.mkdirSync(targetDir, { recursive: true });
        if (readTextIfExists(targetIndex) !== shellHtml) {
          fs.writeFileSync(targetIndex, shellHtml, 'utf8');
        }
        if (sourceDir !== targetDir && fs.existsSync(sourceDir)) {
          fs.rmSync(sourceDir, { recursive: true, force: true });
        }
        count++;
      }
    }

    console.log(`[postbuild] Synced ${count} insect profile SPA route shell(s).`);
    console.log(
      `[postbuild] Preserved ${preservedTaxonomyRedirects} taxonomy-merge insect redirect(s).`,
    );
  } catch (error) {
    throw new Error('Failed to build insect profiles', { cause: error });
  }
};

const buildPlantRouteMetadata = (plantName, locale, canonicalIndexable, profileHtml = '') => {
  const encodedPlantName = encodeURIComponent(plantName);
  const profileHead = extractProfileHead(profileHtml);
  if (locale === 'en') {
    const fallbackTitle = `${plantName} | Plant Profile | ${EN_SITE_NAME}`;
    const fallbackDescription = `Interactive plant profile for ${plantName}, showing recorded plant-insect relationships from Japan.`;
    return {
      lang: 'en',
      title: profileHead.title || fallbackTitle,
      description: profileHead.description || fallbackDescription,
      canonicalPath: `/en/plant/${encodedPlantName}/`,
      alternates: [],
      appName: EN_SITE_NAME,
      appleTitle: EN_SITE_NAME,
      ogTitle: profileHead.ogTitle || profileHead.title || fallbackTitle,
      ogDescription: profileHead.ogDescription || profileHead.description || fallbackDescription,
      siteName: EN_SITE_NAME,
      author: EN_SITE_NAME,
      keywords: `${plantName}, Japanese host plants, plant-insect relationships, Japan biodiversity`,
      ogLocale: 'en_US',
      imageAlt: DEFAULT_SOCIAL_IMAGE_ALT_EN,
      robotsContent: canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS,
      profileHead,
    };
  }
  const fallbackTitle = `${plantName} | 昆虫植物図鑑`;
  const fallbackDescription = `${plantName}を利用する昆虫と食草・訪花関係を検索できる昆虫植物図鑑の植物詳細ページ。`;
  return {
    lang: 'ja',
    title: profileHead.title || fallbackTitle,
    description: profileHead.description || fallbackDescription,
    canonicalPath: `/plant/${encodedPlantName}/`,
    alternates: [],
    ogTitle: profileHead.ogTitle || profileHead.title || fallbackTitle,
    ogDescription: profileHead.ogDescription || profileHead.description || fallbackDescription,
    robotsContent: canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS,
    profileHead,
  };
};

const buildPlantProfileRouteShell = (
  indexHtml,
  plantName,
  locale = 'ja',
  canonicalIndexable = false,
  profileHtml = '',
) => {
  const route = buildPlantRouteMetadata(plantName, locale, canonicalIndexable, profileHtml);
  const canonicalUrl = `${BASE_ORIGIN}${route.canonicalPath}`;
  const assetTags = getProfileMarkup().assetTags(extractSpaAssetTags(indexHtml));
  const siteIconTags = extractSiteIconTags(indexHtml);
  if (!assetTags) throw new Error('SPA asset tags are missing from dist/index.html');
  if (!siteIconTags) {
    throw new Error('Site icon tags are missing from dist/index.html');
  }
  const analyticsScript = extractAnalyticsLoaderScript(indexHtml);
  if (!analyticsScript) {
    throw new Error('Analytics loader script is missing from dist/index.html');
  }

  const alternateLinks = route.profileHead.alternateLinks;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: route.title,
    description: route.description,
    url: canonicalUrl,
    inLanguage: route.lang,
    isPartOf: {
      '@type': 'WebSite',
      name: route.lang === 'en' ? EN_SITE_NAME : '昆虫植物図鑑',
      url: `${BASE_ORIGIN}${route.lang === 'en' ? '/en/' : '/'}`,
    },
  };

  return compactProfileDocument(`<!doctype html>
<html lang="${escapeHtmlAttr(route.lang)}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
${extractThemeBootstrap(indexHtml)}
${siteIconTags}
    <title>${escapeHtmlText(route.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(route.description)}">
    <meta name="robots" content="${escapeHtmlAttr(route.robotsContent || SPA_ROUTE_INDEX_ROBOTS)}">
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">
${alternateLinks}
    <meta property="og:title" content="${escapeHtmlAttr(route.ogTitle)}">
    <meta property="og:description" content="${escapeHtmlAttr(route.ogDescription)}">
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}">
    <meta property="og:type" content="${escapeHtmlAttr(route.profileHead.ogType || 'article')}">
    ${route.profileHead.ogLocale ? `<meta property="og:locale" content="${escapeHtmlAttr(route.profileHead.ogLocale)}">` : ''}
    ${route.profileHead.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(route.profileHead.ogImage)}">` : ''}
    ${route.profileHead.ogImageAlt ? `<meta property="og:image:alt" content="${escapeHtmlAttr(route.profileHead.ogImageAlt)}">` : ''}
    <meta name="twitter:card" content="${escapeHtmlAttr(route.profileHead.twitterCard || 'summary_large_image')}">
    <meta name="twitter:title" content="${escapeHtmlAttr(route.profileHead.twitterTitle || route.ogTitle)}">
    <meta name="twitter:description" content="${escapeHtmlAttr(route.profileHead.twitterDescription || route.ogDescription)}">
    ${route.profileHead.twitterImage ? `<meta name="twitter:image" content="${escapeHtmlAttr(route.profileHead.twitterImage)}">` : ''}
    ${route.profileHead.twitterImageAlt ? `<meta name="twitter:image:alt" content="${escapeHtmlAttr(route.profileHead.twitterImageAlt)}">` : ''}
${route.profileHead.jsonLdScripts || renderJsonLdScript(structuredData)}
    ${route.profileHead.resourceLinks}
    <script>${canonicalIndexable ? '' : 'window.__SEO_FORCE_NOINDEX__ = true; '}${PLANT_PROFILE_ROUTE_SHELL_MARKER} = ${JSON.stringify(plantName)};</script>
    ${analyticsScript}
${assetTags}
  </head>
  <body>
    ${renderProfileRoot(route.canonicalPath, 'plant', profileHtml)}
  </body>
</html>
`);
};

const readTextIfExists = (filePath) => {
  if (!fs.existsSync(filePath)) return '';
  if (!fs.statSync(filePath).isFile()) return '';
  return fs.readFileSync(filePath, 'utf8');
};

const decodeRouteSegment = (segment) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const isSafeRouteSegment = (segment) => {
  const value = String(segment || '').trim();
  return Boolean(value && !/[\/\\\0]/.test(value));
};

const collectExistingPlantRouteIndexes = (baseDir, locale, legacyRouteMap = {}) => {
  if (!fs.existsSync(baseDir)) return [];
  return fs.readdirSync(baseDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const plantName = decodeRouteSegment(entry.name);
      const indexPath = path.join(baseDir, entry.name, 'index.html');
      let canonicalIndexable = false;
      let profileHtml = '';
      let searchAlias = false;
      try {
        const sourceHtml = fs.readFileSync(indexPath, 'utf8');
        searchAlias = sourceHtml.includes('window.__PLANT_SEARCH_ALIAS__');
        const canonicalHref = extractCanonicalHref(sourceHtml);
        if (canonicalHref) {
          const canonicalUrl = new URL(canonicalHref, BASE_ORIGIN);
          if (canonicalUrl.origin === BASE_ORIGIN) {
            const targetSegments = canonicalUrl.pathname
              .replace(/^\/+/, '')
              .split('/')
              .filter(Boolean)
              .map((segment) => decodeRouteSegment(segment));
            if (targetSegments.every((segment) => isSafeRouteSegment(segment))) {
              let canonicalFile = path.join('dist', ...targetSegments);
              if (canonicalUrl.pathname.endsWith('/')) {
                canonicalFile = path.join(canonicalFile, 'index.html');
              }
              const canonicalHtml = readTextIfExists(canonicalFile);
              profileHtml = canonicalHtml;
              canonicalIndexable = Boolean(
                canonicalHtml && !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(canonicalHtml),
              );
            }
          }
        }
        // Always refresh from the generated meta document when it exists so
        // repeated postbuilds preserve profile CSS and the latest content.
        {
          const mappedLegacyPath = locale === 'en' ? legacyRouteMap[plantName] : '';
          const legacyProfileFile = mappedLegacyPath
            ? path.join(
              'dist',
              ...String(mappedLegacyPath)
                .replace(/^\/+/, '')
                .split('/')
                .filter(Boolean)
                .map((segment) => decodeRouteSegment(segment)),
            )
            : locale === 'en'
              ? path.join('dist', 'en', 'meta', 'plant', `${plantName}.html`)
              : path.join('dist', 'meta', 'plant', `${plantName}.html`);
          const legacyProfileHtml = readTextIfExists(legacyProfileFile);
          if (legacyProfileHtml && !legacyProfileHtml.includes(LEGACY_META_COMPATIBILITY_MARKER)) {
            profileHtml = legacyProfileHtml;
            canonicalIndexable = !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i
              .test(legacyProfileHtml);
          }
        }
      } catch {}
      return {
        plantName,
        canonicalIndexable,
        profileHtml,
        sourceDir: path.join(baseDir, entry.name),
        targetDir: path.join(baseDir, plantName),
        indexPath,
        searchAlias,
      };
    })
    .filter(({ plantName, indexPath, searchAlias }) => !searchAlias && !FORMER_PLANT_ROUTES.has(plantName) && isSafeRouteSegment(plantName) && fs.existsSync(indexPath));
};

const ensurePlantProfileRouteShells = () => {
  try {
    const indexPath = path.join('dist', 'index.html');
    if (!fs.existsSync(indexPath)) return;

    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    const routeGroups = [
      { baseDir: path.join('dist', 'plant'), locale: 'ja' },
      { baseDir: path.join('dist', 'en', 'plant'), locale: 'en' },
    ];
    let englishLegacyRouteMap = {};
    try {
      englishLegacyRouteMap = JSON.parse(
        readTextIfExists(path.join('dist', 'seo-route-map.plants.json')) || '{}',
      );
    } catch {}
    let count = 0;
    const readPlantData = (name) => JSON.parse(
      readTextIfExists(path.join('dist', 'assets', 'data-lite', `${name}.json`)) || '{}',
    );
    const plantDetails = readPlantData('plant-details');
    // 一覧と同じ統合名を使う。元表記だけを生成すると、別名に統合された一覧リンクや
    // プロフィールのみの植物はアプリ内では開けても直接アクセスが404になる。
    const searchablePlants = mergePlantEntries({
      hostPlants: readPlantData('hostplants'),
      flowerVisitPlants: readPlantData('flower-visit-plants'),
      deadLeafPlants: readPlantData('dead-leaf-plants'),
      plantDetails,
    });
    let aliasCount = 0;
    let fallbackCount = 0;
    const plantSeoRoutes = { ja: {}, en: {} };
    const recordPlantSeoRoute = (locale, plantName, html) => {
      const canonical = new URL(extractCanonicalHref(html), BASE_ORIGIN);
      plantSeoRoutes[locale][plantName] = {
        canonicalName: decodeRouteSegment(canonical.pathname.split('/').filter(Boolean).at(-1)),
        indexable: !/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html),
      };
    };

    for (const { baseDir, locale } of routeGroups) {
      const routes = collectExistingPlantRouteIndexes(
        baseDir,
        locale,
        locale === 'en' ? englishLegacyRouteMap : {},
      );
      for (const { plantName, canonicalIndexable, profileHtml, sourceDir, targetDir } of routes) {
        const routeIndexPath = path.join(targetDir, 'index.html');
        const shellHtml = buildPlantProfileRouteShell(
          indexHtml,
          plantName,
          locale,
          canonicalIndexable,
          profileHtml,
        );
        fs.mkdirSync(targetDir, { recursive: true });
        if (readTextIfExists(routeIndexPath) !== shellHtml) {
          fs.writeFileSync(routeIndexPath, shellHtml, 'utf8');
        }
        recordPlantSeoRoute(locale, plantName, shellHtml);
        if (sourceDir !== targetDir && fs.existsSync(sourceDir)) {
          fs.rmSync(sourceDir, { recursive: true, force: true });
        }
        count++;
      }
      const existingNames = new Set(routes.map(({ plantName }) => plantName));
      for (const plantName of Object.keys(searchablePlants)) {
        if (!isSafeRouteSegment(plantName) || existingNames.has(plantName)) continue;
        const aliases = plantDetails[plantName]?.aliases || plantDetails[plantName]?.aliasNames || [];
        // 元表記に静的な内容があれば、その正規URLとindex設定をそのまま継承する。
        // 履歴でURLを正規化してからReactを起動し、アプリによるcanonicalの再変更を防ぐ。
        const target = routes.find((route) => aliases.includes(route.plantName) && extractProfileSupplement(route.profileHtml));
        const targetDir = path.join(baseDir, plantName);
        fs.mkdirSync(targetDir, { recursive: true });
        let shellHtml;
        if (target) {
          const targetPath = `/${locale === 'en' ? 'en/' : ''}plant/${encodeURIComponent(target.plantName)}/`;
          shellHtml = buildLegacyMetaCompatibilityShell({
            cleanHtml: readTextIfExists(path.join(baseDir, target.plantName, 'index.html')),
            sourceHtml: '',
            sourcePath: `/${locale === 'en' ? 'en/' : ''}plant/${encodeURIComponent(plantName)}/`,
            targetPath,
          }).replace('</head>', '    <script>window.__PLANT_SEARCH_ALIAS__ = true;</script>\n  </head>');
          aliasCount++;
        } else {
          // index対象の本文はメタ生成が担当する。対象外の短いプロフィールや
          // 1昆虫だけのページにはnoindexのアプリ入口を用意し、SEO基準は変えない。
          const detail = plantDetails[plantName] || {};
          if (searchablePlants[plantName].length >= 2 || (locale === 'ja'
            && [detail.profile, ...(detail.additionalProfiles || [])]
              .some((profile) => profile && isIndexablePlantProfile(profile, detail)))) {
            throw new Error(`Indexable plant content is missing: ${locale}/${plantName}`);
          }
          shellHtml = buildPlantProfileRouteShell(indexHtml, plantName, locale, false);
          fallbackCount++;
        }
        fs.writeFileSync(path.join(targetDir, 'index.html'), shellHtml, 'utf8');
        recordPlantSeoRoute(locale, plantName, shellHtml);
      }
      // The English generator groups these verified source spellings under the
      // accepted English-route name; Japanese source URLs remain independent.
      // Do not blanket-map the YList alias dictionary: some names have rank/scope
      // conflicts. Add only independently verified pairs and current matching data.
      if (locale === 'en') {
        // Authoritative alias evidence: FFPRI Acer palmatum (タカオカエデ、イロハカエデ),
        // FFPRI Machilus japonica (ホソバタブ), Tokyo Park Causonis/Cayratia japonica
        // spelling confirmation, and Kahaku Celtis boninensis (リュウキュウエノキ).
        const sourceAliasPairs = [['シンジュ', 'ニワウルシ'], ['ヨグソミネバリ', 'ミズメ'], ['イロハカエデ', 'イロハモミジ'], ['タカオカエデ', 'イロハモミジ'], ['ホソバタブ', 'アオガシ'], ['ヤブガラシ', 'ヤブカラシ'], ['リュウキュウエノキ', 'クワノハエノキ']];
        // Build the reviewed Fraxinus source alias here, not in the English
        // meta generator: preexisting bare redirect files are otherwise
        // normalized into independently canonical SPA profile shells.
        if (hasReviewedAodamoIdentity(plantDetails)) sourceAliasPairs.push(['コバノトネリコ', 'アオダモ']);
        const ylistAliases = readPlantData('ylist-lite').aliasToCanonical || {};
        for (const [sourceName, acceptedName] of sourceAliasPairs) {
          const currentFile = path.join(baseDir, sourceName, 'index.html');
          if (plantSeoRoutes.en[sourceName]) continue;
          const target = plantSeoRoutes.en[acceptedName];
          const valid = plantSeoRoutes.ja[sourceName] &&
            ylistAliases[sourceName] === acceptedName &&
            plantDetails[acceptedName]?.aliases?.includes(sourceName) &&
            target?.canonicalName === acceptedName;
          if (!valid) {
            if (readTextIfExists(currentFile)?.includes('__EN_SOURCE_PLANT_ALIAS__')) fs.rmSync(currentFile);
            continue;
          }
          const sourcePath = buildPlantPath(sourceName, 'en');
          const targetPath = buildPlantPath(acceptedName, 'en');
          const cleanHtml = readTextIfExists(path.join(baseDir, acceptedName, 'index.html'));
          const shell = buildLegacyMetaCompatibilityShell({ cleanHtml, sourceHtml: '', sourcePath, targetPath })
            .replace('</head>', '    <script>window.__PLANT_SEARCH_ALIAS__ = true; window.__EN_SOURCE_PLANT_ALIAS__ = true;</script>\n  </head>');
          fs.mkdirSync(path.dirname(currentFile), { recursive: true });
          fs.writeFileSync(currentFile, shell, 'utf8');
          recordPlantSeoRoute(locale, sourceName, shell);
          aliasCount++;
        }
      }
      // Previously published URLs remain entrances; they must never become separate plant records.
      for (const previousName of FORMER_PLANT_ROUTES.keys()) {
        const currentName = getFormerPlantTarget(previousName, locale);
        if (Object.hasOwn(searchablePlants, previousName)) {
          throw new Error(`Invalid retired plant route: ${previousName} -> ${currentName}`);
        }
        if (!plantSeoRoutes[locale][currentName]) continue;
        const sourcePath = buildPlantPath(previousName, locale);
        const targetPath = buildPlantPath(currentName, locale);
        const cleanHtml = readTextIfExists(path.join(baseDir, currentName, 'index.html'));
        const shell = buildLegacyMetaCompatibilityShell({ cleanHtml, sourceHtml: '', sourcePath, targetPath });
        const previousFiles = [
          path.join(baseDir, previousName, 'index.html'),
          ...getFormerPlantMetaPaths(previousName, locale).map((file) => path.join('dist', file)),
        ];
        for (const file of previousFiles) {
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, shell, 'utf8');
        }
      }
    }
    const seoMapPath = path.join('dist', 'assets', 'data-lite', 'plant-seo-routes.json');
    fs.mkdirSync(path.dirname(seoMapPath), { recursive: true });
    fs.writeFileSync(seoMapPath, JSON.stringify(plantSeoRoutes), 'utf8');

    console.log(`[postbuild] Synced ${count} plant profile SPA route shell(s).`);
    console.log(`[postbuild] Synced ${aliasCount} plant search alias entrance(s) and ${fallbackCount} noindex fallback(s).`);
  } catch (error) {
    console.warn('[postbuild] Failed to sync plant profile SPA route shells:', error?.message || error);
    process.exitCode = 1;
  }
};

const LEGACY_META_DETAIL_ROUTE_PATTERN = /^\/(?:en\/)?(?:moth|butterfly|beetle|longhornbeetle|barkbeetle|leafbeetle|aphid|plant)\/[^/]+\/$/;

const collectHtmlFiles = (rootDir) => {
  if (!fs.existsSync(rootDir)) return [];
  const files = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(fullPath);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(fullPath);
    }
  }
  return files.sort((a, b) => a.localeCompare(b, 'en'));
};

const extractCanonicalPath = (html = '') => {
  const rawHref = html.match(/<link\s+rel=["']canonical["'][^>]*href=(["'])(.*?)\1/i)?.[2];
  const href = rawHref
    ?.replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/(?:&#39;|&#x27;)/gi, "'");
  if (!href) return '';
  const url = new URL(href, BASE_ORIGIN);
  return url.origin === BASE_ORIGIN ? url.pathname : '';
};

const legacyMetaPathToFile = (pathname) => {
  const segments = pathname
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeRouteSegment(segment));
  return segments.every((segment) => isSafeRouteSegment(segment))
    ? path.join('dist', ...segments)
    : '';
};

const resolveLegacyMetaDetailTarget = (sourceFile) => {
  let currentFile = sourceFile;
  const visited = new Set();
  for (let depth = 0; depth < 8; depth++) {
    const html = readTextIfExists(currentFile);
    const canonicalPath = extractCanonicalPath(html);
    if (LEGACY_META_DETAIL_ROUTE_PATTERN.test(canonicalPath)) return canonicalPath;
    if (!/^\/(?:en\/)?meta\//.test(canonicalPath)) return '';
    const nextFile = legacyMetaPathToFile(canonicalPath);
    if (!nextFile || visited.has(nextFile)) return '';
    visited.add(nextFile);
    currentFile = nextFile;
  }
  return '';
};

const legacyMetaHubTarget = (sourceFile) => {
  const relative = path.relative('dist', sourceFile).split(path.sep);
  const isEnglish = relative[0] === 'en';
  const sectionIndex = isEnglish ? 2 : 1;
  const section = relative[sectionIndex];
  return `/${isEnglish ? 'en/' : ''}${section === 'plant' ? 'plant' : 'moth'}/`;
};

const cleanRouteShellFile = (targetPath) => {
  const segments = targetPath
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeRouteSegment(segment));
  return path.join('dist', ...segments, 'index.html');
};

const buildLegacyMetaCompatibilityShell = ({ cleanHtml, sourceHtml, sourcePath, targetPath }) => {
  const sourceNoindex = /<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(sourceHtml);
  let html = stripDirectoryNavigation(cleanHtml).replace(
    /<div\s+id=["']root["'][^>]*>[\s\S]*<\/body>/i,
    '<div id="root"></div>\n  </body>',
  ).replace(
    /^[^\S\r\n]*<link\b[^>\r\n]*meta-styles\.css[^>\r\n]*>\s*$/gim,
    '',
  );
  if (!html.includes('<div id="root"></div>')) {
    throw new Error(`Unable to reduce legacy compatibility shell for ${sourcePath}`);
  }
  if (sourceNoindex) {
    html = html.replace(
      /(<meta\s+name=["']robots["'][^>]*content=["'])[^"']*(["'])/i,
      `$1${SPA_ROUTE_NOINDEX_ROBOTS}$2`,
    );
  }
  const bootstrap = `
    <script>
      ${LEGACY_META_COMPATIBILITY_MARKER} = true;
      window.__LEGACY_META_ENTRY_PATH__ = window.location.pathname;
      window.__LEGACY_META_TARGET_PATH__ = ${JSON.stringify(targetPath)};
      window.history.replaceState(
        window.history.state,
        '',
        window.__LEGACY_META_TARGET_PATH__ + window.location.search + window.location.hash
      );
    </script>`;
  const noscript = `<noscript><p><a href="${escapeHtmlAttr(targetPath)}">Continue to the current page</a></p></noscript>`;
  const compatibilityHtml = html
    .replace(/<head([^>]*)>/i, `<head$1>${bootstrap}`)
    .replace('</body>', `  ${noscript}\n  </body>`);
  return compactLegacyProfileHead(compatibilityHtml);
};

// Keep every published /meta/ URL as a 200-compatible entry point while the
// clean URL is canonical. Visitors receive the same React shell, and the URL
// is normalized without a reload so query strings and fragments survive.
const ensureLegacyMetaCompatibilityShells = () => {
  const roots = [path.join('dist', 'meta'), path.join('dist', 'en', 'meta')];
  // This pagination URL was previously published. The current English moth
  // inventory needs only four pages, but the fifth URL remains a compatibility
  // entry so existing external links do not regress to the Pages 404 shell.
  const retiredHubAliases = [path.join('dist', 'en', 'meta', 'moth', 'page-5.html')];
  const sourceFiles = roots.flatMap(collectHtmlFiles);
  for (const aliasFile of retiredHubAliases) {
    if (!sourceFiles.includes(aliasFile)) sourceFiles.push(aliasFile);
  }
  let detailCount = 0;
  let hubCount = 0;
  let noindexCount = 0;

  for (const sourceFile of sourceFiles.sort((a, b) => a.localeCompare(b, 'en'))) {
    const sourceHtml = readTextIfExists(sourceFile);
    const basename = path.basename(sourceFile);
    const isHub = basename === 'index.html' || /^page-\d+\.html$/i.test(basename);
    const targetPath = isHub
      ? legacyMetaHubTarget(sourceFile)
      : resolveLegacyMetaDetailTarget(sourceFile);
    if (!targetPath) {
      throw new Error(`Unable to resolve clean route for ${sourceFile}`);
    }
    const targetFile = cleanRouteShellFile(targetPath);
    const cleanHtml = readTextIfExists(targetFile);
    if (!cleanHtml || !/<div\s+id=["']root["'][^>]*>/i.test(cleanHtml)) {
      throw new Error(`React route shell is missing for ${sourceFile}: ${targetFile}`);
    }
    const sourcePath = `/${path.relative('dist', sourceFile).split(path.sep).map(encodeURIComponent).join('/')}`;
    const shellHtml = buildLegacyMetaCompatibilityShell({
      cleanHtml,
      sourceHtml,
      sourcePath,
      targetPath,
    });
    fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
    fs.writeFileSync(sourceFile, shellHtml, 'utf8');
    if (isHub) hubCount++;
    else detailCount++;
    if (/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(sourceHtml)) noindexCount++;
  }

  console.log(`[postbuild] Synced ${detailCount} legacy meta detail compatibility shell(s).`);
  console.log(`[postbuild] Synced ${hubCount} legacy meta hub compatibility shell(s).`);
  console.log(`[postbuild] Preserved noindex on ${noindexCount} legacy meta alias shell(s).`);
};

const getDirectorySizeBytes = (dirPath) => {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        total += fs.statSync(fullPath).size;
      }
    }
  }
  return total;
};

const formatMiB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;

const pruneRedundantInsectImageVariants = () => {
  const rootDir = path.join('dist', 'images', 'resized', 'insects');
  if (!fs.existsSync(rootDir)) return;

  const removed = {
    avif: { count: 0, bytes: 0 },
    jpg: { count: 0, bytes: 0 },
  };
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        const lowerName = entry.name.toLowerCase();
        const isAvif = lowerName.endsWith('.avif');
        const isRedundantJpg = lowerName.endsWith('.jpg') &&
          !RETAINED_INSECT_JPEGS.has(entry.name) &&
          fs.existsSync(fullPath.slice(0, -4) + '.webp');
        if (!isAvif && !isRedundantJpg) continue;
        const kind = isAvif ? 'avif' : 'jpg';
        removed[kind].bytes += fs.statSync(fullPath).size;
        fs.rmSync(fullPath, { force: true });
        removed[kind].count++;
      }
    }
  }
  console.log(
    `[postbuild] Removed ${removed.avif.count} unused insect AVIF variant(s) (${formatMiB(removed.avif.bytes)}).`,
  );
  console.log(
    `[postbuild] Removed ${removed.jpg.count} duplicate insect JPEG fallback(s) with WebP equivalents (${formatMiB(removed.jpg.bytes)}).`,
  );
};

const assertPagesSizeBudget = () => {
  const distDir = path.join('dist');
  const sizeBytes = getDirectorySizeBytes(distDir);
  console.log(`[postbuild] dist size after cleanup: ${formatMiB(sizeBytes)}`);
  if (sizeBytes > MAX_PAGES_DIST_BYTES) {
    const responsiveImagesSkipped = /^(?:1|true)$/i.test(
      String(process.env.SKIP_RESPONSIVE_IMAGES || ''),
    );
    if (responsiveImagesSkipped) {
      console.warn(
        `[postbuild] Size budget is advisory because responsive image generation was skipped: ${formatMiB(sizeBytes)} > ${formatMiB(MAX_PAGES_DIST_BYTES)}. The deploy workflow must enforce the budget after generating WebP variants.`,
      );
      return;
    }
    throw new Error(
      `dist is still too large for GitHub Pages safety budget: ${formatMiB(sizeBytes)} > ${formatMiB(MAX_PAGES_DIST_BYTES)}.`,
    );
  }
};

// deploy.yml intentionally regenerates discovery files after Vite has copied
// public/ into dist/. Refresh those top-level artifacts here so Pages receives
// the new sitemap/robots outputs rather than the versions from checkout time.
const syncGeneratedDiscoveryArtifacts = () => {
  const publicDir = path.join('public');
  const distDir = path.join('dist');
  if (!fs.existsSync(publicDir) || !fs.existsSync(distDir)) return;

  const discoveryPattern = /^(?:robots\.txt|opensearch\.xml|sitemap(?:[_-].+)?\.(?:xml|txt|html)|search-console-.+\.(?:xml|txt)|google-.+\.(?:xml|txt)|gsc-.+\.(?:xml|txt))$/i;
  let copied = 0;
  for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
    if (!entry.isFile() || !discoveryPattern.test(entry.name)) continue;
    fs.copyFileSync(path.join(publicDir, entry.name), path.join(distDir, entry.name));
    copied++;
  }
  console.log(`[postbuild] Synced ${copied} generated discovery artifact(s).`);
};

for (const p of targets) {
  try {
    if (fs.existsSync(p)) {
      const stat = fs.statSync(p);
      if (stat.isDirectory()) {
        fs.rmSync(p, { recursive: true, force: true });
        console.log('[postbuild] Removed dir:', p);
      } else {
        fs.rmSync(p, { force: true });
        console.log('[postbuild] Removed file:', p);
      }
    }
  } catch (e) {
    console.warn('[postbuild] Warning removing', p, e?.message || e);
  }
}

ensureSpa404();
ensureSpaRouteShells();
profileRenderer = await loadProfileRenderer();
try {
  ensureInsectProfileRouteShells();
  ensurePlantProfileRouteShells();
  profileMarkup?.writeAssets();
} finally {
  profileRenderer.dispose();
}
ensureLegacyMetaCompatibilityShells();
syncGeneratedDiscoveryArtifacts();
pruneRedundantInsectImageVariants();
assertPagesSizeBudget();
