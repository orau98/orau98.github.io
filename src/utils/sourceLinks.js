import { buildAmazonBookUrl } from './amazonAssociates.js';
import {
  formatBibliographyCitation,
  formatCitationAuthorYear,
  formatCitationTitle,
  getBibliographyEntry,
} from './bibliography.js';

// 文献名とリンクのマッピング（書籍はAmazonアソシエイト、非売品・論文等は一次情報）
export const sourceLinks = {
  "P. Sonderegger・R. Bryner（1998年採集）Lepiforum「Acossus terebra」": "https://lepiforum.org/wiki/page/Acossus_terebra",
  "中原・奥田 (1961) 林業試験場研究報告127:100–101": "https://www.ffpri.go.jp/labs/kanko/127-3.pdf#page=2",
  "村瀬ますみ (2009) 蛾類通信253:56–57": "https://publ.moth.jp/tsushin/251-300/jhj253.pdf#page=8",
  "吉松ほか (2004) 日本応用動物昆虫学会誌48:137 表1": "https://www.jstage.jst.go.jp/article/jjaez/48/2/48_2_135/_pdf/-char/ja#page=3",
  "令和4年度 河川水辺の国勢調査結果の概要（ダム湖版）7-30頁": "https://www.nilim.go.jp/lab/fbg/ksnkankyo/mizukokudam/download/2022/08_konchu.pdf#page=30",
  "村瀬ますみ (2002) 蛾類通信220:383": "https://publ.moth.jp/tsushin/201-250/jhj220.pdf#page=9",
  "村瀬ますみ (2006) 蛾類通信238:232": "https://publ.moth.jp/tsushin/201-250/jhj238.pdf#page=2",
  "村瀬 (2011) 蛾類通信260:232–234, pp.232–234 Figs. 4–6": "https://publ.moth.jp/tsushin/251-300/jhj260.pdf#page=4",

  "日本産蛾類標準図鑑1": buildAmazonBookUrl('405403845X'),
  "日本産蛾類標準図鑑2": buildAmazonBookUrl('4054038468'),
  "日本産蛾類標準図鑑3": buildAmazonBookUrl('405405109X'),
  "日本産蛾類標準図鑑4": buildAmazonBookUrl('4054051103'),
  "花を訪れる蛾たち　知られざる姿を求めて": buildAmazonBookUrl('490264908X'),
  "花を訪れる蛾たち―知られざる姿を求めて": buildAmazonBookUrl('490264908X'),
  "花を訪れる蛾たち": buildAmazonBookUrl('490264908X'),
  "日本産タマムシ大図鑑": buildAmazonBookUrl('494395507X'),
  "ハムシハンドブック": buildAmazonBookUrl('4829981229'),
  "日本の冬夜蛾": "https://www.mushi-sha.co.jp/shopdetail/000000000506/ct6/page1/recommend/",
  "日本の冬尺蛾": "https://www.mushi-sha.co.jp/shopdetail/000000000509/ct6/page1/recommend/",
  "平野 (2023)": "https://www.moth.jp/pubs/jhj",
  "河野 (2023)": "https://www.moth.jp/pubs/jhj",
  "松井ら (2023)": "https://www.moth.jp/pubs/jhj",
  "松井英子 (1984)": "https://www.moth.jp/pubs/jhj",
  "大林隆司・竹内浩二 (1996)": "https://www.moth.jp/pubs/jhj",
  "富永智 (1998) 蛾類通信198号": "https://www.moth.jp/pubs/jhj",
  "越野誠一郎 (1999) 蛾類通信202号": "https://publ.moth.jp/tsushin/201-250/jhj202.pdf#page=15",
  "蛾類通信": "https://www.moth.jp/pubs/jhj",
  "日本産カミキリムシ": buildAmazonBookUrl('4486017412'),
  "日本産蝶類標準図鑑": buildAmazonBookUrl('4052022963'),
  "日本原色アブラムシ図鑑": buildAmazonBookUrl('4881370170'),
  "日本昆虫目録 第4巻 準新翅類": buildAmazonBookUrl('4434218220'),
  "松本嘉幸 (2005)": "https://www.kahaku.go.jp/albums/abm.php?d=4893&f=abm00003991.pdf&n=p409.pdf",
  "寺本憲之 (1993)": "https://dl.ndl.go.jp/pid/10654502",
  "Miyazaki (1988)": "https://dl.ndl.go.jp/pid/10653578",
  "Blackman & Eastop, Aphids on the World's Plants": "https://aphidsonworldsplants.info/d_aphids_s/",
  "Aphid Species File": "https://aphid.archive.speciesfile.org/Common/basic/Taxa.aspx?TaxonNameID=1166104",
  "日本のキリガ": "https://www.mushi-sha.co.jp/shopdetail/000000000506/",
  "日本のハマキガ1": getBibliographyEntry("nihon-no-hamakiga-1").url,
  "日本のハマキガ2": getBibliographyEntry("nihon-no-hamakiga-2").url,
  "日本のハマキガ3": getBibliographyEntry("nihon-no-hamakiga-3").url,
  "Arita et al. (2016)": "https://www.moth.jp/pubs/tinea",
  "Nasu (2021)": "https://www.moth.jp/pubs/tinea",
  "Yata et al. (2023)": "https://www.moth.jp/pubs/tinea",
  "Tinea": "https://www.moth.jp/pubs/tinea",
  "さやばね": "https://coleoptera.sakura.ne.jp/publication/sayabane/sayabane-bibliography.html",
  "Nobuchi (1964) Studies on Scolytidae III": "https://www.ffpri.go.jp/pubs/bulletin/151/documents/171-3.pdf",
  "Nobuchi (1973) Studies on Scolytidae XI": "https://www.ffpri.go.jp/pubs/bulletin/251/documents/258-2.pdf",
  "Nobuchi (1974) Studies on Scolytidae XII": "https://www.ffpri.go.jp/pubs/bulletin/251/documents/266-4.pdf",
  "Nobuchi (1975) Studies on Scolytidae XIII": "https://www.ffpri.go.jp/pubs/bulletin/251/documents/277-3.pdf",
  "Nobuchi (1979) Studies on Scolytidae XVIII": "https://www.ffpri.go.jp/pubs/bulletin/301/documents/308-1.pdf",
  "Nobuchi (1981) Revision of the genus Xylosandrus from Japan": "https://www.ffpri.go.jp/pubs/bulletin/301/documents/314-4.pdf",
};

