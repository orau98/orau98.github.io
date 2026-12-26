// 表示中の言語の順序で比べる（日本語は五十音順）
export const compareLocalizedValues = (a, b, isEnglish) =>
  String(a || '').localeCompare(String(b || ''), isEnglish ? 'en' : 'ja');
