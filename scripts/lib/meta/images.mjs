// 公開用に縮小した画像（public/images/resized/）の選択と、その画像タグ。
import fs from 'fs';
import path from 'path';
import { globalJapaneseToScientificMapping } from '../../../src/utils/insectImageMappings.js';
import {
  buildInsectImageBaseCandidates,
  buildNormalizedEntries,
  resolveImageBaseCandidates,
} from '../../../src/utils/insectImageResolver.js';
import { cleanString } from '../dataLiteBuilders.mjs';
import { RESIZED_WIDTHS } from '../imageAssetConstants.mjs';
import { PUBLIC_DIR } from './config.mjs';
import { escapeHtml } from './html.mjs';

const INSECT_RESIZED_DIR = path.join(PUBLIC_DIR, 'images/resized/insects');
const insectResizedFiles = fs.existsSync(INSECT_RESIZED_DIR)
  ? fs.readdirSync(INSECT_RESIZED_DIR).filter((file) => file.match(/\.(320|640|1024)\.(?:jpg|webp)$/i))
  : [];
const insectResizedBaseSet = new Set(
  insectResizedFiles.map((file) => file.replace(/\.(320|640|1024)\.(?:jpg|webp)$/i, '')),
);
const insectResizedEntries = buildNormalizedEntries(insectResizedBaseSet);

export function resolveInsectImageUrl(insect) {
  if (!insect) return '';
  const japaneseName = cleanString(insect.name || insect.japaneseName);
  const mapped = japaneseName ? globalJapaneseToScientificMapping.get(japaneseName) : undefined;
  const candidates = buildInsectImageBaseCandidates(insect, mapped);
  const resolvedBases = resolveImageBaseCandidates(candidates, {
    imageNames: insectResizedBaseSet,
    normalizedEntries: insectResizedEntries,
  });
  for (const base of resolvedBases) {
    if (!insectResizedBaseSet.has(base)) continue;
    for (const width of [1024, 640, 320]) {
      for (const format of ['webp', 'jpg']) {
        const resizedPath = path.join(INSECT_RESIZED_DIR, `${base}.${width}.${format}`);
        if (fs.existsSync(resizedPath)) {
          return `/images/resized/insects/${encodeURIComponent(base)}.${width}.${format}`;
        }
      }
    }
  }
  return '';
}

export function stripImageExtension(fileName) {
  return String(fileName || '').replace(/\.[^.]+$/i, '');
}

export function buildPlantResizedImageUrl(fileName) {
  const baseName = stripImageExtension(fileName);
  if (!baseName) return '';
  return `/images/resized/plants/${encodeURIComponent(baseName)}.1024.jpg`;
}

const imgSizeCache = new Map();

// 依存を増やさず JPEG の SOF マーカーから実寸を取得する（CLS 対策の width/height 用）。
// resized 画像は sharp 生成の正常な JPEG のため、最初の SOFn を読めば十分。
function readJpegSize(absPath) {
  if (imgSizeCache.has(absPath)) return imgSizeCache.get(absPath);
  let size = null;
  try {
    const buf = fs.readFileSync(absPath);
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let off = 2;
      while (off + 9 < buf.length) {
        if (buf[off] !== 0xff) { off++; continue; }
        const marker = buf[off + 1];
        if (marker === 0xff) { off++; continue; }
        // SOF0..SOF15（DHT=0xc4, JPG=0xc8, DAC=0xcc を除く）で幅・高さが読める
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          size = { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
          break;
        }
        // 長さを持たないスタンドアロンマーカー（SOI/EOI/RSTn/TEM）
        if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          off += 2;
          continue;
        }
        off += 2 + buf.readUInt16BE(off + 2);
      }
    }
  } catch { /* 読めなければ寸法なしで続行 */ }
  imgSizeCache.set(absPath, size);
  return size;
}

