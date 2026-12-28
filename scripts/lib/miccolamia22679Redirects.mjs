import fs from 'node:fs';
import path from 'node:path';
import { readMiccolamiaAudit } from './miccolamia22679History.mjs';

// Only the four live, independently inspected old URLs. Raw Japanese name
// was blank; the old clean route was generated from other_names.
export function queueMiccolamiaRedirects({ locale, canonicalById, resolveTarget, legacyRedirects, publicDir }) {
  const audit = readMiccolamiaAudit();
  const oldId = audit.redirect.duplicateId, targetId = audit.redirect.canonicalId;
  const targetOwner = canonicalById.get(targetId);
  if (canonicalById.has(oldId) || !targetOwner) throw new Error('Unexpected Miccolamia route owner');
  const prefix = locale === 'en' ? '/en/' : '/';
  const canonicalPath = prefix + 'longhornbeetle/' + encodeURIComponent(audit.tables.insects.ownerAfter.japanese_name) + '/';
  const canonical = 'https://orau98.github.io' + canonicalPath;
  if (!['ja','en'].includes(locale) || decodeURI(resolveTarget(targetOwner)) !== decodeURI(canonicalPath)) throw new Error('Unexpected Miccolamia canonical route');
  const oldClean = prefix + 'longhornbeetle/' + encodeURIComponent(audit.redirect.legacyJapaneseName) + '/';
  const oldMeta = locale === 'ja' ? '/meta/longhornbeetle/species-22679.html' : '/en/meta/longhornbeetle/miccolamia-palurae-takakuwa-n-ohbayashi-1995.html';
  const observed = [...audit.liveCleanRoutes, ...audit.liveMetaRoutes];
  const routes = [oldClean, oldMeta];
  for (const source of routes) {
    if (!observed.some(r => r.code === '200' && r.url === 'https://orau98.github.io' + source)) {
      throw new Error('Unverified Miccolamia legacy route: ' + source);
    }
    const outputPath = source.endsWith('/') ? source + 'index.html' : source;
    const output = path.join(publicDir, ...outputPath.slice(1).split('/').map(decodeURIComponent));
    if (fs.existsSync(output) || legacyRedirects.redirects.has(outputPath)) throw new Error('Conflicting Miccolamia legacy route: ' + outputPath);
    legacyRedirects.add(outputPath, canonical, audit.redirect.legacyJapaneseName, 'taxonomy-merge');
  }
  return new Set([oldClean + 'index.html', oldMeta]);
}
