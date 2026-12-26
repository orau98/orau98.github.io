// 日本語ページに入れる英語版へのリンク（hreflang="en"）。
// generate-meta:all では英語ページより先に日本語ページを作るため、
// 目印だけ置いて記録し、英語の生成後に apply-meta-en-alternates.mjs が置き換える（全ページの2回生成を避ける）。
// 単独実行（引数なし）では、既にある英語ページを見てその場でリンクを入れる。
import fs from 'fs';
import path from 'path';
import {
  DEFERRED_EN_ALTERNATES_PATH,
  buildEnAlternateLink,
  buildEnAlternateMarker,
  buildEnglishSlugMaps,
} from '../../metaEnglishAlternates.mjs';

export const DEFER_EN_ALTERNATES = process.argv.includes('--defer-en-alternates');

const deferredPages = [];
const deferredGuideRedirects = [];

// 英語ページのある昆虫IDと植物名。後置き換えでは英語の生成前なので空を返す
export function loadEnglishSlugMaps() {
  if (DEFER_EN_ALTERNATES) {
    console.log('[meta] 英語版へのリンクは英語ページの生成後に入れます（--defer-en-alternates）');
    return { insectIdToEnSlug: new Map(), plantNameToEnSlug: new Map() };
  }
  const maps = buildEnglishSlugMaps();
  console.log(`[meta] 英語スラグマップ: 昆虫${maps.insectIdToEnSlug.size}件、植物${maps.plantNameToEnSlug.size}件`);
  return maps;
}

export function renderEnAlternate(href, hasEnglishPage) {
  if (DEFER_EN_ALTERNATES) return buildEnAlternateMarker(href);
  return hasEnglishPage ? buildEnAlternateLink(href) : '';
}

// 目印を置いたページを記録する。その場でリンクを入れる単独実行では何もしない
export function recordEnAlternatePage({ file, kind, key }) {
  if (DEFER_EN_ALTERNATES) deferredPages.push({ file, kind, key });
}

export function recordEnGuideRedirect({ kind, key, outputPath, html }) {
  deferredGuideRedirects.push({ kind, key, outputPath, html });
}

export function writeDeferredEnAlternates() {
  if (!DEFER_EN_ALTERNATES) return;
  fs.mkdirSync(path.dirname(DEFERRED_EN_ALTERNATES_PATH), { recursive: true });
  fs.writeFileSync(DEFERRED_EN_ALTERNATES_PATH, JSON.stringify({
    pages: deferredPages,
    redirects: deferredGuideRedirects,
  }));
  console.log(`[meta] 英語版リンクの後置き換え対象: ページ${deferredPages.length}件、旧英語ガイド転送${deferredGuideRedirects.length}件`);
}
