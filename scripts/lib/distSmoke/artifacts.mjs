// 公開物の検査の土台: 検査の失敗の伝え方と、dist/・public/ の読み方。
// 実行した場所をサイトのルートとみなす。
import fs from 'fs';
import path from 'path';

export const ROOT = process.cwd();
export const DIST_DIR = path.join(ROOT, 'dist');
export const PUBLIC_DIR = path.join(ROOT, 'public');

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export const readDistText = (relativePath) =>
  fs.readFileSync(path.join(DIST_DIR, relativePath), 'utf8');
export const readPublicText = (relativePath) =>
  fs.readFileSync(path.join(PUBLIC_DIR, relativePath), 'utf8');

export const readDistJson = (relativePath) => {
  try {
    return JSON.parse(readDistText(relativePath));
  } catch (error) {
    throw new Error(`invalid JSON in dist artifact ${relativePath}: ${error?.message || error}`);
  }
};

export const siteUrlToDistRelativeFile = (href) => {
  const pathname = decodeURIComponent(new URL(href, 'https://orau98.github.io').pathname);
  const relativePath = pathname.replace(/^\/+/, '');
  return pathname.endsWith('/') ? path.join(relativePath, 'index.html') : relativePath;
};
