// サイトマップと robots.txt の本文を組み立てる（ファイルの読み書きはしない）。
// urls は { loc, lastmod, changefreq, priority } の配列。generatedAt は生成日（YYYY-MM-DD）。

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&apos;');
}

export const renderUrlSet = (urls, generatedAt) => {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += `<!-- generated: ${generatedAt} -->\n`;
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  urls.forEach(url => {
    xml += '  <url>\n';
    xml += `    <loc>${escapeXml(url.loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(url.lastmod)}</lastmod>\n`;
    xml += `    <changefreq>${escapeXml(url.changefreq)}</changefreq>\n`;
    xml += `    <priority>${escapeXml(url.priority)}</priority>\n`;
    xml += '  </url>\n';
  });

  xml += '</urlset>';
  return xml;
};

export const renderSitemapIndex = (entries, generatedAt) => {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += `<!-- generated: ${generatedAt} -->\n`;
  xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  entries.forEach((sitemap) => {
    xml += '  <sitemap>\n';
    xml += `    <loc>${escapeXml(sitemap.loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(sitemap.lastmod)}</lastmod>\n`;
    xml += '  </sitemap>\n';
  });

  xml += '</sitemapindex>';
  return xml;
};

export const renderUrlList = (urls) => `${urls.map((url) => url.loc).join('\n')}\n`;

export const newestLastmod = (urls) => urls.reduce((latest, item) =>
  item.lastmod > latest ? item.lastmod : latest,
'1970-01-01');

// 同じURLは最初に入れたものだけを残す
export const dedupeUrls = (urls) => {
  const unique = new Map();
  urls.forEach((entry) => {
    if (!entry?.loc) return;
    if (!unique.has(entry.loc)) unique.set(entry.loc, entry);
  });
  return Array.from(unique.values());
};

// 補助シードに載せる順: データの豊富なページ（weekly）→ 優先度の高い順 → URL順
export const compareDiscoverySeedUrls = (a, b) => {
  const freqRank = (entry) => (entry.changefreq === 'weekly' ? 0 : 1);
  const freqDiff = freqRank(a) - freqRank(b);
  if (freqDiff !== 0) return freqDiff;
  const priorityDiff = Number(b.priority || 0) - Number(a.priority || 0);
  if (priorityDiff !== 0) return priorityDiff;
  return a.loc.localeCompare(b.loc, 'ja');
};

export function buildRobotsTxt(baseUrl) {
  // 正規の入口は sitemap.xml（分割サイトマップのインデックス）。
  // discovery-seed は、Search Console が大量の分割サイトマップを発見しきれない
  // 事例への対策として高価値URLを直接列挙する補助シード。
  // 同内容の重複エイリアスを複数並べると Search Console の統計が分裂するため、
  // ここには増やさないこと。
  const sitemapPaths = [
    '/sitemap.xml',
    '/search-console-discovery-seed.xml',
  ];

  const lines = [
    'User-agent: *',
    'Allow: /',
    '',
    ...sitemapPaths.map((sitemapPath) => `Sitemap: ${baseUrl}${sitemapPath}`),
    '',
  ];
  return lines.join('\n');
}
