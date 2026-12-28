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

// 表示と出典に使う項目を共通化する。空の項目、分布の繰り返し、今回の
// 識別文で置き換えた旧比較文は載せない。書籍からの抽出値自体は残す。
export const plantBookFields = (profile) => {
  const fields = ['distribution', 'habitat', 'flowerPeriod'];
  if (!profile.identification?.replacesComparison) fields.push('similarTaxa', 'distinguishingFeatures');
  return fields.filter(key => {
    const value = normalizePlantProfileText(profile[key]);
    if (!value) return false;
    return key !== 'habitat' || !profile.identification ||
      !normalizePlantProfileText(profile.distribution).includes(value.replace(/。$/, ''));
  });
};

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
    const { printedPage, distributionPage, reference } = profile.identification;
    if (reference && !plantBookFields(profile).length) return '';
    const pages = new Set([
      ...splitPageReferences(printedPage),
      ...splitPageReferences(distributionPage || profile.printedPage),
    ]);
    if (!source || !pages.size) return source;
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
  return [ref && ref.source + (ref.printedPage ? ` p.${ref.printedPage}` : ''), book].filter(Boolean);
};

// 同じ本は1件にまとめ、別資料なら本文の順に出典を分ける。
export const plantProfileReferences = (profile, isEnglish = false) => {
  const key = profile.identification;
  if (!key) {
    const source = buildSourceLabel(profile);
    return source ? [{ source, notes: [] }] : [];
  }

  const genusOnly = key.kind.startsWith('genus_');
  const trait = genusOnly ? (isEnglish ? 'Genus traits' : '属の特徴')
    : key.topic === 'leaf' ? (isEnglish ? 'Leaves' : '葉の見分け方')
      : (isEnglish ? 'Identification' : '見分け方');
  const record = key.specimen ? (isEnglish ? 'Specimen record' : '採集記録')
    : key.historicalRange ? (isEnglish ? 'Distribution (earlier classification)' : '分布（旧分類）')
      : (isEnglish ? 'Distribution' : '分布');
  const bookName = profile.sourcePlantName || key.name;
  const account = isEnglish ? `${bookName} account` : `${bookName}の種別解説`;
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
  const topics = {
    distribution: record,
    habitat: isEnglish ? 'Habitat' : '生育環境',
    flowerPeriod: isEnglish ? 'Flowering' : '花期',
    distinguishingFeatures: isEnglish ? 'Comparison' : '類似種との比較',
  };
  const bookTopic = plantBookFields(profile).map(field => topics[field]).filter(Boolean)
    .join(isEnglish ? ', ' : '・');
  const pages = key.distributionPage || profile.printedPage;
  const bookNotes = bookTopic && pages ? [line(bookTopic, pages, account)] : [];
  if (key.reference) {
    const { source, url, printedPage } = key.reference;
    const note = printedPage ? line(trait, printedPage, key.name) : trait;
    return [
      { source, url, notes: printedPage || bookNotes.length ? [note] : [] },
      ...(bookNotes.length ? [{ source: profile.source, notes: bookNotes }] : []),
    ];
  }
  const notes = [line(trait, key.printedPage, basis)];
  if (key.comparison) {
    const { name, printedPage } = key.comparison;
    notes.push(line(topics.distinguishingFeatures, printedPage,
      isEnglish ? `${name} account` : `${name}の種別解説`));
  }
  return [{ source: profile.source, notes: [...notes, ...bookNotes] }];
};
