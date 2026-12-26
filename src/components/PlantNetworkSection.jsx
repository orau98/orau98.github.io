import InfoPopover from './InfoPopover';
import SectionToggle from './SectionToggle';
import useSectionDisclosure from '../hooks/useSectionDisclosure';

/**
 * 植物ページの関係図の欄。
 * 種数の見出しは常に出し、関係図（検索・種の一覧・表示設定・ズームを含む）は開いたときだけ読み込む
 */
const PlantNetworkSection = ({ graph, children, isEnglish }) => {
  const [isOpen, toggle] = useSectionDisclosure('plant-network');
  return (
    <section id="plant-network" className="my-6 scroll-mt-24">
      <div className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
        <div className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${isOpen && graph ? 'border-b border-slate-200/80 dark:border-slate-700/70' : ''}`}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-emerald-500/90 text-white flex items-center justify-center shadow-md">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {isEnglish ? 'Plant relationships' : '食草・訪花ネットワーク'}
              </p>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                {isEnglish ? 'Insects associated with this plant' : 'この植物に関わる昆虫'}
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {children}
              </div>
              {isOpen && graph && (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{isEnglish ? 'Legend' : '凡例の使い方'}</span>
                  <InfoPopover
                    title={isEnglish ? 'Legend' : '凡例'}
                    align="center"
                    buttonAriaLabel={isEnglish ? 'Show legend description' : '凡例の説明を表示'}
                    buttonClassName='relative inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300/80 bg-white/90 text-[11px] font-bold text-slate-700 shadow-sm transition-colors before:absolute before:-inset-3 before:content-[""] hover:border-slate-400 hover:bg-white dark:border-slate-600/80 dark:bg-slate-900/85 dark:text-slate-100 dark:hover:bg-slate-800'
                    panelClassName="w-[min(18rem,calc(100vw-1.5rem))]"
                    contentClassName="text-[11px] leading-5"
                  >
                    {isEnglish
                      ? 'Node colors and line styles indicate host-plant and flower-visit relationships.'
                      : 'ノード色と線のスタイルで、食草・訪花の関係を表示します。'}
                  </InfoPopover>
                </div>
              )}
            </div>
          </div>
          {graph && (
            <SectionToggle
              isOpen={isOpen}
              onToggle={toggle}
              controls="plant-network-panel"
              label={isEnglish ? ['Show network', 'Hide network'] : ['関係図を開く', '関係図を閉じる']}
            />
          )}
        </div>
        {/* 凡例はグラフ内ツールバーの表示（絞り込みに追従する）に一本化し、二重表示を避ける */}
        <div id="plant-network-panel">{isOpen && graph}</div>
      </div>
    </section>
  );
};

export default PlantNetworkSection;
