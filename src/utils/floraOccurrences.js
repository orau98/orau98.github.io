const ENGLISH_BASIS = {
  '標本': 'Herbarium specimen',
  '標本（先行採集の再録）': 'Previously collected specimen',
  '野外観察': 'Field observation',
};

export function formatFloraOccurrence(record, locale = 'ja') {
  const en = locale === 'en';
  const basis = en ? ENGLISH_BASIS[record.basis] || record.basis : record.basis;
  return [
    record.locality,
    record.date,
    basis,
    record.collector,
    record.number && (en ? `collection no. ${record.number}` : `採集番号 ${record.number}`),
    record.catalogNumber && (en ? `catalog no. ${record.catalogNumber}` : `標本登録番号 ${record.catalogNumber}`),
    record.sourceName && (en ? `reported as ${record.sourceName}` : `原文和名 ${record.sourceName}`),
    record.herbarium && (en ? `herbarium ${record.herbarium}` : `標本庫 ${record.herbarium}`),
  ].filter(Boolean).join(' · ');
}
