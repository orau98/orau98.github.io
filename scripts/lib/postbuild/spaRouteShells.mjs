// 検索・一覧・クイズなど、アプリの画面へ直接入る URL の HTML（ルートシェル）と 404.html を、
// dist/index.html から作る。画面を足すときは SPA_ROUTE_SHELLS に加える。
import fs from 'fs';
import path from 'path';
import { stripHomeOnlyPreloads } from '../earlyRouteResources.mjs';
import { EN_SITE_NAME } from '../englishNaming.mjs';
import { RETAINED_INSECT_JPEGS } from '../imageAssetConstants.mjs';
import {
  BASE_ORIGIN,
  SPA_ROUTE_INDEX_ROBOTS,
  ensureAdsenseScript,
  escapeHtmlAttr,
  replaceBodyNoscript,
  replaceJsonLdBlocks,
  replaceMetaContent,
  replaceOrInsertMetaContent,
  stripDirectoryNavigation,
} from './htmlDocument.mjs';

const EN_HOME_DESCRIPTION = 'Explore insects and host plants recorded in Japan. Search moths, butterflies, beetles, bark beetles, aphids, and host plants by scientific name, Japanese name, plant name, or taxonomy.';
const EN_HOME_KEYWORDS = 'Japanese insects, host plants, larval host plants, moths, butterflies, beetles, bark beetles, aphids, plant-insect relationships, Japan biodiversity, scientific names';
const DEFAULT_SOCIAL_IMAGE_URL = `${BASE_ORIGIN}/images/resized/insects/${RETAINED_INSECT_JPEGS[0]}`;
const DEFAULT_SOCIAL_IMAGE_ALT_EN = 'Cucullia argentea on Insects and Host Plants of Japan';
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

export const ensureSpaRouteShells = () => {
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

export const ensureSpa404 = () => {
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
