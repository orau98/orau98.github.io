// 日本語の一覧ページ（/meta/{種別}/index.html と page-2.html 以降）。全種へのリンクを科ごとに並べる。
// 公開時は postbuild がこのHTMLを一覧画面のHTMLに置き換えるので、訪問者の画面には出ない。
import fs from 'fs';
import path from 'path';
import { buildPlantPath, classifyInsectType, META_PAGE_SECTIONS } from '../../../../src/utils/siteTaxonomy.js';
import { BASE_ORIGIN, META_DIR } from '../config.mjs';
import { escapeHtml } from '../html.mjs';
import { buildButterflyHub } from './butterflyHub.mjs';
import { buildJapaneseInsectPath, getPlantDetailForMeta } from './dataLite.mjs';
import { compareJapanese, isGeneratedMetaPageIndexable, renderHubDocument } from './hubShell.mjs';
import { getUsableJapaneseName } from './insectNames.mjs';
import { toSafePlantFileName } from './plantNames.mjs';

// 1ページに載せる種数。超えた一覧は分割する（蝶だけは分けない）
const HUB_PAGE_SIZE = 600;
const hubPageFileName = (pageNo) => (pageNo === 1 ? 'index.html' : `page-${pageNo}.html`);
const hubPagePath = (dir, pageNo) => `/meta/${dir}/${hubPageFileName(pageNo)}`;
const hubPageUrl = (dir, pageNo) => `${BASE_ORIGIN}${hubPagePath(dir, pageNo)}`;

function removeStaleHubPages(dirPath) {
  for (const fileName of fs.readdirSync(dirPath)) {
    if (!/^page-\d+\.html$/.test(fileName)) continue;
    try { fs.unlinkSync(path.join(dirPath, fileName)); } catch { /* ignore stale build output */ }
  }
}

// { [種別]: { [科名]: { id, name }[] } }。学名を種名に使うときは、ページの見出しと違い命名者も残す
function groupSpeciesByFamily(insectsData) {
  const speciesByType = {};
  insectsData.forEach((row) => {
    const id = (row.insect_id || '').trim();
    if (!id || /^species-$/.test(id)) return;
    const name = getUsableJapaneseName(row.japanese_name) || (row.scientific_name || '').trim();
    if (name.length < 2) return;
    const type = classifyInsectType(row);
    const family = (row.family_jp || '').trim() || (row.family || '').trim() || '不明';
    if (!speciesByType[type]) speciesByType[type] = {};
    if (!speciesByType[type][family]) speciesByType[type][family] = [];
    speciesByType[type][family].push({ id, name });
  });
  return speciesByType;
}

// { [科名]: { name, file }[] }
function groupPlantsByFamily(plantNames, plantFamilyByKey) {
  const plantsByFamily = {};
  plantNames.forEach((name) => {
    const family = plantFamilyByKey.get(name) || getPlantDetailForMeta(name).family || '科名未設定';
    if (!plantsByFamily[family]) plantsByFamily[family] = [];
    plantsByFamily[family].push({ name, file: toSafePlantFileName(name) });
  });
  return plantsByFamily;
}

// itemsByFamily: { [科名]: 項目[] }。載せられる項目が無くなった科は科ごと外す
function keepIndexablePages(itemsByFamily, dirPath, getFileName) {
  return Object.fromEntries(
    Object.entries(itemsByFamily)
      .map(([family, items]) => [
        family,
        items.filter((item) => isGeneratedMetaPageIndexable(path.join(dirPath, `${getFileName(item)}.html`))),
      ])
      .filter(([, items]) => items.length > 0),
  );
}

function sortByName(items) {
  return items.slice().sort((a, b) => compareJapanese(a.name, b.name));
}

function renderSpeciesLinks(items) {
  return items
    .map(({ href, labelHtml }) => `<li><a href="${href}">${labelHtml}</a></li>`)
    .join('\n          ');
}

function renderFamilySection({ headingTag = 'h2', heading, items }) {
  return `<section class="family-group">
        <${headingTag}>${heading}</${headingTag}>
        <ul class="species-list">
          ${renderSpeciesLinks(items)}
        </ul>
      </section>`;
}

// 分割しない一覧では、科名と種名を公開済みの表記どおりエスケープせずに出す
const withRawLabel = ({ name, href }) => ({ href, labelHtml: name });

