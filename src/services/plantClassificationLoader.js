import Papa from 'papaparse';
import { absUrl } from '../utils/origin';
import {
  classifyGenusFromLite,
  classifyGenusFromYListRows,
  classifyPlantFromDetails,
  classifyPlantFromLite,
  classifyPlantFromYListRows,
  classifyTaxonFromLite,
  classifyTaxonFromYListRows,
} from '../utils/plantClassification.js';
import { isPrerenderedHeadFor } from '../utils/prerenderedHead';
import { buildPlantPath } from '../utils/siteTaxonomy';

let genusMappingPromise = null;

// 属の和名から学名と科を引く対応表。読めなければ空の対応表とし、読み直さない
const fetchGenusMapping = async (baseUrl) => {
  if (genusMappingPromise) return genusMappingPromise;
  genusMappingPromise = (async () => {
    try {
      const cacheBust = import.meta?.env?.DEV ? `?v=${Date.now()}` : '';
      const res = await fetch(`${baseUrl}genus_mapping.csv${cacheBust}`);
      if (!res.ok) return {};
      const text = await res.text();
      const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
      const map = {};
      parsed.data.forEach(row => {
        const jp = row['属和名']?.trim();
        const family = row['科名']?.trim() || '';
        const latin = row['属学名']?.trim();
        if (!jp || !latin) return;
        map[jp] = { family, scientificName: latin };
        if (jp.endsWith('属')) {
          const base = jp.replace(/属$/, '').trim();
          if (base && !map[base]) {
            map[base] = { family, scientificName: latin };
          }
        }
      });
      return map;
    } catch {
      return {};
    }
  })();
  return genusMappingPromise;
};

// YList の全件（CSV）を読む。列名に付く BOM と前後の空白は取り除く
const parseYListRows = (text) => {
  const res = Papa.parse(text, { header: true, skipEmptyLines: true });
  const normalizeKeys = (obj) => {
    const out = {};
    Object.keys(obj).forEach(k => {
      const nk = k.replace(/^\ufeff/, '').trim();
      out[nk] = obj[k];
    });
    return out;
  };
  return (res.data || []).map(normalizeKeys);
};

/**
 * 植物ページの名前（name）から分類・別名・属する植物を調べ、分かったものを apply に渡す。
 * YList の軽量版（ylist-lite.json）で決まらなければ、YList の全件（CSV）を読む。
 *
 * rawName は、URLに書かれていた（記号を取り除く前の）名前。taxonKind は getPlantTaxonKind(name)。
 * apply に渡す内容は utils/plantClassification.js の先頭を参照。
 */
export const loadPlantClassification = async ({ name, rawName, plantDetails, taxonKind, locale, apply }) => {
  const base = import.meta.env.BASE_URL || '/';
  // アプリが head を書き換えると答えが変わるので、読み込みが終わってから調べる
  const hasStaticPage = () => isPrerenderedHeadFor(absUrl(buildPlantPath(name, locale)));

  const loadFromLite = async () => {
    try {
      const res = await fetch(`${base}assets/data-lite/ylist-lite.json${import.meta.env.DEV ? `?v=${Date.now()}` : ''}`, { cache: import.meta.env.DEV ? 'no-store' : 'default' });
      if (!res.ok) return false;
      const lite = await res.json();
      if (taxonKind === 'genus') {
        const found = classifyGenusFromLite(lite, { name, plantDetails, genusMapping: await fetchGenusMapping(base) });
        if (found) apply(found);
        // 属する植物が見つからない属は、学名や科だけを先に反映して CSV でも探す
        return Boolean(found?.members);
      }
      const found = taxonKind
        ? classifyTaxonFromLite(lite, { name, taxonKind })
        : classifyPlantFromDetails(plantDetails, { name, rawName })
          || classifyPlantFromLite(lite, { name, rawName, hasStaticPage: hasStaticPage() });
      if (found) apply(found);
      return Boolean(found);
    } catch {
      return false;
    }
  };

  const loadFromCsv = async () => {
    const text = await fetch(`${base}20210514YList_download.csv`).then(r => r.text());
    const rows = parseYListRows(text);
    let found = classifyPlantFromYListRows(rows, { name, hasStaticPage: hasStaticPage() });
    if (!found && taxonKind === 'genus') {
      found = classifyGenusFromYListRows(rows, { name, plantDetails, genusMapping: await fetchGenusMapping(base) });
    } else if (!found && taxonKind) {
      found = classifyTaxonFromYListRows(rows, { name, taxonKind });
    }
    if (found) apply(found);
  };

  const ok = await loadFromLite();
  if (!ok) {
    try { await loadFromCsv(); } catch {}
  }
};
