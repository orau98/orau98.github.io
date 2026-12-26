// 化性（年間の世代数）は出現時期欄に置く。世代の番号・調査頻度とは区別する。
const GENERATIONS = /(?<![0-9])年(?:に|間に|によって)?(?:少なくとも)?(?:[1-9一二三四五数多何]|複数)(?:[〜～~-][1-9])?(?:化|世代(?:が出現|が発生))|(?:[1-9一二三四五数]|複数)(?:[〜～~-][1-9])?回(?:以上|ほど|くらい|は|の)?(?:発生|出現)|多化(?:性|する)|連続(?:的に|して)(?:発生|出現)|年間を通[じし]て発生|発生回数|年化性|^(?:詳しい|くわしい)?化性(?:など)?(?:は|が)(?:不明|未知|わからない|分からない)$/u;
const BIOLOGY = /幼虫|若虫|齢|繭|放飼|系統|ふ化|孵化|飼育|室内|卵|蛹|越冬|越年|越夏|休眠|潜[孔葉]|寄主|食[性害草]|摂食|生活|羽化後|飛[来翔]|昼飛|夜行|生息|観察例|採集例|混生|形態|大型|小型|大発生|調査|産む|交尾|越す/;
const COUNT_ONLY = /^(?:成虫は|日本本土では)?年に?[1-9一二三四五数]回$|^(?:暖地では|寒冷地では)[1-9]化/;

export function isGenerationStatement(text) {
  const value = text.normalize('NFKC').replace(/[。.]$/, '');
  return !/\d{4}年/.test(value) && !BIOLOGY.test(value) && (GENERATIONS.test(value) || COUNT_ONLY.test(value));
}

// 地域を両節に残し、文末にかかる推定を断定に変えない。飼育・単発の
// 観察や、どこまで条件がかかるか判断できない文はそのまま残す。
const FIRST_COUNT = /^([^、，。]*?では)?((?:一般に|少なくとも|地域によ(?:り|って))?年(?:に)?(?:少なくとも)?(?:[1-9数]|複数)(?:[〜～~-][1-9])?(?:化|回発生))(?:し[、，]|で(?:あるが[、，]|(?!は|ある|あり|あろ)[、，]?)|[、，])(.+)$/u;
const ESTIMATE = /(?:と推[定測]され(?:てい)?る|と考えられる|と思われる|とされる)[。．]?$/;

export function splitGenerationClause(text) {
  if (!GENERATIONS.test(text) || !BIOLOGY.test(text)) return [text];
  const start = FIRST_COUNT.exec(text);
  if (start && !BIOLOGY.test(start[1] || '') && BIOLOGY.test(start[3]) && !GENERATIONS.test(start[3])) {
    const [, region = '', count, rest] = start;
    const hedge = ESTIMATE.exec(rest);
    if (!hedge && /推[測定]|らしい|不明|可能性|とみられ|という|だろう|であろう|と思わ|と考え|とされ/.test(rest)) return [text];
    const frequency = count.endsWith('発生') ? count + 'する' : count;
    return [region + frequency + (hedge ? hedge[0].replace(/[。．]$/, '') : '') + '。', region + rest];
  }
  const tail = /^((?:幼虫|蛹|卵)で越冬)し[、，](.+)$/.exec(text);
  if (tail && isGenerationStatement(tail[2])) return [tail[1] + 'する。', tail[2]];
  return [text];
}