function renderFamilySections(familyBlocks, headingTag) {
  return familyBlocks
    .map(({ family, items }) => renderFamilySection({
      headingTag,
      heading: `${family}（${items.length}種）`,
      items: items.map(withRawLabel),
    }))
    .join('\n      ');
}

function buildPagerHtml(dir, pageCount, currentPage) {
  if (pageCount <= 1) return '';
  const links = Array.from({ length: pageCount }, (_, index) => index + 1)
    .map((pageNo) => {
      if (pageNo === currentPage) return `<span aria-current="page">${pageNo}</span>`;
      const rel = pageNo === currentPage - 1
        ? ' rel="prev"'
        : (pageNo === currentPage + 1 ? ' rel="next"' : '');
      return `<a href="${hubPagePath(dir, pageNo)}"${rel}>${pageNo}</a>`;
    })
    .join('\n        ');
  return `      <nav class="pager" aria-label="ページ送り">
        <div class="pager-inner">
        ${links}
        </div>
      </nav>`;
}

function writePaginatedHub({ sec, dirPath, familyBlocks, descriptionBase }) {
  const familyTotals = new Map(familyBlocks.map(({ family, items }) => [family, items.length]));
  const flatItems = familyBlocks.flatMap(({ family, items }) =>
    items.map((item) => ({ family, ...item })),
  );
  const pageCount = Math.max(1, Math.ceil(flatItems.length / HUB_PAGE_SIZE));

  for (let pageNo = 1; pageNo <= pageCount; pageNo++) {
    const pageStart = (pageNo - 1) * HUB_PAGE_SIZE;
    const pageItems = flatItems.slice(pageStart, pageStart + HUB_PAGE_SIZE);
    const pageSuffix = `（${pageNo}/${pageCount}）`;

    const groupedItems = [];
    for (const item of pageItems) {
      const lastGroup = groupedItems[groupedItems.length - 1];
      if (!lastGroup || lastGroup.family !== item.family) {
        groupedItems.push({ family: item.family, items: [item] });
      } else {
        lastGroup.items.push(item);
      }
    }
    const familySections = groupedItems.map(({ family, items }) => renderFamilySection({
      heading: family
        ? `${escapeHtml(family)}（${familyTotals.get(family)}種）`
        : `全${flatItems.length}種`,
      items: items.map(({ name, href }) => ({ href, labelHtml: escapeHtml(name) })),
    })).join('\n      ');
    const pagerHtml = buildPagerHtml(sec.dir, pageCount, pageNo);

    fs.writeFileSync(path.join(dirPath, hubPageFileName(pageNo)), renderHubDocument({
      title: `${sec.title}${pageSuffix} | 昆虫植物図鑑`,
      heading: `${sec.title}${pageSuffix}`,
      description: `${descriptionBase}（${pageNo}/${pageCount}ページ）`,
      url: hubPageUrl(sec.dir, pageNo),
      prevUrl: pageNo > 1 ? hubPageUrl(sec.dir, pageNo - 1) : '',
      nextUrl: pageNo < pageCount ? hubPageUrl(sec.dir, pageNo + 1) : '',
      listItems: pageItems,
      totalCount: flatItems.length,
      startPosition: pageStart,
      summary: `全${flatItems.length}種を${familyBlocks.length}科に分けて掲載しています。${pageSuffix}`,
      mainHtml: `${pagerHtml}\n      ${familySections}\n${pagerHtml}`,
    }));
  }

  console.log(`[index] ${sec.dir}: ${flatItems.length}種 / ${familyBlocks.length}科 / ${pageCount}ページ`);
}

function writePlantHub({ sec, dirPath, plantsByFamily }) {
  const listedPlants = keepIndexablePages(plantsByFamily, dirPath, (plant) => plant.file);
  const families = Object.keys(listedPlants).sort(compareJapanese);
  const plants = families.flatMap((family) => listedPlants[family]);
  const description = `昆虫植物図鑑の食草植物一覧。${plants.length}種の植物を科別に掲載。`;
  const familyBlocks = families.map((family) => ({
    family,
    items: sortByName(listedPlants[family]).map((plant) => ({
      name: plant.name.replace(/\([^)]+科\)$/, '').trim() || plant.name,
      href: buildPlantPath(plant.file, 'ja'),
    })),
  }));
  if (plants.length > HUB_PAGE_SIZE) {
    writePaginatedHub({ sec, dirPath, familyBlocks, descriptionBase: description });
    return;
  }

  fs.writeFileSync(path.join(dirPath, 'index.html'), renderHubDocument({
    title: `${sec.title} | 昆虫植物図鑑`,
    heading: sec.title,
    description,
    url: hubPageUrl(sec.dir, 1),
    listItems: plants.map((plant) => ({ name: plant.name, href: buildPlantPath(plant.file, 'ja') })),
    summary: `全${plants.length}種の食草植物を${families.length}科に分けて掲載しています。`,
    mainHtml: `      ${renderFamilySections(familyBlocks)}`,
  }));
  console.log(`[index] plant: ${plants.length}種 / ${families.length}科`);
}

