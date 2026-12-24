const normalizeDigits = (value = '') => String(value).replace(/[０-９]/g, (char) =>
  String.fromCharCode(char.charCodeAt(0) - 0xFEE0)
);

const splitSegments = (note = '') => String(note)
  .split(/[\r\n\/／;；。]+/)
  .map((segment) => segment.trim())
  .filter(Boolean);

const isSourceLocatorSegment = (segment = '') => {
  const value = normalizeDigits(segment).replace(/．/g, '.').trim();

  if (/^(?:図鑑\d*|冊子|PDF|本書)?\s*p{1,2}\.?\s*\d+(?:\s*[-–—〜～~]\s*\d+)?$/i.test(value)) {
    return true;
  }
  if (/^(?:掲載)?(?:頁|ページ)\s*[:：]?\s*\d+(?:\s*[-–—〜～~]\s*\d+)?$/i.test(value)) {
    return true;
  }

  return false;
};

const isRedundantGeographySegment = (segment = '') => {
  const value = String(segment || '').trim();

  if (/^(?:海外|国外)記録(?:（我が国では(?:未知|未確認)）)?$/.test(value)) return true;
  if (/^(?:ヨーロッパ|欧州)(?:(?:での|の)記録(?:（[^）]+）)?|記録)?$/.test(value)) return true;
  if (/^(?:中国|フィジー)(?:(?:で|の)記録|の文献記録)?$/.test(value)) return true;
  if (/^(?:台湾|ロシア|オーストラリア|北アメリカ|マレー半島|パラワン島|ラオス|朝鮮半島)(?:(?:で|の)記録|記録)?$/.test(value)) return true;
  if (/^中国で記録、日本では未確認$/.test(value)) return true;
  if (/^日本での寄主植物は(?:未知|未確認)$/.test(value)) return true;
  if (/^(?:国内では不明|日本での幼生期は不明)$/.test(value)) return true;
  if (/^後2種はヨーロッパの記録$/.test(value)) return true;
  if (/^国内のヤナギ類からの個体は別種の可能性があるため国外記録のみ採用$/.test(value)) return true;

  return false;
};

const isInternalCatalogNoteSegment = (segment = '') => {
  const value = String(segment || '').trim();
  if (!value) return true;

  if (/^日本列島の甲虫全種目録(?:\(2026\)参照|2026年版)/.test(value)) return true;
  if (/^(?:国内|国外)分布\s*[:：]/.test(value)) return true;
  if (/^食草・生態情報(?:は未入力|の再配分は未実施)/.test(value)) return true;
  if (/^寄主植物情報は日本産カミキリムシにもとづく/.test(value)) return true;

  return false;
};

export const isInternalHostPlantNoteSegment = (segment = '') => {
  const value = String(segment || '').trim();
  if (!value) return true;

  if (/^OCR(?:索引|名)?\s*[:：=]?/i.test(value)) return true;
  if (/^OCR由来/i.test(value)) return true;
  if (/^curated(?:\s+long-block)?\s+cleanup\b/i.test(value)) return true;
  if (/^audit(?:\s+cleanup)?\b/i.test(value)) return true;
  if (/^(?:記録地域|地域根拠|原著植物名|YList採用名|寄主根拠|掲載頁)\s*[:：]/i.test(value)) return true;
  if (/^PDF本文(?:・寄主植物一覧)?で確認$/.test(value)) return true;
  if (isSourceLocatorSegment(value)) return true;
  if (isRedundantGeographySegment(value)) return true;

  const numeric = normalizeDigits(value).replace(/\s+/g, '');
  return /^\d{2,}(?:[-–—〜～~]\d{2,})?$/.test(numeric);
};

export const getHostPlantNoteCleanup = (note = '') => {
  const segments = splitSegments(note);
  const removedSegments = segments.filter(isInternalHostPlantNoteSegment);
  const keptSegments = segments.filter((segment) => !isInternalHostPlantNoteSegment(segment));

  return {
    keptSegments,
    removedSegments,
    note: keptSegments.join(' / '),
  };
};

// The source ledger retains the editorial decision. Only change the matching
// sentence in public records so adjacent evidence and source pages survive.
const publishedWording = new Map([
  ['本文の156と列挙146の差は解消できないため、実際に列挙された146件だけを採用', ''],
  ['YListのAcacia mollissima auct. non Willd.（モリシマアカシア）として正規化したが、原著の著者名表記とは不整合があるため原綴りを保存',
    'YListでの表記は Acacia mollissima auct. non Willd.（モリシマアカシア）で、原著とは学名の綴りと著者名が異なる'],
]);

