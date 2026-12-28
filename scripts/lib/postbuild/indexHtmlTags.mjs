// 種・植物のルートシェルは index.html を継承しない独自テンプレートなので、
// アプリの起動に要るタグを dist/index.html から取り出して埋め込む。
import { ROUTE_PRELOAD_ATTRIBUTE } from '../earlyRouteResources.mjs';

export const extractSpaAssetTags = (indexHtml) => {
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
export const extractAnalyticsLoaderScript = (indexHtml) => {
  if (!String(indexHtml || '').includes('G-MFEQF99G0H')) return '';
  return '<script defer src="/assets/analytics-loader.js" data-measurement-id="G-MFEQF99G0H" data-send-page-view="false"></script>';
};

export const extractThemeBootstrap = (indexHtml) => {
  const script = indexHtml.match(/<script data-theme-bootstrap>[\s\S]*?<\/script>/i)?.[0] || '';
  return script.replace(/^[ \t]+/gm, '');
};

export const extractSiteIconTags = (indexHtml) => {
  const headMatch = String(indexHtml || '').match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch?.[1] || '';
  const tags = Array.from(headHtml.matchAll(/<link\b[^>]*>/gi))
    .map((match) => match[0].trim())
    .filter((tag) =>
      /\brel=["'](?:icon|alternate icon|shortcut icon|apple-touch-icon|manifest)["']/i.test(tag),
    )
    .map(tag => tag.replace(/ type="(?:image\/png|image\/svg\+xml)"/i, '').replace(/\s*\/>$/, '>'));
  // The shortcut link in the homepage template repeats the exact 48px icon.
  const href = tag => tag.match(/\bhref="([^"]+)"/i)?.[1];
  const icons = new Set(tags.filter(tag => /\brel="icon"/i.test(tag)).map(href));
  return tags.filter(tag => !/\brel="shortcut icon"/i.test(tag) || !href(tag) || !icons.has(href(tag))).join('\n');
};
