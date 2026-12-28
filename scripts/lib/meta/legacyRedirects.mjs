// 旧URLと、種名・植物名のURL（/{種別}/{名前}/）に置く転送ページ。GitHub Pages は HTTP 301 を返せないため、
// 0秒の meta refresh を恒久移転として使う。
// 種名・植物名のURLは公開ページの置き場所。ここで書いたファイルを、postbuild（insectProfileShells.mjs・
// plantProfileShells.mjs）が完成したページに置き換えるので、種の分が欠けるとビルドが止まる。
import fs from 'fs';
import path from 'path';
import { EN_SITE_NAME } from '../englishNaming.mjs';
import { BASE_ORIGIN } from './config.mjs';
import { escapeHtml } from './html.mjs';

// URLの区切りになる文字を含む名前は使えないので、IDを経路名にする
export function buildLegacyInsectSlug(displayName, insectId) {
  const normalizedName = String(displayName || '').trim();
  const routeKey = normalizedName && !/[/\\?#%]/.test(normalizedName)
    ? normalizedName
    : String(insectId || '').trim();
  return encodeURIComponent(routeKey);
}

function routePathToOutputPath(rootDir, routePath) {
  const segments = String(routePath)
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => decodeURIComponent(segment));
  if (segments.some((segment) => !segment || /[/\\\0]/.test(segment))) {
    throw new Error(`unsafe route path: ${routePath}`);
  }
  return path.join(rootDir, ...segments);
}

export function buildLegacyRedirectHtml({
  lang,
  title = '',
  targetUrl = '',
  noindex = true,
  redirectKind = '',
  preserveQueryAndHash = false,
}) {
  const safeTitle = escapeHtml(title || (lang === 'en' ? EN_SITE_NAME : '昆虫植物図鑑'));
  const safeTargetUrl = escapeHtml(targetUrl);
  const bodyCopy = lang === 'en'
    ? 'Opening the canonical page...'
    : '正規ページを開いています...';
  const fallbackCopy = lang === 'en'
    ? 'If you are not redirected automatically, open the canonical page.'
    : '自動で移動しない場合は正規ページを開いてください。';
  const refresh = `<meta http-equiv="refresh" content="0;url=${safeTargetUrl}">`;
  let navigation = `${refresh}
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>`;
  if (preserveQueryAndHash) {
    // Exact structural taxonomy redirects only: the HTML canonical stays
    // fixed, while the browser copies the old URL's query and fragment.
    // A JS-enabled page must not race a suffix-dropping meta refresh.
    const target = new URL(targetUrl);
    const prefix = lang === 'en' ? '/en/' : '/';
    const allowedPath = new RegExp(`^${prefix}(?:moth|leafbeetle)/[^/]+/$`);
    // The verified Agrilus toyamai retirement allows only its exact surviving beetle path.
    const toyamaiTarget = prefix + 'beetle/' + encodeURIComponent('トオヤマシラホシナガタマムシ') + '/';
    if (redirectKind !== 'taxonomy-merge' || noindex || !['ja','en'].includes(lang)
      || target.origin !== BASE_ORIGIN || target.username || target.password
      || target.search || target.hash || !(allowedPath.test(target.pathname) || target.pathname === toyamaiTarget)
      || /%(?:2f|5c|00)/i.test(target.pathname)) {
      throw new Error('Unsafe structural redirect target: ' + targetUrl);
    }
    // URL.pathname is already encoded; replace angle brackets in the script
    // literal as defense in depth. Query and fragment are never parsed as a
    // destination and cannot change the origin or path.
    const targetPath = JSON.stringify(target.pathname).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    navigation = `<noscript>${refresh}</noscript>
  <script>(() => { const target = new URL(${targetPath}, window.location.origin); target.search = window.location.search; target.hash = window.location.hash; window.location.replace(target.href); })();</script>`;
  }
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${noindex ? '<meta name="robots" content="noindex, follow">' : ''}
  ${redirectKind ? `<meta name="x-redirect-kind" content="${escapeHtml(redirectKind)}">` : ''}
  <title>${safeTitle}</title>
  <link rel="canonical" href="${safeTargetUrl}">
  ${navigation}
</head>
<body>
  <main>
    <p>${bodyCopy}</p>
    <p>${fallbackCopy} <a href="${safeTargetUrl}">${safeTargetUrl}</a></p>
  </main>
</body>
</html>`;
}

// 同じ旧URLに別の転送先が重なったら、先に登録した方を残して件数を数える
export function createLegacyRedirectQueue() {
  const redirects = new Map();
  let conflicts = 0;
  return {
    redirects,
    get conflicts() {
      return conflicts;
    },
    add(routePath, targetPath, title, redirectKind = '') {
      if (!routePath || !targetPath) return;
      const normalizedRoutePath = String(routePath).replace(/\/{2,}/g, '/');
      const targetUrl = targetPath.startsWith('http') ? targetPath : `${BASE_ORIGIN}${targetPath}`;
      const existing = redirects.get(normalizedRoutePath);
      if (existing && existing.targetUrl !== targetUrl) {
        conflicts++;
        return;
      }
      if (existing && redirectKind && !existing.redirectKind) {
        redirects.set(normalizedRoutePath, { ...existing, redirectKind });
        return;
      }
      if (!existing) {
        redirects.set(normalizedRoutePath, { targetUrl, title, redirectKind });
      }
    },
  };
}

// 統合で消えた分類群の旧名のうち、現行ページの経路名と重ならないもの
export function listLegacyRouteNames(redirect, canonicalRouteNames) {
  return new Set([
    redirect.legacyDisplayName,
    redirect.legacyRouteName,
    redirect.legacyJapaneseName,
    redirect.duplicateJapaneseName,
    redirect.sourceJapaneseName,
  ].filter((name) => name && !canonicalRouteNames.has(String(name).trim())));
}

// 書き出せなかった件数を返す。pageOptions は旧URLごとの buildLegacyRedirectHtml の追加指定
export function writeLegacyRedirects(redirects, {
  publicDir,
  lang,
  logPrefix,
  pageOptions = () => ({ noindex: false }),
}) {
  let skipped = 0;
  redirects.forEach(({ targetUrl, title, redirectKind }, routePath) => {
    try {
      const outputPath = routePathToOutputPath(publicDir, routePath);
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, buildLegacyRedirectHtml({
        lang,
        title,
        targetUrl,
        redirectKind,
        ...pageOptions(routePath),
      }));
    } catch (error) {
      skipped++;
      console.warn(`${logPrefix} legacy redirect skipped: ${routePath} (${error.code || error.message})`);
    }
  });
  return skipped;
}
