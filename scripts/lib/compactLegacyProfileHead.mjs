// Legacy entrances rewrite the URL before React starts. The canonical document
// contains the full references, ecological interactions, FAQ and breadcrumbs.
function compactStructuredData(head) {
  const scripts = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  const records = Array.from(head.matchAll(scripts), ([, json]) => JSON.parse(json));
  const species = records.find((record) => Array.isArray(record['@type']) && record['@type'].includes('Species'));
  const record = species || records.find((item) => item['@type'] === 'WebPage');
  if (!record) return head;

  const summary = {
    '@context': record['@context'],
    '@type': record['@type'],
    '@id': record['@id'],
    url: record['@id'] ? undefined : record.url,
    name: record.name,
    // Counts of hosts and flower visits are recorded separately in this text.
    description: species?.description,
  };
  const json = JSON.stringify(summary).replace(/</g, '\\u003c');
  let retained = false;
  return head.replace(scripts, () => {
    if (retained) return '';
    retained = true;
    return `<script type="application/ld+json">${json}</script>`;
  });
}

// X cards read the corresponding Open Graph field when an override is absent.
// Keep the card type, alternative text and any genuinely different overrides.
export function compactSocialCards(head) {
  const openGraph = new Map(Array.from(
    head.matchAll(/<meta property="og:(title|description|image(?::alt)?)" content="([^"]*)"\s*\/?>/gi),
    ([, field, content]) => [field, content],
  ));
  return head.replace(/<meta name="twitter:(title|description|image(?::alt)?)" content="([^"]*)"\s*\/?>/gi,
    (tag, field, content) => openGraph.get(field) === content ? '' : tag);
}

export function compactLegacyProfileHead(html) {
  return html.replace(/<head\b[^>]*>([\s\S]*?)<\/head>/i, (head) => {
    if (!head.includes('window.__LEGACY_META_COMPATIBILITY__ = true;')) return head;
    const compact = compactSocialCards(compactStructuredData(head));
    // Preserve executable script contents and strings when removing whitespace
    // between generated tags. The small inline bootstraps stay parser-blocking.
    return compact.replace(/(<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->|<[^>]+>)\s*(?=<)/gi,
      (_, tag) => {
        if (tag.startsWith('<!--')) return '';
        const bootstrap = tag.startsWith('<script data-theme-bootstrap>')
          || tag.includes('window.__LEGACY_META_COMPATIBILITY__ = true;');
        if (bootstrap && !/[`]|\\\r?\n/.test(tag)) {
          return tag.replace(/^[ \t]+/gm, '');
        }
        return tag;
      });
  });
}
