import { removeRepeatedSeasonSummaries } from './insectSeasonSummaries.js';
import { isGenerationStatement, splitGenerationClause } from './insectGenerations.js';
import { hasCalendarMonth, hasContinuousEmergenceRange, parseAdultObservation } from './emergenceTime.js';
import { extractEmergenceTime, normalizeEmergenceTime } from './emergenceTimeUtils.js';
import { getBibliographyEntry } from './bibliography.js';

const ECOLOGY_TYPE = /^(生態情報|生態)$/;
const SEASON_TYPE = /出現|発生時期|羽化時期/;
const MONTH = /[0-9０-９]{1,2}\s*月/;
const SEASON = /(?:早|晩|初)?[春夏秋冬](?:季|期|先|頃|の|に|から|まで|[、。]|$)|周年|通年|年中|(?:1|一)?年間?を通[じし][てた]/;
const ADULT_EVENT = /出現|発生|羽化|あらわれ|現れ|見られ|確認され|得られ|採集され|採れている|採れる|成虫の記録がある|観察され|再び飛ぶ|成虫を確認(?:した)?$/;
// 「中国地方」と「中国南部」、単独国外と「台湾・沖縄」のような併記を区別する。
const OVERSEAS = /(?<!(?:日本|国内|本州|北海道|四国|九州|沖縄(?:島)?|石垣島|西表島|奄美大島)[と・])(?:外国|国外|海外|ヨーロッパ(?:中央部|[中東西南北]部)?(?:の(?:低地|高地))?|欧州|台湾|中国(?!地方|山地)(?:（[^）]+）)?|韓国|朝鮮半島|ロシア|北米|オーストラリア|ボルネオ島|東洋熱帯|(?:^|[、，])熱帯(?:地方|地域|・亜熱帯(?:地域)?))(?:付近|[中東西南北]{1,2}部)?(?:など(?:の熱帯域)?)?(?:では|での|において|の記録|で(?=[、，,0-9０-９]))/;
const MIGRATION = /季節風.*飛来|迷チョウ.*一時的な発生/;
const IMMATURE_OR_CAPTIVE = /幼虫|幼生|幼体|若虫|幼若|終齢|若齢|老齢|中齢|繭|ふ化|孵化|放飼|卵|蛹|飼育|室内|実験|加温|低温処理|温室/;
const ECOLOGY = /越冬|越年|配偶|交尾|産卵|羽化後|飛翔|昼飛|夜行|活動|摂食|後食|食害|食性|食葉|広食|加害|大発生|多発生|越夏|休眠|割り出|材から|寄主|食草|訪花|集ま|棲息|生息|分布|普通種|普通に産|スウィーピング|灯火|飛来/;
// 単年の調査と「2021年と2022年の調査」のような複数年の観察を区別する。
const INDIVIDUAL_RECORD = /(?<![0-9０-９]{4}年?[と、・〜～~-])[0-9０-９]{4}年の調査で[はも]?|\d{4}年\s*\d{1,2}(?:月|[〜～~–—−-]\d{1,2}月)|[0-9０-９一二三]\s*(?:♂|♀|頭|個体|例(?:のみ|ある|がある))|(?:♂|♀)\s*[0-9０-９一二三]/;
// 調査で成虫を確認できなかった期間は、本文に残すが出現月に数えない。
// 同じ文の肯定記録を残すため、日付を明記した否定節だけを対象にする。
const NEGATIVE_SURVEY = /(?:[0-9０-９]{1,2}月?(?:[上中下]旬)?[〜～~–—−-])?[0-9０-９]{1,2}月(?:[上中下]旬|頃)?の調査(?:で[はも]?|中に)(?:成虫[をがは])?(?:(?:確認|観察|発見)(?:され|でき)|見られ)(?:なかった|ない|ず)/gu;
// 「見られなくなった」起点と死亡個体の拾得は、成虫を確認した月にしない。
// 直後の再確認や同じ文の別の月まで消さない。
const DISAPPEARANCE = /(?:[0-9０-９]{1,2}月?[〜～~–—−-])?[0-9０-９]{1,2}月(?:[上中下]旬|頃)?(?:から|以降|に(?:は)?|頃から)(?:約?[0-9０-９]+[かヶカ箇]月間?[、，]?)?(?!(?:成虫[をが])?(?:確認|発見|観察|採集)した)[^0-9０-９月。、，]{0,36}?(?:(?:見られ|確認でき)なくな(?:った|る|り|りました)|姿を消(?:した|す|し))/gu;
const EXCLUDED_CARCASS = /(?:[0-9０-９]{4}年)?[0-9０-９]{1,2}月(?:[0-9０-９]{1,2}日)?に(?:は)?(?:[^。、，月0-9０-９]{0,16}で)?(?:(?:拾得|発見|採集)された死体|(?:成虫の)?死体(?:だけ|のみ)?(?:が|を)(?:見つか|発見|拾得|採集))(?:[0-9０-９]+(?:頭|例))?(?:を(?:除|のぞ)き)?/gu;
const DETAILED_RANGE = /^(.*?)(\d{1,2}月[上中下]旬)[〜～~-]\d{1,2}月[上中下]旬に出現し始め、(\d{1,2}月[上中下]旬)まで見られる$/;

