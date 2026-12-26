// 英語のトップ（/en/）と、種別ごとの一覧ページ（/en/meta/{種別}/index.html と page-2.html 以降）。
// 公開時は postbuild がこのHTMLを一覧画面のHTMLに置き換えるので、訪問者の画面には出ない。
// トップのHTMLは、サイトマップの更新日を決める材料にもなる（generate-sitemap-split.js）。
import fs from 'fs';
import path from 'path';
import { formatInsectScientificNameHTML } from '../../../../src/utils/insectScientificName.js';
import { EN_SITE_NAME, ENGLISH_NAMING_NOTICE } from '../../englishNaming.mjs';
import { isIndexableEnglishMetaHref } from '../../metaEnglishAlternates.mjs';
import { BASE_ORIGIN, EN_META_DIR, PUBLIC_DIR } from '../config.mjs';
import { escapeHtml } from '../html.mjs';
import { renderListHead, renderSiteHeader } from './pageShell.mjs';

// 1ページに載せる件数
const INDEX_PAGE_SIZE = 1000;
const indexFileName = (page) => (page === 1 ? 'index.html' : `page-${page}.html`);
const indexPagePath = (section, page) => `/en/meta/${section.routeSegment}/${indexFileName(page)}`;

function buildSectionIndexPage({ section, pageEntries, currentPage, totalPages }) {
  const pageLabel = currentPage > 1 ? ` (page ${currentPage} of ${totalPages})` : '';
  const listDescription = `English index for ${section.pluralLabel.toLowerCase()} pages from Japan${pageLabel}. Scientific names are used as the primary identifier when available.`;
  const englishPagePath = indexPagePath(section, currentPage);
  const pageTitle = currentPage === 1
    ? `${section.pluralLabel} | ${EN_SITE_NAME}`
    : `${section.pluralLabel} – Page ${currentPage} | ${EN_SITE_NAME}`;
  const paginationHtml = totalPages > 1
    ? `<nav aria-label="${escapeHtml(`${section.pluralLabel} index pages`)}" style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;justify-content:center;margin:1.25rem 0;">
        ${Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          page === currentPage
            ? `<strong aria-current="page" style="padding:0.4rem 0.7rem;">${page}</strong>`
            : `<a href="${escapeHtml(indexPagePath(section, page))}" style="padding:0.4rem 0.7rem;">${page}</a>`
        )).join('\n        ')}
      </nav>`
    : '';
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pageTitle,
    description: listDescription,
    url: `${BASE_ORIGIN}${englishPagePath}`,
    inLanguage: 'en',
  };

  return `<!DOCTYPE html>
<html lang="en">
${renderListHead({ title: pageTitle, description: listDescription, englishPagePath, structuredData })}
<body>
${renderSiteHeader()}
  <div class="meta-page">
    <header class="meta-header">
      <h1>${escapeHtml(section.pluralLabel)}</h1>
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>
    <main>
      <section style="background:var(--color-bg-card);border:1px solid var(--color-border);border-radius:var(--radius-lg);box-shadow:var(--shadow-md);padding:1rem 1.25rem 1.25rem;">
        <p>${escapeHtml(listDescription)}</p>
        ${paginationHtml}
        <ul style="list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1rem;padding:0;margin:1rem 0 0;">
          ${pageEntries.map((entry) => `<li style="border:1px solid var(--color-border);border-radius:var(--radius-md);padding:0.9rem 1rem;">
            <a href="${escapeHtml(entry.cleanHref || entry.href)}" style="font-weight:700;display:block;margin-bottom:0.25rem;">${escapeHtml(entry.primaryName)}</a>
            ${entry.scientificName && entry.scientificName !== entry.primaryName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(entry.scientificName)}</div>` : ''}
            ${entry.japaneseReference ? `<div class="meta-note">${escapeHtml(entry.japaneseReference)}</div>` : ''}
          </li>`).join('\n          ')}
        </ul>
        ${paginationHtml}
      </section>
    </main>
    <section class="navigation">
      <a href="/en/" class="back-link">English home</a>
    </section>
  </div>
</body>
</html>`;
}

// 書き出し済みのページのうち、検索に登録するものだけを一覧に載せて、その件数を返す。
// 載せるページが無くても、空の一覧を1ページ作る
export function writeSectionIndexPages(section, entries) {
  const indexableEntries = entries.filter((entry) => isIndexableEnglishMetaHref(entry.href, PUBLIC_DIR));
  const totalPages = Math.max(1, Math.ceil(indexableEntries.length / INDEX_PAGE_SIZE));
  for (let page = 1; page <= totalPages; page += 1) {
    fs.writeFileSync(
      path.join(EN_META_DIR, section.routeSegment, indexFileName(page)),
      buildSectionIndexPage({
        section,
        pageEntries: indexableEntries.slice((page - 1) * INDEX_PAGE_SIZE, page * INDEX_PAGE_SIZE),
        currentPage: page,
        totalPages,
      }),
    );
  }
  return indexableEntries.length;
}

// counts: 種別ごとの、一覧に載せたページの数
export function buildHomePage(counts) {
  const description = `English entry pages for insects and host plants recorded in Japan. Scientific names are used as the main identifier to avoid assigning unstable English common names.`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: EN_SITE_NAME,
    description,
    url: `${BASE_ORIGIN}/en/`,
    inLanguage: 'en',
  };
  const headHtml = renderListHead({
    title: EN_SITE_NAME,
    description,
    englishPagePath: '/en/',
    japanesePagePath: '/',
    structuredData,
  });

  return `<!DOCTYPE html>
<html lang="en">
${headHtml}
<body>
${renderSiteHeader({ linkHref: '/', linkLabel: 'Japanese home' })}

  <div class="meta-page">
    <header class="meta-header">
      <h1>${escapeHtml(EN_SITE_NAME)}</h1>
      <p>${escapeHtml(description)}</p>
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Coverage</h3>
        <dl>
          <dt>Moths</dt><dd>${counts.moth}</dd>
          <dt>Butterflies</dt><dd>${counts.butterfly}</dd>
          <dt>Jewel beetles</dt><dd>${counts.beetle}</dd>
          <dt>Longhorn beetles</dt><dd>${counts.longhornbeetle}</dd>
          <dt>Bark beetles</dt><dd>${counts.barkbeetle}</dd>
          <dt>Leaf beetles</dt><dd>${counts.leafbeetle}</dd>
          <dt>Aphids</dt><dd>${counts.aphid}</dd>
          <dt>Host plants</dt><dd>${counts.plant}</dd>
        </dl>
      </section>

      <section class="quick-links">
        <h3>Browse English pages</h3>
        <ul>
          <li><a href="/en/moth/">Insects</a></li>
          <li><a href="/en/plant/">Plants</a></li>
        </ul>
      </section>
    </main>
  </div>
</body>
</html>`;
}
