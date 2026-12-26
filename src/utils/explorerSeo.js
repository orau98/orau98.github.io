import { EN_SITE_NAME } from "./englishNaming.js";
import { isEnglishLocale, localizeDirectoryPath } from "./locale.js";
import { absUrl } from "./origin.js";

// 英語の説明文に入れる種数（例: 6,738 species）。日本語の文では数字をそのまま「○種」と書く
const countLabel = (value) => `${Number(value || 0).toLocaleString("en-US")} species`;

/**
 * 一覧ハブ（トップ "/"・昆虫 "/moth"・植物 "/plant"）の title・説明文・canonical・パンくず。
 * counts は分類ごとの種数（moths, butterflies, …, hostPlants）。
 */
export const buildExplorerListSeo = ({ explorerHubPath, counts, locale }) => {
  const isEnglish = isEnglishLocale(locale);
  if (explorerHubPath === "/moth") {
    return {
      title: isEnglish
        ? "Insect index | Insects and Host Plants of Japan"
        : "昆虫一覧（蛾・蝶・甲虫・アブラムシ）| 昆虫植物図鑑",
      description: isEnglish
        ? `Browse insects from Japan. Search ${countLabel(
            counts.moths + counts.butterflies,
          )} of butterflies and moths, ${countLabel(
            counts.beetles,
          )} of jewel beetles, ${countLabel(
            counts.longhornbeetles,
          )} of longhorn beetles, ${countLabel(
            counts.barkbeetles,
          )} of bark beetles, ${countLabel(
            counts.leafbeetles,
          )} of leaf beetles, and ${countLabel(
            counts.aphids,
          )} of aphids by Japanese name, scientific name, or taxonomy.`
        : `昆虫一覧ページ。蛾・蝶 ${counts.moths + counts.butterflies}種、タマムシ ${counts.beetles}種、カミキリムシ ${counts.longhornbeetles}種、キクイムシ ${counts.barkbeetles}種、ハムシ ${counts.leafbeetles}種、アブラムシ ${counts.aphids}種を和名/学名/分類で検索できます。`,
      canonical: absUrl(localizeDirectoryPath("/moth", locale)),
      breadcrumbItems: [
        { name: isEnglish ? EN_SITE_NAME : "昆虫植物図鑑", url: absUrl(localizeDirectoryPath("/", locale)) },
        {
          name: isEnglish ? "Insects" : "昆虫",
          url: absUrl(localizeDirectoryPath("/moth", locale)),
        },
      ],
    };
  }
  if (explorerHubPath === "/plant") {
    return {
      title: isEnglish
        ? "Plant index | Insects and Host Plants of Japan"
        : "植物一覧（食草・訪花）| 昆虫植物図鑑",
      description: isEnglish
        ? `Browse ${countLabel(
            counts.hostPlants,
          )} of host plants and flower-visit plants recorded in Japan, then review the related insects for each plant.`
        : `植物一覧ページ。食草・訪花植物 ${counts.hostPlants}種を和名/学名/分類で検索し、関連昆虫を確認できます。`,
      canonical: absUrl(localizeDirectoryPath("/plant", locale)),
      breadcrumbItems: [
        { name: isEnglish ? EN_SITE_NAME : "昆虫植物図鑑", url: absUrl(localizeDirectoryPath("/", locale)) },
        {
          name: isEnglish ? "Plants" : "植物",
          url: absUrl(localizeDirectoryPath("/plant", locale)),
        },
      ],
    };
  }
  return {
    title: isEnglish
      ? "Insects and Host Plants of Japan"
      : "昆虫植物図鑑｜日本産昆虫と食草を検索",
    description: isEnglish
      ? `Explore insects and host plants recorded in Japan. Includes ${countLabel(
          counts.moths + counts.butterflies,
        )} of butterflies and moths, ${countLabel(
          counts.beetles,
        )} of jewel beetles, ${countLabel(
          counts.longhornbeetles,
        )} of longhorn beetles, ${countLabel(
          counts.barkbeetles,
        )} of bark beetles, ${countLabel(
          counts.leafbeetles,
        )} of leaf beetles, ${countLabel(
          counts.aphids,
        )} of aphids, and ${countLabel(
          counts.hostPlants,
        )} of plants.`
      : `蛾・蝶 ${counts.moths + counts.butterflies}種、タマムシ ${counts.beetles}種、カミキリムシ ${counts.longhornbeetles}種、キクイムシ ${counts.barkbeetles}種、ハムシ ${counts.leafbeetles}種、アブラムシ ${counts.aphids}種、食草 ${counts.hostPlants}種を掲載。和名・学名・植物名から検索できる昆虫食草データベース。`,
    canonical: absUrl(localizeDirectoryPath("/", locale)),
    breadcrumbItems: [
      { name: isEnglish ? EN_SITE_NAME : "昆虫植物図鑑", url: absUrl(localizeDirectoryPath("/", locale)) },
    ],
  };
};