const cleanText = (text) => String(text ?? '').trim();

// 一覧に出す出現時期を、備考のどの行から取るか。種類の書かれていない行は、本文の月や季節の言葉で見分ける
export const isEmergenceNote = (type, content) =>
  /出現|時期/.test(type) || (!type && /\d+\s*月|春|夏|秋|冬|上旬|中旬|下旬|頃/.test(content));

const hasText = (text) => Boolean(text) && !/^(?:不明|[-–—])(?:。)?$/.test(text);
const seasonKey = (text) => text.normalize('NFKC')
  .replace(/[\s。；;]+/g, '')
  .replace(/[〜～~–－]/g, '-')
  .replace(/(\d)-(\d{1,2}月)/g, '$1月-$2')
  .replace(/^成虫(?:の発生時期|の出現時期|は)[:：]?/, '')
  .replace(/(?:に(?:発生|出現|羽化)する|に見られる|に(?:あらわれ|現れ)る)$/, '');

function splitSentences(text) {
  return text.replace(/(?<![0-9０-９])．(?![0-9０-９])/g, '。').match(/[^。！？\r\n]+[。！？]?/g)?.map(cleanText).filter(Boolean) || [];
}

const hasSeason = (text) => hasCalendarMonth(text) || SEASON.test(text);
const ADULT_SEASON_LABEL = /成虫(?:の)?(?:活動|発生|出現|羽化)(?:時期|期)/;
const OCR_RANGE = /[0-9０-９]\s*[一ー]\s*[0-9０-９]\s*月/;

// 「成虫で越冬するので翌春にも得られる」には、越冬態と観察時期の二つの記録がある。
function splitOverwinteringObservation(sentence) {
  if (OVERSEAS.test(sentence) || IMMATURE_OR_CAPTIVE.test(sentence) || INDIVIDUAL_RECORD.test(sentence)) return null;
  const match = /^(.*?)(野外で)?(?:成虫(?:で|のまま)?(越冬|越年)|成虫で越)(?:(?:する(?:ので|ため)|して|し)[、，,]?|[、，,])\s*(.+)$/.exec(sentence);
  if (!match) return null;
  const [, before, place, habit, after] = match;
  if (!isAdultTiming(after)) return null;
  const records = [];
  if (before) {
    // 前節の時期と場所を保ち、独立した文として読める場合だけ分ける。
    const first = before.replace(/[、，,]$/, '').replace(/るが$/, 'る')
      .replace(/(出現|発生|羽化)して?$/, '$1する').replace(/(現れ|あらわれ|得られ|見られ)て?$/, '$1る');
    if (!/(?:する|る|した|れた)$/.test(first) || !isAdultTiming(first)) return null;
    records.push(first + '。');
  }
  records.push((place ? '成虫のまま野外で' : '成虫で') + (habit || '越冬') + 'する。', after);
  return records;
}

