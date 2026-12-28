// 以前公開した URL を開いた人を、内容を保ったまま正規 URL の画面へ入れる HTML。
import { compactLegacyProfileHead } from '../compactLegacyProfileHead.mjs';
import { hasNoindexRobotsMeta } from '../metaPageLinks.mjs';
import { SPA_ROUTE_NOINDEX_ROBOTS, escapeHtmlAttr, stripDirectoryNavigation } from './htmlDocument.mjs';

export const LEGACY_META_COMPATIBILITY_MARKER = 'window.__LEGACY_META_COMPATIBILITY__';

export const buildLegacyMetaCompatibilityShell = ({ cleanHtml, sourceHtml, sourcePath, targetPath }) => {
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
  if (hasNoindexRobotsMeta(sourceHtml)) {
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
  const label = targetPath.startsWith('/en/') ? 'Continue' : '現在のページへ';
  const noscript = `<noscript><a href="${escapeHtmlAttr(targetPath)}">${label}</a></noscript>`;
  const compatibilityHtml = html
    .replace(/<head([^>]*)>/i, `<head$1>${bootstrap}`)
    .replace('</body>', `  ${noscript}\n  </body>`);
  return compactLegacyProfileHead(compatibilityHtml)
    .replace(/>\s+(?=<(?:html|head|body|\/body|\/html)\b)/gi, '>')
    .replace(/<body>\s*<div id="root"><\/div>\s*<noscript>/i, '<body><div id="root"></div><noscript>');
};
