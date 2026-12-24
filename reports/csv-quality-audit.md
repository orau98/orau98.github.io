# CSVデータ品質 全量監査レポート

生成日時: 2026-12-19T16:22:43.549Z

本レポートは `scripts/audit-csv-quality.mjs` により自動生成される。判定基準はサイト表示ロジック
（`scripts/lib/dataLiteBuilders.mjs` = メタページ生成と同基準）および YList（`normalized_data/ylist-lite.json`,
サイトの権威的分類データ）を再利用しており、監査結果とサイトの実表示が一致する。

## サマリ

| 指標 | 件数 |
| --- | --- |
| hostplants 行数 | 21996 |
| 表記ゆれバケット | 2 |
| 完全重複グループ | 0 |
| 昆虫-植物ペア重複 | 777 |
| record_id 重複 | 0 |
| insect_id 重複 | 0 |
| ノート重複 | 25 |
| プロファイル重複 | 0 |
| 無効植物名（種類数） | 19 |
| 科名不整合（植物数） | 0 |
| 　└ YListで裁定可 | 0 |
| 　└ 原典・外部分類DBで裁定済み | 0 |
| 　└ 誤記(実在科へ) | 0 |
| 　└ 要判断 | 0 |
| 非標準の科名（種類数） | 46 |
| 非植物キー（種類数） | 33 |
| 孤立 hostplants(insect_id欠落) | 0 |
| 孤立 notes(insect_id欠落) | 0 |
| 列数不整合行 | 0 |

各カテゴリの全件は `reports/csv-quality/*.csv`、機械可読な全データは `reports/csv-quality-findings.json` を参照。

## 1. 表記ゆれ（正規化キー同一・生表記が複数） 上位

| key | distinct | total | variants |
| --- | --- | --- | --- |
| タカノツメ | 2 | 6 | タカノツメ (5) \| タカノツメ（樹木） (1) |
| マルメロ | 2 | 5 | マルメロ (4) \| マルメロ？ (1) |

## 2. 重複

### 完全重複行（record_id以外一致）: 0グループ
- なし

### 昆虫-植物ペア重複: 777
| insect_id | normalized_plant | count | plant_names |
| --- | --- | --- | --- |
| species-H373 | エンジュ | 5 | エンジュ |
| species-21297 | カマツカ | 4 | カマツカ |
| species-3749 | ブナ | 3 | ブナ |
| species-3749 | コナラ | 3 | コナラ |
| species-3749 | ミズナラ | 3 | ミズナラ |
| species-3749 | クヌギ | 3 | クヌギ |
| species-3749 | カシワ | 3 | カシワ |
| species-3749 | アベマキ | 3 | アベマキ |
| species-3750 | コナラ | 3 | コナラ |
| species-3750 | ミズナラ | 3 | ミズナラ |
| species-3750 | クヌギ | 3 | クヌギ |
| species-3750 | アベマキ | 3 | アベマキ |
| species-3750 | カシワ | 3 | カシワ |
| species-3877 | クヌギ | 3 | クヌギ |
| species-3877 | コナラ | 3 | コナラ |
| species-3885 | ヤシャブシ | 3 | ヤシャブシ |
| species-3885 | ドウダンツツジ | 3 | ドウダンツツジ |
| species-3885 | ミヤマキリシマ | 3 | ミヤマキリシマ |
| species-3887 | カシワ | 3 | カシワ |
| species-3887 | アベマキ | 3 | アベマキ |

### record_id 重複: 0 / insect_id 重複: 0

## 3. 無効植物名（サイトに表示されず静かに欠落する名前） 上位

| plant_name | normalized | normalized_would_show | count |
| --- | --- | --- | --- |
| 綿 | 綿 | no | 1 |
| Endospermum | Endospermum | no | 1 |
| Ficus | Ficus | no | 1 |
| Capparis heyneana | Capparis heyneana | no | 1 |
| Drypetes poilanei | Drypetes poilanei | no | 1 |
| Cocculus | Cocculus | no | 1 |
| Vicia | Vicia | no | 1 |
| Astragalus | Astragalus | no | 1 |
| Spiraea nipponica | Spiraea nipponica | no | 1 |
| Viburnum | Viburnum | no | 1 |
| Hippocrepis comosa | Hippocrepis comosa | no | 1 |
| Salix caprea | Salix caprea | no | 1 |
| Caragana frutex | Caragana frutex | no | 1 |
| Artemisia laciniata | Artemisia laciniata | no | 1 |
| Artemisia maritima | Artemisia maritima | no | 1 |
| 栽培豆類 | 栽培豆類 | no | 1 |
| 栽培ブドウ | 栽培ブドウ | no | 1 |
| Glochidion ferdinandi | Glochidion ferdinandi | no | 1 |
| Cardamine pratensis | Cardamine pratensis | no | 1 |

