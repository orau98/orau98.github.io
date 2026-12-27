const CJK_CHAR = '一-龯ぁ-んァ-ヶー々〆〇';
const CJK_INTERNAL_SPACE_RE = new RegExp(`([${CJK_CHAR}])\\s+([${CJK_CHAR}])`, 'g');

export const normalizePlantProfileText = (value = '') => {
  let text = String(value || '')
    .trim()
    .replace(/，/g, '、')
    .replace(/(?<=\d)\s*ー\s*(?=\d)/g, '～');
  let previous = '';
  while (text !== previous) {
    previous = text;
    text = text.replace(CJK_INTERNAL_SPACE_RE, '$1$2');
  }
  return text
    .replace(/\s+([、。，．；：・])/g, '$1')
    .replace(/([、。，．；：・])\s+(?=[一-龯ぁ-んァ-ヶ々〆〇])/g, '$1')
    .replace(/（\s+/g, '（')
    .replace(/\s+）/g, '）');
};

const normalizeSourceText = (value = '') => String(value || '')
  .replace(/\s+([、。])/g, '$1')
  .trim();
const formatPageReferences = (value = '') => normalizeSourceText(value).replace(/;/g, '・');
const splitPageReferences = (value = '') => normalizeSourceText(value)
  .split(';')
  .map((part) => part.trim())
  .filter(Boolean);

const unpairedPdfPageReferences = (pdfPages = '', printedPages = '') => {
  const printed = splitPageReferences(printedPages).map(Number).filter(Number.isInteger);
  return splitPageReferences(pdfPages).filter((reference) => {
    const pdfPage = Number(reference);
    if (!Number.isInteger(pdfPage)) return true;
    return !printed.some((printedPage) => (
      printedPage === 2 * pdfPage - 2 || printedPage === 2 * pdfPage - 1
    ));
  });
};

// プロフィール本体の書名と頁。別資料で補った識別の頁はこの本に含めない。
export const buildSourceLabel = (profile = {}) => {
  const source = normalizeSourceText(profile.source);
  if (profile.identification) {
    const { printedPage, distributionPage } = profile.identification;
    const pages = new Set([...splitPageReferences(printedPage), ...splitPageReferences(distributionPage)]);
    return [source, `p.${[...pages].join('・')}`].filter(Boolean).join(' ');
  }
  const printedPage = normalizeSourceText(profile.printedPage);
  const pdfPage = normalizeSourceText(profile.page);
  const pageParts = [];
  if (printedPage) pageParts.push(`p.${formatPageReferences(printedPage)}`);
  const pdfPagesToShow = printedPage
    ? unpairedPdfPageReferences(pdfPage, printedPage).join(';')
    : pdfPage;
  if (pdfPagesToShow) pageParts.push(`PDF p.${formatPageReferences(pdfPagesToShow)}`);
  return [source, pageParts.join(' / ')].filter(Boolean).join(' ');
};

export const plantProfileSourceLabels = profile => {
  const ref = profile.identification?.reference;
  const book = buildSourceLabel(profile);
  return ref ? [ref.source + (ref.printedPage ? ` p.${ref.printedPage}` : ''), book] : [book];
};

// 同じ本は1件にまとめ、別資料なら本文の順に出典を分ける。
export const plantProfileReferences = (profile, isEnglish = false) => {
  const key = profile.identification;
  if (!key) return [{ source: buildSourceLabel(profile), notes: [] }];

  const genusOnly = key.kind.startsWith('genus_');
  const trait = genusOnly ? (isEnglish ? 'Genus traits' : '属の特徴')
    : key.topic === 'leaf' ? (isEnglish ? 'Leaves' : '葉の見分け方')
      : (isEnglish ? 'Identification' : '見分け方');
  const record = key.specimen ? (isEnglish ? 'Specimen record' : '採集記録')
    : (isEnglish ? 'Distribution' : '分布');
  const account = isEnglish ? `${key.name} account` : `${key.name}の種別解説`;
  const sources = isEnglish ? {
    species_key: `Key to species of ${profile.genusJp}`,
    species_account: account,
    genus_key: `Key to genera, ${profile.genusJp}`,
    genus_account: `${profile.genusJp} account`,
  } : {
    species_key: `${profile.genusJp}の検索表`,
    species_account: account,
    genus_key: `属の検索表・${profile.genusJp}`,
    genus_account: `${profile.genusJp}の解説`,
  };
  const basis = [sources[key.kind], sources[key.supplement]].filter(Boolean).join(isEnglish ? ', ' : '・');
  const line = (topic, pages, role) => isEnglish
    ? `${topic}  ${pages.includes(';') ? 'pp.' : 'p.'} ${pages.replace(/;/g, ', ')} (${role})`
    : `${topic}　${formatPageReferences(pages)}頁（${role}）`;
  const distribution = line(record, key.distributionPage, account);
  if (key.reference) {
    const { source, url, printedPage } = key.reference;
    return [
      { source, url, notes: [printedPage ? line(trait, printedPage, key.name) : trait] },
      { source: profile.source, notes: [distribution] },
    ];
  }
  return [{
    source: profile.source,
    notes: [line(trait, key.printedPage, basis), distribution],
  }];
};
