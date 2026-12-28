import { toAliasList } from './plantListMerge.js';
import { normalizePlantKey } from './plantNameUtils.js';

// 植物ページのURLに書かれた名前を整え、当サイトの植物データの名前と結び付ける

export const sanitizePlantParam = (s) => {
  if (!s) return s;
  // Trim whitespace and common stray quote/hyphen characters from both ends
  let x = String(s).trim();
  x = x.replace(/^[\"'“”‚‘’`´\-‐‑–—−]+/, ''); // leading quotes/dashes
  x = x.replace(/[\"'“”‚‘’`´\-‐‑–—−]+$/, ''); // trailing quotes/dashes
  return x.trim();
};

/** 空白のないラテン文字だけの名前か（属名か、空白が抜けた学名） */
export const isLikelyLatin = (s) => /^[A-Za-z]+$/.test(s);

// If URL provides Latin binomial without a space (e.g., Capparisheyncana), repair for display only
// Prefer boundaries where genus ends with common Latin endings (e.g., -is, -us, -um, -a, -os, -es, -ix, -ia)
export const repairLatinBinomial = (s) => {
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

// URLでは括弧が半角になりうる。樹木などの注記は同名の植物を区別するので残す。
export const restorePlantParentheses = name => name.replaceAll('(', '（').replaceAll(')', '）');

const findPlantDetail = (plantDetails, name) => {
  if (plantDetails[name]) {
    return { detail: plantDetails[name], canonical: name };
  }
  for (const [canonical, detail] of Object.entries(plantDetails)) {
    if (toAliasList(detail.aliases || detail.aliasNames).includes(name)) {
      return { detail, canonical };
    }
    if (canonical.startsWith(`${name} (`) || canonical.startsWith(`${name}（`)) {
      return { detail, canonical };
    }
  }
  return { detail: null, canonical: '' };
};

/**
 * 名前に当たる植物の詳細（detail）と、データでの植物名（canonical）を返す。なければ null と空文字。
 * 植物名そのもの、別名や「名前（…）」の形の植物名の順に探し、なければ科名などの注記を除いた名前で探し直す。
 */
export const resolvePlantDetail = (plantDetails, name) => {
  const found = findPlantDetail(plantDetails, name);
  if (!found.detail && /[()]/.test(name)) {
    const fullWidth = findPlantDetail(plantDetails, restorePlantParentheses(name));
    if (fullWidth.detail) return fullWidth;
  }
  const normalizedName = normalizePlantKey(name);
  if (found.detail || !normalizedName || normalizedName === name) return found;
  return findPlantDetail(plantDetails, normalizedName);
};
