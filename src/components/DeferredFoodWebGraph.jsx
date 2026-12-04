import { Suspense, useEffect, useRef, useState } from 'react';
import useNearViewport from '../hooks/useNearViewport';
import lazyWithRetry from '../utils/lazyWithRetry';
import { isEnglishLocale } from '../utils/locale';

const FoodWebGraph = lazyWithRetry(() => import('./FoodWebGraph'));

// Observe the graph's own element. A detail page may mount before it can render its sections.
export default function DeferredFoodWebGraph({ locale = 'ja', ...graphProps }) {
  const container = useRef(null);
  const near = useNearViewport(container);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!near) return undefined;
    const element = container.current;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  const loading = (
    <p role="status" className="grid min-h-[16rem] place-items-center text-sm text-ink-muted">
      {isEnglishLocale(locale) ? 'Loading network graph…' : 'ネットワーク図を読み込んでいます…'}
    </p>
  );
  return (
    <div ref={container} className="min-h-[16rem] min-[900px]:h-[720px] lg:h-[820px] bg-gradient-to-br from-slate-50 via-white to-emerald-50 dark:from-slate-900 dark:via-slate-950 dark:to-emerald-950/25">
      {near && width > 0 ? (
        <Suspense fallback={loading}>
          <FoodWebGraph {...graphProps} width={width} locale={locale} />
        </Suspense>
      ) : loading}
    </div>
  );
}
