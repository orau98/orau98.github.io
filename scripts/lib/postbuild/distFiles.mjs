// 後処理が dist のファイルを読むときの共通の規則。
// パスは実行した場所からの相対（dist/...）で扱う（テストは別の作業フォルダーから実行する）。
import fs from 'fs';

export const readTextIfExists = (filePath) => {
  if (!fs.existsSync(filePath)) return '';
  if (!fs.statSync(filePath).isFile()) return '';
  return fs.readFileSync(filePath, 'utf8');
};

export const decodeRouteSegment = (segment) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

export const decodePathSegments = (pathname) =>
  String(pathname).split('/').filter(Boolean).map(decodeRouteSegment);

export const isSafeRouteSegment = (segment) => {
  const value = String(segment || '').trim();
  return Boolean(value && !/[\/\\\0]/.test(value));
};
