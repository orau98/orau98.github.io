import { getCollectionPresentation, getCollectionRecordLabel } from './utils/plantCollectionPresentation.js';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { formatPlantScientificNameReact } from './utils/scientificNameFormatter.jsx';
import { PlantStructuredData } from './components/StructuredData';
import { ChevronDownIcon } from '@heroicons/react/20/solid';
import PlantImageGallery from './components/PlantImageGallery';
import logger from './utils/logger';
import useSeoMeta from './hooks/useSeoMeta';
import useShareLinkCopy from './hooks/useShareLinkCopy';
import DeferredFoodWebGraph from './components/DeferredFoodWebGraph';
import useReleasePrerenderedSnapshot from './hooks/useReleasePrerenderedSnapshot';
import { getPrerenderedSnapshotFor } from './utils/prerenderedSnapshot';
import ObservationMapSection from './components/ObservationMapSection';
import { plantMapSubject } from './utils/observationMapSubjects';
import {
  EN_SITE_NAME,
  buildLocalizedTaxonomyChip,
  buildJapaneseReferenceLabel,
  getPrimaryEnglishName,
} from './utils/englishNaming';
import { isEnglishLocale, localizePath } from './utils/locale';
import { absUrl } from './utils/origin';
import { isPrerenderedHeadFor } from './utils/prerenderedHead';
import { loadPlantImageFilenames as loadPlantImageFilenamesService } from './services/imageIndex';
import { getPlantImages } from './utils/plantGalleryImages.js';
import { buildInsectPath, decodeSlug } from './utils/insectSlug';
import { partitionInsectsByPhoto } from './utils/plantInsectPhotos.js';
import { classifyPlantInsects, collectPlantRelationMembers, countInsectsInBoth } from './utils/plantInsectRelations.js';
import useInsectImageIndex from './hooks/useInsectImageIndex';
import FloatingActionButton from './components/FloatingActionButton';
import DetailBackLink from './components/DetailBackLink';
import DetailNavigation from './components/DetailNavigation';
import DetailShareSection from './components/DetailShareSection';
import InsectNameChip from './components/InsectNameChip';
import PlantInsectSummary, { PlantInsectLink } from './components/PlantInsectSummary';
import PlantInsectList from './components/PlantInsectList';
import PlantNetworkSection from './components/PlantNetworkSection';
import PlantProfileSections, { PlantFeatures } from './components/PlantProfileSections';
import PlantTaxonMembers from './components/PlantTaxonMembers';
import { sortPlantNamesTaxonomically } from './utils/taxonomicOrder';
import ManualAdSlot from './components/ManualAdSlot';
import { makeDetailLinkState, readHistoryView, saveHistoryView } from './utils/navState';
import { getPlantTaxonKind } from './utils/plantClassification.js';
import { toAliasList } from './utils/plantListMerge.js';
import { normalizePlantKey as normalizePlantName } from './utils/plantNameUtils';
import { buildPlantPageSeoText } from './utils/plantPageSeoText.js';
import { isLikelyLatin, repairLatinBinomial, resolvePlantDetail, sanitizePlantParam } from './utils/plantRouteName.js';
import {
  getPlantObservationGuide,
  PLANT_OBSERVATION_HEADING,
  PLANT_OBSERVATION_NOTE,
} from './utils/plantObservationGuides';
import { buildAdditionalPlantProfileEntries, buildPlantProfileFacts, plantProfilePresentation } from './utils/plantProfileFacts.js';
import { normalizePlantProfileText } from './utils/plantProfileText';
import { fetchDataLiteJson, getCachedPlantProfile, loadPlantProfile } from './services/dataLiteAssets';
import { loadPlantClassification } from './services/plantClassificationLoader';
import SourceCitation from './components/ui/SourceCitation';
import { getLifeStageLabel } from './utils/hostPlantUsage.js';
import { getPlantPartLabel } from './utils/plantPartLabels.js';
import { isNamedSubstrateEvidence } from './utils/sourceNonfeedingEvidence.js';
import {
  INDEX_FOLLOW_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS,
  setRobotsMetaContent,
} from './utils/robotsMeta';
import { buildPlantPath } from './utils/siteTaxonomy';
import Breadcrumb from './components/Breadcrumb';
import TaxonomyNav from './components/TaxonomyNav';
import { getPlantWithdrawal } from './utils/withdrawnPlantRecords';

