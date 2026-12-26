import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import Papa from 'papaparse';

import { slugifyScientificLabel } from '../scripts/lib/englishNaming.mjs';
import { getLegacyInsectRoute, getPreviousInsectMetaSlug, getPreviousInsectRouteNames } from '../src/utils/insectScientificName.js';
import {
  loadLeafBeetleMergedTaxonRedirects,
  loadMergedTaxonRedirects,
} from '../scripts/lib/mergedTaxonRedirects.mjs';

const LEAF_AUDIT_PATH = 'data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json';
const KAMIKIRI_AUDIT_PATH = 'data/source_audits/japanese-longhorn-beetles-2007.csv';
const BUTTERFLY_AUDIT_PATH = 'data/source_audits/butterfly-canonical-taxonomy-merge-2026-07-12.json';
const parsed = Papa.parse(fs.readFileSync('normalized_data/insects.csv', 'utf8'), {
  header: true,
  skipEmptyLines: true,
});
const insectsById = new Map(parsed.data.map((row) => [row.insect_id, row]));
const redirects = loadLeafBeetleMergedTaxonRedirects(LEAF_AUDIT_PATH);

test('13 leaf-beetle legacy IDs and scientific slugs resolve uniquely to live canonical taxa', () => {
  assert.deepEqual(parsed.errors, []);
  assert.equal(redirects.length, 13);
  assert.equal(new Set(redirects.map(({ duplicateId }) => duplicateId)).size, 13);
  const legacyScientificSlugs = new Set();
  const legacyNamedRoutes = new Set();
  for (const redirect of redirects) {
    assert.equal(insectsById.has(redirect.duplicateId), false, redirect.duplicateId);
    const canonical = insectsById.get(redirect.canonicalId);
    assert.ok(canonical, redirect.canonicalId);
    assert.equal(canonical.family, 'Chrysomelidae');
    assert.equal(redirect.taxonGroup, 'leafbeetle');
    assert.equal(redirect.englishTypeLabel, 'Leaf Beetle');

    const legacySlug = slugifyScientificLabel(redirect.legacyScientificName);
    const canonicalSlug = slugifyScientificLabel(canonical.scientific_name);
    assert.ok(legacySlug, redirect.auditId);
    assert.notEqual(legacySlug, canonicalSlug, redirect.auditId);
    assert.equal(legacyScientificSlugs.has(legacySlug), false, legacySlug);
    legacyScientificSlugs.add(legacySlug);
    legacyNamedRoutes.add(redirect.legacyDisplayName);
    legacyNamedRoutes.add(redirect.legacyRouteName);

    if (redirect.duplicateId !== 'species-H676') {
      assert.ok(canonical.synonyms.split('; ').includes(redirect.legacyScientificName), redirect.auditId);
    }
    if (
      redirect.duplicateJapaneseName
      && redirect.duplicateJapaneseName !== canonical.japanese_name
    ) assert.ok(canonical.other_names.split('; ').includes(redirect.duplicateJapaneseName), redirect.auditId);
  }
  assert.equal(legacyScientificSlugs.size, 13);
  // H033 and H808 share the same historical Japanese route name and both
  // resolve to H032, so that same-target named route is intentionally deduped.
  assert.equal(legacyNamedRoutes.size, 12);
  assert.deepEqual(
    redirects.filter(({ canonicalId }) => canonicalId === 'species-H032')
      .map(({ duplicateId }) => duplicateId),
    ['species-H808', 'species-H033'],
  );
});

test('the fake Hemipyxis spelling redirects old URLs but is never a searchable synonym', () => {
  const redirect = redirects.find(({ duplicateId }) => duplicateId === 'species-H676');
  assert.equal(redirect.canonicalId, 'species-H089');
  assert.equal(redirect.legacyDisplayName, 'ヒゲナガマルノミハムシ');
  assert.equal(redirect.legacyScientificName, 'Hemipyxis hegenagae');
  const canonical = insectsById.get(redirect.canonicalId);
  assert.match(canonical.other_names, /ヒゲナガマルノミハムシ/);
  assert.doesNotMatch(canonical.synonyms, /hegenagae/i);
});

