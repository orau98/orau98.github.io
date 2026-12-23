import assert from 'node:assert/strict';
import { getSourceLink, getReferenceMetaList } from '../../src/utils/sourceLinks.js';
// Historical direct-source fixtures remain immutable. Only these 9 exact
// source-page successors may be projected to their prior records.
const exact=[
  {
    "before": {
      "record_id": "hostplant-905911",
      "insect_id": "species-2224",
      "plant_name": "ツツジ",
      "plant_family": "ツツジ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "",
      "reference": "楠祐一 (1987)",
      "notes": "キバナシャクナゲ（ツツジ科Rhododendron aureum）をつづった巣から蛹を得て、食草として確認"
    },
    "after": {
      "record_id": "hostplant-905911",
      "insect_id": "species-2224",
      "plant_name": "ツツジ",
      "plant_family": "ツツジ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "",
      "reference": "ga-tsushin-141-p245-1 p. 248",
      "notes": "キバナシャクナゲ（ツツジ科Rhododendron aureum）をつづった巣から蛹を得て、食草として確認"
    },
    "url": "https://publ.moth.jp/tsushin/101-150/jhj141.pdf#page=8"
  },
  {
    "before": {
      "record_id": "hostplant-913244",
      "insect_id": "species-2224",
      "plant_name": "キバナシャクナゲ",
      "plant_family": "ツツジ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "",
      "reference": "楠祐一 (1987)",
      "notes": "キバナシャクナゲ（ツツジ科Rhododendron aureum）をつづった巣から蛹を得て、食草として確認"
    },
    "after": {
      "record_id": "hostplant-913244",
      "insect_id": "species-2224",
      "plant_name": "キバナシャクナゲ",
      "plant_family": "ツツジ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "",
      "reference": "ga-tsushin-141-p245-1 p. 248",
      "notes": "キバナシャクナゲ（ツツジ科Rhododendron aureum）をつづった巣から蛹を得て、食草として確認"
    },
    "url": "https://publ.moth.jp/tsushin/101-150/jhj141.pdf#page=8"
  },
  {
    "before": {
      "record_id": "host-ndl-literature-20261125-006",
      "insect_id": "species-20262",
      "plant_name": "ヤハズソウ",
      "plant_family": "マメ科",
      "observation_type": "野外（国内）",
      "plant_part": "",
      "life_stage": "卵・幼虫",
      "reference": "tatehamodoki-4-seki-1969",
      "notes": "1968年7月3日、宮崎市下北方町の大淀川堤防で産卵を撮影し卵6個を採集 / 考察に野外の幼虫採集も明記（該当頁 19–20、22）"
    },
    "after": {
      "record_id": "host-ndl-literature-20261125-006",
      "insect_id": "species-20262",
      "plant_name": "ヤハズソウ",
      "plant_family": "マメ科",
      "observation_type": "野外（国内）",
      "plant_part": "",
      "life_stage": "卵・幼虫",
      "reference": "tatehamodoki-4-seki-1969 p. 22",
      "notes": "1968年7月3日、宮崎市下北方町の大淀川堤防で産卵を撮影し卵6個を採集 / 考察に野外の幼虫採集も明記（該当頁 19–20、22）"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo04.pdf#page=23"
  },
  {
    "before": {
      "record_id": "host-ndl-literature-20261125-007",
      "insect_id": "species-20262",
      "plant_name": "ヤハズソウ",
      "plant_family": "マメ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-seki-1969",
      "notes": "野外採卵と室内採卵の両群をヤハズソウで飼育し、全幼虫期を経て羽化 / ミヤコグサ区より蛹・羽化成虫が小さかった（該当頁 19、21–23）"
    },
    "after": {
      "record_id": "host-ndl-literature-20261125-007",
      "insect_id": "species-20262",
      "plant_name": "ヤハズソウ",
      "plant_family": "マメ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-seki-1969 p. 21",
      "notes": "野外採卵と室内採卵の両群をヤハズソウで飼育し、全幼虫期を経て羽化 / ミヤコグサ区より蛹・羽化成虫が小さかった（該当頁 19、21–23）"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo04.pdf#page=22"
  },
  {
    "before": {
      "record_id": "host-ndl-literature-20261125-008",
      "insect_id": "species-20262",
      "plant_name": "ミヤコグサ",
      "plant_family": "マメ科",
      "observation_type": "野外（国内）",
      "plant_part": "",
      "life_stage": "卵・幼虫",
      "reference": "tatehamodoki-4-seki-1969",
      "notes": "大淀川堤防ではヤハズソウより多くの卵と幼虫がミヤコグサから見つかった（該当頁 22）"
    },
    "after": {
      "record_id": "host-ndl-literature-20261125-008",
      "insect_id": "species-20262",
      "plant_name": "ミヤコグサ",
      "plant_family": "マメ科",
      "observation_type": "野外（国内）",
      "plant_part": "",
      "life_stage": "卵・幼虫",
      "reference": "tatehamodoki-4-seki-1969 p. 22",
      "notes": "大淀川堤防ではヤハズソウより多くの卵と幼虫がミヤコグサから見つかった（該当頁 22）"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo04.pdf#page=23"
  },
  {
    "before": {
      "record_id": "host-ndl-literature-20261125-009",
      "insect_id": "species-20262",
      "plant_name": "ミヤコグサ",
      "plant_family": "マメ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-seki-1969",
      "notes": "既知食草を使った対照区で幼虫を飼育し、成虫羽化まで記録（該当頁 21–23）"
    },
    "after": {
      "record_id": "host-ndl-literature-20261125-009",
      "insect_id": "species-20262",
      "plant_name": "ミヤコグサ",
      "plant_family": "マメ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-seki-1969 p. 21",
      "notes": "既知食草を使った対照区で幼虫を飼育し、成虫羽化まで記録（該当頁 21–23）"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo04.pdf#page=22"
  },
  {
    "before": {
      "record_id": "host-ndl-literature-20261125-011",
      "insect_id": "species-20317",
      "plant_name": "スズムシバナ",
      "plant_family": "キツネノマゴ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-yoshikawa-1969",
      "notes": "1965年の飼育は蛹化後に死亡 / 1966年春の別試行では羽化を記録 / 原文のスズムシソウは学名からスズムシバナに対応し、ラン科のセイタカスズムシソウと別（該当頁 1–2）"
    },
    "after": {
      "record_id": "host-ndl-literature-20261125-011",
      "insect_id": "species-20317",
      "plant_name": "スズムシバナ",
      "plant_family": "キツネノマゴ科",
      "observation_type": "飼育（国内）",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "tatehamodoki-4-yoshikawa-1969 p. 2",
      "notes": "1965年の飼育は蛹化後に死亡 / 1966年春の別試行では羽化を記録 / 原文のスズムシソウは学名からスズムシバナに対応し、ラン科のセイタカスズムシソウと別（該当頁 1–2）"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo04.pdf#page=3"
  },
  {
    "before": {
      "record_id": "host-literature2-20261201-049",
      "insect_id": "species-0072",
      "plant_name": "ミヤマウグイスカグラ",
      "plant_family": "スイカズラ科",
      "observation_type": "野外（国内）",
      "plant_part": "葉",
      "life_stage": "幼虫",
      "reference": "tinea-23-1-hirano-2014",
      "notes": "長野県で Lonicera gracilipes var. glandulosa に潜る幼虫を採集し、飼育した / 原記載の学名 Stigmella gracilipae は van Nieukerken et al. (2016) で S. monticulella の異名とされた"
    },
    "after": {
      "record_id": "host-literature2-20261201-049",
      "insect_id": "species-0072",
      "plant_name": "ミヤマウグイスカグラ",
      "plant_family": "スイカズラ科",
      "observation_type": "野外（国内）",
      "plant_part": "葉",
      "life_stage": "幼虫",
      "reference": "tinea-23-1-hirano-2014 p. 24",
      "notes": "長野県で Lonicera gracilipes var. glandulosa に潜る幼虫を採集し、飼育した / 原記載の学名 Stigmella gracilipae は van Nieukerken et al. (2016) で S. monticulella の異名とされた"
    },
    "url": "https://publ.moth.jp/tinea/tinea23-1.pdf#page=26"
  },
  {
    "before": {
      "record_id": "host-literature2-20261201-115",
      "insect_id": "species-20369",
      "plant_name": "オオアブラススキ",
      "plant_family": "イネ科",
      "observation_type": "飼育",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "takasaki2001masakii",
      "notes": "2000年5月に孵化した累代飼育の第4世代に全幼虫期を通してオオアブラススキを与えた / 成虫が羽化し、交尾と次世代の孵化も記録された"
    },
    "after": {
      "record_id": "host-literature2-20261201-115",
      "insect_id": "species-20369",
      "plant_name": "オオアブラススキ",
      "plant_family": "イネ科",
      "observation_type": "飼育",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "takasaki2001masakii p. 30",
      "notes": "2000年5月に孵化した累代飼育の第4世代に全幼虫期を通してオオアブラススキを与えた / 成虫が羽化し、交尾と次世代の孵化も記録された"
    },
    "url": "https://miyakon.sakura.ne.jp/books/tatehamo/tatemo37.pdf#page=32"
  }
];
const byId=new Map(exact.map(r=>[r.after.record_id,r]));
assert.equal(byId.size,9);
export function projectPages126Record(row, getLink=getSourceLink){
 const fix=byId.get(row?.record_id);
 if(!fix)return row;
 assert.deepEqual(row,fix.after,row.record_id+' exact page successor');
 assert.deepEqual({...fix.before,reference:fix.after.reference},fix.after,row.record_id+' reference only');
 assert.equal(getLink(row.reference),fix.url,row.record_id+' precise page');
 assert.ok(getReferenceMetaList(row.reference).some(m=>m.link===fix.url),row.record_id);
 return fix.before;
}
export function projectPages126Rows(rows,getLink=getSourceLink) {
 return rows.map(r=>projectPages126Record(r,getLink));
}
