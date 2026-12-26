// 日本語・英語のページ生成に共通の設定。環境変数を読むのはこのモジュールだけにする。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RETAINED_INSECT_JPEGS } from '../imageAssetConstants.mjs';

// 階層の深さではなく scripts/ の位置から求める。生成スクリプトを1ファイルに束ねて動かすテスト
// （tests/plant-search-routes.test.mjs）では、import.meta.url が scripts/ 直下の入口を指すため。
const here = import.meta.url;
export const ROOT = fileURLToPath(here.slice(0, here.lastIndexOf('/scripts/')));

function loadProductionEnv() {
  const envPath = path.join(ROOT, '.env.production');
  if (!fs.existsSync(envPath)) return;

  fs.readFileSync(envPath, 'utf-8')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex === -1) return;

      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    });
}

loadProductionEnv();

export const PUBLIC_DIR = path.join(ROOT, 'public');
export const META_DIR = path.join(PUBLIC_DIR, 'meta');
export const PUBLIC_EN_DIR = path.join(PUBLIC_DIR, 'en');
export const EN_META_DIR = path.join(PUBLIC_EN_DIR, 'meta');
export const DATA_LITE_DIR = path.join(PUBLIC_DIR, 'assets/data-lite');
export const PLANT_IMAGES_DIR = path.join(PUBLIC_DIR, 'images/plants');

// 分類統合の台帳（loadMergedTaxonRedirects の引数）
export const TAXON_AUDIT_PATHS = Object.freeze({
  kamikiriPath: path.join(ROOT, 'data/source_audits/japanese-longhorn-beetles-2007.csv'),
  leafBeetlePath: path.join(ROOT, 'data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json'),
  butterflyPath: path.join(ROOT, 'data/source_audits/butterfly-canonical-taxonomy-merge-2026-07-12.json'),
});

export const BASE_ORIGIN = process.env.BASE_ORIGIN || 'https://orau98.github.io';
// 写真のないページの共有画像。昆虫の JPEG は RETAINED_INSECT_JPEGS の分しか公開しないので、そこから取る。
// 画像を替えるときは、種名を書いた説明（ja・en の pageShell.mjs、postbuild/spaRouteShells.mjs）、index.html、
// src/InsectsHostPlantExplorer.jsx、smoke-dist.mjs も直す
export const DEFAULT_SOCIAL_IMAGE_PATH = `/images/resized/insects/${RETAINED_INSECT_JPEGS[0]}`;
export const META_STYLE_PATH = '/assets/meta-styles.css?v=4';

export const ADSENSE_CLIENT = process.env.VITE_ADSENSE_CLIENT || 'ca-pub-6982051533473293';
export const GA_MEASUREMENT_ID = process.env.VITE_GA_MEASUREMENT_ID || 'G-MFEQF99G0H';
// 番号が空の広告枠は出力しない
export const MANUAL_AD_SLOTS = Object.freeze({
  footer: process.env.VITE_ADSENSE_SLOT_FOOTER || '',
  detail: process.env.VITE_ADSENSE_SLOT_DETAIL || '',
});
