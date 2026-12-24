import { buildInsectNameIndex } from './utils/insectNameIndex.js';
import { formatFloraOccurrence } from './utils/floraOccurrences.js';
import { getPlantRecordRole } from './utils/flowerVisitPlants.js';
import { getCollectionPresentation, getCollectionRecordLabel } from './utils/plantCollectionPresentation.js';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Papa from 'papaparse';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { formatInsectScientificNameReact, formatPlantScientificNameReact } from './utils/scientificNameFormatter.jsx';
import { PlantStructuredData } from './components/StructuredData';
import ImageModal from './components/ImageModal';
import logger from './utils/logger';
import useSeoMeta from './hooks/useSeoMeta';
import DeferredFoodWebGraph from './components/DeferredFoodWebGraph';
import useReleasePrerenderedSnapshot from './hooks/useReleasePrerenderedSnapshot';
import { getPrerenderedSnapshotFor } from './utils/prerenderedSnapshot';
import ObservationMapSection from './components/ObservationMapSection';
import SectionToggle from './components/SectionToggle';
import useSectionDisclosure from './hooks/useSectionDisclosure';
import { plantMapSubject } from './utils/observationMapSubjects';
import ReportIssueLinks from './components/ReportIssueLinks';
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
import {
  createSafePlantFilename,
  createSafeScientificPlantFilename,
  PLANT_IMAGE_SUFFIXES,
  plantImageNameMatchesBase,
} from './utils/filename';
import { globalJapaneseToScientificMapping } from './utils/insectImageMappings';
import { buildInsectPath, decodeSlug } from './utils/insectSlug';
import {
  buildInsectImageBaseCandidates,
  buildNormalizedEntriesCached,
  resolveImageBaseCandidates,
} from './utils/insectImageResolver';
import useInsectImageIndex from './hooks/useInsectImageIndex';
import { getAssetBase, getAssetVersionQuery } from './utils/assetPaths';
import ImageWithFallback from './components/ImageWithFallback';
import { resolvePlaceholderSubject } from './utils/placeholderSubject';
import {
  buildResponsivePicture,
  buildResizedImageUrl,
} from './utils/imageSrcset';
import DetailBackLink from './components/DetailBackLink';
import DetailNavigation from './components/DetailNavigation';
import PlantInsectFilterBar from './components/PlantInsectFilterBar';
import { sortPlantNamesTaxonomically } from './utils/taxonomicOrder';
import NativeShareButton from './components/NativeShareButton';
import ManualAdSlot from './components/ManualAdSlot';
import { getInsectSeasonText } from './utils/insectDetailNotes.js';
import EmergenceTimeDisplay from './components/EmergenceTimeDisplay';
import { makeDetailLinkState, readHistoryView, saveHistoryView } from './utils/navState';
import {
  EMPTY_INSECT_FILTERS,
  buildPlantInsectEntries,
  countDetailFilters,
  filterPlantInsects,
  getInsectGroups,
  switchInsectGroup,
} from './utils/plantInsectFilters';
import { splitYListAliases } from './utils/ylistAliases.js';
import { normalizePlantKey as normalizePlantName } from './utils/plantNameUtils';
import {
  getPlantObservationGuide,
  PLANT_OBSERVATION_HEADING,
  PLANT_OBSERVATION_NOTE,
} from './utils/plantObservationGuides';
import { buildSourceLabel, normalizePlantProfileText } from './utils/plantProfileText';
import { fetchDataLiteJson, getCachedPlantProfile, loadPlantProfile } from './services/dataLiteAssets';
import SourceCitation from './components/ui/SourceCitation';
import InfoPopover from './components/InfoPopover';
import {
  INDEX_FOLLOW_ROBOTS,
  NOINDEX_FOLLOW_ROBOTS,
  setRobotsMetaContent,
} from './utils/robotsMeta';
import { buildPlantPath } from './utils/siteTaxonomy';
import Breadcrumb from './components/Breadcrumb';
import TaxonomyNav from './components/TaxonomyNav';

let genusMappingPromise = null;

const fetchGenusMapping = async (baseUrl) => {
  if (genusMappingPromise) return genusMappingPromise;
  genusMappingPromise = (async () => {
    try {
      const cacheBust = import.meta?.env?.DEV ? `?v=${Date.now()}` : '';
      const res = await fetch(`${baseUrl}genus_mapping.csv${cacheBust}`);
      if (!res.ok) return {};
      const text = await res.text();
      const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
      const map = {};
      parsed.data.forEach(row => {
        const jp = row['属和名']?.trim();
        const family = row['科名']?.trim() || '';
        const latin = row['属学名']?.trim();
        if (!jp || !latin) return;
        map[jp] = { family, scientificName: latin };
        if (jp.endsWith('属')) {
          const base = jp.replace(/属$/, '').trim();
          if (base && !map[base]) {
            map[base] = { family, scientificName: latin };
          }
        }
      });
      return map;
    } catch {
      return {};
    }
  })();
  return genusMappingPromise;
};

const buildGenusCandidates = (name = '') => Array.from(new Set([
  name,
  name.replace(/属の一種$/, '属'),
  name.replace(/属$/, '')
].filter(Boolean)));

const preparePlantGalleryImages = (images, plantName) => {
  if (!Array.isArray(images)) return [];
  const seenSlotKeys = new Set();
  return images.flatMap((image, idx) => {
    const candidates = Array.isArray(image.candidates) && image.candidates.length
      ? image.candidates
      : [image.src, image.srcJPG].filter(Boolean);
    const uniqueCandidates = Array.from(new Set(candidates.filter(Boolean)));
    const slotKey =
      String(image.slotKey || `${plantName || ''}::${image.label || image.alt || idx}`).trim();
    if (seenSlotKeys.has(slotKey)) {
      return [];
    }
    seenSlotKeys.add(slotKey);
    return [{
      ...image,
      id: image.id || `${image.alt || 'plant'}-${idx}`,
      slotKey,
      candidates: uniqueCandidates,
      modalSrc: Array.isArray(image.originalCandidates) && image.originalCandidates.length
        ? image.originalCandidates[0]
        : uniqueCandidates[0],
      candidateIndex: 0,
      finalSrc: uniqueCandidates[0],
    }];
  });
};

