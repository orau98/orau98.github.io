// Shared mapping between Japanese common names and the actual insect image basenames.
// Values intentionally match keys in public/image_extensions.json so downstream lookup works.
export const globalJapaneseToScientificMapping = new Map([
  ['アオアツバ', 'アオアツバ'],
  ['ウスムラサキケンモン', 'Acronicta_subpurpurea'],
  ['ウスクモエダシャク', 'ウスクモエダシャク'],
  ['ウラグロシロノメイガ', 'ウラグロシロノメイガ'],
  ['オオマエベニトガリバ', 'Tethea_consimilis'],
  ['ショウブオオヨトウ', 'Helotropha_leucostigma'],
  ['シラオビキリガ', 'Cosmia_camptostigma'],
  ['シラホシキリガ', 'Cosmia_pyralina'],
  ['タカオキリガ', 'Pseudopanolis_takao'],
  ['ツマベニヒメハマキ', 'Phaecasiophora_roseana'],
  ['ナシキリガ', 'Cosmia_restituta'],
  ['ニッコウケンモン', 'Craniophora_praeclara'],
  ['ニッコウシャチホコ', 'Shachia_circumscripta'],
  ['ノコメセダカヨトウ', 'Orthogonia_sera'],
  ['ハスモンヨトウ', 'Spodoptera_litura'],
  ['マエジロシャチホコ', 'Notodonta_albicosta'],
  ['キンモンエグリバ', 'キンモンエグリバ'],
  ['クロオビシロフタオ', 'クロオビシロフタオ'],
  ['クロハナコヤガ', 'Aventiola_pusilla'],
  ['ケブトハナカミキリ 基亜種', 'ケブトハナカミキリ基亜種'],
  ['コブヤハズカミキリ 佐渡島亜種', 'コブヤハズカミキリ佐渡島亜種'],
  ['フタスジエグリアツバ', 'Gonepatica_opalina'],
  ['クロモクメヨトウ', 'Dypterygia_caliginosa'],
  ['コスジシロエダシャク', 'Cabera_purus'],
  ['シマフコヤガ', 'Corgatha_nitens'],
  ['シロテンツマキリアツバ', 'Amphitrogia_amphidecta'],
  ['スジモンヒトリ', 'Spilarctia_seriatopunctata'],
  ['プライヤエグリシャチホコ', 'Lophontosia_pryeri'],
  ['ベニスズメ', 'Deilephila_elpenor'],
  ['ヒメスズメ', 'Deilephila_askoldensis'],
  ['マダラキボシキリガ', 'Dimorphicosmia_variegata'],
  ['ナシイラガ', 'Narosoideus_flavidorsalis'],
  ['ヨモギオオホソハマキ', 'Phtheochroides_clandestina'],
  ['ノコメキシタバ', 'Catocala_bella'],
  ['ハマオモトヨトウ', 'Brithys_crini'],
  ['アオマダラタマムシ', 'Nipponobuprestis_amabilis'],
  ['ミヤマナカボソタマムシ', 'Coraebus_daisenensis'],
  ['オカモトトゲエダシャク', 'Apochima juglansiaria (Graeser, 1889)'],
  ['ルイスヒラタチビタマムシ', 'Habroloma_lewisii'],
  ['ヨスジノコメキリガ', 'ヨスジノコメキリガ'],
  // --- Frequently accessed top-page species ---
  ['アオスジアゲハ', 'Graphium_sarpedon'],
  ['アオバシャチホコ', 'Zaranga_permagna'],
  ['ルリモンジャノメ', 'Elymnias hypermnestra hainana'],
  ['クロマダラソテツシジミ', 'Chilades_pandava'],
  ['オオチャバネセセリ', 'Polytremis_pellucida'],
  ['ムラサキシジミ', 'Narathura japonica'],
  ['ウスクロスジツトガ', 'Chrysoteuchia diplogramma Zeller'],
  ['ゴマダラキリガ', 'Conistra castaneofasciata Motschulsky'],
  ['イシガケチョウ', 'Cyrestis thyodamas'],
  ['ヤエヤマコブヒゲアツバ', 'Zanclognatha yaeyamalis Owada'],
  ['ヤエヤマカラスアゲハ', 'Papilio bianor okinawensis'],
  ['クロスジツトガ', 'Flavocrambus striatellus Leech'],
  ['シロスジツトガ', 'Crambus argyrophorus Butler'],
  ['シンジュサン', 'Samia cynthia (Drury, [1773])'],
  ['アマギシャチホコ', 'Eriodonta amagisana Marumo'],
  ['アマヒトリ北海道亜種', 'Phragmatobia amurensis amurensis Seitz, 1910'],
  ['アカモクメヨトウ', 'Apamea aquila Donzel, 1837'],
  ['ギンボシスズメ', 'Parum colligata Walker'],
  ['イボタケンモン', 'Craniophora ligustri'],
  ['キボシミスジトガリバ本州亜種', 'Achlya longipennis longipennis Inoue'],
  ['クロスジコブガ', 'Meganola_fumosa'],
  ['ウスベリケンモン', 'Anacronicta nitida Butler'],
  ['カバイロキバガ', 'Dichomeris heriguronis Matsumura'],
  ['オオバトガリバ', 'Tethea ampliata ampliata Butler'],
  ['カクモンキシタバ', 'Chrysorithrum amatum Bremer & Grey'],
  ['アトヘリヒトホシアツバ', 'Hemipsectra fallax Butler'],
  ['カギバアオシャク', 'Tanaorhinus reciprocata confuciaria Walker'],
  ['アカハラゴマダラヒトリ', 'Spilosoma punctarium Stoll'],
  ['カクバネヒゲナガキバガ', 'Lecitholaxa thiodora Meyrick'],
  ['クビワウスグロホソバ', 'Macrobrochis staudingeri staudingeri Alphéraky'],
  ['ウスイロオオエダシャク', 'Amraica superans superans Butler'],
  ['キマダラアツバ', 'Lophomilia polybapta Butler'],
  ['ツマモンキリガ', 'Imosca_coreana'],
  ['ツマオビアツバ', 'Zanclognatha griselda Butler'],
  ['クスサン', 'Saturnia japonica (Moore, 1872)'],
  ['スカシエダシャク', 'Krananda semihyalina Moore, 1868'],
  ['マエホシヨトウ', 'Pyrrhidivalva_sordida'],
  ['マルモンキノコヨトウ', 'Bryomoia_melachlora'],
  ['アカスジキヨトウ', 'Mythimna_postica'],
  ['ウスイロキヨトウ', 'Mythimna_inanis'],
  ['ウスクロモクメヨトウ', 'Dipterygina_cupreotincta'],
  ['アオモンギンセダカモクメ', 'Cucullia_argentea'],
  ['ヤクシマキリガ', 'Mesorhynchaglaea pacifica Sugi, 1980'],
  ['アカキリバ', 'Gonitis_mesogona'],
  ['アオバシャチホコ', 'Zaranga_permagna'],
  ['アオスジアゲハ', 'Graphium_sarpedon']
]);

