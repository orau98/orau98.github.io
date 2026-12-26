// 蝶の一覧ページだけの内容: 食草植物から蝶を探す逆引きと、その絞り込み。
import path from 'path';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { isValidPlantName } from '../../dataLiteBuilders.mjs';
import { META_DIR } from '../config.mjs';
import { escapeHtml } from '../html.mjs';
import { getPlantDetailForMeta } from './dataLite.mjs';
import { compareJapanese, isGeneratedMetaPageIndexable } from './hubShell.mjs';
import { toSafePlantFileName } from './plantNames.mjs';
import { describePlantRelations } from './plantRelations.mjs';

const HOST_PLANT_FILTER_SCRIPT = `  <script>
    (() => {
      const input = document.getElementById('butterfly-host-plant-filter');
      const status = document.getElementById('butterfly-host-plant-result-count');
      const items = Array.from(document.querySelectorAll('[data-host-plant-name]'));
      if (!input || !status || items.length === 0) return;
      const total = items.length;
      input.addEventListener('input', () => {
        const query = input.value.normalize('NFKC').toLocaleLowerCase('ja').trim();
        let visible = 0;
        items.forEach((item) => {
          const matches = !query || item.dataset.hostPlantName.includes(query);
          item.hidden = !matches;
          if (matches) visible += 1;
        });
        status.textContent = query ? visible + '件が一致' : '食草植物・分類群' + total + '件';
      });
    })();
  </script>`;

// 蝶ハブでは、植物ページと蝶ページの双方が indexable な関係だけを逆引きに使う。
// 件数は利用頻度ではなく、収録レコードにひもづく distinct な蝶ID数として数える。
function buildHostPlantDirectory(plantRelatedInsectsMap) {
  const butterflyDir = path.join(META_DIR, 'butterfly');
  const plantDir = path.join(META_DIR, 'plant');
  const butterflyIndexability = new Map();
  const isIndexableButterfly = (insectId) => {
    if (!butterflyIndexability.has(insectId)) {
      butterflyIndexability.set(
        insectId,
        isGeneratedMetaPageIndexable(path.join(butterflyDir, `${insectId}.html`)),
      );
    }
    return butterflyIndexability.get(insectId);
  };
  const plantsByFile = new Map();

  plantRelatedInsectsMap.forEach((insects, plantName) => {
    if (!isValidPlantName(plantName) || !Array.isArray(insects)) return;
    const file = toSafePlantFileName(plantName);
    if (!isGeneratedMetaPageIndexable(path.join(plantDir, `${file}.html`))) return;

    const { plantUseInsects } = describePlantRelations({
      plantName,
      relatedInsects: insects,
      plantDetail: getPlantDetailForMeta(plantName),
    });
    const butterflyIds = new Set(
      plantUseInsects
        .filter((insect) => insect.type === 'butterfly')
        .map((insect) => insect.id)
        .filter(isIndexableButterfly),
    );
    if (butterflyIds.size === 0) return;

    // ファイル名の安全化で衝突した場合は、誤った重複リンクを作らず件数の多い方を残す。
    const candidate = { name: plantName, file, count: butterflyIds.size };
    const current = plantsByFile.get(file);
    if (!current || candidate.count > current.count) plantsByFile.set(file, candidate);
  });

  return [...plantsByFile.values()].sort((a, b) => compareJapanese(a.name, b.name));
}

function renderHostPlantLookup(hostPlants) {
  const featuredItems = hostPlants
    .slice()
    .sort((a, b) => b.count - a.count || compareJapanese(a.name, b.name))
    .slice(0, 12)
    .map(({ name, file, count }) => `<li>
            <a href="${buildPlantPath(file, 'ja')}">
              <span>${escapeHtml(name)}</span>
              <span class="host-plant-count">蝶${count}種</span>
            </a>
          </li>`)
    .join('\n          ');
  const directoryItems = hostPlants
    .map(({ name, file, count }) => `<li class="host-plant-directory-item" data-host-plant-name="${escapeHtml(name.normalize('NFKC').toLocaleLowerCase('ja'))}">
            <a href="${buildPlantPath(file, 'ja')}">${escapeHtml(name)}</a>
            <span class="host-plant-count">${count}種</span>
          </li>`)
    .join('\n          ');
  return `<section class="lookup-section" aria-labelledby="butterfly-host-plant-heading">
        <h2 id="butterfly-host-plant-heading">蝶を食草植物・分類群から探す</h2>
        <p class="lookup-lead">植物名や分類群から、その植物を食草として収録した蝶を逆引きできます。リンク先では蝶の種名とレコードごとの出典を確認できます。</p>
        <p class="record-scope-note"><strong>件数の見方：</strong>この図鑑の食草レコードにひもづく蝶の種数です。主要食草や野外での利用頻度の順位を示すものではありません。</p>
        <h3>収録レコードが多い植物・分類群</h3>
        <ul class="featured-host-plants" data-butterfly-featured-host-plants>
          ${featuredItems}
        </ul>
        <label class="host-plant-filter-label" for="butterfly-host-plant-filter">植物名・分類群で絞り込む</label>
        <input class="host-plant-filter" id="butterfly-host-plant-filter" type="search" placeholder="例：スミレ、エノキ、サンショウ" autocomplete="off">
        <p class="host-plant-result-count" id="butterfly-host-plant-result-count" role="status" aria-live="polite">食草植物・分類群${hostPlants.length}件</p>
        <div class="host-plant-directory" tabindex="0" aria-label="蝶の食草植物・分類群一覧">
          <ul class="host-plant-directory-list" data-butterfly-host-plant-directory>
          ${directoryItems}
          </ul>
        </div>
      </section>`;
}

// renderHubDocument に渡す、蝶の一覧ページに固有の部分
export function buildButterflyHub({ speciesCount, speciesHtml, plantRelatedInsectsMap }) {
  const hostPlants = buildHostPlantDirectory(plantRelatedInsectsMap);
  return {
    title: '蝶の食草一覧｜植物名と蝶の名前から探す｜昆虫植物図鑑',
    heading: '蝶の食草一覧',
    description: `昆虫植物図鑑に収録した蝶${speciesCount}種の食草一覧。食草植物・分類群${hostPlants.length}件からの逆引きと、蝶の科別一覧から調べられます。各植物ページに出典付き記録を掲載。`,
    summary: `蝶${speciesCount}種と食草植物・分類群${hostPlants.length}件を、植物名の逆引きと蝶の科別一覧から探せます。`,
    mainHtml: `      ${renderHostPlantLookup(hostPlants)}
      <section class="lookup-section" aria-labelledby="butterfly-name-heading">
        <h2 id="butterfly-name-heading">蝶の名前・科から探す</h2>
        <p class="lookup-lead">蝶の名前を選ぶと、その種に記録された食草・食樹と出典を確認できます。</p>
        ${speciesHtml}
      </section>`,
    scriptHtml: HOST_PLANT_FILTER_SCRIPT,
  };
}
