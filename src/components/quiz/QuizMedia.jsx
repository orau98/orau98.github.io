// 出題の写真（PromptMedia）と、答え合わせで昆虫と植物を見比べる写真（FeedbackPhotoPair）。
// 写真がない種は、代わりの絵を同じ大きさの枠に出す
import { useMemo } from 'react';
import useInsectImageCandidates from '../../hooks/useInsectImageCandidates';
import { getAssetBase } from '../../utils/assetPaths';
import { buildResponsivePicture } from '../../utils/imageSrcset';
import { resolvePlaceholderSubject } from '../../utils/placeholderSubject';
import { resolveQuizPlantImageFilename } from '../../utils/quizPlantImage';
import ImageWithFallback from '../ImageWithFallback';
import NoPhotoPlaceholder from '../ui/NoPhotoPlaceholder';

const PlantMedia = ({ plantName, plantDetails, plantImageFilenames, isEnglish, variant = 'default' }) => {
  const filename = resolveQuizPlantImageFilename({ plantName, plantDetails, plantImageFilenames });
  const normalizedBase = getAssetBase();
  const encodedFilename = filename ? encodeURIComponent(filename) : '';
  const originalCandidates = filename
    ? ['jpg', 'JPG', 'jpeg', 'JPEG', 'png', 'PNG'].map(
        (ext) => `${normalizedBase}images/plants/${encodedFilename}.${ext}`,
      )
    : [];
  const picture = filename
    ? buildResponsivePicture({
        baseUrl: normalizedBase,
        folder: 'plants',
        filename,
        sizes: '(max-width: 768px) 100vw, 42vw',
        sourceFormats: ['webp'],
      })
    : null;
  const fallbackCandidates = filename
    ? Array.from(new Set([
        picture?.src,
        ...originalCandidates,
      ].filter(Boolean)))
    : [];

  return (
    <div className={`relative overflow-hidden rounded-lg bg-emerald-100 dark:bg-emerald-950/60 ${
      variant === 'photo' ? 'aspect-[16/10] lg:aspect-[4/3]' : 'aspect-[16/9] sm:aspect-[4/3]'
    }`}
    >
      {filename ? (
        <ImageWithFallback
          src={picture.src || originalCandidates[0]}
          candidates={fallbackCandidates}
          subject="sprout"
          alt={isEnglish ? `${plantName} photograph` : `${plantName}の写真`}
          width="800"
          height="600"
          className="h-full w-full"
          imgClassName="object-center"
          fit="cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-emerald-700/80 dark:text-emerald-200/80">
          <NoPhotoPlaceholder subject="sprout" size="lg" label={isEnglish ? 'No photo' : '写真なし'} />
        </div>
      )}
    </div>
  );
};

const InsectMedia = ({ insect, isEnglish, variant = 'default' }) => {
  const { getImageCandidates, placeholderSrc } = useInsectImageCandidates();
  const candidates = useMemo(() => getImageCandidates(insect), [getImageCandidates, insect]);
  return (
    <div className={`relative overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800 ${
      variant === 'photo' ? 'aspect-[16/10] lg:aspect-[4/3]' : 'aspect-[16/9] sm:aspect-[4/3]'
    }`}
    >
      {candidates.length > 0 ? (
        <ImageWithFallback
          src={candidates[0]}
          candidates={candidates.slice(1)}
          fallbackSrc={placeholderSrc}
          subject={resolvePlaceholderSubject(insect?.type)}
          alt={isEnglish ? `${insect?.name || 'insect'} photograph` : `${insect?.name || '昆虫'}の写真`}
          width="800"
          height="600"
          className="h-full w-full"
          imgClassName="object-center"
          fit="cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-500 dark:text-slate-300">
          <NoPhotoPlaceholder subject={resolvePlaceholderSubject(insect?.type)} size="lg" label={isEnglish ? 'No photo' : '写真なし'} />
        </div>
      )}
    </div>
  );
};

export const PromptMedia = ({ question, plantDetails, plantImageFilenames, isEnglish, variant = 'default' }) => {
  if (!question) return null;
  if (question.prompt.type === 'plant') {
    return (
      <PlantMedia
        plantName={question.prompt.plantName}
        plantDetails={plantDetails}
        plantImageFilenames={plantImageFilenames}
        isEnglish={isEnglish}
        variant={variant}
      />
    );
  }
  return <InsectMedia insect={question.prompt.insect} isEnglish={isEnglish} variant={variant} />;
};

export const FeedbackPhotoPair = ({ question, plantDetails, plantImageFilenames, isEnglish, labels }) => {
  const insect = question?.explanation?.insect;
  const plantName = question?.explanation?.plant?.name || question?.detailLinks?.plantName;
  if (!insect && !plantName) return null;
  return (
    <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
        {labels.comparePhotos}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {insect && (
          <div>
            <InsectMedia insect={insect} isEnglish={isEnglish} />
            <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">{insect.name}</p>
          </div>
        )}
        {plantName && (
          <div>
            <PlantMedia
              plantName={plantName}
              plantDetails={plantDetails}
              plantImageFilenames={plantImageFilenames}
              isEnglish={isEnglish}
            />
            <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">{plantName}</p>
          </div>
        )}
      </div>
    </div>
  );
};