function splitAdultTimingClause(sentence) {
  if (!hasSeason(sentence)) return [sentence];
  if (hasContinuousEmergenceRange(sentence)) return [sentence];
  // 羽化は成虫期、冬を過ごす幼虫・蛹は生態情報。国内の無条件な記述だけを分ける。
  const eclosion = /^((?:通常は)?(?:幼虫|蛹)で越冬)し[、，,]\s*((?:翌(?:年の?)?)?(?:早春|春|\d{1,2}月(?:頃)?)に羽化する[。]?)$/.exec(sentence);
  if (eclosion) return [eclosion[1] + 'する。', eclosion[2]];
  const dormancy = /^([^、，,。]*?では)?((?:早|晩|初|盛)?[春夏秋冬]に(?:夏眠|冬眠|休眠|越夏))し[、，,]\s*(.+)$/.exec(sentence);
  if (dormancy && isAdultTiming(dormancy[3])) {
    return [(dormancy[1] || '') + dormancy[2] + 'する。', (dormancy[1] || '') + dormancy[3]];
  }
  const overwintering = splitOverwinteringObservation(sentence);
  if (overwintering) return overwintering;
  // つなぎを終止形に戻し、同じ文の後食・訪花などを生態欄へ残す。
  const match = /^(.*?)(出現して?|発生して?|羽化(?:脱出)?して?|あらわれて?|現れて?|見られて?|確認されて?|得られて?|観察されて?|採集されて?)[、,，]\s*(.+)$/.exec(sentence);
  if (!match) return [sentence];
  const [, timing, verb, ecology] = match;
  if (!hasSeason(timing) || IMMATURE_OR_CAPTIVE.test(timing) || ECOLOGY.test(timing.replace(/越冬成虫/g, '成虫'))
    || !ECOLOGY.test(ecology) && !IMMATURE_OR_CAPTIVE.test(ecology)) return [sentence];
  // 後続節が別地域・別世代の成虫期を含む場合は一方だけを切り出さない。
  if (hasSeason(ecology) && ADULT_EVENT.test(ecology) && !IMMATURE_OR_CAPTIVE.test(ecology)) return [sentence];
  const base = verb.replace(/て$/, '');
  const ending = base.endsWith('し') ? base.slice(0, -1) + 'する' : base + 'る';
  return [timing + ending + '。', ecology];
}

function isAdultTiming(sentence) {
  const text = sentence.replace(/[。！？]$/, '');
  // 飼育羽化、幼生の季節、単発の採集を野外での一般的な成虫期と混同しない。
  if (IMMATURE_OR_CAPTIVE.test(text) || INDIVIDUAL_RECORD.test(text) || OCR_RANGE.test(text)) return false;
  if (MIGRATION.test(text)) return false;
  if (isGenerationStatement(text)) return true;
  const event = text.replace(/越冬(?:した|後の)?(?:成虫|個体)/g, '個体').replace(ADULT_SEASON_LABEL, '');
  const timing = hasContinuousEmergenceRange(text) ? event.replace(/(?:成虫で)?越冬(?:して|し)/g, '') : event;
  if (ECOLOGY.test(timing)) return false;
  return hasSeason(text) && (ADULT_EVENT.test(text) || ADULT_SEASON_LABEL.test(text));
}

export function splitEcologyOccurrence(value) {
  const occurrence = [];
  const ecology = [];
  for (const sentence of splitSentences(cleanText(value)).flatMap(splitAdultTimingClause).flatMap(splitGenerationClause)) {
    if (!hasText(sentence)) continue;
    (isAdultTiming(sentence) ? occurrence : ecology).push(sentence);
  }
  return { occurrence, ecology };
}