// WebP の実寸を RIFF ヘッダから読む（昆虫の縮小版は WebP のみ生成するため）。
// VP8（非可逆）/ VP8L（可逆）/ VP8X（拡張）の3形式に対応。
function readWebpSize(absPath) {
  if (imgSizeCache.has(absPath)) return imgSizeCache.get(absPath);
  let size = null;
  try {
    const fd = fs.openSync(absPath, 'r');
    const buf = Buffer.alloc(30);
    const read = fs.readSync(fd, buf, 0, 30, 0);
    fs.closeSync(fd);
    if (read >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = buf.toString('ascii', 12, 16);
      if (chunk === 'VP8 ') {
        size = { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      } else if (chunk === 'VP8L') {
        const bits = buf.readUInt32LE(21);
        size = { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      } else if (chunk === 'VP8X') {
        size = { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
      }
    }
  } catch { /* 読めなければ寸法なしで続行 */ }
  imgSizeCache.set(absPath, size);
  return size;
}

// resized 画像からレスポンシブ <picture> を生成する。
// Pages では容量節約のため昆虫 AVIF を配信しないため、昆虫は WebP/JPG、
// 植物は AVIF/WebP/JPG を使う（src/utils/imageSrcset.js と同じ方針）。
// dir: 'insects' | 'plants'、base: 拡張子・幅を除いたファイル名（未エンコードでも可）。
// aboveFold=true で fetchpriority=high（lazy 無し）、false で loading=lazy。
export function buildResponsivePictureHtml({ dir, base, alt, aboveFold = false }) {
  const decodedBase = decodeURIComponent(String(base || ''));
  if (!decodedBase) return '';
  const dirAbs = path.join(PUBLIC_DIR, 'images/resized', dir);
  const preferredFallbackFormat = dir === 'insects' ? 'webp' : 'jpg';
  const preferredWidths = RESIZED_WIDTHS.filter((w) =>
    fs.existsSync(path.join(dirAbs, `${decodedBase}.${w}.${preferredFallbackFormat}`)),
  );
  const fallbackFormat = preferredWidths.length ? preferredFallbackFormat : 'jpg';
  const widths = preferredWidths.length
    ? preferredWidths
    : RESIZED_WIDTHS.filter((w) => fs.existsSync(path.join(dirAbs, `${decodedBase}.${w}.jpg`)));
  if (!widths.length) return '';
  const enc = encodeURIComponent(decodedBase);
  const maxW = Math.max(...widths);
  const srcset = (fmt, formatWidths = widths) =>
    formatWidths.map((w) => `/images/resized/${dir}/${enc}.${w}.${fmt} ${w}w`).join(', ');
  const sizesAttr = '(max-width: 640px) 100vw, 640px';
  const fallback = `/images/resized/${dir}/${enc}.${maxW}.${fallbackFormat}`;
  const dims = readJpegSize(path.join(dirAbs, `${decodedBase}.${maxW}.jpg`)) ||
    readWebpSize(path.join(dirAbs, `${decodedBase}.${maxW}.webp`));
  const dimAttrs = dims ? ` width="${dims.width}" height="${dims.height}"` : '';
  const loadAttrs = aboveFold ? 'decoding="async" fetchpriority="high"' : 'loading="lazy" decoding="async"';
  const safeAlt = escapeHtml(alt);
  const sourceFormats = dir === 'insects' ? [] : ['avif', 'webp'];
  const sources = sourceFormats.flatMap((fmt) => {
    const formatWidths = widths.filter((w) =>
      fs.existsSync(path.join(dirAbs, `${decodedBase}.${w}.${fmt}`)),
    );
    if (!formatWidths.length) return [];
    return [`                    <source type="image/${fmt}" srcset="${srcset(fmt, formatWidths)}" sizes="${sizesAttr}">`];
  });
  return `<picture>
${sources.join('\n')}
                    <img src="${fallback}" srcset="${srcset(fallbackFormat)}" sizes="${sizesAttr}"${dimAttrs} alt="${safeAlt}" ${loadAttrs} style="max-width:100%;height:auto;">
                  </picture>`;
}

// above-the-fold ヒーロー画像の preload リンク（LCP の早期発見用）。
export function buildHeroPreloadLink({ dir, base }) {
  const decodedBase = decodeURIComponent(String(base || ''));
  if (!decodedBase) return '';
  const dirAbs = path.join(PUBLIC_DIR, 'images/resized', dir);
  const format = dir === 'insects' ? 'webp' : 'avif';
  const widths = RESIZED_WIDTHS.filter((w) =>
    fs.existsSync(path.join(dirAbs, `${decodedBase}.${w}.${format}`)),
  );
  if (!widths.length) return '';
  const enc = encodeURIComponent(decodedBase);
  const maxW = Math.max(...widths);
  const imagesrcset = widths.map((w) => `/images/resized/${dir}/${enc}.${w}.${format} ${w}w`).join(', ');
  return `<link rel="preload" as="image" type="image/${format}" fetchpriority="high" href="/images/resized/${dir}/${enc}.${maxW}.${format}" imagesrcset="${imagesrcset}" imagesizes="(max-width: 640px) 100vw, 640px">`;
}