test('the generic redirect inventory preserves all canonical taxon merges', () => {
  const all = loadMergedTaxonRedirects({
    kamikiriPath: KAMIKIRI_AUDIT_PATH,
    leafBeetlePath: LEAF_AUDIT_PATH,
    butterflyPath: BUTTERFLY_AUDIT_PATH,
  });
  assert.equal(all.length, 128);
  assert.equal(all.filter(({ taxonGroup }) => taxonGroup === 'longhornbeetle').length, 98);
  const olenecamptus = all.find(({ duplicateId }) => duplicateId === 'species-22707');
  assert.equal(olenecamptus?.canonicalId, 'species-22706');
  assert.equal(olenecamptus?.legacyDisplayName, 'Olenecamptus bilobus nipponensis');
  assert.equal(all.filter(({ taxonGroup }) => taxonGroup === 'leafbeetle').length, 13);
  assert.equal(all.filter(({ taxonGroup }) => taxonGroup === 'butterfly').length, 3);
  const aphids = all.filter(({ taxonGroup }) => taxonGroup === 'aphid');
  assert.deepEqual(aphids.map(({ duplicateId, canonicalId }) => [duplicateId, canonicalId]), [
    ['species-21184', 'species-21182'],
  ]);
  const moths = all.filter(({ taxonGroup }) => taxonGroup === 'moth');
  assert.equal(moths.length, 13);
  assert.equal(moths.find(({ duplicateId }) => duplicateId === 'species-21594')?.canonicalId, 'species-3823');
  assert.equal(new Set(all.map(({ duplicateId }) => duplicateId)).size, all.length);
});

test('meta generators and the postbuild guard use permanent taxonomy-merge redirects', () => {
  for (const filePath of [
    'scripts/generate-meta-pages.js',
    'scripts/generate-meta-en-pages.mjs',
  ]) {
    const source = fs.readFileSync(filePath, 'utf8');
    assert.match(source, /loadMergedTaxonRedirects/);
    assert.match(source, /redirectKind:\s*'taxonomy-merge'/);
  }
  const postbuild = [
    'scripts/postbuild-cleanup.mjs',
    ...fs.readdirSync('scripts/lib/postbuild').map((name) => `scripts/lib/postbuild/${name}`),
  ].map((filePath) => fs.readFileSync(filePath, 'utf8')).join('\n');
  assert.match(postbuild, /x-redirect-kind" content="taxonomy-merge/);
  assert.match(postbuild, /preservedTaxonomyRedirects/);
});

test('literature corrections preserve former paths without attributing generic labels to one insect', () => {
  const publishedSlugs = {
    'species-0268': 'niditinea-tugurialis-meyrick-1932',
    'species-0506': 'epicephala-vitisidaea-li-wang-hu-2012',
    'species-0942': 'promalactis-sp-of-komatsu-2017',
    'species-1034': 'cuprina-flaviscapella-sinev-1988',
    'species-1140': 'neoblastobasis-decolor',
    'species-1234': 'gisilia-sp-of-nasu-et-al-2020',
    'species-1726': 'gynnidomorpha-sp-of-jinbo-2013',
    'species-3269': 'dolicharthria-bilineatella',
    'species-3270': 'duponchelia-naitoi-sasaki-2008',
    'species-4943': 'nycteola-costalis',
    'species-21002': 'dinipponaphis-unebiensis-sorin-2006',
    'species-21542': 'pyrolachnus-imbricatus-buckton-1899',
    'species-21776': 'agrilus-obscurecinctus-obenberger-1935',
    'species-H554': 'parascela-cribrata',
  };
  const pins = JSON.parse(fs.readFileSync('scripts/lib/previousInsectMetaSlugs.json', 'utf8'));
  for (const [id, oldSlug] of Object.entries(publishedSlugs)) {
    assert.equal(getPreviousInsectMetaSlug(id), oldSlug);
    const canonical = pins[id] || slugifyScientificLabel(insectsById.get(id).scientific_name);
    assert.notEqual(oldSlug, canonical, id);
  }
  assert.equal(pins['species-20446'], 'ectoedemia-picturata');
  assert.equal(getLegacyInsectRoute('species-2840'), insectsById.get('species-2840').japanese_name.normalize('NFD'));
  assert.deepEqual(getPreviousInsectRouteNames('species-0915'), ['リュウキュウコハルハキバガ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-3302'), ['オオキバラノメイガ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-H554'), ['ヒメムクゲサルハムシ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-H864'), ['コミタマノリハムシ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-21180'), ['Periphyllus hokkaidensis Sorin', 'Periphyllus hokkaidensis']);
  assert.deepEqual(getPreviousInsectRouteNames('species-21182'), ['クワナタイケアブラムシ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-21183'), ['Periphyllus loricatus Pashchenko', 'Periphyllus loricatus']);
  assert.deepEqual(getPreviousInsectRouteNames('species-21002'), ['ウネビシノムネアブラムシ']);
  assert.deepEqual(getPreviousInsectRouteNames('species-21542'), ['Pyrolachnus imbricatus Buckton, 1899', 'Pyrolachnus imbricatus']);
  assert.deepEqual(getPreviousInsectRouteNames('species-20446'), []);
  assert.deepEqual(getPreviousInsectRouteNames('species-20449'), []);
});