// 索引用のデータに載る種が無いときの代わり。書き出し済みのファイル名を種名として並べる
function listSpeciesFromFiles(dirPath) {
  return fs.readdirSync(dirPath)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .filter(f => isGeneratedMetaPageIndexable(path.join(dirPath, f)))
    .sort(compareJapanese)
    .map(f => ({ id: f.replace(/\.html$/i, ''), name: f.replace(/\.html$/i, '') }));
}

function writeInsectHub({ sec, dirPath, speciesByFamily, plantRelatedInsectsMap }) {
  const listedSpecies = keepIndexablePages(speciesByFamily, dirPath, (item) => item.id);
  const families = Object.keys(listedSpecies).sort(compareJapanese);
  const hasFamilies = families.length > 0;
  const species = hasFamilies
    ? families.flatMap((family) => listedSpecies[family])
    : listSpeciesFromFiles(dirPath);
  const toLink = (item) => ({ name: item.name, href: buildJapaneseInsectPath(item, sec.dir) });
  const familyBlocks = hasFamilies
    ? families.map((family) => ({ family, items: sortByName(listedSpecies[family]).map(toLink) }))
    : [{ family: '', items: species.map(toLink) }];
  const description = `昆虫植物図鑑の${sec.title}。${species.length}種を科別に掲載し、各種の食草・寄主植物ページへ案内します。`;
  const isButterflyHub = sec.dir === 'butterfly';
  if (!isButterflyHub && species.length > HUB_PAGE_SIZE) {
    writePaginatedHub({ sec, dirPath, familyBlocks, descriptionBase: description });
    return;
  }

  const speciesHtml = hasFamilies
    ? renderFamilySections(familyBlocks, isButterflyHub ? 'h3' : 'h2')
    : `<ul class="species-list" style="columns:3;gap:1rem;list-style:none;padding:0;">
          ${renderSpeciesLinks(familyBlocks[0].items.map(withRawLabel))}
        </ul>`;
  const content = isButterflyHub
    ? buildButterflyHub({ speciesCount: species.length, speciesHtml, plantRelatedInsectsMap })
    : {
        title: `${sec.title} | 昆虫植物図鑑`,
        heading: sec.title,
        description,
        summary: hasFamilies
          ? `全${species.length}種を${families.length}科に分けて掲載しています。`
          : `全${species.length}種を掲載しています。`,
        // 蝶の逆引きとスクリプトが入る場所は、ほかの昆虫でも空の行として残る
        mainHtml: `      \n      ${speciesHtml}`,
        scriptHtml: '',
      };
  fs.writeFileSync(path.join(dirPath, 'index.html'), renderHubDocument({
    ...content,
    url: hubPageUrl(sec.dir, 1),
    listItems: species.map(toLink),
  }));
  console.log(`[index] ${sec.dir}: ${species.length}種 / ${families.length}科`);
}

/**
 * 全種別の一覧を書き出す。載せるページは書き出し済みのファイルで判定するため、種・植物ページの後に呼ぶ。
 * plantRelatedInsectsMap: 植物名 → その植物ページに載せた昆虫 / plantFamilyByKey: 植物名 → 科名
 */
export function writeHubPages({ insectsData, plantRelatedInsectsMap, plantFamilyByKey }) {
  const speciesByType = groupSpeciesByFamily(insectsData);
  const plantsByFamily = groupPlantsByFamily([...plantRelatedInsectsMap.keys()], plantFamilyByKey);
  for (const sec of META_PAGE_SECTIONS) {
    const dirPath = path.join(META_DIR, sec.dir);
    if (!fs.existsSync(dirPath)) continue;
    removeStaleHubPages(dirPath);
    if (sec.dir === 'plant') {
      writePlantHub({ sec, dirPath, plantsByFamily });
    } else {
      writeInsectHub({ sec, dirPath, speciesByFamily: speciesByType[sec.dir] || {}, plantRelatedInsectsMap });
    }
  }
}