## 4. 科名不整合

合計 0 植物。うち YList権威で裁定可 0、原典・外部分類DBで裁定済み 0、誤記→実在科 0、要判断 0。

- なし

### 非標準の科名（YList-lite の科集合に無い値）: 46
注: YList-lite は収録植物に現れる科のみを持つ部分集合のため、この一覧には
(a) OCR誤記・説明混入等の真の異常値（例「，ナス科」「キネ科」「クリノキ科（推定）」）と、
(b) 部分集合外の正当な科（例「キキョウ科」「キジカクシ科」）や菌類・地衣類・非植物ホストの科（例「サルノコシカケ科」「多孔菌科」「セミ科」）が混在する。
`--fix` は植物名からYListで権威科が引ける行のみ補正し、これらの正当な非植物科・部分集合外科は変更しない。
| plant_family | ends_with_ka | count | sample_plant | sample_ylist_family |
| --- | --- | --- | --- | --- |
| キキョウ科 | yes | 36 | ツリガネニンジン |  |
| アオキ科 | yes | 10 | アオキ |  |
| 多孔菌科 | yes | 8 | ツリガネタケ |  |
| キシメジ科 | yes | 7 | シイタケ |  |
| タマチョレイタケ科 | yes | 7 | カワラタケ |  |
| ワスレグサ科 | yes | 7 | ユウスゲ |  |
| タコノキ科 | yes | 7 | タコノキ |  |
| キジカクシ科 | yes | 6 | ジャノヒゲ |  |
| セミ科 | yes | 6 | ヒグラシ |  |
| オオバヤドリギ科 | yes | 6 | マツグミ |  |
| ツゲモドキ科 | yes | 4 | ツゲモドキ |  |
| ショウブ科 | yes | 4 | ショウブ |  |
| ヤマゴボウ科 | yes | 3 | ヨウシュヤマゴボウ |  |
| カエデ科 | yes | 3 | ウラゲエンコウカエデ |  |
| センリョウ科 | yes | 3 | ヒトリシズカ |  |
| スギ科 | yes | 3 | コウヨウザン |  |
| キントラノオ科 | yes | 3 | コウシュンカズラ |  |
| シナノキ科 | yes | 2 | シナノキ類 |  |
| ヘゴ科 | yes | 2 | ヒカゲヘゴ |  |
| ヤマグルマ科 | yes | 2 | ヤマグルマ |  |

## 5. 非植物キー（植物ページに載せるべきでない記録） 上位

| plant_name | kind | count |
| --- | --- | --- |
| 枯れ葉 | substrate/resource | 17 |
| 朽ち木 | substrate/resource | 7 |
| 昆虫の死骸 | substrate/resource | 4 |
| 毛織物 | substrate/resource | 3 |
| 枯れ木 | substrate/resource | 3 |
| カワラタケ | substrate/resource | 3 |
| 枯葉 | substrate/resource | 3 |
| 動物の毛皮 | substrate/resource | 2 |
| 魚粉 | substrate/resource | 2 |
| 菌類に侵された枯れ木 | substrate/resource | 2 |
| 樹皮 | substrate/resource | 2 |
| 落ち葉 | substrate/resource | 2 |
| タマチョレイタケ科の菌類（種不明） | substrate/resource | 2 |
| 羽毛 | substrate/resource | 2 |
| アリの巣 | substrate/resource | 1 |
| 動物の毛や鳥の羽 | substrate/resource | 1 |
| ハトの巣 | substrate/resource | 1 |
| モグラの巣 | substrate/resource | 1 |
| シリアル食品 | substrate/resource | 1 |
| 朽ち木・枯れ木の樹皮 | substrate/resource | 1 |

## 6. 参照整合性

孤立 hostplants: 0 / 孤立 notes: 0 / 列数不整合: 0


