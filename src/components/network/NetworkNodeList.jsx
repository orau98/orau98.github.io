import { useMemo } from 'react';
import { networkGroup, searchNetworkNodes } from '../../utils/networkView.js';
import ImageWithFallback from '../ImageWithFallback';

// 中心の種、植物、昆虫の順。同じ種類の中は名前の順
const displayRank = (node) => (node.type.includes('current') ? 0 : node.type.startsWith('plant') ? 1 : 2);
const compareNodes = (a, b) => displayRank(a) - displayRank(b) || a.name.localeCompare(b.name, 'ja');

export default function NetworkNodeList({ nodes, searchQuery, selectedNodeId, closeButtonClassName, isEnglish, onClose, onSelect }) {
  const matches = useMemo(() => searchNetworkNodes(nodes, searchQuery).sort(compareNodes), [nodes, searchQuery]);

  return (
    <div className="flex h-full min-h-0 flex-col" data-network-list>
      <div className="flex items-center justify-between border-b border-slate-200 p-3 dark:border-slate-700">
        <h3 className="font-bold">{isEnglish ? 'Species list' : '種の一覧'} <span className="text-sm font-normal">({matches.length})</span></h3>
        <button type="button" className={closeButtonClassName} onClick={onClose} aria-label={isEnglish ? 'Close species list' : '種の一覧を閉じる'}>✕</button>
      </div>
      <p className="px-3 pt-2 text-xs text-slate-500 dark:text-slate-300">{isEnglish ? 'Includes species inside collapsed groups. Relationship filters still apply.' : 'まとめた科の中の種も検索できます。関係の絞り込みは適用されます。'}</p>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {matches.map(node => (
          <button key={node.id} type="button" onClick={() => onSelect(node.id)} aria-pressed={selectedNodeId === node.id} className="mb-1 flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800">
            {node.imgCandidates?.length > 0
              ? <ImageWithFallback candidates={node.imgCandidates} alt="" className="h-14 w-14 shrink-0 rounded-md bg-slate-50" fit="contain" />
              : <span className={node.type.startsWith('plant') ? 'h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500' : 'h-2.5 w-2.5 shrink-0 rounded-full bg-sky-500'} aria-hidden="true" />}
            <span className="min-w-0"><span className="block font-semibold">{node.name}</span><span className="block text-xs text-slate-500 dark:text-slate-300">{node.type.includes('current') ? (isEnglish ? 'Current species' : '現在の種') : networkGroup(node, isEnglish).label}</span></span>
          </button>
        ))}
        {matches.length === 0 && <p role="status" className="text-sm">{isEnglish ? 'No matching species. Try another name or relationship filter.' : '一致する種はありません。名前や関係の絞り込みを変更してください。'}</p>}
      </div>
    </div>
  );
}
