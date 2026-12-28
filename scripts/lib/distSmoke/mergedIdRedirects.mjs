// 同じ種の重複記録を統合したあとも、消えた ID・学名・名前の URL が統合先へ案内すること。
import fs from 'fs';
import path from 'path';
import { slugifyScientificLabel } from '../englishNaming.mjs';
import { loadKamikiriMergedTaxonRedirects } from '../kamikiriAuditRedirects.mjs';
import { loadButterflyMergedTaxonRedirects, loadLeafBeetleMergedTaxonRedirects } from '../mergedTaxonRedirects.mjs';
import { hasNoindexRobotsMeta } from '../metaPageLinks.mjs';
import { readScolytinae2Audit } from '../scolytinae2History.mjs';
import { getMetaHttpEquivContent } from '../htmlHead.mjs';
import { DIST_DIR, ROOT, assert, readDistJson, readDistText, readPublicText } from './artifacts.mjs';
import { assertLegacyMetaCompatibility } from './pageAssertions.mjs';

const KAMIKIRI_AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/japanese-longhorn-beetles-2007.csv',
);
const LEAF_BEETLE_CANONICAL_AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json',
);
const BUTTERFLY_CANONICAL_AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/butterfly-canonical-taxonomy-merge-2026-07-12.json',
);

const validateEnglishRedirectCanonical = ({
  html,
  mappedTargetPath = '',
  sourcePath,
  type,
}) => {
  const canonicalHref = html.match(
    /<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i,
  )?.[1];
  assert(canonicalHref, `${sourcePath} canonical target missing`);

  if (mappedTargetPath) {
    assert(
      canonicalHref === `https://orau98.github.io${mappedTargetPath}`,
      `${sourcePath} canonical mismatch`,
    );
    return canonicalHref;
  }

  const targetRelativePath = decodeURIComponent(new URL(canonicalHref).pathname)
    .replace(/^\/+/, '');
  assert(
    fs.existsSync(path.join(DIST_DIR, targetRelativePath)),
    `${sourcePath} noindex canonical target is missing: ${canonicalHref}`,
  );
  const targetHtml = readDistText(targetRelativePath);
  const targetCanonical = targetHtml.match(
    /<link\s+rel=["']canonical["']\s+href=(?:"([^"]+)"|'([^']+)')/i,
  )?.slice(1).find(Boolean) || '';
  assert(
    hasNoindexRobotsMeta(targetHtml) &&
      targetCanonical.startsWith(`https://orau98.github.io/en/${type}/`),
    `${sourcePath} unmapped canonical must be the matching noindex English profile`,
  );
  return canonicalHref;
};

// 日英のメタページと、和名・学名を名前に使った URL を、統合した種ごとに確かめる。
const checkMergedSpecies = ({
  redirects,
  expectedCount,
  section,
  collectionKey,
  groupLabel,
  missingLabel,
  englishInsectRoutes,
}) => {
  assert(
    redirects.length === expectedCount,
    `expected ${expectedCount} merged ${groupLabel} redirects, found ${redirects.length}`,
  );
  const runtimeIds = new Set(
    readDistJson(`assets/data-lite/${collectionKey}.json`).map((insect) => insect.id),
  );
  const japaneseSitemap = readDistText(`sitemap-${section}.xml`);
  const englishSitemap = readDistText(`sitemap-en-${section}.xml`);
  for (const redirect of redirects) {
    assert(
      !runtimeIds.has(redirect.duplicateId) && runtimeIds.has(redirect.canonicalId),
      `merged ${groupLabel} runtime IDs are inconsistent: ${redirect.duplicateId} -> ${redirect.canonicalId}`,
    );

    const jaRelativePath = path.join('meta', section, `${redirect.duplicateId}.html`);
    assert(fs.existsSync(path.join(DIST_DIR, jaRelativePath)), `missing ${missingLabel} ID redirect: ${jaRelativePath}`);
    const jaHtml = readDistText(jaRelativePath);
    const jaSourceHtml = readPublicText(jaRelativePath);
    const jaCleanTarget = jaHtml.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
    const jaTarget = `https://orau98.github.io/meta/${section}/${redirect.canonicalId}.html`;
    assertLegacyMetaCompatibility(jaHtml, jaRelativePath);
    assert(jaSourceHtml.includes(`rel="canonical" href="${jaTarget}"`), `${jaRelativePath} source canonical mismatch`);
    assert(jaSourceHtml.includes('name="x-redirect-kind" content="taxonomy-merge"'), `${jaRelativePath} source migration marker missing`);
    assert(
      !japaneseSitemap.includes(`/meta/${section}/${redirect.duplicateId}.html`),
      `${jaRelativePath} migration URL must not be submitted in the sitemap`,
    );

    const englishTargetPath = englishInsectRoutes[redirect.canonicalId] || '';
    const legacyScientificSlug = slugifyScientificLabel(redirect.legacyScientificName);
    const enRelativePath = path.join('en', 'meta', section, `${legacyScientificSlug}.html`);
    assert(fs.existsSync(path.join(DIST_DIR, enRelativePath)), `missing ${missingLabel} English redirect: ${enRelativePath}`);
    const enHtml = readDistText(enRelativePath);
    const enSourceHtml = readPublicText(enRelativePath);
    const enCleanTarget = enHtml.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
    validateEnglishRedirectCanonical({
      html: enSourceHtml,
      mappedTargetPath: englishTargetPath,
      sourcePath: enRelativePath,
      type: section,
    });
    assertLegacyMetaCompatibility(enHtml, enRelativePath);
    assert(enSourceHtml.includes('name="x-redirect-kind" content="taxonomy-merge"'), `${enRelativePath} source migration marker missing`);
    assert(
      !englishSitemap.includes(`/en/meta/${section}/${legacyScientificSlug}.html`),
      `${enRelativePath} migration URL must not be submitted in the sitemap`,
    );

    for (const legacyName of new Set([
      redirect.legacyDisplayName,
      redirect.legacyRouteName,
    ])) {
      const legacyNamedRouteKey = /[/\\?#%]/.test(legacyName)
        ? redirect.duplicateId
        : legacyName;
      for (const { prefix, target, label } of [
        { prefix: [], target: jaCleanTarget, label: 'Japanese' },
        { prefix: ['en'], target: enCleanTarget, label: 'English' },
      ]) {
        const namedRelativePath = path.join(
          ...prefix,
          section,
          legacyNamedRouteKey,
          'index.html',
        );
        assert(
          fs.existsSync(path.join(DIST_DIR, namedRelativePath)),
          `missing ${missingLabel} ${label} named-route redirect: ${namedRelativePath}`,
        );
        const namedHtml = readDistText(namedRelativePath);
        assert(
          /http-equiv=["']refresh["']/i.test(namedHtml),
          `${namedRelativePath} must refresh immediately`,
        );
        assert(
          namedHtml.includes(`rel="canonical" href="${target}"`),
          `${namedRelativePath} canonical mismatch`,
        );
        assert(
          namedHtml.includes('name="x-redirect-kind" content="taxonomy-merge"'),
          `${namedRelativePath} migration marker missing`,
        );
        assert(!/noindex/i.test(namedHtml), `${namedRelativePath} migration must remain crawlable`);
      }
    }
  }
};

const checkMergedButterflies = (englishInsectRoutes) => {
  const mergedButterflyRedirects = loadButterflyMergedTaxonRedirects(
    BUTTERFLY_CANONICAL_AUDIT_PATH,
  );
  const butterflyRuntimeIds = new Set(
    readDistJson('assets/data-lite/butterflies.json').map((insect) => insect.id),
  );
  const japaneseButterflySitemap = readDistText('sitemap-butterfly.xml');
  for (const redirect of mergedButterflyRedirects) {
    assert(
      !butterflyRuntimeIds.has(redirect.duplicateId)
        && butterflyRuntimeIds.has(redirect.canonicalId),
      `merged butterfly runtime IDs are inconsistent: ${redirect.duplicateId} -> ${redirect.canonicalId}`,
    );
    const jaRelativePath = path.join('meta', 'butterfly', `${redirect.duplicateId}.html`);
    assert(fs.existsSync(path.join(DIST_DIR, jaRelativePath)), `missing merged butterfly ID redirect: ${jaRelativePath}`);
    const jaHtml = readDistText(jaRelativePath);
    const jaSourceHtml = readPublicText(jaRelativePath);
    const jaTarget = `https://orau98.github.io/meta/butterfly/${redirect.canonicalId}.html`;
    assertLegacyMetaCompatibility(jaHtml, jaRelativePath);
    assert(jaSourceHtml.includes(`rel="canonical" href="${jaTarget}"`), `${jaRelativePath} source canonical mismatch`);
    assert(jaSourceHtml.includes('name="x-redirect-kind" content="taxonomy-merge"'), `${jaRelativePath} source migration marker missing`);
    assert(
      !japaneseButterflySitemap.includes(`/meta/butterfly/${redirect.duplicateId}.html`),
      `${jaRelativePath} migration URL must not be submitted in the sitemap`,
    );
    assert(!englishInsectRoutes[redirect.duplicateId], `duplicate butterfly must not have an English canonical route: ${redirect.duplicateId}`);
    if (redirect.legacyRouteName === redirect.duplicateId) {
      const cleanRelativePath = path.join('butterfly', redirect.duplicateId, 'index.html');
      const cleanHtml = readDistText(cleanRelativePath);
      assert(/http-equiv=["']refresh["']/i.test(cleanHtml), `${cleanRelativePath} must refresh immediately`);
      assert(cleanHtml.includes('name="x-redirect-kind" content="taxonomy-merge"'), `${cleanRelativePath} migration marker missing`);
      const canonicalHtml = readDistText(path.join('meta', 'butterfly', `${redirect.canonicalId}.html`));
      assert(!canonicalHtml.includes('成虫出現時期</dt>'), `${jaTarget} must not inherit the former record's emergence period`);
    }
    // The English route map intentionally contains indexable pages only. insectRoutes.mjs
    // separately verifies unmapped noindex canonical profiles for every species.
  }
};

const checkDeletedGlaphyraName = () => {
  assert(
    fs.existsSync(path.join(
      DIST_DIR,
      'en',
      'meta',
      'longhornbeetle',
      'glaphyra-glaphyra-shibatai-okinawana.html',
    )),
    'exact deleted scientific name must restore the Glaphyra (Glaphyra) English URL',
  );
  assert(
    !fs.existsSync(path.join(
      DIST_DIR,
      'en',
      'meta',
      'longhornbeetle',
      'glaphyra-shibatai-okinawana-hayashi-matsuda-1976.html',
    )),
    'simplified source taxon must not create a replacement URL that never existed',
  );
};

// Meta source redirects are deliberately replaced by compatibility shells after Vite.
// Verify both artifacts; clean historical paths remain byte-exact redirect files.
export const assertRetiredAliasArtifacts = ({r, sourceHtml, html, noindex, sitemap=' '}) => {
  const file=decodeURIComponent(r.outputPath).slice(1);
  const marker='name="x-redirect-kind" content="taxonomy-merge"';
  const canonical='rel="canonical" href="'+r.canonical+'"';
  assert(sourceHtml.includes(marker),'retired alias source migration marker '+file);
  assert(sourceHtml.includes(canonical)&&html.includes(canonical),'retired alias exact canonical '+file);
  assert(hasNoindexRobotsMeta(sourceHtml)===noindex&&hasNoindexRobotsMeta(html)===noindex,'retired alias exact noindex policy '+file);
  assert(getMetaHttpEquivContent(sourceHtml,'refresh')==='0;url='+r.canonical,'retired alias exact source refresh '+file);
  if(r.route.endsWith('.html')){
    assertLegacyMetaCompatibility(html,file);
    assert(html.includes('window.__LEGACY_META_TARGET_PATH__ = '+JSON.stringify(r.target)),'retired alias exact compatibility target '+file);
  }else{
    assert(html.includes(marker)&&html===sourceHtml,'retired alias clean migration marker and bytes '+file);
  }
  assert(!sitemap.includes(r.route),'retired alias obsolete URL in sitemap '+r.route);
};

const checkScolytinae2Redirects = (englishInsectRoutes) => {
  const f=readScolytinae2Audit();
  const runtimeIds=new Set(readDistJson('assets/data-lite/barkbeetles.json').map(r=>r.id));
  const sitemap={ja:readDistText('sitemap-barkbeetle.xml'),en:readDistText('sitemap-en-barkbeetle.xml')};
  for(const old of f.table.retired){
    assert(!runtimeIds.has(old.id)&&runtimeIds.has(old.owner_id),'Scolytinae 2 runtime retirement '+old.id);
    assert(!englishInsectRoutes[old.id],'Scolytinae 2 retired English route map '+old.id);
  }
  for(const r of f.redirects){
    const file=decodeURIComponent(r.outputPath).slice(1),html=readDistText(file);
    assertRetiredAliasArtifacts({r,sourceHtml:readPublicText(file),html,noindex:true,sitemap:sitemap[r.locale]});
  }
  for(const r of f.survivorRoutes){
    const file=decodeURIComponent(r.route).slice(1)+(r.route.endsWith('/')?'index.html':'');
    const html=readDistText(file);
    assert(!hasNoindexRobotsMeta(html)&&html.includes('rel="canonical" href="'+r.canonical+'"'),'Scolytinae 2 live owner must retain indexable canonical '+file);
  }
};

export const checkMergedIdRedirects = (englishInsectRoutes) => {
  checkMergedSpecies({
    redirects: loadKamikiriMergedTaxonRedirects(KAMIKIRI_AUDIT_PATH),
    expectedCount: 97,
    section: 'longhornbeetle',
    collectionKey: 'longhornbeetles',
    groupLabel: 'kamikiri',
    missingLabel: 'merged',
    englishInsectRoutes,
  });
  checkMergedSpecies({
    redirects: loadLeafBeetleMergedTaxonRedirects(LEAF_BEETLE_CANONICAL_AUDIT_PATH),
    expectedCount: 13,
    section: 'leafbeetle',
    collectionKey: 'leafbeetles',
    groupLabel: 'leaf-beetle',
    missingLabel: 'merged leaf-beetle',
    englishInsectRoutes,
  });
  checkMergedButterflies(englishInsectRoutes);
  checkDeletedGlaphyraName();
  checkScolytinae2Redirects(englishInsectRoutes);
};
