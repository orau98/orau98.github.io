export const AMAZON_ASSOCIATE_TAG = 'hostplant01-22';

export const buildAmazonBookUrl = (asin) => {
  const normalizedAsin = String(asin || '').trim().toUpperCase();
  if (!/^[0-9A-Z]{10}$/.test(normalizedAsin)) {
    throw new Error(`Invalid Amazon book ASIN/ISBN-10: ${asin}`);
  }

  return `https://www.amazon.co.jp/dp/${normalizedAsin}?tag=${AMAZON_ASSOCIATE_TAG}`;
};

export const isAmazonAssociateUrl = (value) => {
  if (!value) return false;

  try {
    const url = new URL(value);
    if (url.hostname === 'amzn.to') return true;
    return (
      /(^|\.)amazon\.co\.jp$/i.test(url.hostname)
      && url.searchParams.get('tag') === AMAZON_ASSOCIATE_TAG
    );
  } catch {
    return false;
  }
};

// アプリ内の外部リンクの rel。アフィリエイトのリンクは広告（sponsored）と明示する。
// 静的ページは nofollow も付ける決まり（scripts/smoke-dist.mjs が確かめる）なので、この関数を使わない
export const getExternalLinkRel = (url) =>
  isAmazonAssociateUrl(url) ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
