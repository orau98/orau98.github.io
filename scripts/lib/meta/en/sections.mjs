// 英語ページの種別。URLの区分と表示名を持つ。
import { INSECT_SECTION_CONFIGS } from '../../../../src/utils/siteTaxonomy.js';
import { EN_TYPE_LABELS, EN_TYPE_PLURALS } from '../../englishNaming.mjs';

export const SECTION_CONFIGS = Object.freeze(
  INSECT_SECTION_CONFIGS.map((section) => ({
    type: section.type,
    routeSegment: section.routeSegment,
    singularLabel: EN_TYPE_LABELS[section.type],
    pluralLabel: EN_TYPE_PLURALS[section.type],
  })),
);

export const PLANT_SECTION = Object.freeze({
  routeSegment: 'plant',
  singularLabel: EN_TYPE_LABELS.plant,
  pluralLabel: EN_TYPE_PLURALS.plant,
});
