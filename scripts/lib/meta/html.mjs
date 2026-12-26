// HTML へ値を埋め込むための共通関数。
import { INDEX_FOLLOW_ROBOTS, NOINDEX_FOLLOW_ROBOTS } from '../../../src/utils/robotsMeta.js';

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 値に「</script>」が含まれても script 要素が閉じないようにする
export function renderJsonLd(data) {
  return JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
}

export function buildRobotsContent(shouldIndex) {
  return shouldIndex ? INDEX_FOLLOW_ROBOTS : NOINDEX_FOLLOW_ROBOTS;
}
