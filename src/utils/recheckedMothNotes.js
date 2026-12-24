// 『日本産蛾類標準図鑑』の各種解説（生態）を原画像で再照合。
// 同じ見出しから採った複数行の集約は、全行の出典・内容が一致した場合だけ行う。
// 正本と従来の表示規則は保持し、旧版の出力を新しい照合の根拠にしない。
const season = '出現時期';
const ecology = '生態情報';
const groups = [
  {
    insect: 'species-3814', volume: 1, page: '188', // ウスグロノコバエダシャク・左下
    input: {
      'note-1001628': [season, '北海道では5～6月に、本州、四国では高標高の山地に産し6～8月に出現する。'],
    },
    display: {
      'note-1001628': [season, '北海道では5～6月、本州・四国の高標高地では6～8月に出現する。おそらく年1化。'],
    },
  },
  {
    insect: 'species-5793', volume: 2, page: '311', // ケンモンミドリキリガ・左下から右上
    input: {
      'note-1001470': [season, '9月下旬〜11月'],
      'note-1004032': [season, '年1化で9月下旬～11月に出現する。成虫では越冬しない。'],
    },
    display: {
      // 年1化と出現期は同頁の1001470に残す。
      'note-1004032': [ecology, '成虫では越冬しない。'],
    },
  },
  {
    insect: 'species-6056', volume: 2, page: '358', // ゴマダラキリガ・右上
    input: {
      'note-1003278': [season, '10～11月から翌年4～5月頃まで'],
      'note-1003279': [season, '10～11月に羽化し、成虫で越冬して翌年4～5月頃まで見られる。'],
    },
    display: {
      'note-1003278': [season, '年1化。成虫は10～11月に羽化し、翌年4～5月頃まで見られる。'],
      'note-1003279': [ecology, '成虫で越冬する。灯火や糖蜜で得られている。'],
    },
  },
  {
    insect: 'species-1278', volume: 3, page: '273', // シモフリミヤマキバガ・右下
    input: {
      'note-999752': [season, '成虫は北海道では7月下旬～8月上旬に現れる。ヨーロッパでは幼虫は5～6月に寄主植物上で見られ、そこで蛹室をつくり、成虫は7月中旬～9月末に見られるという。'],
      'note-999851': [ecology, '成虫は北海道では7月下旬～8月上旬に現れる。ヨーロッパでは幼虫は5～6月に寄主植物上で見られ、そこで蛹室をつくるという。'],
      'note-1005956': [season, '北海道では7月下旬～8月上旬、ヨーロッパでは7月中旬～9月末。'],
    },
    display: {
      // 混在行は正本に残し、成虫期を1005956、欧州の幼虫を999851にまとめる。
      'note-999752': null,
      'note-999851': [ecology, 'ヨーロッパでは幼虫は5～6月に寄主植物上で見られ、そこで蛹室をつくるという。'],
    },
  },
  {
    insect: 'species-1204', volume: 3, page: '260', // カザリバ: same original account, no duplicated adult season
    input: {
      'note-999255': [season, '5～6月と8月'],
      'note-999804': [ecology, 'アズマネザサ・ネザサの潜葉性。年2回発生し、1化目は8月、2化目は翌年5〜6月に成虫になる。'],
    },
    display: {
      'note-999255': [season, '年2回発生し、1化目は8月、2化目は翌年5〜6月に成虫になる。'],
      'note-999804': [ecology, 'アズマネザサ・ネザサの潜葉性。'],
    },
  },
];
const ids = new Set(groups.flatMap(group => Object.keys(group.input)));

export function matchingMothDisplays(rows) {
  const candidates = new Map();
  for (const row of rows) {
    const id = row?.record_id;
    if (ids.has(id)) candidates.set(id, candidates.has(id) ? null : row);
  }
  const display = new Map();
  for (const { insect, volume, page, input, display: replacements } of groups) {
    const matches = Object.entries(input).every(([id, [type, text]]) => {
      const row = candidates.get(id);
      return row && row.insect_id === insect && row.note_type === type && row.content === text &&
        row.reference === '日本産蛾類標準図鑑' + volume && row.page === page && row.year === '';
    });
    if (!matches) continue;
    for (const [id, after] of Object.entries(replacements)) {
      display.set(id, after ? [{ ...candidates.get(id), note_type: after[0], content: after[1] }] : []);
    }
  }
  return display;
}