export const getMappedScientificFilename = (japaneseName) => {
  if (!japaneseName) return undefined;
  return globalJapaneseToScientificMapping.get(japaneseName.trim());
};

// 重要種の画像を必ず拾うための強制マッピング（昆虫ID → 画像ベース名）。
// インデックス未取得のタイミングでも即座にファイル名を返して表示を試みる。
export const INSECT_IMAGE_BASE_OVERRIDES = new Map([
  ['species-20176', 'Graphium_sarpedon'], // アオスジアゲハ
  ['species-4601', 'Zaranga_permagna'],   // アオバシャチホコ
]);

// image-index.json に未収録だが実在する画像（ベース名 → 拡張子）
export const SUPPLEMENTAL_INSECT_IMAGE_EXTS = {
  Acronicta_alni: '.jpg',
  Acropteris_iphiata: '.jpg',
  Actebia_praecurrens: '.jpg',
  Actias_aliena: '.jpg',
  Albocosta_triangularis: '.jpg',
  Ambulyx_ochracea: '.jpg',
  Aromia_bungii: '.jpg',
  Bhadorcosma_lonicerae: '.jpg',
  Botyodes_principalis: '.jpg',
  Cnephasia_stephensiana: '.jpg',
  Cyrtoclytus_caproides: '.jpg',
  Enarmonia_flammeata: '.jpg',
  Epiblema_strenuana: '.jpg',
  Epodonta_lineata: '.jpg',
  Eugnathia_pulcherrima: '.jpg',
  Eugoa_grisea: '.jpg',
  Euplexia_angusta: '.jpg',
  Gesonia_fallax: '.jpg',
  Hedya_inouei: '.jpg',
  Hypostrotia_cinerea: '.jpg',
  Lamprodila_vivata: '.jpg',
  Lethe_diana: '.jpg',
  Lithophane_plumbeolimbata: '.jpg',
  Lomaspilis_marginata: '.jpg',
  Menophra_senilis: '.jpg',
  Mythimna_flavostigma: '.jpg',
  Neoanathamna_nipponica: '.jpg',
  Pandemis_monticolana: '.jpg',
  Polygonia_c: '.jpg',
  Psacothea_hilaris: '.jpg',
  Pygopteryx_suava: '.jpg',
  Rusicada_leucolopha: '.jpg',
  Xerodes_rufescentarius: '.jpg',
  Xestia_fuscostigma: '.jpg',
  Xestia_semiherbida: '.jpg',
  Zizeeria_maha: '.jpg',
};

// 旧形式の索引には拡張子の表だけがある。明示された名前の配列は空でも優先する。
export function prepareInsectImageIndex(index) {
  const extensions = index?.exts || {};
  const listed = Array.isArray(index?.names) ? index.names : Object.keys(extensions);
  const names = new Set(listed.map(name => String(name).trim()).filter(Boolean));
  for (const name of Object.keys(SUPPLEMENTAL_INSECT_IMAGE_EXTS)) names.add(name);
  return { names, exts: { ...extensions, ...SUPPLEMENTAL_INSECT_IMAGE_EXTS } };
}
