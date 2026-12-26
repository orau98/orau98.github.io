// Instagram 欄の元データ（public/instagram_*）を、表示に使える形に整える。
// 項目名（snake_case / camelCase）や日時（秒・ミリ秒・ISO）の違いはここで吸収する。

const isInstagramPostUrl = (url) =>
  /^https?:\/\/(www\.)?instagram\.com\/(p|reel|tv)\//.test(url || "");

export const isInstagramUrl = (url) => /^https?:\/\/(www\.)?instagram\.com\//.test(url || "");

export const isInstagramProfileUrl = (url) =>
  isInstagramUrl(url) && !/\/(p|reel|tv)\//.test(url);

const parseInstagramTimestampValue = (value) => {
  if (value == null) return 0;
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value > 1e12) return Math.trunc(value);
    if (value > 1e9) return Math.trunc(value * 1000);
    return 0;
  }
  const text = String(value).trim();
  if (!text) return 0;
  if (/^\d+$/.test(text)) {
    const numeric = Number(text);
    if (Number.isFinite(numeric)) {
      if (numeric > 1e12) return Math.trunc(numeric);
      if (numeric > 1e9) return Math.trunc(numeric * 1000);
    }
    return 0;
  }
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toIsoFromTimestamp = (value) => {
  const ms = parseInstagramTimestampValue(value);
  if (!ms) return "";
  try {
    return new Date(ms).toISOString();
  } catch {
    return "";
  }
};

const getInstagramTimestampValue = (post) => {
  if (!post) return 0;
  return (
    parseInstagramTimestampValue(post.timestamp) ||
    parseInstagramTimestampValue(post.taken_at) ||
    parseInstagramTimestampValue(post.takenAt) ||
    parseInstagramTimestampValue(post.taken_at_timestamp) ||
    parseInstagramTimestampValue(post.takenAtTimestamp) ||
    0
  );
};

const normalizeInstagramPostCard = (post) => {
  if (!post || typeof post !== "object") return null;
  const permalink = typeof post.permalink === "string" ? post.permalink.trim() : "";
  if (!isInstagramPostUrl(permalink)) {
    return null;
  }
  const normalizedTimestamp =
    toIsoFromTimestamp(post.timestamp) ||
    toIsoFromTimestamp(post.taken_at) ||
    toIsoFromTimestamp(post.takenAt) ||
    toIsoFromTimestamp(post.taken_at_timestamp) ||
    toIsoFromTimestamp(post.takenAtTimestamp);
  return {
    ...post,
    permalink,
    media_type: post.media_type || post.mediaType || null,
    media_url: post.media_url || post.mediaUrl || null,
    thumbnail_url: post.thumbnail_url || post.thumbnailUrl || null,
    local_url: post.local_url || post.localUrl || null,
    timestamp: normalizedTimestamp || post.timestamp || null,
  };
};

const dedupeInstagramPostsByPermalink = (posts = []) => {
  const map = new Map();
  posts.forEach((post) => {
    if (!post?.permalink) return;
    if (!map.has(post.permalink)) {
      map.set(post.permalink, post);
      return;
    }
    const existing = map.get(post.permalink);
    if (getInstagramTimestampValue(post) > getInstagramTimestampValue(existing)) {
      map.set(post.permalink, post);
    }
  });
  return Array.from(map.values());
};

const sortInstagramPostsByLatest = (posts = []) =>
  dedupeInstagramPostsByPermalink(posts)
    .slice()
    .sort((a, b) => getInstagramTimestampValue(b) - getInstagramTimestampValue(a));

/** instagram_posts.json の中身から、使える投稿を新しい順に取り出す */
export const parseInstagramPostCards = (data) => {
  const posts = Array.isArray(data) ? data : data?.posts;
  if (!Array.isArray(posts)) return [];
  return sortInstagramPostsByLatest(posts.map(normalizeInstagramPostCard).filter(Boolean));
};

/** instagram_posts.txt（1行に1つ）から、投稿のURLを取り出す */
export const parseInstagramPostUrls = (text) =>
  text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => isInstagramPostUrl(s));

/** 写真を並べて見せられる投稿。画像がどこにもない投稿は除く */
export const selectInstagramTimelinePosts = (cards) => {
  if (!Array.isArray(cards)) return [];
  return sortInstagramPostsByLatest(cards).filter((post) => {
    if (!isInstagramPostUrl(post?.permalink)) return false;
    return Boolean(
      post?.local_url ||
        post?.localUrl ||
        post?.media_url ||
        post?.mediaUrl ||
        post?.thumbnail_url ||
        post?.thumbnailUrl,
    );
  });
};

/** 写真を並べられないときに埋め込みで見せる投稿のURL（最大4件） */
export const selectInstagramEmbedUrls = (timelinePosts, postUrls) => {
  const fromCards = Array.isArray(timelinePosts)
    ? timelinePosts
        .map((post) => post?.permalink)
        .filter((url) => isInstagramPostUrl(url))
    : [];
  const fromList = Array.isArray(postUrls)
    ? postUrls.filter((url) => isInstagramPostUrl(url))
    : [];
  const base = fromCards.length > 0 ? fromCards : fromList;
  return Array.from(new Set(base)).slice(0, 4);
};

/** instagram_widget.html（提供元の埋め込みコード）を iframe の srcDoc にする */
export const buildInstagramWidgetSrcDoc = (html, baseHref = "/") => {
  const trimmed = String(html || "").trim();
  if (!trimmed) return "";
  const normalizedBase = baseHref.endsWith("/") ? baseHref : `${baseHref}/`;
  const safeBase = normalizedBase.replace(/"/g, "&quot;");
  return [
    "<!doctype html>",
    "<html>",
    "<head>",
    "<meta charset=\"utf-8\">",
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
    `<base href=\"${safeBase}\">`,
    "</head>",
    "<body style=\"margin:0\">",
    trimmed,
    "</body>",
    "</html>",
  ].join("");
};