function hasEcologyInsteadOfTiming(sentence) {
  // 飼育から推定した成虫期は留保を含めて表示し、野外の月集計からは外す。
  if (/^飼育記録に基づく推定では、成虫の出現期は/.test(sentence)) return false;
  if (MIGRATION.test(sentence)) return true;
  if (MONTH.test(sentence) && /^越夏後(?:は|の採集記録は)/.test(sentence) && !IMMATURE_OR_CAPTIVE.test(sentence)) return false;
  if (!hasSeason(sentence) && /灯火|飛来|行性|生息|固有|寄主植物|動作は|フェロモン|吸蜜/.test(sentence)) return true;
  return (IMMATURE_OR_CAPTIVE.test(sentence) || /配偶|産卵|後食|摂食|訪花|昼飛|飛翔|夏眠|冬眠|休眠|越夏|越冬する|越年する/.test(sentence))
    && !isAdultTiming(sentence)
    && !/(?:越冬成虫|成虫越冬).*(?:出現|見られ)|月[（(](?:新|越冬)成虫/.test(sentence);
}

function noteCitation(source, group) {
  const page = cleanText(group?.page);
  const hasPageInSource = /(?:^|\s)pp?\.\s*[0-9０-９]/i.test(source);
  const location = `p. ${page.replace(/[;；]/g, '・')}`;
  const numeric = /^[0-9０-９]/.test(page);
  // Appendix page labels are not inferred: only an exact source key and a
  // verified, explicitly mapped locator may extend the numeric-page rule.
  const entry = !numeric && page && source ? getBibliographyEntry(source) : null;
  const mapped = entry && entry.key === source && entry.pageLinks && Object.hasOwn(entry.pageLinks, location);
  return source && (numeric || mapped) && !/[;；]/.test(source) && !hasPageInSource
    ? `${source} ${location}`
    : source;
}

function addSentence(records, sentence, source, group) {
  const key = seasonKey(sentence);
  const citation = noteCitation(source, group);
  const existing = records.get(key);
  if (existing) {
    if (!source) return;
    if (citation !== source || !existing.sources.has(source)) {
      existing.citations.delete(source);
      existing.citations.add(citation);
    }
    existing.sources.add(source);
    return;
  }
  records.set(key, {
    text: sentence,
    sources: new Set(source ? [source] : []),
    citations: new Set(citation ? [citation] : []),
    group,
  });
}

function groupSentences(records) {
  const groups = new Map();
  for (const { text, citations, group } of records.values()) {
    const notes = groups.get(group) || [];
    notes.push({ text, citations });
    groups.set(group, notes);
  }
  const rows = [];
  for (const notes of groups.values()) {
    let row;
    for (const { text, citations } of notes) {
      if (row && row.sources.length === citations.size && row.sources.every((source) => citations.has(source))) {
        row.content += /[。！？]$/.test(row.content) ? text : `。${text}`;
      } else {
        row = { content: text, sources: [...citations] };
        rows.push(row);
      }
    }
  }
  return rows;
}

export function buildInsectDetailNotes(insect) {
  const period = new Map();
  const ecology = new Map();
  const distribution = new Map();
  const notes = insect?.generalNotes || [];
  // A dated specimen/locality establishes a distribution record, not a seasonal range.
  // Preserve the entire source statement and merge only verbatim duplicate display text.
  for (const note of notes) {
    if (cleanText(note.type) !== '分布') continue;
    const content = cleanText(note.content);
    if (!hasText(content)) continue;
    const sources = distribution.get(content) || new Set();
    const citation = noteCitation(cleanText(note.reference), note);
    if (citation) sources.add(citation);
    distribution.set(content, sources);
  }
  const showLegacySeason = ['moth', 'butterfly', 'leafbeetle'].includes(insect?.type);
  const seasonNotes = notes.filter((note) => SEASON_TYPE.test(cleanText(note.type)));

  function addSeasonRecord(content, source, group) {
    for (const sentence of splitSentences(content).flatMap(splitAdultTimingClause).flatMap(splitGenerationClause)) {
      if (!hasText(sentence)) continue;
      addSentence(hasEcologyInsteadOfTiming(sentence) ? ecology : period, sentence, source, group);
    }
  }

  // Prefer typed literature records. The other fields often contain copies of those records.
  if (seasonNotes.length) {
    for (const note of seasonNotes) {
      addSeasonRecord(cleanText(note.content), cleanText(note.reference), note);
    }
  } else if (insect?.emergenceTimeDetailed?.length) {
    for (const note of insect.emergenceTimeDetailed) {
      addSeasonRecord(cleanText(note.period), cleanText(note.source), note);
    }
  } else if (hasText(cleanText(insect?.emergenceTime))) {
    addSeasonRecord(cleanText(insect.emergenceTime), cleanText(insect.emergenceTimeSource), insect);
  }

  for (const note of notes) {
    if (!ECOLOGY_TYPE.test(cleanText(note.type))) continue;
    const source = cleanText(note.reference);
    const mixed = splitEcologyOccurrence(note.content);
    for (const sentence of mixed.occurrence) addSentence(period, sentence, source, note);

    for (let sentence of mixed.ecology) {
      if (period.has(seasonKey(sentence))) {
        addSentence(period, sentence, source, note);
        // A source's explicit taxon-scope disclaimer qualifies both separately
        // displayed records; it is not redundant phenology or an independent claim.
        if (!/当該亜種を個別に観察した記述ではない[。]?$/.test(sentence)) continue;
      }
      // 開始時期を別に記録済みなら、昼飛性の説明から季節の修飾だけを除く。
      if ([...period.values()].some((record) => record.sources.has(source) && MONTH.test(record.text))) {
        sentence = sentence.replace(/^(?:典型的な)?(?:早|晩|初)?[春夏秋冬](?:に(?:出現する|現れる)|の)(?=昼飛性)/, '');
      }
      addSentence(ecology, sentence, source, note);
    }
  }

  if (!period.size && showLegacySeason) {
    const legacyText = [insect.notes || insect.remarks, insect.type === 'butterfly' ? insect.geographicalRemarks : '']
      .map(cleanText).filter(Boolean).join('\n');
    const seasonalSentences = splitSentences(legacyText).filter(text => hasSeason(text) && isAdultTiming(text));
    if (seasonalSentences.length) {
      addSeasonRecord(seasonalSentences.join('\n'), cleanText(insect.source), insect);
    } else if (/(?:成虫の?)?(?:発生|出現|羽化)時期[:：]/.test(legacyText)) {
      const { emergenceTime } = extractEmergenceTime(legacyText.replace(/：/g, ':'));
      addSeasonRecord(normalizeEmergenceTime(emergenceTime), cleanText(insect.source), insect);
    }
  }

  // A concise range and a statement of its first and last sightings can describe the same span.
  // Use the more precise statement only when the locality wording and source agree.
  for (const record of period.values()) {
    const detailedRange = DETAILED_RANGE.exec(seasonKey(record.text));
    if (!detailedRange) continue;
    const [, locality, start, end] = detailedRange;
    const simpleKey = `${locality}${start}-${end}`;
    const simple = period.get(simpleKey);
    if (simple && [...simple.citations].every((citation) =>
      record.citations.has(citation) || record.sources.has(citation)
    )) {
      period.set(simpleKey, { ...record, group: simple.group });
      period.delete(seasonKey(record.text));
    }
  }

  removeRepeatedSeasonSummaries(period, parseInsectDetailSeason);
  const seasonRecords = groupSentences(period);
  return {
    showSeason: seasonRecords.length > 0 || (showLegacySeason && seasonNotes.length > 0),
    seasonRecords,
    ecologyNotes: groupSentences(ecology),
    distributionNotes: [...distribution].map(([content, sources]) => ({ content, sources: [...sources] })),
  };
}

// 軽量一覧には出典や全文を複製せず、詳細と同じ分類を済ませた出現記録だけを渡す。
export function getInsectSeasonText(insect) {
  if (insect?._detail === false && !insect.generalNotes?.length) return cleanText(insect.emergenceTime);
  const { seasonRecords } = buildInsectDetailNotes(insect);
  return seasonRecords.map(({ content }) => content).join('\n');
}

export function getInsectSeasonMonths(insect) {
  const { months, fuzzyMonths } = parseInsectDetailSeason([getInsectSeasonText(insect)]);
  return [...new Set([...months, ...fuzzyMonths])].sort((a, b) => a - b);
}

export function parseInsectDetailSeason(seasonTexts) {
  // 表示文の国外・飼育・個別採集記録は残し、野外の国内成虫期の図には加えない。
  const stages = /[、,，;；]\s*(?=(?:(?:成虫|幼虫|蛹|卵)(?:は|が|では)|(?:飼育下?|室内|屋内)で))/;
  const hasDates = seasonTexts.some(text => MONTH.test(text));
  // 海外の記録のあとに国内の地域名や野外の条件を明示している場合は、国内の節から再開する。
  const regionBoundary = /[、,，]\s*(?=(?:日本(?:国内)?|国内|本州|北海道|四国|九州|沖縄(?:島)?|対馬|石垣島|西表島|奄美大島|宮古島|野外|屋外)では)/;
  const records = seasonTexts.flatMap(splitSentences)
    .flatMap(text => OVERSEAS.test(text) || /飼育|室内|屋内/.test(text) ? text.split(regionBoundary) : [text])
    .flatMap((sentence) => {
      const overseasAt = sentence.search(OVERSEAS);
      const domestic = overseasAt < 0 ? sentence : sentence.slice(0, overseasAt);
      // 海外・飼育・単発採集の条件が途中の「、成虫は」で落ちないようにする。
      const observations = domestic.replace(EXCLUDED_CARCASS, '');
      return observations.split(stages).flatMap((clause, index, clauses) => {
        if (index && /飼育|室内|屋内|加温|温室/.test(clauses[index - 1])) return [];
        const plotText = clause.replace(NEGATIVE_SURVEY, '').replace(DISAPPEARANCE, '').replace(/[。、，]$/, '').replace(DETAILED_RANGE, '$1$2〜$3')
          .replace(/^(\d{1,2}\s*[〜～~–—−-]\s*\d{1,2})$/, '$1月');
        if (!hasSeason(plotText) || /屋内/.test(plotText) || IMMATURE_OR_CAPTIVE.test(plotText) || INDIVIDUAL_RECORD.test(observations) || MIGRATION.test(domestic)
          || /採集地の明記がない|写真の個体|亜種の区別なし|偶産(?:種)?(?:と考え|と思われ|の記録)/.test(domestic)) return [];
        // 他種を基準にした相対的な出現時期や採集数の偏りから、季節全体を月に変換しない。
        if (!MONTH.test(plotText) && /[春夏秋冬]の[^。、]{1,12}類の(?:発生|時期)が終わる頃|[春夏秋冬]の採集記録が多い/.test(plotText)) return [];
        // 「早春の蛾で年1化」等の概説から、別記された月の外に期間を広げない。
        if (hasDates && /^翌年の?[春夏秋冬]に羽化する$/.test(plotText)) return [];
        if (hasDates && isGenerationStatement(plotText) && !MONTH.test(plotText) && /の蛾|の年[1-9]化/.test(plotText)) return [];
        return [parseAdultObservation(plotText)];
      });
    });
  const collect = (key) => [...new Set(records.flatMap((record) => record[key]))];
  const months = collect('months');
  const periods = collect('periods');
  return {
    months,
    periods,
    fuzzyMonths: collect('fuzzyMonths').filter((month) => !months.includes(month)),
    fuzzyPeriods: collect('fuzzyPeriods').filter((period) => !periods.includes(period)),
  };
}