const referenceAliases = {
  "日本のキリガ": "日本の冬夜蛾",
  "さやばね ニューシリーズ": "さやばね",
  "さやばねニューシリーズ": "さやばね",
  "蛾類同志会通信": "蛾類通信",
};

// 長い書名や論文名を、含まれる短い誌名より先に調べる。
const knownReferenceKeys = Object.keys(sourceLinks).sort((a, b) => b.length - a.length);

const findKnownReferenceKey = (source = "") => {
  if (!source) return "";
  for (const key of knownReferenceKeys) {
    if (source.includes(key)) return key;
  }
  return "";
};

const canonicalizeReferenceKey = (key = "") =>
  Object.hasOwn(referenceAliases, key) ? referenceAliases[key] : key;

const getLinkByReferenceKey = (key = "") => {
  if (!key) return null;
  const canonicalKey = canonicalizeReferenceKey(key);
  return Object.hasOwn(sourceLinks, canonicalKey) ? sourceLinks[canonicalKey] : null;
};

// 出典表記を正規化（余計な書誌情報を除去して短縮名に）
export const normalizeReference = (source) => {
  if (!source || typeof source !== 'string') return source || '';
  let s = source.trim();

  // 既知タイトルが含まれていれば、その短縮名に統一
  const matchedKey = findKnownReferenceKey(s);
  if (matchedKey) return canonicalizeReferenceKey(matchedKey);

  // よくある書誌情報の除去（著者・出版社・発行年・ページなど）
  s = s.replace(/著者\s*[:：][^,，。]+/g, '').replace(/出版社\s*[:：][^,，。]+/g, '')
       .replace(/発行年\s*[:：][^,，。]+/g, '').replace(/\bpp?\.\s*\d+(-\d+)?/gi, '');

  // 丸括弧内の情報は基本除去するが、号数・巻数など数字のみの括弧は残す
  // 1) 数字のみの括弧を一時退避
  const preserved = [];
  s = s.replace(/\(\s*\d+\s*\)/g, (m) => {
    preserved.push(m);
    return `__PRESERVED_REF_${preserved.length - 1}__`;
  });
  // 2) 残りの括弧を除去
  s = s.replace(/\(.*?\)/g, '');
  // 3) 一時退避を復元
  s = s.replace(/__PRESERVED_REF_(\d+)__/g, (_, i) => preserved[Number(i)] || '');
  // 記号の余剰除去
  s = s.replace(/[，,。\s]+$/g, '').replace(/\s{2,}/g, ' ').trim();

  const cleanedMatchedKey = findKnownReferenceKey(s);
  if (cleanedMatchedKey) return canonicalizeReferenceKey(cleanedMatchedKey);
  return canonicalizeReferenceKey(s);
};

