import React, { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { UNMEASURED_COLUMN } from "../hooks/useCardColumn";
import { getAssetBase, getAssetVersionQuery } from "../utils/assetPaths";
import { countFittingNames, getNameLineWidths } from "../utils/cardNameFit";
import { buildJapaneseReferenceLabel } from "../utils/englishNaming";
import { FLOWER_STYLE, HOST_STYLE, buildMoreLabel } from "../utils/hostVisitStyle";
import {
  buildResponsivePicture,
  LIST_CARD_IMAGE_SIZES,
} from "../utils/imageSrcset";
import { isEnglishLocale } from "../utils/locale";
import { makeDetailLinkState } from "../utils/navState";
import { getPlantPrimaryName } from "../utils/plantListQuery";
import {
  formatPlantScientificNameReact,
  renderLocalizedScientificNameListReact,
} from "../utils/scientificNameFormatter.jsx";
import { buildPlantPath } from "../utils/siteTaxonomy";
import ImageWithFallback from "./ImageWithFallback";
import { Card } from "./ui";
import NoPhotoPlaceholder from "./ui/NoPhotoPlaceholder";

// column は一覧の1列の幅（useCardColumn）。名前は入るだけ出し、残りを必ず「他N種」と書くために使う
const HostPlantListItem = React.memo(
  ({
    plant,
    mothNames,
    relatedCount,
    plantDetails = {},
    insectDisplayNameMap = null,
    imageFilename,
    hasLarvalHost = false,
    hasFlowerVisit = false,
    locale = "ja",
    viewMode = "cards",
    column = UNMEASURED_COLUMN,
  }) => {
    const location = useLocation();
    const isEnglish = isEnglishLocale(locale);
    const [imageError, setImageError] = useState(false);

    const normalizedBase = getAssetBase();
    const assetVer = getAssetVersionQuery();
    const encoded = imageFilename ? encodeURIComponent(imageFilename) : "";
    const originalBaseUrl = `${normalizedBase}images/plants/`;
    const responsiveImage = imageFilename
      ? buildResponsivePicture({
          baseUrl: normalizedBase,
          folder: "plants",
          filename: imageFilename,
          // 一覧の2/3/4列幅または既存コンパクト画像の最大幅。
          sizes: viewMode === "compact" ? "96px" : LIST_CARD_IMAGE_SIZES,
          query: assetVer,
          sourceFormats: ["webp"],
        })
      : null;
    const originalFallbackUrls = imageFilename
      ? ["jpg", "JPG", "jpeg", "JPEG", "png", "PNG"].map(
          (ext) => `${originalBaseUrl}${encoded}.${ext}${assetVer}`,
        )
      : [];
    const primaryImageSrc = responsiveImage?.src || originalFallbackUrls[0] || "";
    const fallbackImageCandidates = imageFilename
      ? Array.from(new Set([
          responsiveImage?.src,
          ...originalFallbackUrls,
        ].filter(Boolean)))
      : [];

    React.useEffect(() => {
      setImageError(false);
    }, [imageFilename, responsiveImage?.src, responsiveImage?.srcSet]);

    const totalCount =
      Number.isFinite(relatedCount) && relatedCount >= 0
        ? relatedCount
        : mothNames.length;
    const isCompact = viewMode === "compact";
    const insectCountLabel = isEnglish ? `${totalCount} insect species` : `昆虫 ${totalCount}種`;
    const hasPhoto = Boolean(imageFilename) && !imageError;
    const insectNames = useMemo(
      () =>
        mothNames
          .slice(0, 4)
          .map((name) =>
            isEnglish ? insectDisplayNameMap?.get(name) || name : name,
          )
          .filter(Boolean),
      [mothNames, insectDisplayNameMap, isEnglish],
    );
    const moreLabel = (count) => `${isEnglish ? ' ' : '…'}${buildMoreLabel(count, isEnglish)}`;
    const visibleInsectCount = countFittingNames(insectNames, {
      lineWidths: getNameLineWidths(column.width, isCompact
        ? { lines: 1, chrome: column.isWide ? 8.375 : 7.375, textSize: 0.875 }
        : column.isWide
          ? { lines: 3, chrome: 2.125, lead: 1.75, indent: true, textSize: 0.875 }
          : { lines: 1, chrome: 1.375, lead: 1.625, textSize: 0.75 }),
      total: totalCount,
      separator: isEnglish ? ', ' : '、',
      moreLabel,
    });
    const extraCount = Math.max(0, totalCount - visibleInsectCount);
    const insectSummary = (
      <>
        {renderLocalizedScientificNameListReact(insectNames.slice(0, visibleInsectCount), locale)}
        {extraCount > 0 && <span className="whitespace-nowrap">{moreLabel(extraCount)}</span>}
      </>
    );
    const detail = plantDetails[plant] || {};
    const plantName = getPlantPrimaryName(plant, plantDetails, isEnglish);
    // 見出しでは末尾の「(◯◯科)」を落とす（科名は secondaryName に別途表示され二重になるため）
    const primaryName = isEnglish
      ? plantName
      : plantName.replace(/\s*[（(][^）)]*科[^）)]*[）)]\s*$/, '').trim() || plantName;
    const secondaryName = isEnglish ? buildJapaneseReferenceLabel(plant) : detail.familyName;

    if (isCompact) {
      return (
        <Card as="article" interactive className="group list-none overflow-hidden hover:border-emerald-400/60 dark:hover:border-emerald-500/60">
          <Link
            to={buildPlantPath(plant, locale)}
            state={makeDetailLinkState(location, { setFromList: true })}
            className="flex gap-3 p-3"
          >
            <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900 sm:h-24 sm:w-24">
              {hasPhoto ? (
                <ImageWithFallback
                  src={primaryImageSrc}
                  srcSet={responsiveImage?.srcSet}
                  sizes={responsiveImage?.sizes}
                  sources={responsiveImage?.sources}
                  candidates={fallbackImageCandidates}
                  subject="sprout"
                  errorLabel={isEnglish ? "No image" : "画像なし"}
                  alt={isEnglish ? `${primaryName} photograph` : `${plant}の写真`}
                  width="120"
                  height="120"
                  className="h-full w-full"
                  fit="contain"
                  loading="lazy"
                  decoding="async"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-500/70 dark:text-emerald-300/70">
                  <NoPhotoPlaceholder subject="sprout" size="sm" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="line-clamp-1 text-base font-bold text-emerald-800 dark:text-emerald-200">
                    {isEnglish && detail.scientificName ? formatPlantScientificNameReact(primaryName) : primaryName}
                  </h3>
                  {secondaryName && (
                    <p className="line-clamp-1 text-sm text-emerald-700 dark:text-emerald-400">
                      {secondaryName}
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                  {isEnglish ? `${totalCount} insects` : `昆虫 ${totalCount}種`}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {hasLarvalHost && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    {isEnglish ? "Host plant" : "食草"}
                  </span>
                )}
                {hasFlowerVisit && (
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                    {isEnglish ? "Flower visit" : "訪花"}
                  </span>
                )}
                <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${imageFilename ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>
                  {imageFilename ? (isEnglish ? "Photo" : "写真") : (isEnglish ? "No image listed" : "画像未掲載")}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{insectSummary}</p>
            </div>
          </Link>
        </Card>
      );
    }

    return (
      <article className="group relative h-full overflow-hidden rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-400/60 dark:hover:border-emerald-500/60 transition-all duration-300 ease-out hover:shadow-xl hover:shadow-emerald-500/15 dark:hover:shadow-emerald-500/10 hover:-translate-y-1 transform shadow-sm list-none">
        {/* ホバー時のグラデーションオーバーレイ */}
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10 rounded-xl" />
        <Link
          to={buildPlantPath(plant, locale)}
          state={makeDetailLinkState(location, { setFromList: true })}
          className="block relative z-0 h-full"
        >
          <div className="flex flex-col h-full">
            {/* 写真は、ある植物だけカードの幅いっぱいに出す。写真のない植物は名前から始める */}
            {hasPhoto && (
              <div className="w-full relative overflow-hidden rounded-t-[10px] -mx-[2px] -mt-[2px]">
                <div className="relative w-full aspect-[4/3] bg-slate-100 dark:bg-slate-900">
                  <ImageWithFallback
                    src={primaryImageSrc}
                    srcSet={responsiveImage?.srcSet}
                    sizes={responsiveImage?.sizes}
                    sources={responsiveImage?.sources}
                    candidates={fallbackImageCandidates}
                    subject="sprout"
                    errorLabel={isEnglish ? "No image" : "画像なし"}
                    alt={isEnglish ? `${primaryName} photograph` : `${plant}の写真`}
                    width="800"
                    height="600"
                    className="w-full h-full"
                    fit="contain"
                    loading="lazy"
                    decoding="async"
                    onError={() => {
                      setImageError(true);
                    }}
                  />
                </div>

                {/* Species count badge */}
                <div className="absolute top-2 right-2">
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-500/90 text-white backdrop-blur-sm shadow-sm">
                    <svg
                      className="w-3 h-3 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                      />
                    </svg>
                    {insectCountLabel}
                  </span>
                </div>
              </div>
            )}

            {/* Enhanced Content section */}
            <div className="flex flex-col flex-grow p-2.5 sm:p-4">
              <div className="mb-1.5 sm:mb-3">
                <h3 className="mb-1 line-clamp-1 text-sm font-bold leading-tight tracking-tight text-emerald-800 dark:text-emerald-200 sm:line-clamp-none sm:text-lg">
                  {isEnglish && detail.scientificName
                    ? formatPlantScientificNameReact(primaryName)
                    : primaryName}
                </h3>
                {secondaryName && (
                  <p className="line-clamp-1 text-[11px] leading-relaxed text-emerald-700 dark:text-emerald-400 sm:line-clamp-none sm:text-sm">
                    {secondaryName}
                  </p>
                )}
                {(!hasPhoto || hasLarvalHost || hasFlowerVisit) && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {/* 昆虫の種数は写真の右上に重ねている。写真のない植物ではここに出す */}
                    {!hasPhoto && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                        {insectCountLabel}
                      </span>
                    )}
                    {hasLarvalHost && (
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${HOST_STYLE.badge} border border-emerald-200/60 dark:border-emerald-700/50`}>
                        <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                          <path d="M8 1C5.5 1 3.5 3 3.5 5.5c0 1.2.4 2.3 1.1 3.1L3 12h10l-1.6-3.4c.7-.8 1.1-1.9 1.1-3.1C12.5 3 10.5 1 8 1zm0 1.5c1.7 0 3 1.3 3 3S9.7 8.5 8 8.5 5 7.2 5 5.5s1.3-3 3-3z"/>
                        </svg>
                        {isEnglish ? "Host plant" : "食草"}
                      </span>
                    )}
                    {hasFlowerVisit && (
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${FLOWER_STYLE.badge} border border-rose-200/60 dark:border-rose-700/50`}>
                        <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                          <path d="M8 2a1 1 0 0 1 .894.553l1.382 2.764 3.09.447a1 1 0 0 1 .553 1.706L11.5 9.763l.528 3.078a1 1 0 0 1-1.45 1.054L8 12.347l-2.578 1.548a1 1 0 0 1-1.45-1.054l.528-3.078-2.419-2.293a1 1 0 0 1 .553-1.706l3.09-.447L7.106 2.553A1 1 0 0 1 8 2z"/>
                        </svg>
                        {isEnglish ? "Flower visit" : "訪花"}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-auto space-y-1.5 sm:space-y-2">
                <div className="flex items-start space-x-1.5 text-xs sm:space-x-2 sm:text-sm">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 flex-shrink-0 mt-0.5">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 512 512">
                      <path d="M243.695,179.339c0.703,4.906,5.813,7.438,7.719,1.406c1.891-6.031-4.828-17.219-22.219-36.531c-14.828-16.484-35.625-39.391-23.844-51.578c14.609-10.078,8.469-27.75-4.172-29.469c-11.313-1.516-21.609,13.578-15.031,38.703C192.711,126.964,241.695,165.292,243.695,179.339z"/>
                      <path d="M445.898,83.886c-74.469,0-160.703,89.859-174.516,111.078c-3.594-4.578-9.109-7.578-15.375-7.578c-6.281,0-11.797,3-15.391,7.578C226.805,173.73,140.57,83.886,66.102,83.886c-76.828,0-70.547,68.984-59.578,112.891c10.969,43.922,56.453,92.516,106.609,94.094c-56.438,25.078-61.141,89.375-43.891,119.156c16.359,28.25,103.266,92.016,167.156-50.296v29.141c0,10.813,8.781,19.593,19.609,19.593c10.813,0,19.594-8.781,19.594-19.593v-29.156c63.891,142.328,150.813,78.562,167.156,50.312c17.25-29.781,12.547-94.078-43.891-119.156c50.172-1.578,95.641-50.172,106.609-94.094C516.445,152.871,522.727,83.886,445.898,83.886z"/>
                      <path d="M268.305,179.339c2-14.047,50.984-52.375,57.563-77.469c6.563-25.125-3.734-40.219-15.047-38.703c-12.641,1.719-18.766,19.391-4.172,29.469c11.781,12.188-9.016,35.094-23.844,51.578c-17.391,19.313-24.109,30.5-22.219,36.531C262.492,186.777,267.602,184.246,268.305,179.339z"/>
                    </svg>
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 leading-snug">{insectSummary}</span>
                </div>
              </div>
            </div>
          </div>
        </Link>
      </article>
    );
  },
);

export default HostPlantListItem;
