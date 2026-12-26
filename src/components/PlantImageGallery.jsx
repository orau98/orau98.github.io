import { useEffect, useRef, useState } from 'react';
import { MagnifyingGlassPlusIcon } from '@heroicons/react/24/outline';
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
      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-xl">
        {mainImage && (
          <button
            type="button"
            className="group relative block aspect-[4/3] w-full cursor-zoom-in bg-slate-100 focus-visible:outline-offset-[-4px] dark:bg-slate-900"
            onClick={() => handleImageClick(mainImage)}
            aria-label={isEnglish ? `Open enlarged photo of ${plantName || mainImage.label || mainImage.alt}` : `${plantName || mainImage.alt}の写真を拡大表示`}
          >
            <img
              src={mainImage.finalSrc}
              alt={isEnglish ? `${plantName || mainImage.label || mainImage.alt} photograph` : `${mainImage.alt}の写真`}
              width="1200"
              height="900"
              className="h-full w-full object-contain"
              onError={(event) => handleImageError(mainImage.id, event)}
              loading="eager"
              fetchPriority="high"
            />
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white group-hover:bg-black/80">
              <MagnifyingGlassPlusIcon className="h-4 w-4" aria-hidden="true" />
              {isEnglish ? 'Enlarge' : '拡大'}
            </span>
          </button>
        )}
        {availableImages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto p-2 sm:gap-3 sm:px-3 sm:py-2.5">
            {availableImages.map((image) => (
              <button
                key={image.id}
                type="button"
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border py-1 pl-1 pr-2 text-xs font-semibold sm:gap-2 sm:pr-3 sm:text-sm ${
                  mainImage?.id === image.id
                    ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300'
                    : 'border-line text-ink-muted hover:border-emerald-300'
                }`}
                onClick={() => setMainImage(image)}
                aria-pressed={mainImage?.id === image.id}
                aria-label={isEnglish ? `Show ${image.label} as the main image` : `${image.label}をメイン画像に表示`}
              >
                <img
                  src={image.finalSrc}
                  alt=""
                  width="400"
                  height="300"
                  className="h-9 w-12 rounded-lg bg-slate-100 object-contain sm:h-[54px] sm:w-[72px] dark:bg-slate-900"
                  onError={(event) => handleImageError(image.id, event)}
                  loading="lazy"
                />
                <span>{image.label}</span>
              </button>
            ))}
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
