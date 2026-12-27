// Search-only historical labels from exact reviewed retirement pairs; not display synonyms or routes.
const aliases = Object.freeze({
  "species-0412": {
    "japanese": [
      "ハルニレハマキホソガ"
    ],
    "scientific": [
      "Caloptilia ulmi Kumata, 1982"
    ]
  },
  "species-0415": {
    "japanese": [
      "ハンノナガホソガ",
      "マエモンハンノハマキホソガ",
      "ハンノナガホソガ, マエモンハンノハマキホソガ"
    ],
    "scientific": [
      "Caloptilia issikii Kumata, 1982"
    ]
  },
  "species-2089": {
    "japanese": [
      "ツマキカギバヒメハマキ"
    ],
    "scientific": [
      "Ancylis sp. 2"
    ]
  },
  "species-6180": {
    "japanese": [
      "チビクリオビヒメハマキ"
    ],
    "scientific": [
      "Rudisociaria sp. 2"
    ]
  },
  "species-H336": {
    "japanese": [],
    "scientific": [
      "Monolepta tsushimanum Kimoto, 1965"
    ]
  },
  "species-H277": {
    "japanese": [],
    "scientific": [
      "Lochmaea (Tricholochmaea) takeii Chûjô, 1950",
      "Tricholochmaea takeii (Chûjô, 1950)"
    ]
  },
  "species-H391": {
    "japanese": [],
    "scientific": [
      "Plateumaris nitidior Nakane, 1963"
    ]
  },
  "species-1753": {
    "japanese": [],
    "scientific": [
      "Cochylis nana",
      "Cochylis nana (Haworth, [1811])"
    ]
  },
  "species-20407": {
    "japanese": [],
    "scientific": [
      "Daimio tethys Ménétriès, 1857"
    ]
  }
});
const empty = Object.freeze([]);
export function getHistoricalInsectSearchTerms(id) {
  const entry = Object.hasOwn(aliases, id) ? aliases[id] : null;
  return { japanese: entry ? [...entry.japanese] : empty, scientific: entry ? [...entry.scientific] : empty };
}

const normalized = value => String(value || '').normalize('NFKC').trim().toLowerCase();
const exactOwners = new Map();
for (const [id, entry] of Object.entries(aliases)) {
  for (const term of [...entry.japanese, ...entry.scientific]) {
    const key = normalized(term);
    if (exactOwners.has(key) && exactOwners.get(key) !== id) throw Error('Conflicting historical search term');
    exactOwners.set(key, id);
  }
}
export function getExactHistoricalInsectSearchOwner(term) {
  return exactOwners.get(normalized(term)) || '';
}
