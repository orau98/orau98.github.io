import { Suspense, useRef } from 'react';
import { MapIcon } from '@heroicons/react/24/outline';
import lazyWithRetry from '../utils/lazyWithRetry';
import useNearViewport from '../hooks/useNearViewport';
import useSectionDisclosure from '../hooks/useSectionDisclosure';
import SectionToggle from './SectionToggle';

const ObservationMap = lazyWithRetry(() => import('./ObservationMap'));

// collapsible: 初期表示では見出しだけを出し、開いたときに地図を読み込む（植物ページ）
export default function ObservationMapSection({ subject, related, isEnglish, collapsible = false }) {
  const section = useRef(null);
  const near = useNearViewport(section, { rootMargin: '180px' });
  const [isExpanded, toggle] = useSectionDisclosure('observation-map');
  const isOpen = !collapsible || isExpanded;
  const loading = <div aria-busy="true" className="grid h-[calc(clamp(19rem,56svh,28rem)+22rem)] place-items-center bg-surface-raised text-sm text-ink-muted lg:h-[clamp(26rem,42vw,36rem)]">
    {isEnglish ? 'Loading map…' : '地図を読み込んでいます…'}
  </div>;
  return (
    <section ref={section} id="observation-map" className="my-6 scroll-mt-24 overflow-hidden rounded-card border border-line bg-surface shadow-e1">
      <header className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 ${isOpen ? 'border-b border-line' : ''}`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <MapIcon aria-hidden="true" className="h-5 w-5 text-brand-700" />
          {isEnglish ? 'Observations in Japan' : '日本の観察記録マップ'}
        </h2>
        <span lang="en" className="text-sm text-ink-muted">iNaturalist</span>
        {collapsible && (
          <SectionToggle
            isOpen={isOpen}
            onToggle={toggle}
            controls="observation-map-panel"
            label={isEnglish ? ['Show map', 'Hide map'] : ['地図を開く', '地図を閉じる']}
          />
        )}
      </header>
      <div id="observation-map-panel">
        {isOpen && (near ? <Suspense fallback={loading}>
          <ObservationMap subject={subject} related={related()} isEnglish={isEnglish} />
        </Suspense> : loading)}
      </div>
    </section>
  );
}
