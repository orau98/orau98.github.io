import { normalizePlantKey } from './plantNameUtils.js';
import { splitYListAliases } from './ylistAliases.js';

// 植物ページの名前から、分類・正準名・別名と、科／目／属ページに並べる植物を決める規則。
// データの読み込みと試す順番は services/plantClassificationLoader.js が受け持つ。
//
// classify… の関数は、見つかったものを次の形で返す。何も見つからなければ null を返す。
//  - 1つの植物: { taxonomy, canonicalName, aliasNames, redirectTo }
//    redirectTo は、URLを正しい名前にそろえるための移動先の植物名（移動しないときは空文字）
//  - 科・目・属: { taxonomy, members }（members は属する植物の名前）
//  - 属する植物が見つからない属: { taxonomy }（taxonomy は、今の分類を受け取って次の分類を返す関数）

const EMPTY_TAXONOMY = {
  familyJp: '', familyEn: '', orderJp: '', orderEn: '', genus: '', scientificName: '',
};

const sortJapanese = (names) => Array.from(names).sort((a, b) => a.localeCompare(b, 'ja'));

const getGenusPart = (scientificName) => (scientificName.split(/\s+/)[0] || '').trim();

/** 科・目・属の一覧ページなら 'family' / 'order' / 'genus'、1つの植物のページなら空文字 */
export const getPlantTaxonKind = (name) => {
  if (/科$/.test(name)) return 'family';
  if (/目$/.test(name)) return 'order';
  return /属$/.test(name) ? 'genus' : '';
};

/** 当サイトの植物データにある植物。rawName は、URLに書かれていた（記号を取り除く前の）名前 */
export const classifyPlantFromDetails = (plantDetails, { name, rawName }) => {
  const normalizedName = normalizePlantKey(name);
  const detailName = plantDetails[name]
    ? name
    : (normalizedName && plantDetails[normalizedName] ? normalizedName : '');
  const detail = detailName ? plantDetails[detailName] : null;
  if (!detail) return null;

  const aliases = detail.aliases || detail.aliasNames;
  return {
    taxonomy: {
      familyJp: detail.familyName || detail.family || '',
      familyEn: detail.familyLatin || '',
      orderJp: detail.order || '',
      orderEn: detail.orderLatin || '',
      genus: detail.genusScientificName || detail.genus || '',
      scientificName: detail.scientificName || '',
    },
    canonicalName: detailName,
    aliasNames: Array.isArray(aliases) ? aliases.filter((alias) => alias && alias !== detailName) : [],
    redirectTo: (rawName && rawName !== name) || detailName !== name ? detailName : '',
  };
};

/** YList の軽量版（ylist-lite.json）に和名か別名がある植物。hasStaticPage は、この名前の静的ページがあるかどうか */
export const classifyPlantFromLite = (lite, { name, rawName, hasStaticPage }) => {
  const plants = lite?.plants || {};
  const aliasToCanonical = lite?.aliasToCanonical || {};
  const normalizedName = normalizePlantKey(name);
  const lookupCandidates = Array.from(new Set([name, normalizedName].filter(Boolean)));
  let canonical = '';
  for (const candidate of lookupCandidates) {
    if (plants[candidate]) {
      canonical = candidate;
      break;
    }
    if (aliasToCanonical[candidate]) {
      canonical = aliasToCanonical[candidate];
      break;
    }
  }
  const info = canonical ? plants[canonical] : null;
  if (!info) return null;

  // If the URL contained stray characters or an alias, redirect to canonical clean URL
  // （ビルド時の静的ページがこの名前で作られているときは、別名でも移動しない）
  const needsRedirect = !hasStaticPage && (
    (rawName && rawName !== name) ||
    (normalizedName && normalizedName !== name) ||
    canonical !== name
  );
  return {
    taxonomy: {
      familyJp: info.familyJp || '',
      familyEn: info.familyEn || '',
      orderJp: info.orderJp || '',
      orderEn: info.orderEn || '',
      genus: '',
      scientificName: info.scientificName || '',
    },
    canonicalName: canonical,
    aliasNames: Array.isArray(info.aliases) ? info.aliases.filter((alias) => alias && alias !== canonical) : [],
    redirectTo: needsRedirect ? canonical : '',
  };
};

