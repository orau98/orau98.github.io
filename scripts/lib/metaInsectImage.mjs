import fs from 'node:fs';
import path from 'node:path';
import { globalJapaneseToScientificMapping } from '../../src/utils/insectImageMappings.js';
import {
  buildInsectImageBaseCandidates,
  buildNormalizedEntries,
  resolveImageBaseCandidates,
} from '../../src/utils/insectImageResolver.js';
import { RESIZED_WIDTHS } from './imageAssetConstants.mjs';

const widths = [...RESIZED_WIDTHS].sort((a, b) => b - a);
const resizedSuffix = new RegExp(`\\.(?:${widths.join('|')})\\.(?:jpg|webp)$`, 'i');

// 各言語の生成処理は、和名→画像の対応表で使う名前の優先順を指定する。
export function createMetaInsectImageResolver(directory, getJapaneseName) {
  const files = fs.existsSync(directory) ? fs.readdirSync(directory) : [];
  const imageNames = new Set(files.filter(file => resizedSuffix.test(file))
    .map(file => file.replace(resizedSuffix, '')));
  const normalizedEntries = buildNormalizedEntries(imageNames);

  return (insect) => {
    if (!insect) return '';
    const mapped = globalJapaneseToScientificMapping.get(getJapaneseName(insect));
    const candidates = buildInsectImageBaseCandidates(insect, mapped);
    const bases = resolveImageBaseCandidates(candidates, {
      imageNames, normalizedEntries, includeUnresolved: false,
    });
    for (const base of bases) {
      for (const width of widths) {
        for (const format of ['webp', 'jpg']) {
          const suffix = `.${width}.${format}`;
          if (fs.existsSync(path.join(directory, base + suffix))) {
            return `/images/resized/insects/${encodeURIComponent(base)}${suffix}`;
          }
        }
      }
    }
    return '';
  };
}
