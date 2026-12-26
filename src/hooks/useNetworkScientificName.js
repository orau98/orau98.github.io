import { useEffect, useState } from 'react';
import { getAssetBase, getAssetVersionQuery } from '../utils/assetPaths';
import { normalizeNetworkPlantName } from '../utils/foodWebRecords.js';

// YList の見出しは標準の和名なので、別名や注記の付いた植物名でも引けるよう順に試す
const findPlantScientificName = (ylistData, plantName) => {
  const plants = ylistData?.plants;
  const aliasToCanonical = ylistData?.aliasToCanonical;
  if (!plants || !aliasToCanonical) return undefined;

  const normalizedName = normalizeNetworkPlantName(plantName);
  const candidates = [
    plantName,
    normalizedName,
    plantName.replace(/＿/g, '_'),
    normalizedName.replace(/＿/g, '_')
  ].filter(Boolean);

  for (const key of candidates) {
    const info = plants[aliasToCanonical[key] || key];
    if (info) return info.scientificName;
  }
  return undefined;
};

// 関係図で選んだ種の学名。植物は YList の学名を使う。
// YList は大きいので、植物が選ばれたときに初めて読み込む
export default function useNetworkScientificName(selectedNode) {
  const [ylistData, setYlistData] = useState(null);
  const assetBase = getAssetBase();
  const cacheBust = getAssetVersionQuery();

  useEffect(() => {
    if (!selectedNode) return;
    if (!selectedNode.type?.startsWith('plant')) return;
    if (ylistData) return;

    let canceled = false;
    fetch(`${assetBase}assets/data-lite/ylist-lite.json${cacheBust}`)
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('Failed to load ylist-lite.json'))))
      .then((data) => {
        if (!canceled) setYlistData(data);
      })
      .catch(() => {
        // optional enhancement only; ignore errors
      });

    return () => { canceled = true; };
  }, [assetBase, cacheBust, selectedNode, ylistData]);

  if (!selectedNode) return undefined;
  return selectedNode.type.startsWith('plant')
    ? findPlantScientificName(ylistData, selectedNode.name)
    : selectedNode.raw?.scientificName;
}