// 写真が1枚以上ある植物でだけ使う。1枚も読み込めなかったときは onUnavailable で呼び出し側に欄ごと外してもらう
const PlantImageGallery = ({ images, plantName = '', locale = 'ja', onUnavailable }) => {
  const isEnglish = isEnglishLocale(locale);
  const [availableImages, setAvailableImages] = useState(() => preparePlantGalleryImages(images, plantName));
  const [selectedImage, setSelectedImage] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [mainImage, setMainImage] = useState(availableImages[0] || null);
  const gallerySourceRef = useRef({ plantName, signature: JSON.stringify(availableImages) });

  useEffect(() => {
    const normalized = preparePlantGalleryImages(images, plantName);
    const signature = JSON.stringify(normalized);
    // A navigation rerender can rebuild the same array; do not close a photo
    // when the source plant and all of its image records are unchanged.
    if (gallerySourceRef.current.plantName === plantName && gallerySourceRef.current.signature === signature) return;
    gallerySourceRef.current = { plantName, signature };
    setAvailableImages(normalized);
    setMainImage(normalized[0] || null);
    setSelectedImage(normalized[0] || null);
    setModalOpen(false);
  }, [images, plantName]);

  const isUnavailable = availableImages.length === 0;
  useEffect(() => {
    if (isUnavailable) onUnavailable();
  }, [isUnavailable, onUnavailable]);

  const handleImageError = (imageId, event) => {
    setAvailableImages((prev) => {
      const idx = prev.findIndex((img) => img.id === imageId);
      if (idx === -1) return prev;
      const current = prev[idx];

      const hasNextCandidate = current.candidates && current.candidateIndex + 1 < current.candidates.length;
      if (hasNextCandidate) {
        const nextIndex = current.candidateIndex + 1;
        const nextSrc = current.candidates[nextIndex];
        const updated = [...prev];
        const nextImage = { ...current, candidateIndex: nextIndex, finalSrc: nextSrc };
        updated[idx] = nextImage;
        if (mainImage?.id === imageId) setMainImage(nextImage);
        if (selectedImage?.id === imageId) setSelectedImage(nextImage);
        if (event?.currentTarget) event.currentTarget.src = nextSrc;
        return updated;
      }

      const updated = prev.filter((img) => img.id !== imageId);
      const fallbackImage = updated[0] || null;
      if (mainImage?.id === imageId) setMainImage(fallbackImage);
      if (selectedImage?.id === imageId) setSelectedImage(fallbackImage);
      if (!fallbackImage) setModalOpen(false);
      return updated;
    });
  };

  if (isUnavailable) return null;

  const handleImageClick = (image) => {
    if (!image) return;
    setSelectedImage(image);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedImage(null);
  };

  return (
    <>
      <div className="space-y-6">
        {/* Main large image */}
        {mainImage && (
          <div className="relative">
            <button
              type="button"
              className="group relative block w-full text-left bg-white dark:bg-slate-800 rounded-2xl overflow-hidden shadow-xl hover:shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900"
              onClick={() => handleImageClick(mainImage)}
              aria-label={isEnglish ? `Open enlarged photo of ${plantName || mainImage.label || mainImage.alt}` : `${plantName || mainImage.alt}の写真を拡大表示`}
            >
              <div className="relative w-full bg-slate-100 dark:bg-slate-900 overflow-hidden aspect-[16/10] min-h-[200px] md:min-h-[300px] lg:min-h-[400px]">
                <img
                  src={mainImage.finalSrc}
                  alt={isEnglish ? `${plantName || mainImage.label || mainImage.alt} photograph` : `${mainImage.alt}の写真`}
                  width="1600"
                  height="1000"
                  className="w-full h-full object-contain"
                  onError={(event) => handleImageError(mainImage.id, event)}
                  // モバイルでは写真ファーストの最上部＝LCP要素なのでlazyにしない
                  loading="eager"
                  fetchPriority="high"
                />
                
                {/* Elegant gradient overlay on hover */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100"></div>
                
                {/* Image label overlay */}
                {/* DOM順でh1より前に来るギャラリー内のラベルは見出しにしない（h3→p）。
                    見出しアウトラインがh3→h1と逆転するのを防ぐ */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 transform translate-y-full group-hover:translate-y-0">
                  <p className="text-white font-bold text-xl drop-shadow-lg">{mainImage.label}</p>
                  <p className="text-white/90 text-sm drop-shadow-md mt-1">{isEnglish ? 'Click to enlarge' : 'クリックで拡大表示'}</p>
                </div>
              </div>
            </button>
          </div>
        )}

        {/* Thumbnail gallery */}
        {availableImages.length > 1 && (
          <div className="space-y-3">
            <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
              {isEnglish ? 'More photos' : 'その他の写真'}
            </p>
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {availableImages.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  className={`group relative w-full text-left bg-white dark:bg-slate-800 rounded-lg overflow-hidden shadow-md hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900 ${
                    mainImage?.finalSrc === image.finalSrc 
                      ? 'ring-3 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900' 
                      : ''
                  }`}
                  onClick={() => {
                    setMainImage(image);
                    setSelectedImage(image);
                  }}
                  aria-label={isEnglish ? `Show ${image.label} as the main image` : `${image.label}をメイン画像に表示`}
                >
                  <div className="relative aspect-square bg-slate-100 dark:bg-slate-900">
                    <img 
                      src={image.finalSrc}
                      alt={isEnglish ? `${image.label || plantName || image.alt} photograph` : `${image.alt}の写真`}
                      width="400"
                      height="400"
                      className="w-full h-full object-contain"
                      onError={(event) => handleImageError(image.id, event)}
                      loading="lazy"
                    />
                    {mainImage?.finalSrc === image.finalSrc && (
                      <div className="absolute inset-0 bg-emerald-500/20"></div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-center text-emerald-700 dark:text-emerald-300 truncate">
                      {image.label}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      
      <ImageModal
        image={selectedImage}
        isOpen={modalOpen}
        onClose={handleCloseModal}
        onImageError={handleImageError}
        images={availableImages}
        currentIndex={availableImages.findIndex(img => img.id === selectedImage?.id)}
        locale={locale}
        onReopen={(newIndex) => {
          const newImage = availableImages[newIndex];
          if (newImage) {
            setSelectedImage(newImage);
            setMainImage(newImage);
            setModalOpen(true);
          }
        }}
        onNavigate={(newIndex) => {
          const newImage = availableImages[newIndex];
          if (newImage) {
            setSelectedImage(newImage);
            setMainImage(newImage);
          }
        }}
      />
    </>
  );
};

// カードコンポーネント（昆虫詳細ページのデザインに近い表現）
// isStatic: 静的HTML用。写真は表示枠を確保し、成虫の時期は文字で示す
const InsectCard = React.memo(({ insect, imageFilenames = new Set(), imageExtensions = {}, locale = 'ja', isStatic = false }) => {
  const [imgError, setImgError] = React.useState(false);
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  // 正規化エントリはインデックス参照ごとの共有キャッシュを使う
  // （カードごとにuseMemoで再構築すると関連昆虫の数だけ全件正規化が走る）
  const normalizedImageEntries = buildNormalizedEntriesCached(imageFilenames, imageExtensions);
  // Resolve the best image basename for this insect
  const filename = React.useMemo(() => {
    const nameJp = (insect?.name || insect?.japaneseName || '').trim();
    const mapped = globalJapaneseToScientificMapping.get(nameJp);
    const resolvedBases = resolveImageBaseCandidates(
      buildInsectImageBaseCandidates(insect, mapped),
      {
        imageExtensions,
        imageNames: imageFilenames,
        normalizedEntries: normalizedImageEntries,
        includeUnresolved: false,
      },
    );
    return resolvedBases[0] || '';
  }, [imageExtensions, imageFilenames, insect, normalizedImageEntries]);
  const hasImage = Boolean(filename);
  const normalizedBase = getAssetBase();
  const assetVer = getAssetVersionQuery();
  const responsive = filename
    ? buildResponsivePicture({
        folder: 'insects',
        filename,
        sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
      })
    : {};
  const resizedSrc = filename
    ? buildResizedImageUrl({
        baseUrl: normalizedBase,
        folder: 'insects',
        filename,
        width: 640,
        query: assetVer,
      })
    : '';
  const imgSrc = responsive.src || resizedSrc;
  const href = insect.path || '#';
  const name = insect.name || insect.japaneseName || (isEnglish ? '(Unknown name)' : '（名称不明）');
  const primaryName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: insect.scientificName,
        japaneseName: name,
        fallback: name,
      })
    : name;
  const secondaryName = isEnglish ? buildJapaneseReferenceLabel(name) : '';
  const linkState = href && href !== '#' ? makeDetailLinkState(location) : undefined;
  
  const seasonText = getInsectSeasonText(insect);

  return (
    <Link to={href} state={linkState} className="block bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-xl sm:rounded-2xl shadow-md sm:shadow-lg overflow-hidden border border-slate-200/70 dark:border-slate-700/50 hover:shadow-xl hover:-translate-y-0.5 transition h-full flex flex-col">
      <div className="relative aspect-[4/3] bg-blue-50 dark:bg-blue-900/20 overflow-hidden flex-shrink-0">
        {isStatic ? null : !imgError && hasImage ? (
          <div className="relative h-full w-full">
            <ImageWithFallback
              src={imgSrc}
              srcSet={responsive.srcSet}
              sizes={responsive.sizes}
              sources={responsive.sources}
              subject={resolvePlaceholderSubject(insect?.type)}
              alt={isEnglish ? `${primaryName} photograph` : name}
              width="1200"
              height="900"
              className="w-full h-full"
              imgClassName="transition-all duration-700 hover:scale-105"
              fit="cover"
              onError={() => {
                setImgError(true);
              }}
              loading="lazy"
              decoding="async"
              errorLabel={isEnglish ? 'No image' : '画像なし'}
            />
            {/* Hover gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent hidden"></div>
          </div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center">
              <div className="w-16 h-16 bg-blue-400 rounded-full flex items-center justify-center shadow-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 002 2v12a2 2 0 002 2z" />
                </svg>
              </div>
          </div>
        )}
      </div>
      
      <div className="p-3 sm:p-4 flex flex-col flex-grow">
        <h3 className="text-slate-800 dark:text-slate-100 font-bold text-[15px] sm:text-lg mb-1 leading-tight [overflow-wrap:anywhere]">
          {isEnglish && insect.scientificName
            ? formatInsectScientificNameReact(primaryName, { allowWrap: true })
            : primaryName}
        </h3>
        {isEnglish ? (
          secondaryName && (
            <p className="text-slate-600 dark:text-slate-400 text-sm mb-3">{secondaryName}</p>
          )
        ) : insect.scientificName && (
          <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm mb-2 sm:mb-3 line-clamp-2">{formatInsectScientificNameReact(insect.scientificName, { allowWrap: true })}</p>
        )}
        
        <EmergenceTimeDisplay
          emergenceTime={seasonText}
          source={insect.source}
          compact
          isStatic={isStatic}
          locale={locale}
          className="mt-auto hidden border-t border-slate-100 pt-2 dark:border-slate-700/50 sm:block"
        />
      </div>
    </Link>
  );
});

// 写真の無い関連昆虫はカードではなくコンパクトな名前チップで一覧する
// （大きな空カードの羅列を避ける。RelatedInsectsSectionのチップと同スタイル）
const InsectNameChip = React.memo(({ insect, locale = 'ja' }) => {
  const location = useLocation();
  const isEnglish = isEnglishLocale(locale);
  const href = insect.path || '#';
  const name = insect.name || insect.japaneseName || (isEnglish ? '(Unknown name)' : '（名称不明）');
  const primaryName = isEnglish
    ? getPrimaryEnglishName({
        scientificName: insect.scientificName,
        japaneseName: name,
        fallback: name,
      })
    : name;
  return (
    <Link
      to={href}
      state={href && href !== '#' ? makeDetailLinkState(location) : undefined}
      className="inline-block max-w-full [overflow-wrap:anywhere] rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
    >
      {isEnglish && insect.scientificName
        ? formatInsectScientificNameReact(primaryName, { allowWrap: true })
        : primaryName}
    </Link>
  );
});

// 植物ページの「この植物を利用する昆虫」。種数の多い植物（クヌギ 289種など）では、
// 以前は1列の大きなカード（スマホ1画面に約2種）の後に、写真のない種の名前が見出しなしで約180個並んでいた。
// 昆虫のグループ（蛾・カミキリムシなど）ごとに見出しを付け、スマホでも2列のカードにし、グループで絞り込めるようにする
const PHOTO_LIMIT_PER_GROUP = 6;
const CHIP_LIMIT_PER_GROUP = 18;
const PHOTO_LIMIT_FILTERED = 24;
const CHIP_LIMIT_FILTERED = 48;

const PlantInsectList = ({
  title,
  titleClassName = '',
  groups,
  total,
  expanded = false,
  onToggleExpanded,
  imageFilenames,
  imageExtensions,
  isPending = false,
  photosPending = false,
  photosUnavailable = false,
  locale = 'ja',
  cardKeyPrefix = 'insect',
  isStatic = false,
}) => {
  const isEnglish = isEnglishLocale(locale);
  // 絞り込みはURLに出さず、種のページから戻ったときに復元できるよう履歴に残す
  const historyKey = `${cardKeyPrefix}InsectFilters`;
  const [savedFilters, setFilters] = useState(() => ({ ...EMPTY_INSECT_FILTERS, ...readHistoryView(historyKey) }));
  // 写真索引の取得失敗を「該当なし」と誤認させない。ほかの条件はそのまま使える。
  const filters = photosUnavailable && savedFilters.photo ? { ...savedFilters, photo: false } : savedFilters;
  const changeFilters = (next) => {
    setFilters(next);
    saveHistoryView(historyKey, next);
    // 条件を変えたら「他N種を表示」の展開は戻す（昆虫一覧で1ページ目に戻るのと同じ）
    if (expanded) onToggleExpanded();
  };
  const entries = useMemo(() => buildPlantInsectEntries(groups, locale), [groups, locale]);
  const matchedEntries = filterPlantInsects(entries, filters);
  const visibleSections = getInsectGroups(matchedEntries).map(({ type, label, labelEn }) => {
    const members = matchedEntries.filter((entry) => entry.group === type);
    const pick = (hasPhoto) => members.filter((entry) => entry.hasPhoto === hasPhoto).map(({ insect }) => insect);
    return { type, label: isEnglish ? labelEn : label, count: members.length, withPhoto: pick(true), withoutPhoto: pick(false) };
  });

  const showGroupHeadings = getInsectGroups(entries).length > 1;
  // 分類群を1つに絞ったとき、または結果が少ないときは、分類群ごとの省略をやめて多めに出す
  const isFiltered = Boolean(filters.group) || visibleSections.length <= 1 ||
    (countDetailFilters(filters) > 0 && matchedEntries.length <= PHOTO_LIMIT_FILTERED + CHIP_LIMIT_FILTERED);
  const photoLimit = expanded ? Infinity : (isFiltered ? PHOTO_LIMIT_FILTERED : PHOTO_LIMIT_PER_GROUP);
  const chipLimit = expanded ? Infinity : (isFiltered ? CHIP_LIMIT_FILTERED : CHIP_LIMIT_PER_GROUP);
  const hiddenCount = visibleSections.reduce(
    (sum, section) => sum
      + Math.max(0, section.withPhoto.length - photoLimit)
      + Math.max(0, section.withoutPhoto.length - chipLimit),
    0,
  );
  const canCollapse = expanded && visibleSections.some(
    (section) => section.withPhoto.length > (isFiltered ? PHOTO_LIMIT_FILTERED : PHOTO_LIMIT_PER_GROUP)
      || section.withoutPhoto.length > (isFiltered ? CHIP_LIMIT_FILTERED : CHIP_LIMIT_PER_GROUP),
  );
  const countText = (count) => (isEnglish ? `${count}` : `${count}種`);

  return (
    <div data-plant-relation={cardKeyPrefix}>
      <h2 className={`mb-4 text-xl font-bold sm:text-2xl ${titleClassName}`}>
        {title}{' '}
        <span className="whitespace-nowrap text-base font-medium">({countText(total)})</span>
      </h2>
      <PlantInsectFilterBar
        entries={entries}
        filters={filters}
        matchedCount={matchedEntries.length}
        onChange={changeFilters}
        isPending={isPending}
        photosPending={photosPending}
        photosUnavailable={photosUnavailable}
        isEnglish={isEnglish}
      />
      <div className="space-y-8">
        {visibleSections.map((section) => {
          const sectionHidden = Math.max(0, section.withPhoto.length - photoLimit) + Math.max(0, section.withoutPhoto.length - chipLimit);
          return (
            <section key={section.type} aria-label={showGroupHeadings ? section.label : undefined}>
              {showGroupHeadings && (
                <h3 className="mb-3 flex flex-wrap items-baseline gap-x-2 border-b border-slate-200 pb-1 text-base font-bold text-slate-800 dark:border-slate-700 dark:text-slate-100">
                  {section.label}
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{countText(section.count)}</span>
                </h3>
              )}
              {section.withPhoto.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
                  {section.withPhoto.slice(0, photoLimit).map((insect, idx) => (
                    <InsectCard key={`${cardKeyPrefix}-${insect.id || idx}`} insect={insect} imageFilenames={imageFilenames} imageExtensions={imageExtensions} locale={locale} isStatic={isStatic} />
                  ))}
                </div>
              )}
              {section.withoutPhoto.length > 0 && (
                <div className={section.withPhoto.length > 0 ? 'mt-4' : ''}>
                  <div className="flex flex-wrap gap-1.5">
                    {section.withoutPhoto.slice(0, chipLimit).map((insect, idx) => (
                      <InsectNameChip key={`${cardKeyPrefix}-chip-${insect.id || idx}`} insect={insect} locale={locale} />
                    ))}
                  </div>
                </div>
              )}
              {!isFiltered && sectionHidden > 0 && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => changeFilters(switchInsectGroup(entries, filters, section.type))}
                    className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-emerald-900/30"
                  >
                    {isEnglish ? `Filter to ${section.label} (${section.count})` : `${section.label}の${section.count}種に絞る`}
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {isFiltered && (hiddenCount > 0 || canCollapse) && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="inline-flex min-h-[44px] items-center px-4 py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-200/70 dark:hover:bg-emerald-800/50 transition-colors"
          >
            {expanded
              ? (isEnglish ? 'Show less' : '簡略表示')
              : (isEnglish ? `Show ${hiddenCount} more` : `他${hiddenCount}種を表示`)}
          </button>
        </div>
      )}
    </div>
  );
};

// 種数の見出しは常に出し、関係図（検索・種の一覧・表示設定・ズームを含む）は開いたときだけ読み込む
const PlantNetworkSection = ({ graph, children, isEnglish }) => {
  const [isOpen, toggle] = useSectionDisclosure('plant-network');
  return (
    <section id="plant-network" className="my-6 scroll-mt-24">
      <div className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
        <div className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${isOpen && graph ? 'border-b border-slate-200/80 dark:border-slate-700/70' : ''}`}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-emerald-500/90 text-white flex items-center justify-center shadow-md">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {isEnglish ? 'Plant relationships' : '食草・訪花ネットワーク'}
              </p>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                {isEnglish ? 'Insects associated with this plant' : 'この植物に関わる昆虫'}
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {children}
              </div>
              {isOpen && graph && (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{isEnglish ? 'Legend' : '凡例の使い方'}</span>
                  <InfoPopover
                    title={isEnglish ? 'Legend' : '凡例'}
                    align="center"
                    buttonAriaLabel={isEnglish ? 'Show legend description' : '凡例の説明を表示'}
                    buttonClassName='relative inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300/80 bg-white/90 text-[11px] font-bold text-slate-700 shadow-sm transition-colors before:absolute before:-inset-3 before:content-[""] hover:border-slate-400 hover:bg-white dark:border-slate-600/80 dark:bg-slate-900/85 dark:text-slate-100 dark:hover:bg-slate-800'
                    panelClassName="w-[min(18rem,calc(100vw-1.5rem))]"
                    contentClassName="text-[11px] leading-5"
                  >
                    {isEnglish
                      ? 'Node colors and line styles indicate host-plant and flower-visit relationships.'
                      : 'ノード色と線のスタイルで、食草・訪花の関係を表示します。'}
                  </InfoPopover>
                </div>
              )}
            </div>
          </div>
          {graph && (
            <SectionToggle
              isOpen={isOpen}
              onToggle={toggle}
              controls="plant-network-panel"
              label={isEnglish ? ['Show network', 'Hide network'] : ['関係図を開く', '関係図を閉じる']}
            />
          )}
        </div>
        {/* 凡例はグラフ内ツールバーの表示（絞り込みに追従する）に一本化し、二重表示を避ける */}
        <div id="plant-network-panel">{isOpen && graph}</div>
      </div>
    </section>
  );
};

const HostPlantDetail = ({ moths, butterflies = [], beetles = [], longhornbeetles = [], barkbeetles = [], leafbeetles = [], aphids = [], hostPlants, plantDetails, theme, flowerVisitPlants = {}, deadLeafPlants = {}, locale = 'ja', insectPartitionsReady = true, firstPaint = null }) => {
  const isEnglish = isEnglishLocale(locale);
  const { plantName } = useParams();
  // useParamsの値はReact Routerが復号済み。ここでの再復号は %を含む値で
  // throwし得る（ChunkErrorBoundaryがチャンク障害と誤認してリロードループになる）
  // ため、失敗時は原文のまま扱うガード付きデコードにする
  const rawDecodedPlantName = decodeSlug(plantName);
  const sanitizePlantParam = (s) => {
    if (!s) return s;
    // Trim whitespace and common stray quote/hyphen characters from both ends
    let x = String(s).trim();
    x = x.replace(/^[\"'“”‚‘’`´\-‐‑–—−]+/, ''); // leading quotes/dashes
    x = x.replace(/[\"'“”‚‘’`´\-‐‑–—−]+$/, ''); // trailing quotes/dashes
    return x.trim();
  };
  const decodedPlantName = sanitizePlantParam(rawDecodedPlantName);

  // If URL provides Latin binomial without a space (e.g., Capparisheyncana), repair for display only
  const isLikelyLatin = (s) => /^[A-Za-z]+$/.test(s);
  // Heuristic: insert a space between genus and species when URL param has no space
  // Prefer boundaries where genus ends with common Latin endings (e.g., -is, -us, -um, -a, -os, -es, -ix, -ia)
  const repairLatinBinomial = (s) => {
    if (!isLikelyLatin(s) || s.includes(' ')) return s;
    const endings = ['ius', 'ium', 'ium', 'is', 'us', 'um', 'a', 'os', 'es', 'ix', 'ia', 'ea', 'or', 'er'];
    let best = null;
    for (let i = s.length - 3; i >= 3; i--) {
      const genus = s.slice(0, i);
      const species = s.slice(i);
      if (/^[A-Z][a-z]+$/.test(genus) && /^[a-z-]{3,}$/.test(species)) {
        if (endings.some(e => genus.endsWith(e))) {
          best = `${genus} ${species}`;
          break; // prefer the longest genus that matches an ending
        }
        // fallback candidate if no ending matched at all
        if (!best) best = `${genus} ${species}`;
      }
    }
    if (best) return best;
    // ultimate fallback: split after first capitalized-lowercase run leaving >=3 chars
    const m = s.match(/^([A-Z][a-z]{2,})([a-z-]{3,})$/);
    return m ? `${m[1]} ${m[2]}` : s;
  };
  // 昆虫画像インデックスは共有フックから取得。
  // 以前はここで image_filenames.txt / image_extensions.json を直接fetchしており、
  // サービス層のキャッシュ・リトライ・軽量インデックスを経由しない二重取得だった。
  const { imageNames: imageFilenames, imageExtensions, resolved: photosResolved, isReady: photosReady } = useInsectImageIndex(firstPaint?.insectImageIndex);

  // Debug logging for plant detail
  logger.debug('HostPlantDetail - plantName param:', plantName);
  logger.debug('HostPlantDetail - decodedPlantName:', decodedPlantName);
  logger.debug('HostPlantDetail - hostPlants keys:', Object.keys(hostPlants).slice(0, 10));

  const resolvePlantDetail = (name) => {
    if (plantDetails[name]) {
      return { detail: plantDetails[name], canonical: name };
    }
    for (const [canonical, detail] of Object.entries(plantDetails)) {
      const aliasesRaw = detail.aliases || detail.aliasNames;
      const aliases = Array.isArray(aliasesRaw)
        ? aliasesRaw
        : aliasesRaw instanceof Set
          ? Array.from(aliasesRaw)
          : [];
      if (aliases.includes(name)) {
        return { detail, canonical };
      }
      if (canonical.startsWith(`${name} (`) || canonical.startsWith(`${name}（`)) {
        return { detail, canonical };
      }
    }
    return { detail: null, canonical: '' };
  };

  const normalizedDecodedPlantName = normalizePlantName(decodedPlantName);
  const primaryResolvedPlant = resolvePlantDetail(decodedPlantName);
  const fallbackResolvedPlant = (
    primaryResolvedPlant.detail ||
    !normalizedDecodedPlantName ||
    normalizedDecodedPlantName === decodedPlantName
  )
    ? { detail: null, canonical: '' }
    : resolvePlantDetail(normalizedDecodedPlantName);
  const { detail: resolvedPlantDetail, canonical: resolvedCanonicalName } = primaryResolvedPlant.detail
    ? primaryResolvedPlant
    : fallbackResolvedPlant;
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

  const isFamily = /科$/.test(decodedPlantName);
  const isOrder = /目$/.test(decodedPlantName);
  const isGenus = !isFamily && !isOrder && /属$/.test(decodedPlantName);
  // 軽量版の植物詳細ではプロフィール本文は別ファイル（profile はバケット番号）なので、
  // 表示中の植物の分だけ読む。完全データ・旧キャッシュ（本文オブジェクト）ならそのまま使う
  const profileRef = (!isFamily && !isOrder && !isGenus && details?.profile) ? details.profile : null;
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

  const plantProfileFacts = useMemo(() => {
    if (!plantProfile) return [];
    const labels = isEnglish
      ? {
          habit: 'Habit',
          height: 'Size',
          flowerPeriod: 'Flowering',
          distribution: 'Distribution',
          habitat: 'Habitat',
          similarTaxa: 'Compared with',
          distinguishingFeatures: 'Identification',
          source: 'Source',
        }
      : {
          habit: '生活型',
          height: '大きさ',
          flowerPeriod: '花期',
          distribution: '分布',
          habitat: '生育環境',
          similarTaxa: '比較対象',
          distinguishingFeatures: '類似種との見分け方',
          source: '出典',
        };
    const rows = [
      ['habit', plantProfile.habit],
      ['height', plantProfile.height],
      ['flowerPeriod', plantProfile.flowerPeriod],
      ['distribution', plantProfile.distribution],
      ['habitat', plantProfile.habitat],
      ['similarTaxa', plantProfile.similarTaxa],
      ['distinguishingFeatures', plantProfile.distinguishingFeatures],
    ]
      .map(([key, value]) => ({ key, label: labels[key], value: normalizePlantProfileText(value) }))
      .filter((row) => row.value);
    // 出典は facts グリッドに混ぜず、プロフィール末尾の SourceCitation に集約（サイト共通の控えめ表記）
    return rows;
  }, [plantProfile, isEnglish]);

  const additionalPlantProfileEntries = useMemo(() => {
    if (isFamily || isOrder || isGenus || !Array.isArray(details?.additionalProfiles)) {
      return [];
    }

    const labels = isEnglish
      ? {
          sourcePlantName: 'Source plant name',
          scientificName: 'Source scientific name',
          family: 'Source family',
          genus: 'Genus',
          habit: 'Habit',
          height: 'Size',
          flowerPeriod: 'Flowering',
          distribution: 'Distribution',
          habitat: 'Habitat',
          similarTaxa: 'Compared with',
          distinguishingFeatures: 'Identification',
        }
      : {
          sourcePlantName: '出典上の植物名',
          scientificName: '出典上の学名',
          family: '出典上の科名',
          genus: '属',
          habit: '生活型',
          height: '大きさ',
          flowerPeriod: '花期',
          distribution: '分布',
          habitat: '生育環境',
          similarTaxa: '比較対象',
          distinguishingFeatures: '類似種との見分け方',
        };
    const missingValue = isEnglish ? 'Not stated in this profile' : 'このプロフィールには記載なし';

    return details.additionalProfiles
      .filter((profile) => profile && typeof profile === 'object')
      .map((profile, index) => {
        const sourcePlantName = normalizePlantProfileText(profile.sourcePlantName) || missingValue;
        const scientificName = String(profile.scientificName || '').trim();
        const family = [profile.family, profile.familyLatin]
          .map((value) => String(value || '').trim())
          .filter((value, valueIndex, values) => value && values.indexOf(value) === valueIndex)
          .join(' / ');
        const identityFacts = [
          {
            key: 'sourcePlantName',
            label: labels.sourcePlantName,
            value: sourcePlantName,
          },
          {
            key: 'scientificName',
            label: labels.scientificName,
            value: scientificName || missingValue,
            isScientificName: Boolean(scientificName),
          },
          {
            key: 'family',
            label: labels.family,
            value: family || missingValue,
          },
        ];
        const profileFacts = [
          ['genus', profile.genusJp],
          ['habit', profile.habit],
          ['height', profile.height],
          ['flowerPeriod', profile.flowerPeriod],
          ['distribution', profile.distribution],
          ['habitat', profile.habitat],
          ['similarTaxa', profile.similarTaxa],
          ['distinguishingFeatures', profile.distinguishingFeatures],
        ]
          .map(([key, value]) => ({
            key,
            label: labels[key],
            value: normalizePlantProfileText(value),
          }))
          .filter((item) => item.value);

        return {
          key: [profile.sourcePlantName, profile.source, profile.page, profile.printedPage, index]
            .filter((value) => value !== undefined && value !== null && value !== '')
            .join(':'),
          profile,
          sourcePlantName,
          identityFacts,
          profileFacts,
        };
      });
  }, [details, isEnglish, isFamily, isGenus, isOrder]);

  const classificationGroups = useMemo(() => {
    if (!isOrder || !Array.isArray(classificationMembers) || classificationMembers.length === 0) return [];
    const grouped = new Map();
    classificationMembers.forEach(name => {
      const detail = plantDetails[name] || {};
      const groupFamily = detail.family || detail.familyName || taxonomy.familyJp || '不明';
      const key = groupFamily || '不明';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(name);
    });
    return Array.from(grouped.entries()).map(([groupFamily, members]) => ({
      family: groupFamily,
      members: members.slice().sort((a, b) => a.localeCompare(b, 'ja'))
    })).sort((a, b) => a.family.localeCompare(b.family, 'ja'));
  }, [isOrder, classificationMembers, plantDetails, taxonomy.familyJp]);

  // SEO（タイトル/ディスクリプション/OG/カノニカル/パンくず）
  const count = classificationMembers && classificationMembers.length ? `（${classificationMembers.length}種）` : '';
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
  const pageTitle = isFamily
    ? (isEnglish ? `${primaryPlantName} plant index | ${EN_SITE_NAME}` : `${decodedPlantName}の植物一覧 | 昆虫植物図鑑`)
    : isOrder
    ? (isEnglish ? `${primaryPlantName} plant index | ${EN_SITE_NAME}` : `${decodedPlantName}の植物一覧 | 昆虫植物図鑑`)
    : isGenus
    ? (isEnglish ? `${primaryPlantName} plant index | ${EN_SITE_NAME}` : `${decodedPlantName}の植物一覧 | 昆虫植物図鑑`)
    : isEnglish
      ? `${primaryPlantName} | Plant profile from Japan`
      : details.floraOccurrences?.length && !hasPlantProfileContent
        ? `${decodedPlantName} - 植物相調査の記録 | 昆虫植物図鑑`
      : hasPlantProfileContent
        ? `${decodedPlantName} - 植物プロフィールと関連昆虫 | 昆虫植物図鑑`
        : resolvedPlantDetail?.collectionInsects?.length
          ? `${decodedPlantName} - 植物の詳細と関連昆虫 | 昆虫植物図鑑`
          : `${decodedPlantName} - 食草植物の詳細 | 昆虫植物図鑑`;
  const pageDesc = isFamily
    ? (isEnglish ? `${primaryPlantName}. Browse plants in this group and the insects linked to them.` : `${decodedPlantName}に属する植物${count}の一覧と、各植物を利用する昆虫情報。`)
    : isOrder
    ? (isEnglish ? `${primaryPlantName}. Browse plants in this group and the insects linked to them.` : `${decodedPlantName}に属する植物${count}の一覧と、各植物を利用する昆虫情報。`)
    : isGenus
    ? (isEnglish ? `${primaryPlantName}. Browse plants in this group and the insects linked to them.` : `${decodedPlantName}に属する植物${count}の一覧と、各植物を利用する昆虫情報。`)
    : isEnglish
      ? `${primaryPlantName}. ${japaneseReference || 'Japanese names are shown only as local references.'} Review the related insects, photos, and network links for this plant.`
      : details.floraOccurrences?.length && !hasPlantProfileContent
        ? `${decodedPlantName}の植物相調査の記録。調査地・採集日または調査年と出典を掲載しています。`
      : hasPlantProfileContent
        ? `${decodedPlantName}の形態・分布・類似種との見分け方（${familyLabel || '植物'}）と、当サイトに登録済みの関連昆虫・写真を掲載。`
        : resolvedPlantDetail?.collectionInsects?.length
          ? `${decodedPlantName}に関わる昆虫情報（${familyLabel || '植物'}）。食草・訪花・摂食未確認の記録を区別して掲載。`
          : `${decodedPlantName}を食草とする昆虫情報（${familyLabel || '植物'}）。関連する昆虫の一覧や写真ギャラリーを掲載。`;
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
  const shareXUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const shareLineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}`;
  const [copyFeedback, setCopyFeedback] = useState('idle');
  const copyFeedbackTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyFeedbackTimeoutRef.current) {
        clearTimeout(copyFeedbackTimeoutRef.current);
        copyFeedbackTimeoutRef.current = null;
      }
    };
  }, []);

  const handleCopyShareLink = useCallback(async () => {
    if (!shareUrl) return;

    const setFeedbackWithReset = (nextStatus) => {
      setCopyFeedback(nextStatus);
      if (copyFeedbackTimeoutRef.current) {
        clearTimeout(copyFeedbackTimeoutRef.current);
      }
      copyFeedbackTimeoutRef.current = setTimeout(() => {
        setCopyFeedback('idle');
        copyFeedbackTimeoutRef.current = null;
      }, 2000);
    };

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedbackWithReset('success');
        return;
      }

      if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        setFeedbackWithReset(copied ? 'success' : 'error');
        return;
      }

      setFeedbackWithReset('error');
    } catch {
      setFeedbackWithReset('error');
    }
  }, [shareUrl]);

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
      if ((isFamily || isOrder || isGenus) && !isPrerenderedHeadFor(canonicalHref)) {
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
  }, [isFamily, isOrder, isGenus, classificationMembers, decodedPlantName, locale, canonicalHref]);
  
  // Debug: オニグルミを含む昆虫を探す
  if (decodedPlantName === 'オニグルミ') {
    logger.debug('DEBUG: Searching for オニグルミ in all insects...');
    logger.debug('Total insects:', allInsects.length);
    const onigurumiInsects = allInsects.filter(insect => {
      if (!insect.hostPlants) return false;
      const hostPlantsStr = String(insect.hostPlants);
      return hostPlantsStr.includes('オニグルミ');
    });
    logger.debug('Found insects with オニグルミ:', onigurumiInsects.length);
    onigurumiInsects.forEach(insect => {
      logger.debug(`- ${insect.japaneseName}: hostPlants type=${typeof insect.hostPlants}, value="${insect.hostPlants}"`);
    });
  }
  


  const detailAliasNames = useMemo(() => {
    const aliasesRaw = resolvedPlantDetail?.aliases || resolvedPlantDetail?.aliasNames;
    const aliases = Array.isArray(aliasesRaw)
      ? aliasesRaw
      : aliasesRaw instanceof Set
        ? Array.from(aliasesRaw)
        : [];
    return aliases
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
  const relationMembers = useMemo(() => {
    const { uniqueIdByName } = buildInsectNameIndex(allInsects);
    const collect = (map) => {
      const result = new Set();
      for (const [name, insects] of Object.entries(map || {})) {
        if (!normalizedTargets.has(normalizePlantName(name)) || !Array.isArray(insects)) continue;
        for (const insectName of insects) {
          const name = String(insectName || '').trim();
          if (uniqueIdByName.get(name)) result.add(name);
        }
      }
      return result;
    };
    const collecting = new Set((resolvedPlantDetail?.collectionInsects || [])
      .filter((name) => uniqueIdByName.get(name)));
    return { hosts: collect(hostPlants), flowers: collect(flowerVisitPlants), deadLeaves: collect(deadLeafPlants), collecting };
  }, [allInsects, hostPlants, flowerVisitPlants, deadLeafPlants, normalizedTargets, resolvedPlantDetail]);
  // 昆虫のデータが届くまでの間、関係図に描く昆虫（食草・訪花）がいるかを、植物ごとの索引だけで判定する
  const hasPendingNetwork = useMemo(() => !insectPartitionsReady && [hostPlants, flowerVisitPlants].some((map) =>
    Object.entries(map || {}).some(([name, insects]) =>
      Array.isArray(insects) && insects.length > 0 && normalizedTargets.has(normalizePlantName(name)))),
  [insectPartitionsReady, hostPlants, flowerVisitPlants, normalizedTargets]);

  const matchesTargetPlant = (plant) => {
    if (typeof plant !== 'string' || !plant) return false;
    if (targetNames.includes(plant)) return true;
    const normalizedPlant = normalizePlantName(plant);
    if (normalizedTargets.has(normalizedPlant)) return true;
    const cleanPlant = plant.replace(/[(（][^)）]*[)）]/g, '').trim();
    if (targetNames.includes(cleanPlant)) return true;
    const normalizedClean = normalizePlantName(cleanPlant);
    if (normalizedTargets.has(normalizedClean)) return true;
    return false;
  };

  const classifiedInsects = allInsects.flatMap((insect) => {
    const name = (insect.name || insect.japaneseName || '').trim();
    const records = Array.isArray(insect.hostPlantsDetailed) ? insect.hostPlantsDetailed : [];
    const matching = records.filter((row) => row && matchesTargetPlant(row.name || row.displayName || row.plant || row.plant_name));
    let hasHost;
    let hasFlowerVisit;
    let hasDeadLeaves;
    let hasCollection;
    if (matching.length > 0) {
      const roles = new Set(matching.map(getPlantRecordRole));
      hasHost = roles.has('host');
      hasFlowerVisit = roles.has('flower');
      hasDeadLeaves = roles.has('deadLeaf');
      hasCollection = roles.has('collection');
    } else {
      const hosts = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[、,；;]/);
      hasCollection = relationMembers.collecting.has(name);
      // 新しい逆引きにある食草との共存は維持し、旧方式の配列のみから採集を復活させない。
      hasHost = relationMembers.hosts.has(name) || (!hasCollection && hosts.some(matchesTargetPlant));
      hasFlowerVisit = relationMembers.flowers.has(name) || (Array.isArray(insect.flowerVisitPlants) && insect.flowerVisitPlants.some(matchesTargetPlant));
      hasDeadLeaves = relationMembers.deadLeaves.has(name) || (Array.isArray(insect.deadLeafPlants) && insect.deadLeafPlants.some(matchesTargetPlant));
    }
    if (!hasHost && !hasFlowerVisit && !hasDeadLeaves && !hasCollection) return [];
    const collectionReferences = hasCollection ? [...new Set(matching
      .filter((row) => getPlantRecordRole(row) === 'collection')
      .flatMap((row) => String(row.reference || '').split(/[;；]/).map((source) => source.trim()).filter(Boolean)))] : [];
    const collectionObservationTypes = hasCollection ? [...new Set(matching.filter(row => getPlantRecordRole(row) === 'collection').map(row => row.observationType).filter(Boolean))] : [];
    return [{ ...insect, path: buildInsectPath(insect, locale), hasHost, hasFlowerVisit, hasDeadLeaves, hasCollection, collectionReferences, collectionObservationTypes }];
  });

  const hostPlantInsects = classifiedInsects.filter(i => i.hasHost);
  const flowerVisitInsects = classifiedInsects.filter(i => i.hasFlowerVisit);
  const deadLeafInsects = classifiedInsects.filter(i => i.hasDeadLeaves);
  const collectionInsects = classifiedInsects.filter(i => i.hasCollection);
  const collectionText = getCollectionPresentation(locale, [
    ...collectionInsects.flatMap(insect => insect.collectionObservationTypes),
    ...(resolvedPlantDetail?.collectionObservationTypes || []),
  ]);
  const networkInsects = classifiedInsects.filter(i => i.hasHost || i.hasFlowerVisit);

  // 関連昆虫を「写真あり（カード表示）」と「写真なし（チップ表示）」に分ける
  const relatedImageEntries = buildNormalizedEntriesCached(imageFilenames, imageExtensions);
  const partitionInsectsByPhoto = (list) => {
    const withPhoto = [];
    const withoutPhoto = [];
    (list || []).forEach((insect) => {
      const nameJp = (insect?.name || insect?.japaneseName || '').trim();
      const mapped = globalJapaneseToScientificMapping.get(nameJp);
      const resolved = resolveImageBaseCandidates(
        buildInsectImageBaseCandidates(insect, mapped),
        {
          imageExtensions,
          imageNames: imageFilenames,
          normalizedEntries: relatedImageEntries,
          includeUnresolved: false,
        },
      );
      (resolved[0] ? withPhoto : withoutPhoto).push(insect);
    });
    return { withPhoto, withoutPhoto };
  };
  const hostInsectGroups = partitionInsectsByPhoto(hostPlantInsects);
  const flowerInsectGroups = partitionInsectsByPhoto(flowerVisitInsects);

  const hostInsectKeys = useMemo(() => {
    const set = new Set();
    hostPlantInsects.forEach((insect) => {
      const key = String(insect?.id || insect?.name || insect?.japaneseName || '').trim();
      if (key) set.add(key);
    });
    return set;
  }, [hostPlantInsects]);
  const flowerInsectKeys = useMemo(() => {
    const set = new Set();
    flowerVisitInsects.forEach((insect) => {
      const key = String(insect?.id || insect?.name || insect?.japaneseName || '').trim();
      if (key) set.add(key);
    });
    return set;
  }, [flowerVisitInsects]);
  const bothInsectCount = useMemo(() => {
    let count = 0;
    hostInsectKeys.forEach((key) => {
      if (flowerInsectKeys.has(key)) count += 1;
    });
    return count;
  }, [hostInsectKeys, flowerInsectKeys]);
  const totalInsectCount = new Set(classifiedInsects.map((insect) =>
    insect.id || insect.name || insect.japaneseName)).size;

  // Debug logging for オニグルミ
  if (decodedPlantName === 'オニグルミ') {
    logger.debug('DEBUG: Related insects found for オニグルミ:', hostPlantInsects.length);
    logger.debug('DEBUG: hostPlants[オニグルミ]:', hostPlants['オニグルミ']);
    logger.debug('DEBUG: First few related insects:', hostPlantInsects.slice(0, 5).map(i => i.name || i.japaneseName));
  }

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

  // Get all available images for this plant (try canonical + aliases)
  const getPlantImages = (plantName, altNames = [], nameIndex = null, scientificName = '') => {
    const nameIndexSet = Array.isArray(nameIndex)
      ? new Set(nameIndex.filter(Boolean))
      : null;
    const hasUsableIndex = Boolean(nameIndexSet && nameIndexSet.size > 0);
    if (!hasUsableIndex) return [];

    const scientificBase = createSafeScientificPlantFilename(scientificName);
    const addBaseEntry = (map, lookupBase, displayBase) => {
      const normalizedBase = String(lookupBase || '').trim();
      if (!normalizedBase) return;
      if (!map.has(normalizedBase)) {
        map.set(normalizedBase, { lookupBase: normalizedBase, displayBase });
      }
    };
    const baseEntryMap = new Map();
    [plantName, ...altNames].filter(Boolean).forEach((name) => {
      const displayBase = plantName || name;
      const firstToken = String(name).split(/\s+/)[0];
      [
        name,
        firstToken,
        createSafePlantFilename(name),
        createSafePlantFilename(firstToken),
      ].forEach((candidate) => addBaseEntry(baseEntryMap, candidate, displayBase));
    });
    if (scientificBase) {
      addBaseEntry(baseEntryMap, scientificBase, plantName || scientificName || scientificBase);
    }
    const baseEntries = Array.from(baseEntryMap.values());
    const images = [];
    const flowerSuffixes = PLANT_IMAGE_SUFFIXES.filter(({ label }) => label === '花');
    const otherSuffixes = PLANT_IMAGE_SUFFIXES.filter(({ label }) => label !== '花');
    const suffixes = [...flowerSuffixes, { suffix: '', label: '全体' }, ...otherSuffixes];
    const addedNames = new Set();
    const addedSlots = new Set();

    const has = (fullName) => nameIndexSet.has(fullName);
    const baseUrl = getAssetBase();

    const resolveNameWithIndex = (base, suffix) => {
      if (!suffix) return has(base) ? base : null;
      const suffixCore = suffix.startsWith('_') ? suffix.slice(1) : suffix;
      const candidates = new Set();
      if (suffix.startsWith('_')) {
        candidates.add(`${base}${suffix}`);             // ASCII underscore
        candidates.add(`${base}＿${suffixCore}`);       // Full-width underscore
        if (suffixCore) candidates.add(`${base}${suffixCore}`); // No underscore
      } else {
        candidates.add(`${base}${suffix}`);
        if (suffixCore && suffixCore !== suffix) candidates.add(`${base}${suffixCore}`);
      }
      const hit = Array.from(candidates).find(name => has(name));
      return hit || null;
    };

    const buildCandidates = (name) => {
      const encodedName = encodeURIComponent(name);
      const extensions = ['.jpg', '.JPG', '.jpeg', '.JPEG', '.png', '.PNG', '.webp', '.WEBP'];
      const originalCandidates = extensions.map((ext) => `${baseUrl}images/plants/${encodedName}${ext}`);
      const variations = [
        `${baseUrl}images/resized/plants/${encodedName}.1024.jpg`,
        `${baseUrl}images/resized/plants/${encodedName}.1024.webp`,
        `${baseUrl}images/resized/plants/${encodedName}.1024.avif`,
        `${baseUrl}images/resized/plants/${encodedName}.640.jpg`,
        `${baseUrl}images/resized/plants/${encodedName}.640.webp`,
        ...originalCandidates,
      ];
      return Array.from(new Set(variations.filter(Boolean)));
    };

    const buildOriginalCandidates = (name) => {
      const encodedName = encodeURIComponent(name);
      const extensions = ['.jpg', '.JPG', '.jpeg', '.JPEG', '.png', '.PNG', '.webp', '.WEBP'];
      return [
        `${baseUrl}images/resized/plants/${encodedName}.1024.jpg`,
        `${baseUrl}images/resized/plants/${encodedName}.1024.webp`,
        `${baseUrl}images/resized/plants/${encodedName}.1024.avif`,
        ...extensions.map((ext) => `${baseUrl}images/plants/${encodedName}${ext}`),
      ];
    };

    const buildLabelFromSuffix = (suffix, fallback = '画像') => {
      if (!suffix) return '全体';
      const trimmed = String(suffix).replace(/^[_＿]+/, '');
      if (!trimmed) return '全体';
      return trimmed.replace(/[_＿]+/g, '・') || fallback;
    };

    const buildSlotKey = (base, label, appliedSuffix = '') => {
      const baseKey = String(base || plantName || '').trim();
      const slotLabel = String(label || buildLabelFromSuffix(appliedSuffix || '') || '全体')
        .replace(/[_＿]+/g, '・')
        .trim();
      return `${baseKey}::${slotLabel}`;
    };

    const pushImage = (finalName, base, label, appliedSuffix = '', customCandidates = null) => {
      if (!finalName || addedNames.has(finalName)) return;
      const resolvedLabel = label || buildLabelFromSuffix(appliedSuffix || '');
      const slotKey = buildSlotKey(base, resolvedLabel, appliedSuffix);
      if (addedSlots.has(slotKey)) return;
      addedNames.add(finalName);
      addedSlots.add(slotKey);
      const candidateList = Array.isArray(customCandidates) && customCandidates.length
        ? customCandidates
        : buildCandidates(finalName);
      images.push({
        label: resolvedLabel,
        alt: `${base}${appliedSuffix ? ` (${label || buildLabelFromSuffix(appliedSuffix || '')})` : ''}`,
        slotKey,
        candidates: candidateList.slice(0, 12),
        originalCandidates: buildOriginalCandidates(finalName).slice(0, 8),
      });
    };

    baseEntries.forEach(({ lookupBase, displayBase }) => {
      suffixes.forEach(({ suffix, label }) => {
        const finalName = resolveNameWithIndex(lookupBase, suffix);
        if (finalName && has(finalName)) {
          const appliedSuffix = finalName.startsWith(lookupBase) ? finalName.slice(lookupBase.length) : '';
          pushImage(finalName, displayBase, label, appliedSuffix);
        }
      });
      // Include additional suffix variants present in the index (e.g., _紅葉)
      nameIndex
        .filter((name) => plantImageNameMatchesBase(name, lookupBase))
        .forEach((name) => {
          if (addedNames.has(name)) return;
          const suffixPart = name.startsWith(lookupBase) ? name.slice(lookupBase.length) : '';
          const label = buildLabelFromSuffix(suffixPart, '画像');
          pushImage(name, displayBase, label, suffixPart);
        });
    });
    return images;
  };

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

  // (no sticky tabs; aligns with insect page)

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
      const isTaxonList = isFamily || isOrder || isGenus;
      const shouldIndex =
        isTaxonList ||
        (Array.isArray(hostPlantInsects) && hostPlantInsects.length > 0) ||
        (Array.isArray(flowerVisitInsects) && flowerVisitInsects.length > 0) || deadLeafInsects.length > 0
        || collectionInsects.length > 0;
      setRobotsMetaContent(shouldIndex ? INDEX_FOLLOW_ROBOTS : NOINDEX_FOLLOW_ROBOTS);
    } catch {}
  }, [insectPartitionsReady, isFamily, isOrder, isGenus, hostPlantInsects, flowerVisitInsects, deadLeafInsects, collectionInsects.length, canonicalHref, generatedSeoRoute]);

  // Load classification: prefer lite JSON, fallback to CSV
  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    const isTaxonListPage = isFamily || isOrder || isGenus;
    const loadFromLite = async () => {
      try {
        const res = await fetch(`${base}assets/data-lite/ylist-lite.json${import.meta.env.DEV ? `?v=${Date.now()}` : ''}`, { cache: import.meta.env.DEV ? 'no-store' : 'default' });
        if (!res.ok) return false;
        const lite = await res.json();
        const plants = lite?.plants || {};
        const aliasToCanonical = lite?.aliasToCanonical || {};
        const target = decodedPlantName;
        const normalizedTarget = normalizePlantName(target);
        if (!isTaxonListPage) {
          const detailName = plantDetails[target]
            ? target
            : (normalizedTarget && plantDetails[normalizedTarget] ? normalizedTarget : '');
          const exactDetail = detailName ? plantDetails[detailName] : null;
          if (exactDetail) {
            setTaxonomy({
              familyJp: exactDetail.familyName || exactDetail.family || '',
              familyEn: exactDetail.familyLatin || '',
              orderJp: exactDetail.order || '',
              orderEn: exactDetail.orderLatin || '',
              genus: exactDetail.genusScientificName || exactDetail.genus || '',
              scientificName: exactDetail.scientificName || ''
            });
            setCanonicalName(detailName);
            const aliasesRaw = exactDetail.aliases || exactDetail.aliasNames;
            const aliases = Array.isArray(aliasesRaw)
              ? aliasesRaw.filter(a => a && a !== detailName)
              : [];
            setAliasNames(aliases);
            if (
              (rawDecodedPlantName && rawDecodedPlantName !== target) ||
              (detailName && detailName !== target)
            ) {
              navigate(buildPlantPath(detailName || target, locale), { replace: true, state: location.state });
            }
            return true;
          }

          const lookupCandidates = Array.from(new Set([target, normalizedTarget].filter(Boolean)));
          let canonical = '';
          for (const candidate of lookupCandidates) {
            if (plants[candidate]) {
              canonical = candidate;
              break;
            }
            if (aliasToCanonical[candidate]) {
              canonical = aliasToCanonical[candidate];
              break;
            }
          }
          const info = canonical ? plants[canonical] : null;
          if (!info) return false;
          setTaxonomy({
            familyJp: info.familyJp || '',
            familyEn: info.familyEn || '',
            orderJp: info.orderJp || '',
            orderEn: info.orderEn || '',
            genus: '',
            scientificName: info.scientificName || ''
          });
          setCanonicalName(canonical || '');
          const aliases = Array.isArray(info.aliases) ? info.aliases.filter(a => a && a !== canonical) : [];
          setAliasNames(aliases);
          // If the URL contained stray characters or an alias, redirect to canonical clean URL
          // （ビルド時の静的ページがこの名前で作られているときは、別名でも移動しない）
          if (
            !isPrerenderedHeadFor(absUrl(buildPlantPath(target, locale))) && (
              (rawDecodedPlantName && rawDecodedPlantName !== target) ||
              (normalizedTarget && normalizedTarget !== target) ||
              (canonical && canonical !== target)
            )
          ) {
            navigate(buildPlantPath(canonical || target, locale), { replace: true, state: location.state });
          }
          return true;
        }
        // taxon pages: use familiesMap/ordersMap if available
        if (isFamily) {
          const members = (lite.familiesMap && lite.familiesMap[target]) ? lite.familiesMap[target] : [];
          if (Array.isArray(members) && members.length > 0) {
            setTaxonomy({ familyJp: target, familyEn: '', orderJp: '', orderEn: '', genus: '', scientificName: '' });
            setClassificationMembers(members.slice().sort((a,b)=> a.localeCompare(b,'ja')));
            return true;
          }
        }
        if (isOrder) {
          const members = (lite.ordersMap && lite.ordersMap[target]) ? lite.ordersMap[target] : [];
          if (Array.isArray(members) && members.length > 0) {
            setTaxonomy({ familyJp: '', familyEn: '', orderJp: target, orderEn: '', genus: '', scientificName: '' });
            setClassificationMembers(members.slice().sort((a,b)=> a.localeCompare(b,'ja')));
            return true;
          }
        }
        if (isGenus) {
          const genusMapping = await fetchGenusMapping(base);
          const candidates = buildGenusCandidates(target);
          let mappingEntry = null;
          for (const key of candidates) {
            if (genusMapping && genusMapping[key]) {
              mappingEntry = genusMapping[key];
              break;
            }
          }
          let genusLatin = mappingEntry?.scientificName || '';
          let genusFamily = mappingEntry?.family || '';
          const detailCandidates = candidates.map(key => plantDetails[key]).filter(Boolean);
          detailCandidates.forEach(detail => {
            if (!genusLatin && detail?.genusScientificName) genusLatin = detail.genusScientificName;
            if (!genusLatin && detail?.scientificName) {
              const first = String(detail.scientificName).split(' ')[0];
              if (first) genusLatin = first;
            }
            if (!genusFamily && detail?.genusFamily) genusFamily = detail.genusFamily;
            if (!genusFamily && detail?.family && detail.family !== '不明') genusFamily = detail.family;
          });
          const normalizedLatin = (genusLatin || '').trim();
          const memberSet = new Set();
          if (normalizedLatin) {
            Object.entries(plants).forEach(([name, info]) => {
              const sci = info?.scientificName || '';
              const genus = (sci.split(/\s+/)[0] || '').trim();
              if (genus === normalizedLatin) memberSet.add(name.trim());
            });
            if (memberSet.size === 0) {
              Object.entries(plantDetails || {}).forEach(([name, detail]) => {
                const genusCandidate = (detail?.genusScientificName || detail?.genus || '').trim();
                if (genusCandidate && genusCandidate === normalizedLatin) memberSet.add(name);
              });
            }
          }
          const members = Array.from(memberSet).sort((a, b) => a.localeCompare(b, 'ja'));
          if (members.length > 0) {
            const first = plants[members[0]] || {};
            setTaxonomy({
              familyJp: (genusFamily || first.familyJp || '').trim(),
              familyEn: (first.familyEn || '').trim(),
              orderJp: (first.orderJp || '').trim(),
              orderEn: (first.orderEn || '').trim(),
              genus: normalizedLatin,
              scientificName: normalizedLatin
            });
            setClassificationMembers(members);
            return true;
          }
          if (genusFamily || normalizedLatin) {
            setTaxonomy(prev => ({
              familyJp: (genusFamily || prev.familyJp || '').trim(),
              familyEn: prev.familyEn || '',
              orderJp: prev.orderJp || '',
              orderEn: prev.orderEn || '',
              genus: normalizedLatin || prev.genus || '',
              scientificName: normalizedLatin || prev.scientificName || ''
            }));
          }
        }
        return false;
      } catch {
        return false;
      }
    };

    const loadFromCsv = async () => {
      const url = `${base}20210514YList_download.csv`;
      const text = await fetch(url).then(r => r.text());
        const res = Papa.parse(text, { header: true, skipEmptyLines: true });
        const rows = res.data || [];
        // Normalize column keys to trim BOM or spaces
        const normalizeKeys = (obj) => {
          const out = {};
          Object.keys(obj).forEach(k => {
            const nk = k.replace(/^\ufeff/, '').trim();
            out[nk] = obj[k];
          });
          return out;
        };

        const target = decodedPlantName;
        // Try exact match on 和名, then fallback to 別名に含む
        let hit = null;
        for (const row0 of rows) {
          const row = normalizeKeys(row0);
          if ((row['和名'] || '').trim() === target) { hit = row; break; }
        }
        if (!hit) {
          for (const row0 of rows) {
            const row = normalizeKeys(row0);
            const aliases = splitYListAliases(row['別名']);
            if (aliases.includes(target)) { hit = row; break; }
          }
        }

        // Support family/order pages when no exact plant hit (e.g., アカネ科, アブラナ目)
        if (!hit) {
          const findFamilyRow = (famJp) => {
            for (const row0 of rows) {
              const row = normalizeKeys(row0);
              const fam = (row['LAPGII::LAPG科名'] || row['LAPG 科名'] || row['Cronquist 科名'] || row['Engler 科名'] || '').trim();
              if (fam && fam === famJp) return row;
            }
            return null;
          };
          const findOrderRow = (ordJp) => {
            for (const row0 of rows) {
              const row = normalizeKeys(row0);
              const ord = (row['LAPGII::LAPG 目'] || row['LAPGII::LAPG Order'] || '').trim();
              if (ord && ord === ordJp) return row;
            }
            return null;
          };
          if (/科$/.test(target)) {
            const famRow = findFamilyRow(target);
            if (famRow) {
              const familyJp = target;
              const familyEn = (famRow['LAPGII::LAPG Family狭義'] || famRow['LAPGII::LAPG Family広義'] || famRow['LAPG Family'] || famRow['Cronquist family'] || famRow['Engler family'] || '').trim();
              const orderJp  = (famRow['LAPGII::LAPG 目'] || famRow['LAPGII::LAPG Order'] || '').trim();
              const orderEn  = (famRow['LAPGII::LAPG Order'] || '').trim();
              setTaxonomy({ familyJp, familyEn, orderJp, orderEn, genus: '', scientificName: '' });

              // Collect all plants in this family
              const members = Array.from(new Set(rows
                .map(normalizeKeys)
                .filter(r => ((r['LAPGII::LAPG科名'] || r['LAPG 科名'] || r['Cronquist 科名'] || r['Engler 科名'] || '').trim()) === familyJp)
                .map(r => (r['和名'] || '').trim())
                .filter(Boolean))
              ).sort((a,b) => a.localeCompare(b, 'ja'));
              setClassificationMembers(members);
            }
          } else if (/目$/.test(target)) {
            const ordRow = findOrderRow(target);
            if (ordRow) {
              const orderJp = target;
              const orderEn = (ordRow['LAPGII::LAPG Order'] || '').trim();
              setTaxonomy({ familyJp: '', familyEn: '', orderJp, orderEn, genus: '', scientificName: '' });

              // Collect all plants in this order
              const members = Array.from(new Set(rows
                .map(normalizeKeys)
                .filter(r => ((r['LAPGII::LAPG 目'] || r['LAPGII::LAPG Order'] || '').trim()) === orderJp)
                .map(r => (r['和名'] || '').trim())
                .filter(Boolean))
              ).sort((a,b) => a.localeCompare(b, 'ja'));
              setClassificationMembers(members);
            }
          } else if (isGenus) {
            const genusMapping = await fetchGenusMapping(base);
            const candidates = buildGenusCandidates(target);
            let mappingEntry = null;
            for (const key of candidates) {
              if (genusMapping && genusMapping[key]) {
                mappingEntry = genusMapping[key];
                break;
              }
            }
            let genusLatin = mappingEntry?.scientificName || '';
            let genusFamily = mappingEntry?.family || '';
            const detailCandidates = candidates.map(key => plantDetails[key]).filter(Boolean);
            detailCandidates.forEach(detail => {
              if (!genusLatin && detail?.genusScientificName) genusLatin = detail.genusScientificName;
              if (!genusLatin && detail?.scientificName) {
                const first = String(detail.scientificName).split(' ')[0];
                if (first) genusLatin = first;
              }
              if (!genusFamily && detail?.genusFamily) genusFamily = detail.genusFamily;
              if (!genusFamily && detail?.family && detail.family !== '不明') genusFamily = detail.family;
            });
            const normalizedLatin = (genusLatin || '').trim();
            const memberSet = new Set();
            let firstRowMatch = null;
            if (normalizedLatin) {
              rows.forEach(row0 => {
                const row = normalizeKeys(row0);
                const sciRaw = (row['学名'] || row['学名 withAuthor'] || '').trim();
                if (!sciRaw) return;
                const genusPart = (sciRaw.split(/\s+/)[0] || '').trim();
                if (genusPart === normalizedLatin) {
                  const jpName = (row['和名'] || '').trim();
                  if (jpName) memberSet.add(jpName);
                  if (!firstRowMatch) firstRowMatch = row;
                }
              });
            }
            if (memberSet.size === 0 && normalizedLatin) {
              Object.entries(plantDetails || {}).forEach(([name, detail]) => {
                const genusCandidate = (detail?.genusScientificName || detail?.genus || '').trim();
                if (genusCandidate && genusCandidate === normalizedLatin) memberSet.add(name);
              });
            }
            const members = Array.from(memberSet).sort((a, b) => a.localeCompare(b, 'ja'));
            if (members.length > 0) {
              const familyFromRow = firstRowMatch
                ? (firstRowMatch['LAPGII::LAPG科名'] || firstRowMatch['LAPG 科名'] || firstRowMatch['Cronquist 科名'] || firstRowMatch['Engler 科名'] || '').trim()
                : '';
              const orderFromRow = firstRowMatch
                ? (firstRowMatch['LAPGII::LAPG 目'] || firstRowMatch['LAPGII::LAPG Order'] || '').trim()
                : '';
              setTaxonomy({
                familyJp: (genusFamily || familyFromRow || '').trim(),
                familyEn: '',
                orderJp: orderFromRow,
                orderEn: '',
                genus: normalizedLatin,
                scientificName: normalizedLatin
              });
              setClassificationMembers(members);
            } else if (genusFamily || normalizedLatin) {
              setTaxonomy(prev => ({
                familyJp: (genusFamily || prev.familyJp || '').trim(),
                familyEn: prev.familyEn || '',
                orderJp: prev.orderJp || '',
                orderEn: prev.orderEn || '',
                genus: normalizedLatin || prev.genus || '',
                scientificName: normalizedLatin || prev.scientificName || ''
              }));
            }
          }
        }
        if (hit) {
          const familyJp = hit['LAPGII::LAPG科名'] || hit['LAPG 科名'] || hit['Cronquist 科名'] || hit['Engler 科名'] || '';
          const familyEn = hit['LAPGII::LAPG Family狭義'] || hit['LAPGII::LAPG Family広義'] || hit['LAPG Family'] || hit['Cronquist family'] || hit['Engler family'] || '';
          const orderJp  = hit['LAPGII::LAPG 目'] || hit['LAPGII::LAPG Order'] || '';
          const orderEn  = hit['LAPGII::LAPG Order'] || '';
          let sci = (hit['学名'] || '').trim();
          if (!sci) sci = (hit['学名 withAuthor'] || '').trim();
          let genus = '';
          if (sci) genus = (sci.split(/\s+/)[0] || '').trim();
          setTaxonomy({ familyJp: (familyJp||'').trim(), familyEn: (familyEn||'').trim(), orderJp: (orderJp||'').trim(), orderEn: (orderEn||'').trim(), genus, scientificName: sci });

          // 別名を保持して正規化に利用
          const canonical = (hit['和名'] || '').trim();
          const aliases = splitYListAliases(hit['別名']);
          setCanonicalName(canonical);
          setAliasNames(aliases);

          // もし別名で到達していたら正規の和名へリダイレクト（URL統一）
          // （ビルド時の静的ページがこの名前で作られているときは移動しない）
          if (
            canonical && canonical !== decodedPlantName && !/科$/.test(target) && !/目$/.test(target) &&
            !isPrerenderedHeadFor(absUrl(buildPlantPath(decodedPlantName, locale)))
          ) {
            navigate(buildPlantPath(canonical, locale), { replace: true, state: location.state });
          }
        }
      };

    (async () => {
      const ok = await loadFromLite();
      if (!ok) {
        try { await loadFromCsv(); } catch {}
      }
    })();
  }, [decodedPlantName, navigate, isFamily, isOrder, isGenus, locale, location.state, plantDetails, rawDecodedPlantName]);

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

  const isTaxonPage = isFamily || isOrder || isGenus;
  const hasRelatedInsects = classifiedInsects.length > 0;
  // 関連昆虫が1種もない植物では、「見つかりませんでした」より先に解説を出す
  const isProfileFirst = !hasRelatedInsects && insectPartitionsReady;
  const hasProfileSections = plantProfileFacts.length > 0 || details.floraOccurrences?.length > 0
    || additionalPlantProfileEntries.length > 0;
  const profileSections = (
    <>
      {/* 要約だけ存在する植物（構造化factsが0件）でも解説を出す。
          facts件数にセクション全体の表示を連動させない */}
      {plantProfileFacts.length > 0 && (
        <section id="plant-profile" className="scroll-mt-24" aria-labelledby="plant-profile-heading">
          <div className="rounded-card border border-line bg-surface p-5 shadow-e1">
            <h2 id="plant-profile-heading" className="mb-4 text-xl font-bold text-slate-800 dark:text-slate-100">
          {isEnglish ? 'Plant Profile' : '解説・植物情報'}
        </h2>
        {/* 解説文（テンプレート生成の要約）は下の項目一覧と同一情報の再掲で
            冗長だったため表示しない。項目のdlと出典のみを出す */}
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {plantProfileFacts.map((item) => (
            <div
              key={item.key}
              className={`border-b border-slate-200/70 pb-3 dark:border-slate-800 ${item.key === 'distinguishingFeatures' ? 'sm:col-span-2' : ''}`}
            >
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {item.label}
              </dt>
              <dd className="mt-1 text-sm leading-6 text-slate-800 dark:text-slate-100">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
            <SourceCitation
              sources={buildSourceLabel(plantProfile)}
              isEnglish={isEnglish}
              collapsible
              className="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800"
            />
          </div>
        </section>
      )}
      {details.floraOccurrences?.length > 0 && (
        <section className="rounded-card border border-line bg-surface p-5 shadow-e1" aria-labelledby="flora-occurrences-heading">
          <h2 id="flora-occurrences-heading" className="mb-3 text-xl font-bold text-slate-800 dark:text-slate-100">
            {isEnglish ? 'Flora survey records' : '植物相調査の記録'}
          </h2>
          <ul className="space-y-3 text-sm leading-6">
            {details.floraOccurrences.map(record => (
              <li key={record.id}>
                <span>{formatFloraOccurrence(record, locale)}</span>
                <a className="block text-emerald-800 underline dark:text-emerald-300" href={record.url}>{record.citation}</a>
                {record.supplementaryUrl && (
                  <a className="text-emerald-800 underline dark:text-emerald-300" href={record.supplementaryUrl}>
                    {isEnglish ? 'Additional source' : '補足資料'}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {additionalPlantProfileEntries.map((entry, index) => (
        <section
          id={`plant-profile-additional-${index + 1}`}
          key={entry.key}
          className="scroll-mt-24"
        >
          <div className="rounded-card border border-line bg-surface p-5 shadow-e1">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isEnglish ? 'Source-specific profile' : '出典上の別プロフィール'}
            </p>
            <h2 className="mb-4 text-xl font-bold text-slate-800 dark:text-slate-100">
              {isEnglish
                ? `Profile recorded as ${entry.sourcePlantName}`
                : `「${entry.sourcePlantName}」としての植物情報`}
            </h2>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {[...entry.identityFacts, ...entry.profileFacts].map((item) => (
                <div
                  key={item.key}
                  className={`border-b border-slate-200/70 pb-3 dark:border-slate-800 ${item.key === 'distinguishingFeatures' ? 'sm:col-span-2' : ''}`}
                >
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-sm leading-6 text-slate-800 dark:text-slate-100">
                    {item.isScientificName
                      ? formatPlantScientificNameReact(item.value)
                      : item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <SourceCitation
              sources={buildSourceLabel(entry.profile)}
              isEnglish={isEnglish}
              collapsible
              className="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800"
            />
          </div>
        </section>
      ))}
    </>
  );

  return (
    <div data-route-page className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* モバイルはヘッダー直下の余白を詰める（pt-3）。sm以上は従来の余白 */}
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
      <div className="mb-4 sm:mb-6 lg:mb-8">
        <DetailBackLink
          fallback={localizePath('/?tab=plants', locale)}
          isEnglish={isEnglish}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-semibold text-slate-700 hover:text-blue-800 dark:text-slate-200 dark:hover:text-blue-300"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </DetailBackLink>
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
      
      {/* モバイルは写真ファーストの1カラム。lg以上は写真を左に固定した2カラムにして、
          初期表示で種名が写真と同時に見えるようにする（昆虫詳細と統一） */}
      <div className={`mt-4 md:mt-6 mb-10 md:mb-12 ${hasPlantPhotos ? 'space-y-6 lg:grid lg:grid-cols-5 lg:items-start lg:gap-6 lg:space-y-0' : 'space-y-6'}`}>
        {/* 植物画像ギャラリー（昆虫ページと同様、写真を解説より先に出す） */}
        {hasPlantPhotos && (
          <section
            id="plant-photos"
            aria-label={isEnglish ? 'Plant photographs' : '植物の写真'}
            className="scroll-mt-24 lg:sticky lg:top-24 lg:col-span-3"
          >
            <PlantImageGallery images={plantImages} plantName={decodedPlantName} locale={locale} onUnavailable={handlePhotosUnavailable} />
          </section>
        )}

        {/* 情報セクション */}
        <div className="space-y-4 lg:col-span-2">
          {/* 概要セクション（和名＋学名のみ） */}
          <div id="basic-info" className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden p-6 scroll-mt-24">
          {/* 学名は単語間で自然に折り返す（nowrapだと長い亜種名でモバイル幅からはみ出す） */}
          <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100 text-left [overflow-wrap:anywhere]">
            {isEnglish
              ? formatPlantScientificNameReact(primaryPlantName, { allowWrap: true })
              : /^[\u3040-\u30ff\u3400-\u9fff]/.test(decodedPlantName)
                ? decodedPlantName
                : formatPlantScientificNameReact(displayLatin, { allowWrap: true })}
          </h1>
          {/* h1が和名フォールバックのときは「Japanese name: 同じ和名」の重複表示を避ける */}
          {isEnglish && japaneseReference && primaryPlantName !== decodedPlantName && (
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {japaneseReference}
            </div>
          )}
          {!isEnglish && displayAliasNames.length > 0 && (
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-medium">別名:</span> {displayAliasNames.join('、')}
            </div>
          )}
          {!isEnglish && plantScientificName && (
            <div className="mt-1 text-left text-slate-600 dark:text-slate-300 text-lg [overflow-wrap:anywhere]">
              {formatPlantScientificNameReact(plantScientificName, { allowWrap: true })}
            </div>
          )}
          </div>

          {isProfileFirst && profileSections}
        </div>
      </div>

      {/* 科／目ページ用：この分類に属する植物一覧 */}
      {classificationMembers && classificationMembers.length > 0 && (
        <section id="classification-members" className="mb-12 md:mb-16 lg:mb-20 scroll-mt-24">
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">
            {isEnglish
              ? (
                  <>
                    {(!isFamily && !isOrder && /[A-Za-z]/.test(primaryPlantName))
                      ? formatPlantScientificNameReact(primaryPlantName)
                      : primaryPlantName}
                    {` group plants (${classificationMembers.length})`}
                  </>
                )
              : `${isFamily ? 'この科に属する植物一覧' : isOrder ? 'この目に属する植物一覧' : 'この属に属する植物一覧'}（${classificationMembers.length}種）`}
          </h2>
          {(isOrder && classificationGroups && classificationGroups.length > 0) ? (
            <div className="space-y-6">
              {classificationGroups.map(group => (
                <div key={group.family}>
                  <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 mb-3">{group.family}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {group.members.map(name => (
                      <Link key={group.family + ':' + name} to={buildPlantPath(name, locale)} state={makeDetailLinkState(location)} title={name} className="inline-flex items-center px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors">
                        <span className="truncate">{name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {(showAllMembers ? classificationMembers : classificationMembers.slice(0, 48)).map((name) => (
                  <Link key={name} to={buildPlantPath(name, locale)} state={makeDetailLinkState(location)} title={name} className="inline-flex items-center px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-500 transition-colors">
                    <span className="truncate">{name}</span>
                  </Link>
                ))}
              </div>
              {classificationMembers.length > 48 && (
                <div className="mt-4 text-center">
                  <button
                    onClick={() => setShowAllMembers(s => !s)}
                    className="inline-flex items-center px-4 py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-200/70 dark:hover:bg-emerald-800/50 transition-colors"
                  >
                    {showAllMembers
                      ? isEnglish
                        ? 'Show less'
                        : '簡略表示'
                      : isEnglish
                        ? `Show ${classificationMembers.length - 48} more`
                        : `他${classificationMembers.length - 48}種を表示`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* この植物を利用する昆虫一覧（カード表示）。静的HTMLにも同じ一覧を出し、画面のJSが動いたときに下の解説がずれないようにする */}
      {(!firstPaint || (hasRelatedInsects && !isTaxonPage)) && (
      <div id="related-insects" className="mb-10 scroll-mt-24">
        {/* 記録があるときは「食草・寄主として利用する昆虫（◯種）」「訪花で利用する昆虫（◯種）」などを欄の見出しにする */}
        {!hasRelatedInsects && (
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-8 flex items-center">
            <svg className="w-8 h-8 mr-3 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            {isEnglish ? 'Related insects' : '関連する昆虫'}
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
                title={isEnglish ? 'Insects using this plant as a host' : '食草・寄主として利用する昆虫'}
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
                title={isEnglish ? 'Insects recorded as flower visitors' : '訪花で利用する昆虫'}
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
            {deadLeafInsects.length > 0 && (
              <section id="dead-leaf-insects" className="scroll-mt-24">
                <h2 className="mb-2 text-lg font-semibold text-amber-800 dark:text-amber-200">
                  {isEnglish ? 'Insects using dead leaves of this plant' : '枯れ葉を利用する昆虫'}{' '}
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

      <div id="share" className="mt-8">
        <div className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
          <div className="p-4 bg-gradient-to-r from-slate-100/70 to-slate-50/70 dark:from-slate-700/40 dark:to-slate-800/40 border-b border-slate-200/40 dark:border-slate-600/40">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              {isEnglish ? 'Share this page' : 'このページを共有'}
            </h2>
          </div>
          <div className="p-4 flex flex-wrap gap-3">
            {/* OS標準の共有シート。使えるスマホではこれだけを出し、使えないときや開けないときは下の3つを出す */}
            <NativeShareButton url={shareUrl} title={shareText} text={shareText} isEnglish={isEnglish}>
              {/* X (Twitter) シェアボタン */}
              <a
                href={shareXUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white hover:bg-gray-800 transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm"
                aria-label={isEnglish ? `Share ${primaryPlantName} on X` : `${decodedPlantName}をXで共有`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                {isEnglish ? 'Share on X' : 'Xで共有'}
              </a>

              {/* LINE シェアボタン */}
              <a
                href={shareLineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06C755] text-[#002d14] hover:bg-[#05b04c] transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm"
                aria-label={isEnglish ? `Share ${primaryPlantName} on LINE` : `${decodedPlantName}をLINEで共有`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
                </svg>
                {isEnglish ? 'Share on LINE' : 'LINEで共有'}
              </a>

              {/* リンクコピーボタン */}
              <button
                type="button"
                onClick={handleCopyShareLink}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm ${
                  copyFeedback === 'success'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : copyFeedback === 'error'
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-slate-600 hover:bg-slate-500'
                }`}
                aria-label={
                  copyFeedback === 'success'
                    ? isEnglish
                      ? 'Link copied'
                      : 'リンクをコピーしました'
                    : isEnglish
                      ? 'Copy link to clipboard'
                      : 'リンクをクリップボードにコピー'
                }
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                </svg>
                {copyFeedback === 'success'
                  ? isEnglish
                    ? 'Copied!'
                    : 'コピーしました！'
                  : copyFeedback === 'error'
                    ? isEnglish
                      ? 'Copy failed'
                      : 'コピー失敗'
                    : isEnglish
                      ? 'Copy link'
                      : 'リンクをコピー'}
              </button>
              {/* コピー結果をスクリーンリーダーにも通知する（ボタン文言の変化だけでは読まれない） */}
              <span role="status" aria-live="polite" className="sr-only">
                {copyFeedback === 'success'
                  ? (isEnglish ? 'Link copied to clipboard' : 'リンクをコピーしました')
                  : copyFeedback === 'error'
                    ? (isEnglish ? 'Failed to copy the link' : 'リンクのコピーに失敗しました')
                    : ''}
              </span>
            </NativeShareButton>
          </div>
        <ReportIssueLinks isEnglish={isEnglish} className="border-t border-slate-200/70 px-4 py-2 dark:border-slate-700/60" />
        </div>
      </div>

      {quizFocusHref && hostPlantInsects.length > 0 && (
        <Link
          to={quizFocusHref}
          className="mt-6 inline-flex min-h-11 items-center px-1 text-sm text-slate-600 underline underline-offset-4 hover:text-emerald-800 dark:text-slate-300 dark:hover:text-emerald-200"
        >
          {isEnglish ? 'Review linked insects in quiz' : 'この植物をクイズで復習'}
        </Link>
      )}

      {/* 関連する他の植物 - 一時的にコメントアウト */}
      {/* 
      <div className="mb-8">
        <RelatedPlants 
          currentPlant={decodedPlantName} 
          currentFamily={details.family}
          allInsects={allInsects}
        />
      </div>
      */}
      </>}
      </div>
    </div>
  );
};

export default HostPlantDetail;
