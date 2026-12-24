// Botanical typographic formatting only. The existing name string, accepted
// taxonomy, rank, author and all lookup/URL keys remain unchanged.
// An explicit infraspecific rank or hybrid sign is required to opt in.
const GENUS = /^[A-Z][A-Za-z-]+$/;
const EPITHET = /^[a-z][a-z-]*$/;
const RANK = /^(?:subsp\.|ssp\.|var\.|subvar\.|f\.|forma\.?)$/;
const NON_EPITHET = new Set(['et','ex','in','de','van','der','fil','filius','sp','spp','cf','aff','nom','sensu']);
const validEpithet = (value) => EPITHET.test(value || '') && !NON_EPITHET.has(value);

export function splitPlantScientificTypography(value) {
  const text = String(value || '').trim();
  const words = Array.from(text.matchAll(/\S+/g));
  if (words.length < 2 || !GENUS.test(words[0][0])) return null;
  const ranges = [[words[0].index, words[0].index + words[0][0].length]];
  const next = words[1][0];
  let speciesIndex = 1;
  let special = false;
  if (next === '×' && validEpithet(words[2]?.[0])) {
    speciesIndex = 2;
    special = true;
    ranges.push([words[2].index, words[2].index + words[2][0].length]);
  } else if (next.startsWith('×') && validEpithet(next.slice(1))) {
    special = true;
    ranges.push([words[1].index + 1, words[1].index + next.length]);
  } else if (validEpithet(next)) {
    ranges.push([words[1].index, words[1].index + next.length]);
  } else {
    return null;
  }
  for (let i = speciesIndex + 1; i + 1 < words.length; i += 1) {
    if (!RANK.test(words[i][0]) || !validEpithet(words[i + 1][0])) continue;
    // Author suffixes such as Hook. f. and Hallier f. are not followed by
    // an infraspecific epithet; their f. remains roman as part of authorship.
    const word = words[i + 1];
    ranges.push([word.index, word.index + word[0].length]);
    special = true;
    i += 1;
  }
  if (!special) return null;
  // Join only the initial ordinary binomial into one italic span (retains
  // the existing nowrap formatting for the compact plant labels).
  const grouped = ranges.slice();
  if (speciesIndex === 1 && !next.startsWith('×') &&
      text.slice(grouped[0][1], grouped[1][0]) === ' ') {
    grouped.splice(0, 2, [grouped[0][0], grouped[1][1]]);
  }
  const parts = [];
  let at = 0;
  for (const [start, end] of grouped) {
    if (start > at) parts.push({ text: text.slice(at, start), italic: false });
    parts.push({ text: text.slice(start, end), italic: true });
    at = end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), italic: false });
  return parts;
}