/** YList の軽量版に一覧がある科・目 */
export const classifyTaxonFromLite = (lite, { name, taxonKind }) => {
  const members = (taxonKind === 'family' ? lite?.familiesMap : lite?.ordersMap)?.[name];
  if (!Array.isArray(members) || members.length === 0) return null;
  return {
    taxonomy: { ...EMPTY_TAXONOMY, [taxonKind === 'family' ? 'familyJp' : 'orderJp']: name },
    members: sortJapanese(members),
  };
};

const buildGenusCandidates = (name = '') => Array.from(new Set([
  name,
  name.replace(/属の一種$/, '属'),
  name.replace(/属$/, '')
].filter(Boolean)));

// 属の学名と科を、属名の対応表（genus_mapping.csv）、当サイトの植物データの順に探す
const resolveGenusIdentity = ({ name, plantDetails, genusMapping }) => {
  const candidates = buildGenusCandidates(name);
  let mappingEntry = null;
  for (const key of candidates) {
    if (genusMapping && genusMapping[key]) {
      mappingEntry = genusMapping[key];
      break;
    }
  }
  let genusLatin = mappingEntry?.scientificName || '';
  let genusFamily = mappingEntry?.family || '';
  const detailCandidates = candidates.map(key => plantDetails[key]).filter(Boolean);
  detailCandidates.forEach(detail => {
    if (!genusLatin && detail?.genusScientificName) genusLatin = detail.genusScientificName;
    if (!genusLatin && detail?.scientificName) {
      const first = String(detail.scientificName).split(' ')[0];
      if (first) genusLatin = first;
    }
    if (!genusFamily && detail?.genusFamily) genusFamily = detail.genusFamily;
    if (!genusFamily && detail?.family && detail.family !== '不明') genusFamily = detail.family;
  });
  return { latin: (genusLatin || '').trim(), family: genusFamily };
};

const findGenusMembersInDetails = (plantDetails, latin) => Object.entries(plantDetails || {})
  .filter(([, detail]) => (detail?.genusScientificName || detail?.genus || '').trim() === latin)
  .map(([plantName]) => plantName);

// 属する植物が見つからない属。学名か科が分かっていれば、今の分類に足す
const classifyGenusWithoutMembers = ({ latin, family }) => {
  if (!latin && !family) return null;
  return {
    taxonomy: (prev) => ({
      familyJp: (family || prev.familyJp || '').trim(),
      familyEn: prev.familyEn || '',
      orderJp: prev.orderJp || '',
      orderEn: prev.orderEn || '',
      genus: latin || prev.genus || '',
      scientificName: latin || prev.scientificName || '',
    }),
  };
};

/** 属。YList の軽量版に同じ属の植物がなければ、当サイトの植物データから集める */
export const classifyGenusFromLite = (lite, { name, plantDetails, genusMapping }) => {
  const plants = lite?.plants || {};
  const { latin, family } = resolveGenusIdentity({ name, plantDetails, genusMapping });
  let memberNames = latin
    ? Object.entries(plants)
      .filter(([, info]) => getGenusPart(info?.scientificName || '') === latin)
      .map(([plantName]) => plantName.trim())
    : [];
  if (latin && memberNames.length === 0) memberNames = findGenusMembersInDetails(plantDetails, latin);
  if (memberNames.length === 0) return classifyGenusWithoutMembers({ latin, family });

  const members = sortJapanese(new Set(memberNames));
  const first = plants[members[0]] || {};
  return {
    taxonomy: {
      familyJp: (family || first.familyJp || '').trim(),
      familyEn: (first.familyEn || '').trim(),
      orderJp: (first.orderJp || '').trim(),
      orderEn: (first.orderEn || '').trim(),
      genus: latin,
      scientificName: latin,
    },
    members,
  };
};

