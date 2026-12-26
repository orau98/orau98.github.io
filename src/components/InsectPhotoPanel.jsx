import ImageWithFallback from './ImageWithFallback';
import InstagramEmbed from './InstagramEmbed';
import InstagramIcon from './InstagramIcon';
import { resolvePlaceholderSubject } from '../utils/placeholderSubject';
import { formatInsectScientificNameReact } from '../utils/scientificNameFormatter.jsx';

/**
 * 昆虫ページの写真（Instagramの投稿がある種は、写真の代わりに投稿）。
 * 写真は useInsectDetailPhotos で選んだもの。押すと onEnlarge(何枚目か。主写真が0) を呼ぶ。
 */
const InsectPhotoPanel = ({
  moth,
  routeType,
  primaryName,
  japaneseReference,
  hasInstagramPost,
  mainImageProps,
  fallbackImageCandidates,
  additionalImageProps,
  canEnlarge,
  onEnlarge,
  initiallyVisible,
  isEnglish,
}) => {
  const subject = resolvePlaceholderSubject(moth.type || routeType);
  return (
    <div id="plant-photos" className="lg:sticky lg:top-24 lg:col-span-3">
      <div>
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl shadow-xl overflow-hidden border border-slate-200/70 dark:border-slate-700/50">
          {hasInstagramPost ? (
            <div className="p-3">
              <InstagramEmbed url={moth.instagramUrl} />
            </div>
          ) : (
            <div className="relative aspect-[4/3] bg-blue-50 dark:bg-blue-900/20 group overflow-hidden">
              <ImageWithFallback
                initiallyVisible={initiallyVisible}
                src={mainImageProps.src}
                srcSet={mainImageProps.srcSet}
                sizes={mainImageProps.sizes}
                sources={mainImageProps.sources}
                subject={subject}
                alt={isEnglish
                  ? `${primaryName} photograph`
                  : moth.classification?.familyJapanese
                    ? `${moth.name}（${moth.scientificName}）の写真 - ${moth.classification.familyJapanese}に属する昆虫`
                    : `${moth.name}（${moth.scientificName}）の写真`}
                width="1200"
                height="900"
                className="w-full h-full"
                imgClassName="transition-all duration-700 group-hover:scale-105"
                candidates={fallbackImageCandidates}
                fallbackSrc={null}
                loading="eager"
                fetchPriority="high"
                errorLabel={isEnglish ? 'No image' : '画像なし'}
              />

              {/* Elegant gradient overlay on hover */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>

              {/* Moth name overlay */}
              {/* h1より前に出る画像オーバーレイのラベルは見出しにしない（h3だと見出し階層が逆転する） */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 transform translate-y-full group-hover:translate-y-0 transition-transform duration-500 pointer-events-none">
                <p className="text-white font-bold text-lg drop-shadow-lg">
                  {primaryName}
                </p>
                <p className="text-white/90 text-sm drop-shadow-md">
                  {isEnglish
                    ? (japaneseReference || moth.scientificName)
                    : formatInsectScientificNameReact(moth.scientificName)}
                </p>
              </div>

              {/* タップ/クリックで拡大（植物ページと同じライトボックス） */}
              {canEnlarge && (
                <button
                  type="button"
                  onClick={() => onEnlarge(0)}
                  className="absolute inset-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-inset"
                  aria-label={isEnglish ? 'Enlarge photo' : '写真を拡大表示'}
                >
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm sm:opacity-0 sm:transition-opacity sm:duration-300 sm:group-hover:opacity-100">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M10 7v6m-3-3h6m4 0a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    {isEnglish ? 'Zoom' : '拡大'}
                  </span>
                </button>
              )}
            </div>
          )}

          {!hasInstagramPost && additionalImageProps.length > 0 && (
            <div className="grid grid-cols-2 gap-3 p-3 bg-white/80 dark:bg-slate-800/80 sm:grid-cols-3">
              {additionalImageProps.map((image, index) => (
                <button
                  key={image.base}
                  type="button"
                  onClick={() => onEnlarge(index + 1)}
                  className="cursor-zoom-in rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  aria-label={isEnglish
                    ? `Enlarge photograph ${index + 2}`
                    : `写真${index + 2}を拡大表示`}
                >
                  <ImageWithFallback
                    initiallyVisible={initiallyVisible}
                    src={image.src}
                    srcSet={image.srcSet}
                    sizes={image.sizes}
                    sources={image.sources}
                    subject={subject}
                    alt={isEnglish
                      ? `${primaryName} photograph ${index + 2}`
                      : `${moth.name}（${moth.scientificName}）の写真 ${index + 2}`}
                    className="aspect-[4/3] w-full rounded-xl"
                    imgClassName="transition-transform duration-500 hover:scale-105"
                    fit="cover"
                    fallbackSrc={null}
                    loading="lazy"
                    errorLabel={isEnglish ? 'No image' : '画像なし'}
                  />
                </button>
              ))}
            </div>
          )}

          {hasInstagramPost && (
            <div className="p-4">
              <div className="flex items-center justify-end mb-4">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                  <InstagramIcon className="w-4 h-4 mr-2" />
                  Instagram
                </span>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-200/50 dark:border-slate-700/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <InstagramIcon className="w-4 h-4 text-blue-500" />
                    <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                      {isEnglish ? 'Instagram post' : 'Instagram投稿'}
                    </span>
                  </div>
                  <a
                    href={moth.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium hover:underline"
                  >
                    {isEnglish ? 'Open post ->' : '投稿を見る →'}
                  </a>
                </div>
                {moth.instagramDate && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                    <span className="font-medium">{isEnglish ? 'Posted:' : '投稿日:'}</span> {moth.instagramDate}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InsectPhotoPanel;
