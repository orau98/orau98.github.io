// 公開フォルダのページのファイル。名前の決め方と、書き出し済みのページの確認。
import fs from 'fs';
import path from 'path';
import { cleanString } from '../../dataLiteBuilders.mjs';
import { BASE_ORIGIN, PUBLIC_DIR } from '../config.mjs';

export function createSafeFileName(value = '') {
  return String(value || '').replace(/[/\\?%*:|"<>]/g, '-').trim();
}

// 使用済みの名前（usedSlugs）と重なるときは -2 から番号を付ける
export function createUniqueSlug(baseSlug, usedSlugs, fallbackPrefix) {
  let base = cleanString(baseSlug) || fallbackPrefix;
  if (!base) base = fallbackPrefix;
  let candidate = base;
  let index = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function decodePathSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function sitePathToPublicFilePath(sitePath) {
  if (!sitePath) return null;
  let pathname = '';
  try {
    pathname = new URL(sitePath, BASE_ORIGIN).pathname;
  } catch {
    return null;
  }
  const segments = pathname
    .replace(/^\//, '')
    .split('/')
    .filter(Boolean)
    .map(decodePathSegment);
  if (segments.length === 0) return path.join(PUBLIC_DIR, 'index.html');
  const filePath = path.join(PUBLIC_DIR, ...segments);
  if (pathname.endsWith('/')) return path.join(filePath, 'index.html');
  return filePath;
}

export function sitePathExists(sitePath) {
  const filePath = sitePathToPublicFilePath(sitePath);
  return Boolean(filePath && fs.existsSync(filePath));
}
