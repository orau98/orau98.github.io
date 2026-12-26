import { useMemo } from 'react';
import { getAssetVersionQuery, getPlaceholderImageUrl } from '../utils/assetPaths';
import { buildResizedImageUrl, buildResponsivePicture } from '../utils/imageSrcset';
import { getMappedScientificFilename } from '../utils/insectImageMappings';
import {
  buildInsectImageBaseCandidates,
  resolveImageBaseCandidates,
} from '../utils/insectImageResolver';
import logger from '../utils/logger';

const RESIZED_INSECT_IMAGE_RE = /\/images\/resized\/insects\/([^/?#]+)\.(320|640|1024)\.(?:jpg|webp)/i;

const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getImageBaseFromResizedUrl = (url = '') => {
  const match = String(url).match(RESIZED_INSECT_IMAGE_RE);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
};

/**
 * 昆虫ページに出す写真を、写真の索引（useInsectImageIndex の戻り値）から選ぶ。
 *  - mainImageProps: 主写真。base は写真のファイル名（索引にある写真でなければ空文字）
 *  - fallbackImageCandidates: 主写真を読み込めないときに順に試すURL
 *  - additionalImageProps: 2枚目以降の写真（主写真のファイル名に _番号 が付いたもの）
 *  - hasRealPhoto: 実写真が解決できたか（候補ゼロでプレースホルダーだけの場合はfalse）
 */
export default function useInsectDetailPhotos(moth, { imageNames, imageExtensions, normalizedEntries, isReady }) {
  const assetVersionQuery = getAssetVersionQuery();
  // 学名の部分一致検索用に配列表現も保持する
  const imageBases = useMemo(() => Array.from(imageNames), [imageNames]);

  const mappedScientificFilename = moth ? getMappedScientificFilename(moth.name) : '';

  const possibleImagePaths = useMemo(() => {
    if (!moth) return [];

    const build = (name, width = 1024) => buildResizedImageUrl({
      baseUrl: import.meta.env.BASE_URL || '/',
      folder: 'insects',
      filename: name,
      width,
      query: assetVersionQuery,
    });
    const uniq = new Set();
    const push = (url) => { if (url && !uniq.has(url)) uniq.add(url); };
    const pushResizedSet = (name) => {
      push(build(name, 1024));
      push(build(name, 640));
      push(build(name, 320));
    };

    const rawBaseCandidates = buildInsectImageBaseCandidates(moth, mappedScientificFilename);
    const baseNameCandidates = isReady
      ? resolveImageBaseCandidates(rawBaseCandidates, {
          imageExtensions,
          imageNames,
          normalizedEntries,
          includeUnresolved: false,
        })
      : rawBaseCandidates;
    baseNameCandidates.forEach(pushResizedSet);

    try {
      if (imageBases && imageBases.length > 0 && moth.scientificName) {
        const sci = moth.scientificName.replace(/\s*\(.*$/, '').trim();
        const [genus, species] = sci.split(/\s+/);
        if (genus && species) {
          const candidates = imageBases.filter(base => base.includes(genus) && base.includes(species));
          candidates.sort((a, b) => a.length - b.length);
          for (const base of candidates) {
            if (imageExtensions[base] || imageNames.has(base)) {
              pushResizedSet(base);
            }
          }
        }
      }
    } catch (error) {
      logger.debug('Failed to derive additional image candidates:', error);
    }

    if (uniq.size === 0) {
      push(getPlaceholderImageUrl());
    }

    return Array.from(uniq);
  }, [
    imageExtensions,
    imageBases,
    moth,
    isReady,
    imageNames,
    mappedScientificFilename,
    normalizedEntries,
    assetVersionQuery,
  ]);

  const fallbackImageCandidates = useMemo(
    () => possibleImagePaths.slice(1),
    [possibleImagePaths],
  );

  const mainImageProps = useMemo(() => {
    const firstUrl = possibleImagePaths[0];
    if (!firstUrl) return { base: '', src: null, sources: [] };

    const base = getImageBaseFromResizedUrl(firstUrl);
    if (base && imageNames.has(base)) {
      const { src, srcSet, sizes, sources } = buildResponsivePicture({ folder: 'insects', filename: base, sizes: '100vw' });
      return { base, src, srcSet, sizes, sources };
    }
    return { base: '', src: firstUrl, sources: [] };
  }, [possibleImagePaths, imageNames]);

  const additionalImageProps = useMemo(() => {
    const primaryBase = mainImageProps.base;
    if (!primaryBase || !Array.isArray(imageBases) || imageBases.length === 0) {
      return [];
    }
    const variantPattern = new RegExp(`^${escapeRegExp(primaryBase)}_(\\d+)$`);
    return imageBases
      .map((base) => {
        const match = String(base).match(variantPattern);
        if (!match) return null;
        return {
          base,
          order: Number.parseInt(match[1], 10) || Number.MAX_SAFE_INTEGER,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.order - b.order || a.base.localeCompare(b.base))
      .map(({ base }) => ({
        base,
        ...buildResponsivePicture({
          folder: 'insects',
          filename: base,
          sizes: '(max-width: 640px) 50vw, 33vw',
        }),
      }));
  }, [imageBases, mainImageProps.base]);

  const hasRealPhoto =
    Boolean(mainImageProps.base) ||
    (Boolean(mainImageProps.src) && mainImageProps.src !== getPlaceholderImageUrl());

  return { mainImageProps, fallbackImageCandidates, additionalImageProps, hasRealPhoto };
}