const publicNoteSegment = (segment, plantName) => {
  if (/^(?:寄主植物・出現時期・生態情報は)?(?:『[^』]+』\s*[(（]\d{4}[)）]の)?原典ページを(?:再)?監査済み$/.test(segment)) return '';
  if (segment === 'Camellia sinensisだけはRemarks欄の日本記録により国内・明記へ上書き') {
    return plantName === 'チャノキ' ? '原著の備考欄に、日本でのチャノキの寄主記録がある' : '';
  }
  return publishedWording.get(segment) ?? segment;
};

export const getPublicHostPlantNoteSegments = (note = '', plantName) =>
  getHostPlantNoteCleanup(note).keptSegments.map(segment => publicNoteSegment(segment, plantName)).filter(Boolean);

export const getPublicHostPlantNote = (note = '', plantName) =>
  getPublicHostPlantNoteSegments(note, plantName).join(' / ');

export const getPublicHostPlantSectionNote = (note = '') =>
  getPublicHostPlantNoteSegments(note)
    .filter((segment) => !isInternalCatalogNoteSegment(segment))
    .join(' / ');

const isLifecycleNote = (segment) =>
  /地中性|越冬|年[0-9一二三]化|出現|発生|羽化/.test(segment);

const mentionsPlantPart = (segment) =>
  /葉|花|蕾|茎|根|枝|幹|樹皮|果実|種子|花粉|（[^）]*科）/.test(segment);

const evidenceReviewHolds = new Set(["フクロウの巣や鳥類のペリットなどから発生する","大発生、奄美大島で初記録","稈内で越冬し、翌春蛹化・羽化","日本で羽化した個体を本種と同定","原著の表1に採集日と羽化日を掲載","宮崎県内で著者が幼虫を採集し、この植物で蛹化・羽化できることを確認した","奄美大島大和村国直で得た蛹から成虫が羽化した","中国で羽化が確認された"]);
// These shared notes were verified against the source for these record IDs only.
// Unknown/missing IDs fail closed, avoiding attribution to an unverified host.
const verifiedSharedEvidence = new Map([
  ["宮崎県内で著者が幼虫を採集し、この植物で蛹化・羽化できることを確認した", new Set([
    'host-literature-20261201-077',
    'host-literature-20261201-078',
    'host-literature-20261201-080',
    'host-literature-20261201-081',
    'host-literature-20261201-082',
    'host-literature-20261201-083',
    'host-literature-20261201-084',
    'host-literature-20261201-085',
    'host-literature-20261201-086',
    'host-literature-20261201-087',
    'host-literature-20261201-088',
    'host-literature-20261201-089',
    'host-literature-20261201-090',
    'host-literature-20261201-091',
    'host-literature-20261201-092',
    'host-literature-20261201-093',
    'host-literature-20261201-094',
  ])],
  ["奄美大島大和村国直で得た蛹から成虫が羽化した", new Set([
    'host-literature2-20261201-033',
    'host-literature2-20261201-034',
  ])],
]);
const mentionsHostEvidence = (segment, recordId) => evidenceReviewHolds.has(segment)
  ? verifiedSharedEvidence.get(segment)?.has(recordId) === true
  : /飼育|給餌|摂食|食べ|食草|代用食|食痕|加害|同定|訂正|羽化(?:まで|に(?:は)?至|を確認|例|成功|せず|殻|後の蛹殻)|羽化(?:の)?(?:成虫|標本)|採集.{0,40}羽化|(?:から|より|由来).{0,50}(?:発生|羽化)|(?:発生|羽化).{0,20}(?:新記録|確認|記録)|堅果|稈|芽|(?:成虫|雄|雌)(?:\d+個体)?が羽化/.test(segment);

const describesRearingOutcome = (segment) =>
  /から(?:の)?羽化|羽化(?:個体|標本)|(?:[0-9０-９]+|全)頭(?:が|とも)?羽化/.test(segment)
  || (/飼育|蛹|同定/.test(segment) && /羽化(?:せず|しなかった)/.test(segment));

// 出現時期の重複は省き、飼育の成否や同定の根拠は食草欄に残す。
export const getPublicHostPlantEvidenceNotes = (records = []) =>
  [...new Set(records.flatMap(({ notes, name, recordId }) =>
    getPublicHostPlantNoteSegments(notes, name).filter((segment) =>
      !isLifecycleNote(segment) || mentionsPlantPart(segment) || describesRearingOutcome(segment) || mentionsHostEvidence(segment, recordId),
    ),
  ))];