const resolveReference = (source) => {
  const raw = typeof source === 'string' ? source.trim() : '';
  const exact = getBibliographyEntry(raw);
  if (exact) return { raw, entry: exact, location: '' };

  const pageSuffix = raw.match(/^(.*?)\s+((?:PDF\s+)?pp?\.\s*[0-9０-９].*)$/i);
  const entry = pageSuffix && getBibliographyEntry(pageSuffix[1]);
  if (entry) return { raw, entry, location: pageSuffix[2] };

  // Non-numeric appendix locators (e.g. 資6-11-8) must be explicitly
  // present in pageLinks for the exact bibliography key, not guessed.
  const mappedPageSuffix = raw.match(/^(.*?)\s+(pp?\.\s*[^0-9０-９\s][^\r\n]*)$/i);
  const mappedPageEntry = mappedPageSuffix && getBibliographyEntry(mappedPageSuffix[1]);
  if (mappedPageSuffix && mappedPageEntry?.key === mappedPageSuffix[1] && mappedPageEntry.pageLinks &&
      Object.hasOwn(mappedPageEntry.pageLinks, mappedPageSuffix[2])) {
    return { raw, entry: mappedPageEntry, location: mappedPageSuffix[2] };
  }

  // Standalone figure and plate locators are recognized only when explicitly
  // mapped by the verified bibliography; do not guess links from arbitrary text.
  const visualSuffix = raw.match(/^(.*?)\s+((?:Figs?\.\s*[0-9０-９]|Pls?\.\s*[IVXLCDM0-9０-９]).*)$/i);
  const visualEntry = visualSuffix && getBibliographyEntry(visualSuffix[1]);
  if (visualEntry?.pageLinks && Object.hasOwn(visualEntry.pageLinks, visualSuffix[2])) {
    return { raw, entry: visualEntry, location: visualSuffix[2] };
  }
  return { raw, entry: null, location: '' };
};

// 書誌の刊行後に原図と照合した頁。掲載誌や他の頁に広げず、原文の参照先に限る。
const verifiedPages = new Map([
  ['tinea-23-1-hirano-2014 p. 26', 'https://publ.moth.jp/tinea/tinea23-1.pdf#page=28'],
]);

// 一覧・詳細・静的ページで、同じ出典に対して同じ掲載箇所を開く。
const linkForReference = ({ raw, entry, location }) =>
  entry?.pageLinks?.[location] ||
  verifiedPages.get(raw) ||
  entry?.url ||
  getLinkByReferenceKey(entry?.journal) ||
  getLinkByReferenceKey(normalizeReference(raw));

export const getSourceLink = (source) => linkForReference(resolveReference(source));

const formatReferenceMeta = (reference) => {
  const { raw, entry, location } = reference;
  const citation = entry ? formatBibliographyCitation(entry) : raw;

  return {
    displayLabel: [citation, location].filter(Boolean).join(' '),
    link: linkForReference(reference),
    key: entry ? [entry.key, location].filter(Boolean).join(' ') : raw,
  };
};

export const getReferenceMeta = (source) => formatReferenceMeta(resolveReference(source));

export const getCompactReferenceMeta = (source) => {
  const reference = resolveReference(source);
  const { raw, entry, location } = reference;
  const meta = formatReferenceMeta(reference);
  if (!entry) {
    const authorYear = raw.match(/^(.+?)\s*[（(]\s*((?:18|19|20)\d{2})\s*[）)](?:\s+(.*))?$/);
    return {
      ...meta,
      label: authorYear ? `${authorYear[1].trim()} (${authorYear[2]})` : raw,
      publication: authorYear?.[3] || '',
    };
  }

  const issue = entry.volume && entry.issue ? `${entry.volume}(${entry.issue})` : entry.volume || entry.issue;
  return {
    ...meta,
    label: formatCitationAuthorYear(entry) || entry.title,
    publication: entry.journal ? [entry.journal, issue].filter(Boolean).join(' ') : formatCitationTitle(entry),
    pages: entry.journal && !location ? entry.pages : '',
    location,
  };
};

export const getReferenceMetaList = (sources, { compact = false } = {}) => {
  const values = Array.isArray(sources) ? sources : [sources];
  const entries = [];
  const seen = new Map();

  values
    .flatMap((value) => String(value || '').split(/[;；]/))
    .map((value) => value.trim())
    .filter(Boolean)
    .forEach((raw) => {
      const meta = compact ? getCompactReferenceMeta(raw) : getReferenceMeta(raw);
      const key = meta.key || raw;
      if (!key) return;

      if (!seen.has(key)) {
        const entry = {
          ...(compact ? meta : {}),
          displayLabel: meta.displayLabel || raw,
          link: meta.link,
        };
        seen.set(key, entry);
        entries.push(entry);
        return;
      }

      const entry = seen.get(key);
      if (!entry.link && meta.link) {
        entry.link = meta.link;
      }
    });

  return entries;
};
