// 昆虫と植物の関係の種類（食草・訪花・両方）。線の色と形、名前、絞り込みの決まりをここにまとめる。

export const getRelationType = (hasHost, hasFlowerVisit) => {
  if (hasHost && hasFlowerVisit) return 'both';
  if (hasFlowerVisit) return 'flower';
  if (hasHost) return 'host';
  return 'unknown';
};

export const RELATION_STYLES = {
  host: {
    color: 'rgba(16,185,129,0.78)',
    dimColor: 'rgba(16,185,129,0.22)',
    activeColor: 'rgba(5,150,105,0.98)',
    dash: [],
    width: 1.35,
    label: '食草・寄主植物の関係',
    labelEn: 'Host plant relationship',
    legendClass: 'border-emerald-500'
  },
  flower: {
    color: 'rgba(245,158,11,0.78)',
    dimColor: 'rgba(245,158,11,0.24)',
    activeColor: 'rgba(217,119,6,0.98)',
    dash: [6, 4],
    width: 1.35,
    label: '訪花の関係',
    labelEn: 'Flower visit relationship',
    legendClass: 'border-amber-500'
  },
  both: {
    color: 'rgba(139,92,246,0.82)',
    dimColor: 'rgba(139,92,246,0.24)',
    activeColor: 'rgba(124,58,237,0.98)',
    dash: [2, 3],
    width: 1.55,
    label: '食草＋訪花の関係',
    labelEn: 'Host plant + flower visit relationship',
    legendClass: 'border-violet-500'
  },
  unknown: {
    color: 'rgba(148,163,184,0.65)',
    dimColor: 'rgba(148,163,184,0.22)',
    activeColor: 'rgba(56,189,248,0.95)',
    dash: [],
    width: 1.2,
    label: '関係',
    labelEn: 'Relationship',
    legendClass: 'border-slate-400'
  }
};

export const getRelationStyle = (relation) => RELATION_STYLES[relation] || RELATION_STYLES.unknown;

export const relationStyleLabel = (relation, isEnglish) => {
  const style = getRelationStyle(relation);
  return isEnglish ? style.labelEn : style.label;
};

export const RELATION_FILTERS = [
  { value: 'all', label: 'すべて', labelEn: 'All', shortLabel: '全て', shortLabelEn: 'All', helper: '全ての関係を表示', helperEn: 'Show all relationships' },
  { value: 'host', label: '食草を含む', labelEn: 'Incl. host', shortLabel: '食草', shortLabelEn: 'Host', helper: '食草の関係を表示（食草＋訪花を含む）', helperEn: 'Show host-plant relationships (includes host + flower visits)' },
  { value: 'flower', label: '訪花を含む', labelEn: 'Incl. flower', shortLabel: '訪花', shortLabelEn: 'Flower', helper: '訪花の関係を表示（食草＋訪花を含む）', helperEn: 'Show flower-visit relationships (includes host + flower visits)' },
  { value: 'both', label: '両方のみ', labelEn: 'Both only', shortLabel: '両方', shortLabelEn: 'Both', helper: '食草と訪花の両方がある関係のみ表示', helperEn: 'Show only relationships with both host and flower visits' }
];

export const relationMatchesFilter = (relation, relationFilter) => {
  if (relationFilter === 'all') return true;
  if (relationFilter === 'host') return relation === 'host' || relation === 'both';
  if (relationFilter === 'flower') return relation === 'flower' || relation === 'both';
  if (relationFilter === 'both') return relation === 'both';
  return true;
};
