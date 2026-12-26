// 1ページの HTML を調べる検査。生成側（scripts/lib/postbuild など）の読み取りは使わない:
// 同じ関数で書いて同じ関数で確かめると、その関数の誤りを見つけられない。
import { SITE_ICON_VERSION } from '../../../src/utils/siteBrand.js';
import { assert } from './artifacts.mjs';

export function hasIndexFollowRobots(html) {
  const robotsTag = (html.match(/<meta\b[^>]*>/gi) || []).find((tag) =>
    /\bname=["']robots["']/i.test(tag),
  );
  const content = robotsTag?.match(/\bcontent=["']([^"']*)["']/i)?.[1] || '';
  const tokens = new Set(content.toLowerCase().split(/[\s,]+/).filter(Boolean));
  return tokens.has('index') &&
    tokens.has('follow') &&
    !tokens.has('noindex') &&
    !tokens.has('nofollow');
}

const REQUIRED_SITE_ICON_HREFS = [
  `/favicon-48.png?v=${SITE_ICON_VERSION}`,
  `/favicon.svg?v=${SITE_ICON_VERSION}`,
  `/favicon-192.png?v=${SITE_ICON_VERSION}`,
  `/apple-touch-icon.png?v=${SITE_ICON_VERSION}`,
  `/site.webmanifest?v=${SITE_ICON_VERSION}`,
];

export function assertSiteIconLinks(html, sourcePath) {
  for (const href of REQUIRED_SITE_ICON_HREFS) {
    assert(html.includes(`href="${href}"`), `${sourcePath} is missing site icon link: ${href}`);
  }
}

const GA_LOADER_URL = 'https://www.googletagmanager.com/gtag/js?id=G-MFEQF99G0H';
export const SHARED_ANALYTICS_LOADER = 'src="/assets/analytics-loader.js"';
export const assertAnalyticsLoader = (html, sourcePath) => {
  assert(
    (html.includes(GA_LOADER_URL) && html.includes('window.dataLayer')) ||
      (html.includes(SHARED_ANALYTICS_LOADER) &&
        html.includes('data-measurement-id="G-MFEQF99G0H"')),
    `${sourcePath} must include the Google Analytics loader`,
  );
};

export function elementContents(html, opening) {
  if (!opening) return '';
  const tagName = opening[0].match(/^<([a-z0-9]+)/i)[1];
  const tags = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
  const content = html.slice(opening.index + opening[0].length);
  let depth = 1;
  for (const tag of content.matchAll(tags)) {
    depth += tag[0][1] === '/' ? -1 : 1;
    if (depth === 0) return content.slice(0, tag.index);
  }
  return '';
}

export const noScriptContent = (html) => Array.from(
  html.matchAll(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi), (match) => match[1],
).join('\n');

// Inspect the initial, script-enabled HTML separately from its no-JS bibliography.
// Matching against the whole file would let hidden SEO headings pass as a working profile.
export function assertStandardProfile(html, kind, file, hasSourceProfile) {
  const body = (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const visible = body.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
  const root = /<div\b(?=[^>]*\sid="root")[^>]*>/i.exec(visible);
  assert(root && root[0].includes(`data-static-profile="${kind}"`), `${file}: missing the initial ${kind} profile`);
  assert(!/class="[^"]*\bprofile-opening\b/.test(visible), `${file}: old opening layout is visible`);
  const markup = elementContents(visible, root);
  const main = /<main\b(?=[^>]*\bid="main-content")(?=[^>]*\sdata-profile-body\b)[^>]*>([\s\S]*?)<\/main>/i.exec(markup);
  assert(main && /\sdata-profile-header\b/.test(markup.slice(0, main.index)), `${file}: missing initial app header or main`);
  const route = /<[a-z][^>]*\sdata-route-page\b[^>]*>/i.exec(main[1]);
  const detail = elementContents(main[1], route);
  const h1 = detail.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  assert(h1?.[1].replace(/<[^>]*>/g, '').trim(), `${file}: missing visible detail heading`);
  if (kind === 'insect') assert(detail.includes('id="basic-info"'), `${file}: missing the insect's identity card`);
  if (hasSourceProfile) {
    const mainEnd = body.indexOf('</main>', body.indexOf(root[0]));
    const fallback = noScriptContent(body.slice(mainEnd + '</main>'.length));
    assert(fallback.replace(/<[^>]*>/g, '').trim(), `${file}: missing source text after the initial profile`);
    assert(!/<h1\b/i.test(fallback), `${file}: the no-JS supplement repeats the page heading`);
  }
}

export const assertLegacyMetaCompatibility = (html, sourcePath) => {
  const canonicalHref = html.match(
    /<link\s+rel=["']canonical["'][^>]*href=(?:"([^"]+)"|'([^']+)')/i,
  )?.slice(1).find(Boolean) || '';
  assert(
    html.includes('window.__LEGACY_META_COMPATIBILITY__') &&
      html.includes('window.history.replaceState') &&
      html.includes('window.location.search + window.location.hash') &&
      html.includes('<div id="root"></div>') &&
      !/http-equiv=["']refresh["']/i.test(html) &&
      !/window\.location\.replace\(/.test(html) &&
      !/https:\/\/orau98\.github\.io\/(?:en\/)?meta\//.test(canonicalHref),
    `${sourcePath} must enter the clean React route without a redirect reload`,
  );
};