const HostPlantDetail = ({ moths, butterflies = [], beetles = [], longhornbeetles = [], barkbeetles = [], leafbeetles = [], aphids = [], hostPlants, plantDetails, theme, flowerVisitPlants = {}, deadLeafPlants = {}, locale = 'ja', insectPartitionsReady = true, firstPaint = null }) => {
  const isEnglish = isEnglishLocale(locale);
  const { plantName } = useParams();
  // useParamsの値はReact Routerが復号済み。ここでの再復号は %を含む値で
  // throwし得る（ChunkErrorBoundaryがチャンク障害と誤認してリロードループになる）
  // ため、失敗時は原文のまま扱うガード付きデコードにする
  const rawDecodedPlantName = decodeSlug(plantName);
  const decodedPlantName = sanitizePlantParam(rawDecodedPlantName);

  // 昆虫画像インデックスは共有フックから取得。
  // 以前はここで image_filenames.txt / image_extensions.json を直接fetchしており、
  // サービス層のキャッシュ・リトライ・軽量インデックスを経由しない二重取得だった。
  const insectImageIndex = useInsectImageIndex(firstPaint?.insectImageIndex);
  const { imageNames: imageFilenames, imageExtensions, resolved: photosResolved, isReady: photosReady } = insectImageIndex;

  const { detail: resolvedPlantDetail, canonical: resolvedCanonicalName } = resolvePlantDetail(plantDetails, decodedPlantName);
  const details = useMemo(
    () => resolvedPlantDetail || { family: '不明' },
    [resolvedPlantDetail],
  );
  const [taxonomy, setTaxonomy] = useState({
    familyJp: '', familyEn: '', orderJp: '', orderEn: '', genus: '', scientificName: '',
  });
  const [classificationMembers, setClassificationMembers] = useState([]); // 科/目/属ページ用の構成員（植物名）
  const [showAllMembers, setShowAllMembers] = useState(false);
  // 関連昆虫カードの段階表示（一括描画だと種数の多い植物でページが極端に長くなる）
  // 「他N種を表示」の展開状態は履歴state(usr)に保存し、詳細へ遷移して
  // 戻ってきた時(POP)に復元する。復元しないと24枚に畳まれた高さへ
  // ブラウザのスクロール復元がクランプされ、クリックしたカードが
  // 見えない位置に着地する
  const readExpansionFromHistory = (key) => Boolean(readHistoryView(key));
  const [showAllHostInsectCards, setShowAllHostInsectCards] = useState(
    () => readExpansionFromHistory('showAllHostInsectCards'),
  );
  const [showAllFlowerInsectCards, setShowAllFlowerInsectCards] = useState(
    () => readExpansionFromHistory('showAllFlowerInsectCards'),
  );
  const [canonicalName, setCanonicalName] = useState('');
  const [aliasNames, setAliasNames] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();
  const [plantSeoRoute, setPlantSeoRoute] = useState(null);
  const plantRoutePath = buildPlantPath(decodedPlantName, locale);
  const generatedSeoRoute = plantSeoRoute?.path === plantRoutePath ? plantSeoRoute.record : null;

  // SPA内から開いた場合も、静的ページと同じ正規URL・index設定を使う。
  // 別名や1昆虫だけのページで、再読み込み前後のSEO状態が食い違うのを防ぐ。
  useEffect(() => {
    if (!decodedPlantName || isPrerenderedHeadFor(absUrl(plantRoutePath))) return;
    let active = true;
    fetchDataLiteJson('plant-seo-routes.json').then((routes) => {
      if (active) setPlantSeoRoute({ path: plantRoutePath, record: routes?.[locale]?.[decodedPlantName] || null });
    }).catch(() => {});
    return () => { active = false; };
  }, [decodedPlantName, locale, plantRoutePath]);

  // Normalize old no-slash links before a reload can hit GitHub Pages'
  // problematic directory redirect. decodeSlug also repairs URLs that have
  // already become UTF-8-as-Latin-1 mojibake.
  useEffect(() => {
    if (!plantName || !decodedPlantName) return;
    const expectedPath = buildPlantPath(decodedPlantName, locale);
    if (expectedPath && location.pathname !== expectedPath) {
      navigate(expectedPath, { replace: true, state: location.state });
    }
  }, [decodedPlantName, locale, location.pathname, location.state, navigate, plantName]);

  // 展開トグル: stateの更新と同時に履歴エントリ(usr)へ複製し、POP復帰時に
  // readExpansionFromHistoryで初期値として復元できるようにする
  const toggleInsectCardsExpansion = (key) => {
    const next = !(key === 'showAllHostInsectCards' ? showAllHostInsectCards : showAllFlowerInsectCards);
    if (key === 'showAllHostInsectCards') setShowAllHostInsectCards(next);
    else setShowAllFlowerInsectCards(next);
    saveHistoryView(key, next);
  };
  const familyLabel = taxonomy.familyJp || details.family || details.familyName || '';
  const orderChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: details.order || taxonomy.orderJp,
    scientificName: details.orderLatin || taxonomy.orderEn,
  });
  const familyChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: familyLabel === '不明' ? '' : familyLabel,
    scientificName: taxonomy.familyEn || details.familyLatin,
  });

  const displayLatin = resolvedPlantDetail ? (resolvedCanonicalName || decodedPlantName) : repairLatinBinomial(decodedPlantName);

  useEffect(() => {
    if (!canonicalName && resolvedCanonicalName) {
      setCanonicalName(resolvedCanonicalName);
    }
  }, [canonicalName, resolvedCanonicalName]);

  useEffect(() => {
    setClassificationMembers([]);
    setShowAllMembers(false);
    setShowAllHostInsectCards(readExpansionFromHistory('showAllHostInsectCards'));
    setShowAllFlowerInsectCards(readExpansionFromHistory('showAllFlowerInsectCards'));
    // 前の植物の正準名・別名・分類が残ると、科/目/属ページや次の植物の
    // 関連昆虫一覧に前ページの種が混入する（別名表示も汚染される）ため
    // ルートが変わったら必ず初期化する
    setCanonicalName('');
    setAliasNames([]);
    setTaxonomy({ familyJp: '', familyEn: '', orderJp: '', orderEn: '', genus: '', scientificName: '' });
  }, [decodedPlantName]);

  const taxonKind = getPlantTaxonKind(decodedPlantName);
  const isFamily = taxonKind === 'family';
  const isOrder = taxonKind === 'order';
  const isGenus = taxonKind === 'genus';
  const isTaxonPage = Boolean(taxonKind);
  // 軽量版の植物詳細ではプロフィール本文は別ファイル（profile はバケット番号）なので、
  // 表示中の植物の分だけ読む。完全データ・旧キャッシュ（本文オブジェクト）ならそのまま使う
  const profileRef = (!isTaxonPage && details?.profile) ? details.profile : null;
  const profileOwnerName = details?.name || resolvedCanonicalName || '';
  const [loadedProfile, setLoadedProfile] = useState({ key: '', profile: null });
  const profileRequestKey = profileRef && typeof profileRef !== 'object'
    ? `${profileOwnerName}#${profileRef}`
    : '';
  useEffect(() => {
    if (!profileRequestKey) return undefined;
    let cancelled = false;
    loadPlantProfile(profileOwnerName, profileRef)
      .then((profile) => {
        if (!cancelled) setLoadedProfile({ key: profileRequestKey, profile });
      })
      .catch((error) => {
        logger.debug('Plant profile unavailable:', error);
        if (!cancelled) setLoadedProfile({ key: profileRequestKey, profile: null });
      });
    return () => { cancelled = true; };
    // profileRequestKey が名前とバケット番号の両方を表す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileRequestKey]);
  const plantProfile = profileRef && typeof profileRef === 'object'
    ? profileRef
    : (loadedProfile.key === profileRequestKey && profileRequestKey
      ? loadedProfile.profile
      : (profileRequestKey ? getCachedPlantProfile(profileOwnerName, profileRef) || null : null));
  const genusJapanese = normalizePlantProfileText(plantProfile?.genusJp || details.genusJp);
  const genusLatin = normalizePlantProfileText(details.genusScientificName || details.genus || taxonomy.genus || plantProfile?.genus);
  const genusChip = buildLocalizedTaxonomyChip({
    locale,
    japaneseName: genusJapanese,
    scientificName: genusLatin,
  });
  const plantTaxonomyLinks = [
    !isOrder && { ...orderChip, filter: 'porder' },
    !isOrder && !isFamily && { ...familyChip, filter: 'pfamily' },
    !isOrder && !isFamily && !isGenus && {
      ...genusChip,
      filter: 'q',
      queryValue: genusLatin || genusChip.queryValue,
      referenceLabel: isEnglish ? genusChip.referenceLabel : (genusJapanese && genusJapanese !== genusLatin ? genusLatin : ''),
    },
  ]
    .filter((item) => item?.label && item.queryValue)
    .map((item) => ({
      key: item.filter,
      label: item.label,
      referenceLabel: item.referenceLabel,
      referenceClassName: !isEnglish && item.filter === 'q' ? 'italic' : '',
      to: localizePath(`/?tab=plants&${item.filter}=${encodeURIComponent(item.queryValue)}`, locale),
      linkLabel: isEnglish ? `Search plants in ${item.label}` : `${item.label} の植物を検索`,
    }));

  const plantProfileFacts = useMemo(
    () => buildPlantProfileFacts(plantProfile, isEnglish),
    [plantProfile, isEnglish],
  );
  const additionalPlantProfileEntries = useMemo(
    () => (taxonKind ? [] : buildAdditionalPlantProfileEntries(details?.additionalProfiles, isEnglish)),
    [details, isEnglish, taxonKind],
  );

  // SEO（タイトル/ディスクリプション/OG/カノニカル/パンくず）
  const hasPlantProfileContent = Boolean(
    plantProfile || profileRef || additionalPlantProfileEntries.length > 0,
  );
  // displayLatinは和名URLでは和名のままなので、そのケースでは分類データの学名を採用する。
  // これがないと英語ページのh1が和名になり、直下の「Japanese name: 〜」と同文重複していた
  const primaryPlantName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: /^[A-Za-z]/.test(displayLatin)
          ? displayLatin
          : String(details?.scientificName || taxonomy.scientificName || '').trim(),
        japaneseName: decodedPlantName,
        fallback: decodedPlantName,
      })
    : decodedPlantName;
  const japaneseReference = isEnglish ? buildJapaneseReferenceLabel(decodedPlantName) : '';
  const allInsects = useMemo(
    () => [...moths, ...butterflies, ...beetles, ...longhornbeetles, ...barkbeetles, ...leafbeetles, ...aphids],
    [moths, butterflies, beetles, longhornbeetles, barkbeetles, leafbeetles, aphids],
  );
  const observationGuide = useMemo(
    () => isEnglish ? null : getPlantObservationGuide(decodedPlantName, allInsects),
    [allInsects, decodedPlantName, isEnglish],
  );
  const { title: pageTitle, description: pageDesc } = buildPlantPageSeoText({
    isEnglish,
    isTaxonPage,
    name: decodedPlantName,
    primaryName: primaryPlantName,
    japaneseReference,
    familyLabel,
    memberCount: classificationMembers.length,
    hasProfile: hasPlantProfileContent,
    hasFloraRecords: Boolean(details.floraOccurrences?.length),
    hasCollectionRecords: Boolean(resolvedPlantDetail?.collectionInsects?.length),
  });
  const canonicalPlantName = resolvedCanonicalName || decodedPlantName;
  // SEO 上の正規名。ビルド時の静的ページがこの名前で作られているときは、その名前を正規とする
  // （アプリだけ別名扱いにして別の植物を canonical にすると、Google が見る内容と食い違う）
  const seoPlantName = generatedSeoRoute?.canonicalName || (
    isPrerenderedHeadFor(absUrl(buildPlantPath(decodedPlantName, locale)))
      ? decodedPlantName
      : canonicalPlantName
  );
  const quizFocusHref = canonicalPlantName
    ? `${localizePath('/quiz', locale)}?mode=plant-to-insect&style=photo&focusPlant=${encodeURIComponent(canonicalPlantName)}`
    : '';
  const japanesePlantPath = buildPlantPath(seoPlantName, 'ja');
  const canonicalHref = absUrl(buildPlantPath(seoPlantName, locale));
  const alternateJaHref = absUrl(japanesePlantPath);
  const alternateEnHref = absUrl(buildPlantPath(seoPlantName, 'en'));
  const shareUrl =
    canonicalHref ||
    (typeof window !== 'undefined' && window.location?.href) ||
    '';
  const shareText = isEnglish
    ? `${primaryPlantName} | ${EN_SITE_NAME}`
    : `${decodedPlantName}｜昆虫植物図鑑`;
  const { copyFeedback, copyShareLink } = useShareLinkCopy(shareUrl);

  const { setOgTwitterImage } = useSeoMeta({
    title: observationGuide?.title || pageTitle,
    description: observationGuide?.description || pageDesc,
    ogType: 'article',
    url: canonicalHref,
    locale: isEnglish ? 'en_US' : 'ja_JP',
    htmlLang: locale,
    siteName: isEnglish ? EN_SITE_NAME : '昆虫植物図鑑',
    alternates: [
      { hreflang: 'ja', href: alternateJaHref },
      { hreflang: 'en', href: alternateEnHref },
      // 静的ページと同じく x-default は日本語版
      { hreflang: 'x-default', href: alternateJaHref },
    ],
    breadcrumbItems: [
      { name: isEnglish ? EN_SITE_NAME : '昆虫植物図鑑', url: absUrl(localizePath('/', locale)) },
      { name: isEnglish ? 'Plants' : '植物', url: absUrl(localizePath('/?tab=plants', locale)) },
      { name: primaryPlantName, url: canonicalHref },
    ],
    resetCanonicalTo: absUrl(localizePath('/', locale)),
  });

  // 画像決定後にOG/Twitterの画像を更新（DOMから拾う既存挙動を維持）
  useEffect(() => {
    try {
      const mainImg = document.querySelector('section[aria-labelledby="plant-photos"] img');
      const imgUrl = mainImg?.getAttribute('src');
      if (imgUrl) {
        setOgTwitterImage(
          imgUrl,
          isEnglish ? `${primaryPlantName} photograph` : `${decodedPlantName}の写真`,
        );
      }
    } catch {}
  }, [decodedPlantName, isEnglish, primaryPlantName, setOgTwitterImage]);

  // ItemList JSON-LD（科・目ページ）
  useEffect(() => {
    try {
      const id = 'itemlist-classification';
      let s = document.querySelector('#' + id);
      if (s) s.remove();
      // 静的HTMLにあるページでは静的な構造化データを使い、二重にしない
      if (isTaxonPage && !isPrerenderedHeadFor(canonicalHref)) {
        const items = (classificationMembers || []).slice(0, 10).map((name, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: absUrl(buildPlantPath(name, locale))
        }));
        s = document.createElement('script');
        s.id = id;
        s.type = 'application/ld+json';
        s.textContent = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${decodedPlantName} 植物一覧`,
          itemListElement: items
        });
        document.head.appendChild(s);
      }
    } catch {}
    return () => {
      const s = document.querySelector('#itemlist-classification');
      if (s) s.remove();
    };
  }, [isTaxonPage, classificationMembers, decodedPlantName, locale, canonicalHref]);

  const detailAliasNames = useMemo(() => {
    return toAliasList(resolvedPlantDetail?.aliases || resolvedPlantDetail?.aliasNames)
      .map((name) => String(name || '').trim())
      .filter(Boolean);
  }, [resolvedPlantDetail]);
  const relatedAliasNames = useMemo(
    () => Array.from(new Set([...aliasNames, ...detailAliasNames].filter(Boolean))),
    [aliasNames, detailAliasNames],
  );
  const displayAliasNames = (resolvedPlantDetail ? detailAliasNames : aliasNames)
    .filter(name => name !== decodedPlantName && name !== canonicalPlantName && name !== canonicalName);
  const targetNames = useMemo(
    () => Array.from(new Set([decodedPlantName, canonicalName, ...relatedAliasNames].filter(Boolean))),
    [decodedPlantName, canonicalName, relatedAliasNames],
  );
  const normalizedTargets = useMemo(
    () => new Set(targetNames.map(normalizePlantName).filter(Boolean)),
    [targetNames],
  );
  const relationMembers = useMemo(
    () => collectPlantRelationMembers({
      allInsects,
      hostPlants,
      flowerVisitPlants,
      deadLeafPlants,
      collectionInsects: resolvedPlantDetail?.collectionInsects,
      substrateInsects: resolvedPlantDetail?.substrateInsects,
      normalizedTargets,
    }),
    [allInsects, hostPlants, flowerVisitPlants, deadLeafPlants, normalizedTargets, resolvedPlantDetail],
  );
  // 昆虫のデータが届くまでの間、関係図に描く昆虫（食草・訪花）がいるかを、植物ごとの索引だけで判定する
  const hasPendingNetwork = useMemo(() => !insectPartitionsReady && [hostPlants, flowerVisitPlants].some((map) =>
    Object.entries(map || {}).some(([name, insects]) =>
      Array.isArray(insects) && insects.length > 0 && normalizedTargets.has(normalizePlantName(name)))),
  [insectPartitionsReady, hostPlants, flowerVisitPlants, normalizedTargets]);

  const classifiedInsects = classifyPlantInsects(allInsects, { targetNames, normalizedTargets, relationMembers, locale });

  const hostPlantInsects = classifiedInsects.filter(i => i.hasHost);
  const flowerVisitInsects = classifiedInsects.filter(i => i.hasFlowerVisit);
  const deadLeafInsects = classifiedInsects.filter(i => i.hasDeadLeaves);
  const collectionInsects = classifiedInsects.filter(i => i.hasCollection);
  const substrateInsects = classifiedInsects.filter(i => i.hasNamedSubstrate);
  const collectionText = getCollectionPresentation(locale, [
    ...collectionInsects.flatMap(insect => insect.collectionObservationTypes),
    ...(resolvedPlantDetail?.collectionObservationTypes || []),
  ]);
  const networkInsects = classifiedInsects.filter(i => i.hasHost || i.hasFlowerVisit);

  const hostInsectGroups = partitionInsectsByPhoto(hostPlantInsects, insectImageIndex);
  const flowerInsectGroups = partitionInsectsByPhoto(flowerVisitInsects, insectImageIndex);

  const bothInsectCount = countInsectsInBoth(hostPlantInsects, flowerVisitInsects);
  const totalInsectCount = new Set(classifiedInsects.map((insect) =>
    insect.id || insect.name || insect.japaneseName)).size;

  const [plantImageNames, setPlantImageNames] = useState(firstPaint?.plantImageFilenames || []);
  const [plantImageIndexReady, setPlantImageIndexReady] = useState(Boolean(firstPaint));
  // 索引にはあるのに1枚も読み込めなかった植物。写真のない植物と同じ表示にする
  const [unavailablePhotoPlant, setUnavailablePhotoPlant] = useState('');
  const handlePhotosUnavailable = useCallback(() => setUnavailablePhotoPlant(decodedPlantName), [decodedPlantName]);
  // 再読み込み時は写真と、最初に表示していた解説が揃うまで静的本文を保つ。
  // プロフィールを取得できなかった時も、リクエストが終了すれば通常画面へ進む。
  const profilePending = profileRequestKey && !plantProfile && loadedProfile.key !== profileRequestKey;
  // 関連昆虫は解説より上にあるため、写真の有無が決まる前に切り替えると解説の位置がずれる。
  const waitForOpeningContent = getPrerenderedSnapshotFor(location.pathname) &&
    (!plantImageIndexReady || profilePending || !photosResolved);
  useReleasePrerenderedSnapshot(!waitForOpeningContent);

  useEffect(() => {
    let cancelled = false;
    setPlantImageIndexReady(false);
    setUnavailablePhotoPlant('');
    loadPlantImageFilenamesService()
      .then((names) => {
        if (cancelled) return;
        setPlantImageNames(Array.isArray(names) ? names : []);
        setPlantImageIndexReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setPlantImageNames([]);
        setPlantImageIndexReady(true);
      });
    return () => { cancelled = true; };
  }, [decodedPlantName]);

  const plantScientificName =
    resolvedPlantDetail?.scientificName ||
    details?.scientificName ||
    taxonomy.scientificName ||
    '';

  const plantImages = useMemo(() => {
    if (!plantImageIndexReady) return [];
    return getPlantImages(canonicalPlantName, relatedAliasNames, plantImageNames, plantScientificName);
  }, [canonicalPlantName, relatedAliasNames, plantImageNames, plantImageIndexReady, plantScientificName]);

  // 写真があるときだけ写真欄を出して2カラム化する。写真が無い場合は情報カラムを全幅にして
  // 「空の写真枠が左に居座って情報が右に押し込まれる」不格好さを避ける。
  const hasPlantPhotos = plantImages.length > 0 && unavailablePhotoPlant !== decodedPlantName;

  // Thin-content guard: if this is a plant page with no related insects, mark as noindex
  useEffect(() => {
    try {
      // 昆虫パーティション未着のうちは「関連0種」が確定ではないため、
      // noindexへの切替判定を保留する（着弾後に正しく再評価される）
      // 静的HTMLにあるページはビルド時の判定をそのまま使う（写真や植物プロフィールだけで
      // index にしている植物もあり、ここで「関連0種」として noindex にすると食い違う）
      if (isPrerenderedHeadFor(canonicalHref)) return;
      if (generatedSeoRoute) {
        setRobotsMetaContent(generatedSeoRoute.indexable ? INDEX_FOLLOW_ROBOTS : NOINDEX_FOLLOW_ROBOTS);
        return;
      }
      if (!insectPartitionsReady) return;
      const shouldIndex =
        isTaxonPage ||
        (Array.isArray(hostPlantInsects) && hostPlantInsects.length > 0) ||
        (Array.isArray(flowerVisitInsects) && flowerVisitInsects.length > 0) || deadLeafInsects.length > 0
        || collectionInsects.length > 0 || substrateInsects.length > 0;
      setRobotsMetaContent(shouldIndex ? INDEX_FOLLOW_ROBOTS : NOINDEX_FOLLOW_ROBOTS);
    } catch {}
  }, [insectPartitionsReady, isTaxonPage, hostPlantInsects, flowerVisitInsects, deadLeafInsects, collectionInsects.length, substrateInsects.length, canonicalHref, generatedSeoRoute]);

  // Load classification: prefer lite JSON, fallback to CSV
  useEffect(() => {
    loadPlantClassification({
      name: decodedPlantName,
      rawName: rawDecodedPlantName,
      plantDetails,
      taxonKind,
      locale,
      apply: (found) => {
        setTaxonomy(found.taxonomy);
        if (found.canonicalName !== undefined) setCanonicalName(found.canonicalName);
        if (found.aliasNames) setAliasNames(found.aliasNames);
        if (found.members) setClassificationMembers(found.members);
        if (found.redirectTo) {
          navigate(buildPlantPath(found.redirectTo, locale), { replace: true, state: location.state });
        }
      },
    });
  }, [decodedPlantName, navigate, taxonKind, locale, location.state, plantDetails, rawDecodedPlantName]);

  // Fallback: if taxonomy couldn't resolve genus/scientificName (e.g., サクラ類),
  // try to use normalized plantDetails (e.g., サクラ -> Cerasus)
  useEffect(() => {
    try {
      const missingGenus = !taxonomy.genus || taxonomy.genus.trim() === '';
      const missingSci = !taxonomy.scientificName || taxonomy.scientificName.trim() === '';
      if (!missingGenus && !missingSci) return;

      const altKey = decodedPlantName.replace(/類$/, '');
      const d = plantDetails[decodedPlantName] || plantDetails[altKey];
      if (!d) return;

      const derivedGenus = d.genus || (d.scientificName ? String(d.scientificName).split(' ')[0] : '');
      const derivedSci = d.scientificName || '';
      const derivedFamily = d.family || '';

      if ((derivedGenus && missingGenus) || (derivedSci && missingSci) || derivedFamily) {
        setTaxonomy(prev => ({
          familyJp: prev.familyJp || derivedFamily || '',
          familyEn: prev.familyEn || '',
          orderJp: prev.orderJp || '',
          orderEn: prev.orderEn || '',
          genus: prev.genus || derivedGenus || '',
          scientificName: prev.scientificName || derivedSci || ''
        }));
      }
    } catch {}
  }, [decodedPlantName, plantDetails, taxonomy.genus, taxonomy.scientificName]);

  const navigationItems = useMemo(
    () => firstPaint ? [] : sortPlantNamesTaxonomically([...new Set([
      ...Object.keys(hostPlants),
      ...Object.entries(plantDetails || {}).filter(([, detail]) => detail.collectionInsects?.length).map(([name]) => name),
    ])], plantDetails).map(name => ({
      name,
      scientificName: plantDetails?.[name]?.scientificName || '',
    })),
    [firstPaint, hostPlants, plantDetails],
  );

  if (waitForOpeningContent) return null;

  const hasRelatedInsects = classifiedInsects.length > 0;
  const relations = [
    { role: 'host', id: 'host-insects', label: isEnglish ? 'Host' : '食草・寄主', count: hostPlantInsects.length, groups: hostInsectGroups },
    { role: 'flower', id: 'flower-insects', label: isEnglish ? 'Flower visitors' : '訪花', count: flowerVisitInsects.length, groups: flowerInsectGroups },
    { role: 'collection', id: 'collection-insects', label: collectionText.summaryLabel || (isEnglish ? 'Collected' : '採集'), count: collectionInsects.length },
    { role: 'namedSubstrate', id: 'substrate-insects', label: isEnglish ? 'Substrate records' : '基質記録', count: substrateInsects.length },
    { role: 'deadLeaf', id: 'dead-leaf-insects', label: isEnglish ? 'Dead leaves' : '枯れ葉の利用', count: deadLeafInsects.length },
  ].filter(item => item.count > 0);
  const showSummary = hasPlantPhotos && !isTaxonPage && insectPartitionsReady && relations.length > 0;
  const showAliases = !isEnglish && displayAliasNames.length > 0;
  const showJapaneseName = isEnglish && japaneseReference && primaryPlantName !== decodedPlantName;
  const showScientificName = !isEnglish && plantScientificName;
  // 写真がなければ一覧をすぐ読めるようにし、昆虫の記録もなければ特徴を先に出す。
  const isProfileFirst = !hasRelatedInsects && insectPartitionsReady;
  const hasProfileSections = (!hasPlantPhotos && plantProfileFacts.length > 0) || details.floraOccurrences?.length > 0
    || additionalPlantProfileEntries.length > 0;
  const profileSections = (
    <PlantProfileSections
      facts={hasPlantPhotos ? [] : plantProfileFacts}
      profile={plantProfile}
      floraOccurrences={details.floraOccurrences}
      additionalEntries={additionalPlantProfileEntries}
      locale={locale}
    />
  );

  return (
    <div data-route-page className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="max-w-7xl mx-auto px-4 pt-4 pb-8 sm:pt-8">
      {/* パンくずリスト（昆虫詳細と同じく最上部に配置） */}
      <div className="hidden md:block mb-4">
        <Breadcrumb
          locale={locale}
          items={[
            { label: isEnglish ? 'Home' : 'ホーム', path: localizePath('/', locale) },
            { label: isEnglish ? 'Plants' : '植物', path: localizePath('/?tab=plants', locale) },
            {
              label: isEnglish && !isFamily && !isOrder && /[A-Za-z]/.test(primaryPlantName)
                ? <span className="whitespace-nowrap break-keep">{formatPlantScientificNameReact(primaryPlantName)}</span>
                : primaryPlantName,
            },
          ]}
        />
      </div>
      <div className="relative mb-4 flex flex-wrap items-center gap-x-3 sm:mb-6 sm:pr-32 lg:mb-8 max-sm:[&>nav]:basis-full">
        <DetailBackLink
          fallback={localizePath('/?tab=plants', locale)}
          isEnglish={isEnglish}
          className="ui-btn ui-btn-secondary max-sm:min-h-11 whitespace-nowrap px-3 py-2 text-xs shadow-sm transition-transform hover:shadow-md active:scale-95 sm:text-sm"
        >
          <svg aria-hidden="true" className="mr-1.5 h-4 w-4 sm:mr-2 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </DetailBackLink>
        {!firstPaint && <FloatingActionButton besideBackLink plantProfileHeading={plantProfilePresentation(plantProfileFacts, isEnglish).heading} />}
        <TaxonomyNav items={plantTaxonomyLinks} label={isEnglish ? 'Plant taxonomy' : '植物の分類'} />
      </div>
      {/* 構造化データ（静的HTMLにあるページでは静的なものを使い、二重にしない） */}
      {!firstPaint && !isPrerenderedHeadFor(canonicalHref) && (
        <PlantStructuredData
          plant={{
            name: decodedPlantName,
            canonicalName: canonicalPlantName,
            scientificName: isLikelyLatin(displayLatin) ? displayLatin : undefined,
            family: familyLabel,
          }}
          relatedInsects={hostPlantInsects}
        />
      )}
      
      {/* スマホでは名前、写真、関係、特徴の順。PCでは昆虫詳細と同じ3対2の配置。 */}
      <div className={`mb-10 md:mb-12 ${hasPlantPhotos ? 'flex flex-col gap-4 lg:grid lg:grid-cols-5 lg:items-start lg:gap-6' : 'space-y-4'}`}>
        {hasPlantPhotos && (
          <section
            id="plant-photos"
            aria-label={isEnglish ? 'Plant photographs' : '植物の写真'}
            className="min-w-0 scroll-mt-24 lg:sticky lg:top-24 lg:col-span-3"
          >
            <PlantImageGallery images={plantImages} plantName={decodedPlantName} locale={locale} onUnavailable={handlePhotosUnavailable} />
          </section>
        )}

        <div key={decodedPlantName} className={hasPlantPhotos ? 'contents lg:block lg:col-span-2 lg:min-w-0 lg:space-y-4' : 'space-y-4'}>
          <div id="basic-info" className="order-first min-w-0 rounded-card border border-line bg-surface shadow-e1 overflow-hidden p-4 sm:p-6 scroll-mt-24">
            <div className="relative">
              <h1 className={`text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100 text-left [overflow-wrap:anywhere]${showAliases ? ' pr-24' : ''}`}>
                {isEnglish
                  ? formatPlantScientificNameReact(primaryPlantName, { allowWrap: true })
                  : /^[\u3040-\u30ff\u3400-\u9fff]/.test(decodedPlantName)
                    ? decodedPlantName
                    : formatPlantScientificNameReact(displayLatin, { allowWrap: true })}
              </h1>
              {showAliases && (
                <details className="group">
                  <summary className="absolute -top-1 right-0 flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-ink-muted hover:underline [&::-webkit-details-marker]:hidden">
                    別名 {displayAliasNames.length}件
                    <ChevronDownIcon className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-2 text-sm text-ink-muted [overflow-wrap:anywhere]">{displayAliasNames.join('、')}</p>
                </details>
              )}
            </div>
            {(showJapaneseName || showScientificName || showSummary) && (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-slate-600 dark:text-slate-300 sm:mt-3">
                {showJapaneseName && <div className="text-sm">{japaneseReference}</div>}
                {showScientificName && (
                  <div className="text-left text-lg sm:text-xl sm:leading-[1.7] [overflow-wrap:anywhere]">
                    {formatPlantScientificNameReact(plantScientificName, { allowWrap: true })}
                  </div>
                )}
                {showSummary && (
                  <div className="-my-1.5 lg:hidden">
                    <PlantInsectLink>{isEnglish ? `Insects (${totalInsectCount})` : `昆虫 ${totalInsectCount}種`}</PlantInsectLink>
                  </div>
                )}
              </div>
            )}
          </div>
          {details.nameNote && (
            <aside className="min-w-0 rounded-card border border-line bg-surface px-4 pt-3 text-sm leading-6 text-ink shadow-e1"
              aria-label={isEnglish ? 'Name in the source' : '記録上の名前'}>
              <p lang="ja" className="text-pretty [overflow-wrap:anywhere]">{details.nameNote.text}</p>
              {details.nameNote.compare.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4">
                  <span className="text-xs font-medium text-ink-muted">{isEnglish ? 'Compare' : '見比べる'}</span>
                  {details.nameNote.compare.map(name => (
                    <Link key={name} to={buildPlantPath(name, locale)} state={makeDetailLinkState(location)}
                      className="inline-flex min-h-11 items-center py-1 font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">
                      {name}
                    </Link>
                  ))}
                </div>
              )}
              <SourceCitation collapsible isEnglish={isEnglish} className="mt-1 border-t border-line py-1"
                items={details.nameNote.sources.map(({ source, url }) => ({ displayLabel: source, link: url }))} />
            </aside>
          )}
          {showSummary && (
            <PlantInsectSummary relations={relations} total={totalInsectCount}
              targetNames={targetNames} normalizedTargets={normalizedTargets} locale={locale} />
          )}
          {hasPlantPhotos && plantProfileFacts.length > 0 && (
            <PlantFeatures facts={plantProfileFacts} profile={plantProfile} isEnglish={isEnglish} compact />
          )}
          {isProfileFirst && profileSections}
        </div>
      </div>

      {/* 科／目ページ用：この分類に属する植物一覧 */}
      {classificationMembers && classificationMembers.length > 0 && (
        <PlantTaxonMembers
          members={classificationMembers}
          taxonKind={taxonKind}
          primaryName={primaryPlantName}
          plantDetails={plantDetails}
          fallbackFamily={taxonomy.familyJp}
          showAll={showAllMembers}
          onToggleShowAll={() => setShowAllMembers(s => !s)}
          locale={locale}
        />
      )}

      {/* この植物を利用する昆虫一覧（カード表示）。静的HTMLにも同じ一覧を出し、画面のJSが動いたときに下の解説がずれないようにする */}
      {(!firstPaint || (hasRelatedInsects && !isTaxonPage)) && (
      <div id="related-insects" className="mb-10 scroll-mt-24">
        {!hasRelatedInsects && (
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-8 flex items-center">
            <svg className="w-8 h-8 mr-3 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            {isEnglish ? 'Related insects' : '関連昆虫'}
          </h2>
        )}
        {observationGuide && (
          // 静的ページの本文（noscript）にある同名の section と区別できるよう div にする
          <div data-plant-observation-guide className="mb-8 rounded-card border border-line bg-surface p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              {PLANT_OBSERVATION_HEADING}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {PLANT_OBSERVATION_NOTE}
            </p>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {observationGuide.sections.map(({ label, text, insects }) => (
                <li key={label} className="border-l-2 border-emerald-300 pl-3 dark:border-emerald-700">
                  <h3 className="font-semibold text-slate-800 dark:text-slate-100">{label}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
                  <ul className="mt-1">
                    {insects.map((insect) => (
                      <li key={insect.id}>
                        <Link
                          to={buildInsectPath(insect, locale)}
                          state={makeDetailLinkState(location)}
                          className="inline-flex min-h-8 items-center text-sm font-medium text-blue-700 underline underline-offset-4 dark:text-blue-300"
                        >
                          {insect.name || insect.japaneseName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}
        {classifiedInsects.length === 0 ? (
          !insectPartitionsReady ? (
            // 昆虫データ未着: 「見つかりませんでした」と断定せず読み込み中を示す
            <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" aria-hidden="true"></div>
              {isEnglish ? 'Loading related insects…' : '関連する昆虫を読み込んでいます…'}
            </div>
          ) : (
          <div className="text-slate-500 dark:text-slate-400">
            {isEnglish ? 'No related insects were found.' : '関連する昆虫が見つかりませんでした。'}
          </div>
          )
        ) : (
          <div className="space-y-10">
            {hostPlantInsects.length > 0 && (
              <PlantInsectList
                key={`host-${locale}-${decodedPlantName}`}
                title={isEnglish ? 'Insects using this plant as a host' : '食草・寄主'}
                titleClassName="text-emerald-800 dark:text-emerald-200"
                groups={hostInsectGroups}
                total={hostPlantInsects.length}
                expanded={showAllHostInsectCards}
                onToggleExpanded={() => toggleInsectCardsExpansion('showAllHostInsectCards')}
                imageFilenames={imageFilenames}
                imageExtensions={imageExtensions}
                isPending={!insectPartitionsReady}
                photosPending={!photosResolved}
                photosUnavailable={photosResolved && !photosReady}
                locale={locale}
                cardKeyPrefix="host"
                isStatic={Boolean(firstPaint)}
              />
            )}
            {flowerVisitInsects.length > 0 && (
              <PlantInsectList
                key={`flower-${locale}-${decodedPlantName}`}
                title={isEnglish ? 'Insects recorded as flower visitors' : '訪花'}
                titleClassName="text-rose-700 dark:text-rose-300"
                groups={flowerInsectGroups}
                total={flowerVisitInsects.length}
                expanded={showAllFlowerInsectCards}
                onToggleExpanded={() => toggleInsectCardsExpansion('showAllFlowerInsectCards')}
                imageFilenames={imageFilenames}
                imageExtensions={imageExtensions}
                isPending={!insectPartitionsReady}
                photosPending={!photosResolved}
                photosUnavailable={photosResolved && !photosReady}
                locale={locale}
                cardKeyPrefix="flower"
                isStatic={Boolean(firstPaint)}
              />
            )}
            {collectionInsects.length > 0 && (
              <section id="collection-insects" aria-labelledby="collection-insects-heading" className="scroll-mt-24">
                <h2 id="collection-insects-heading" className="mb-2 text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {collectionText.plantHeading}
                </h2>
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">{collectionText.qualifier}</p>
                <ul className="flex flex-wrap gap-2">
                  {collectionInsects.map((insect) => (
                    <li key={insect.id || insect.name} className="space-y-1">
                      <InsectNameChip insect={insect} locale={locale} />
                      {insect.collectionObservationTypes.some(type => type !== '採集植物') && (
                        <p className="text-xs text-ink-muted">{insect.collectionObservationTypes.map(type => getCollectionRecordLabel(type, locale)).filter(Boolean).join(isEnglish ? ' / ' : '・')}</p>
                      )}
                      {insect.collectionReferences.length > 0 && (
                        <SourceCitation sources={insect.collectionReferences} isEnglish={isEnglish} />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {substrateInsects.length > 0 && (
              <section id="substrate-insects" aria-labelledby="substrate-insects-heading" className="scroll-mt-24">
                <h2 id="substrate-insects-heading" className="mb-2 text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {isEnglish ? 'Insects recorded on this substrate' : 'この植物を基質とする記録がある昆虫'}{' '}
                  <span className="text-base font-medium" data-plant-count="substrate">({substrateInsects.length}{isEnglish ? ' species' : '種'})</span>
                </h2>
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
                  {isEnglish ? 'Feeding has not been confirmed; these records do not establish host use.' : '摂食は未確認であり、食草・寄主としての利用を示す記録ではありません。'}
                </p>
                <ul className="space-y-3">
                  {substrateInsects.map(insect => (
                    <li key={insect.id || insect.name} className="space-y-1">
                      <InsectNameChip insect={insect} locale={locale} />
                      {(insect.substrateRecords || []).filter(isNamedSubstrateEvidence).map(record => {
                        const stage = getLifeStageLabel(record.lifeStage, isEnglish);
                        const part = isEnglish && record.plantPart === '樹皮下' ? 'Under bark' : getPlantPartLabel(record.plantPart, isEnglish);
                        return (
                          <div key={record.recordId} className="space-y-1 text-sm text-ink-muted">
                            {[stage, part].filter(Boolean).length > 0 && <p>{[stage, part].filter(Boolean).join(isEnglish ? ' / ' : '・')}</p>}
                            {record.notes && <p className="whitespace-pre-wrap break-words">{record.notes}</p>}
                            <SourceCitation sources={record.reference} isEnglish={isEnglish} collapsible />
                          </div>
                        );
                      })}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {deadLeafInsects.length > 0 && (
              <section id="dead-leaf-insects" className="scroll-mt-24">
                <h2 className="mb-2 text-lg font-semibold text-amber-800 dark:text-amber-200">
                  {isEnglish ? 'Insects using dead leaves of this plant' : '枯れ葉の利用'}{' '}
                  <span className="text-base font-medium">({deadLeafInsects.length}{isEnglish ? '' : '種'})</span>
                </h2>
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
                  {isEnglish ? 'Open the species account for the observation, rearing details and source.'
                    : '種名を開くと、枯れ葉の利用や飼育の記録と出典を確認できます。'}
                </p>
                <ul className="flex flex-wrap gap-2">
                  {deadLeafInsects.map((insect) => (
                    <li key={insect.id || insect.name}>
                      <InsectNameChip insect={insect} locale={locale} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
      )}

      {!isProfileFirst && hasProfileSections && (
        <div className="mb-10 space-y-4">{profileSections}</div>
      )}

      {!firstPaint && <>
      <ObservationMapSection
        key={decodedPlantName}
        subject={plantMapSubject(decodedPlantName, plantDetails, canonicalName === decodedPlantName ? taxonomy.scientificName : '')}
        related={() => hostPlantInsects.map(insect => ({
          key: insect.id, kind: 'insect', label: insect.name || insect.japaneseName, scientificName: insect.scientificName,
        }))}
        isEnglish={isEnglish}
        collapsible
      />

      {/* 食草・訪花ネットワーク（植物中心）。つなぐ昆虫が1種もない植物では欄ごと出さない */}
      {(networkInsects.length > 0 || hasPendingNetwork) && (
        <PlantNetworkSection
          key={`network-${decodedPlantName}`}
          isEnglish={isEnglish}
          graph={(
            <DeferredFoodWebGraph
              currentPlantName={decodedPlantName}
              plantInsects={networkInsects}
              allInsects={allInsects}
              plantDetails={plantDetails}
              hostPlantsMap={hostPlants}
              flowerVisitPlants={flowerVisitPlants}
              theme={theme}
              locale={locale}
            />
          )}
        >
          <span data-plant-count="related" className="inline-flex items-center px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
            {/* 昆虫データ未着の間は0種と断定せず読み込み中表示にする */}
            {!insectPartitionsReady && totalInsectCount === 0
              ? (isEnglish ? 'Loading…' : '読み込み中…')
              : (isEnglish ? `${totalInsectCount} species` : `関連 ${totalInsectCount}種`)}
          </span>
          {/* 0種のチップはノイズになるだけなので出さない（「両方」と同じ扱い） */}
          {hostPlantInsects.length > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-900/30 dark:text-sky-200">
              <span data-plant-count="host">{isEnglish ? `Host use ${hostPlantInsects.length}` : `食草 ${hostPlantInsects.length}種`}</span>
            </span>
          )}
          {flowerVisitInsects.length > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200">
              {isEnglish ? `Flower visitors ${flowerVisitInsects.length}` : `訪花 ${flowerVisitInsects.length}種`}
            </span>
          )}
          {deadLeafInsects.length > 0 && (
            <a href="#dead-leaf-insects" className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
              {isEnglish ? `Dead leaves ${deadLeafInsects.length}` : `枯れ葉 ${deadLeafInsects.length}種`}
            </a>
          )}
          {substrateInsects.length > 0 && (
            <a href="#substrate-insects" className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              {isEnglish ? `Substrate records ${substrateInsects.length}` : `基質記録 ${substrateInsects.length}種`}
            </a>
          )}
          {collectionInsects.length > 0 && (
            <a href="#collection-insects" data-plant-count="collection" className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              {collectionText.summaryLabel
                ? (isEnglish ? `${collectionText.summaryLabel} ${collectionInsects.length}` : `${collectionText.summaryLabel} ${collectionInsects.length}種`)
                : (isEnglish ? `Collected ${collectionInsects.length}` : `採集 ${collectionInsects.length}種`)}
            </a>
          )}
          {bothInsectCount > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-900/30 dark:text-violet-200">
              {isEnglish ? `Both ${bothInsectCount}` : `両方 ${bothInsectCount}種`}
            </span>
          )}
        </PlantNetworkSection>
      )}

      <ManualAdSlot
        placement="detail"
        locale={locale}
        className="mt-10"
        minHeight="min-h-[120px]"
        instanceKey={decodedPlantName || ''}
      />

      {/* 前後の植物へのナビゲーション（五十音順ではなく分類順で近縁植物へ移動できる） */}
      <DetailNavigation
        // 英語版で学名表示できるよう、plantDetailsから学名も渡す
        allItems={navigationItems}
        currentId={decodedPlantName}
        type="plant"
        locale={locale}
      />

      <DetailShareSection
        shareUrl={shareUrl}
        title={shareText}
        text={shareText}
        name={isEnglish ? primaryPlantName : decodedPlantName}
        isEnglish={isEnglish}
        copyFeedback={copyFeedback}
        onCopy={copyShareLink}
      />

      {quizFocusHref && hostPlantInsects.length > 0 && (
        <Link
          to={quizFocusHref}
          className="mt-6 inline-flex min-h-11 items-center px-1 text-sm text-slate-600 underline underline-offset-4 hover:text-emerald-800 dark:text-slate-300 dark:hover:text-emerald-200"
        >
          {isEnglish ? 'Review linked insects in quiz' : 'この植物をクイズで復習'}
        </Link>
      )}
      </>}
      </div>
    </div>
  );
};

function WithdrawnRecord({ name, notice, locale }) {
  useSeoMeta({
    title: notice.heading,
    description: notice.description,
    url: absUrl(buildPlantPath(name, locale)),
    htmlLang: locale,
    locale: locale === 'en' ? 'en_US' : 'ja_JP',
    siteName: locale === 'en' ? EN_SITE_NAME : '昆虫植物図鑑',
  });
  useReleasePrerenderedSnapshot(true);
  useEffect(() => { setRobotsMetaContent(NOINDEX_FOLLOW_ROBOTS); }, [name, locale]);
  return (
    <article className="mx-4 my-8 max-w-2xl rounded-card border border-line bg-surface p-5 text-ink shadow-e1 sm:p-8 md:mx-auto">
      <h1 className="text-xl font-bold">{notice.heading}</h1>
      <p className="mt-4 leading-relaxed">{notice.description}</p>
      <ul className="mt-3">
        {notice.links.map(({ path, label }) => (
          <li key={path}>
            <Link className="inline-flex min-h-11 items-center text-accent underline" to={path}>
              {locale === 'en' ? <i>{label}</i> : label}
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function PlantPage(props) {
  const { plantName } = useParams();
  const name = sanitizePlantParam(decodeSlug(plantName));
  const notice = getPlantWithdrawal(name, props.locale);
  return notice
    ? <WithdrawnRecord name={name} notice={notice} locale={props.locale || 'ja'} />
    : <HostPlantDetail {...props} />;
}