// 以下は YList の全件（CSV）の行から決める。分類体系ごとに列があるので、新しい体系の列から順に見る
const readYListTaxonomy = (row) => ({
  familyJp: (row['LAPGII::LAPG科名'] || row['LAPG 科名'] || row['Cronquist 科名'] || row['Engler 科名'] || '').trim(),
  familyEn: (row['LAPGII::LAPG Family狭義'] || row['LAPGII::LAPG Family広義'] || row['LAPG Family'] || row['Cronquist family'] || row['Engler family'] || '').trim(),
  orderJp: (row['LAPGII::LAPG 目'] || row['LAPGII::LAPG Order'] || '').trim(),
  orderEn: (row['LAPGII::LAPG Order'] || '').trim(),
});

const readJapaneseName = (row) => (row['和名'] || '').trim();

/** 和名が一致する行、なければ別名に含む行 */
export const classifyPlantFromYListRows = (rows, { name, hasStaticPage }) => {
  const row = rows.find((candidate) => readJapaneseName(candidate) === name)
    || rows.find((candidate) => splitYListAliases(candidate['別名']).includes(name));
  if (!row) return null;

  const canonical = readJapaneseName(row);
  const scientificName = (row['学名'] || '').trim() || (row['学名 withAuthor'] || '').trim();
  // もし別名で到達していたら正規の和名へリダイレクト（URL統一）
  // （ビルド時の静的ページがこの名前で作られているときは移動しない）
  const needsRedirect = canonical && canonical !== name && !/[科目]$/.test(name) && !hasStaticPage;
  return {
    taxonomy: { ...readYListTaxonomy(row), genus: getGenusPart(scientificName), scientificName },
    canonicalName: canonical,
    aliasNames: splitYListAliases(row['別名']),
    redirectTo: needsRedirect ? canonical : '',
  };
};

/** 科・目の列が一致する行を集める */
export const classifyTaxonFromYListRows = (rows, { name, taxonKind }) => {
  const field = taxonKind === 'family' ? 'familyJp' : 'orderJp';
  const taxonRows = rows.filter((row) => readYListTaxonomy(row)[field] === name);
  if (taxonRows.length === 0) return null;
  const { familyJp, familyEn, orderJp, orderEn } = readYListTaxonomy(taxonRows[0]);
  return {
    taxonomy: taxonKind === 'family'
      ? { ...EMPTY_TAXONOMY, familyJp, familyEn, orderJp, orderEn }
      : { ...EMPTY_TAXONOMY, orderJp, orderEn },
    members: sortJapanese(new Set(taxonRows.map(readJapaneseName).filter(Boolean))),
  };
};

/** 属。学名の属が一致する行がなければ、当サイトの植物データから集める */
export const classifyGenusFromYListRows = (rows, { name, plantDetails, genusMapping }) => {
  const { latin, family } = resolveGenusIdentity({ name, plantDetails, genusMapping });
  const genusRows = latin
    ? rows.filter((row) => getGenusPart((row['学名'] || row['学名 withAuthor'] || '').trim()) === latin)
    : [];
  let memberNames = genusRows.map(readJapaneseName).filter(Boolean);
  if (latin && memberNames.length === 0) memberNames = findGenusMembersInDetails(plantDetails, latin);
  if (memberNames.length === 0) return classifyGenusWithoutMembers({ latin, family });

  const { familyJp, orderJp } = genusRows.length > 0 ? readYListTaxonomy(genusRows[0]) : EMPTY_TAXONOMY;
  return {
    taxonomy: { ...EMPTY_TAXONOMY, familyJp: (family || familyJp).trim(), orderJp, genus: latin, scientificName: latin },
    members: sortJapanese(new Set(memberNames)),
  };
};
