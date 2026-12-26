import { useEffect, useRef, useState } from 'react';
import ImageModal from './ImageModal';
import { isEnglishLocale } from '../utils/locale';
import { preparePlantGalleryImages } from '../utils/plantGalleryImages.js';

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

export default PlantImageGallery;
