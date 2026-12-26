// 後処理が書き出す HTML の読み取りと書き換え。どの関数も HTML の文字列を受け取り、ファイルには触れない。
export const BASE_ORIGIN = process.env.BASE_ORIGIN || 'https://orau98.github.io';
const ADSENSE_CLIENT = process.env.VITE_ADSENSE_CLIENT || 'ca-pub-6982051533473293';
const ADSENSE_SCRIPT_URL = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

// robots の指定は、アプリが画面の移動後に書く内容と同じものを使う
export {
  INDEX_FOLLOW_ROBOTS as SPA_ROUTE_INDEX_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS as SPA_ROUTE_NOINDEX_ROBOTS,
} from '../../../src/utils/robotsMeta.js';

export const escapeHtmlAttr = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

export const escapeHtmlText = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

// 日本語のトップ・昆虫検索・植物検索だけに、初期HTMLの名前一覧を残す。
export const stripDirectoryNavigation = (html) =>
  html.replace(/<nav id="species-directory-nav"[^>]*>[\s\S]*?<\/nav>/, '');

// 引用符は対応するものだけで閉じる（学名の「D'Anthoine」などの ' で途中で切らない）
export const extractCanonicalHref = (html = '') => String(html || '').match(
  /<link\s+rel=["']canonical["']\s+href=(?:"([^"]+)"|'([^']+)')/i,
)?.slice(1).find(Boolean) || '';

export const replaceMetaContent = (html, attr, key, content) => {
  const pattern = new RegExp(
    `<meta\\s+${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+content="[^"]*"\\s*\\/?>`,
    'i',
  );
  const replacement = `<meta ${attr}="${key}" content="${escapeHtmlAttr(content)}">`;
  return html.replace(pattern, replacement);
};

export const replaceOrInsertMetaContent = (html, attr, key, content) => {
  const nextHtml = replaceMetaContent(html, attr, key, content);
  if (nextHtml !== html) return nextHtml;
  const replacement = `    <meta ${attr}="${key}" content="${escapeHtmlAttr(content)}">\n  </head>`;
  return html.replace('</head>', replacement);
};

export const ensureAdsenseScript = (html) => {
  let nextHtml = replaceOrInsertMetaContent(html, 'name', 'google-adsense-account', ADSENSE_CLIENT);
  if (nextHtml.includes(ADSENSE_SCRIPT_URL)) return nextHtml;
  return nextHtml.replace(
    '</head>',
    `    <script async src="${ADSENSE_SCRIPT_URL}" crossorigin="anonymous"></script>\n  </head>`,
  );
};

export const renderJsonLdScript = (payload) =>
  `    <script type="application/ld+json">\n${JSON.stringify(payload, null, 2).replace(/</g, '\\u003c')}\n    </script>`;

export const replaceJsonLdBlocks = (html, structuredData) => {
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
export const replaceBodyNoscript = (html, noscriptHtml) => {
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
