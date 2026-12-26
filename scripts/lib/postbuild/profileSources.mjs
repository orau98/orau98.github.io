// 詳細ページのルートシェルへ写す静的ページの HTML を dist から読む。
// どちらの関数も { profileHtml, canonicalIndexable（index 対象のページか） } を返す。
import path from 'path';
import { hasNoindexRobotsMeta } from '../metaPageLinks.mjs';
import { decodePathSegments, isSafeRouteSegment, readTextIfExists } from './distFiles.mjs';
import { BASE_ORIGIN, extractCanonicalHref } from './htmlDocument.mjs';
import { LEGACY_META_COMPATIBILITY_MARKER } from './legacyMetaShell.mjs';

export const NO_PROFILE = { profileHtml: '', canonicalIndexable: false };

// 入口のページが宣言する正規 URL のページ。サイトの外や無いファイルを指すときは空の内容にする。
// requireSafeSegments は、/ などを復号した名前を含む URL も空の内容にする（植物のページだけが使う）。
export const readCanonicalProfile = (sourceHtml, { requireSafeSegments = false } = {}) => {
  const canonicalHref = extractCanonicalHref(sourceHtml);
  if (!canonicalHref) return NO_PROFILE;
  const canonicalUrl = new URL(canonicalHref, BASE_ORIGIN);
  if (canonicalUrl.origin !== BASE_ORIGIN) return NO_PROFILE;
  const segments = decodePathSegments(canonicalUrl.pathname);
  if (requireSafeSegments && !segments.every(isSafeRouteSegment)) return NO_PROFILE;
  let canonicalFile = path.join('dist', ...segments);
  if (canonicalUrl.pathname.endsWith('/')) {
    canonicalFile = path.join(canonicalFile, 'index.html');
  }
  const profileHtml = readTextIfExists(canonicalFile);
  return { profileHtml, canonicalIndexable: Boolean(profileHtml && !hasNoindexRobotsMeta(profileHtml)) };
};

// メタページ生成が書いたページ。無いとき、または前回の後処理で互換用の HTML に置き換わっているときは null。
export const readGeneratedProfile = (file) => {
  const profileHtml = readTextIfExists(file);
  if (!profileHtml || profileHtml.includes(LEGACY_META_COMPATIBILITY_MARKER)) return null;
  return { profileHtml, canonicalIndexable: !hasNoindexRobotsMeta(profileHtml) };
};
