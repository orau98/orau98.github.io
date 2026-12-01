import { Suspense, useState } from 'react';
import lazyWithRetry from '../utils/lazyWithRetry';

const ObservationMap = lazyWithRetry(() => import('./ObservationMap'));

export default function ObservationMapSection({ subject, related, isEnglish }) {
  const [open, setOpen] = useState(false);
  return (
    <section id="observation-map" className="my-6 scroll-mt-24 overflow-hidden rounded-card border border-line bg-surface shadow-e1">
      <h2>
        <button type="button" aria-expanded={open} aria-controls="observation-map-body" onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-3 p-4 text-left font-semibold text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800 sm:p-5">
          {isEnglish ? 'iNaturalist observation map of Japan' : '日本の観察記録マップ（iNaturalist）'}
          <span aria-hidden="true" className="text-xl">{open ? '−' : '＋'}</span>
        </button>
      </h2>
      <div id="observation-map-body" hidden={!open}>
        {open && <Suspense fallback={<p role="status" className="p-4">{isEnglish ? 'Loading map…' : '地図を読み込んでいます…'}</p>}>
          <ObservationMap subject={subject} related={related()} isEnglish={isEnglish} />
        </Suspense>}
      </div>
    </section>
  );
}
