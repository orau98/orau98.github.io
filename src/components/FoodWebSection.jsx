import DeferredFoodWebGraph from './DeferredFoodWebGraph';
import { isEnglishLocale } from '../utils/locale';

export default function FoodWebSection({ insectPartitionsReady, relatedDataError, locale, ...graphProps }) {
  const isEnglish = isEnglishLocale(locale);
  const isPlant = Boolean(graphProps.currentPlantName);
  // 既存の目次とブックマークのリンク先を維持する。
  const id = isPlant ? 'plant-network' : 'food-web';
  return (
    <section id={id} data-section-id={id} className="mt-6 scroll-mt-28 overflow-hidden rounded-card border border-line bg-surface shadow-e1">
      <header className="flex items-center gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/70">
        <div className="w-11 h-11 shrink-0 rounded-xl bg-emerald-500/90 text-white flex items-center justify-center shadow-md">
          <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          {isEnglish ? (isPlant ? 'Insects using this plant' : 'Plants used by this species') : '食草ネットワーク'}
        </h2>
      </header>
      {!insectPartitionsReady ? (
        <p role="status" className="min-h-[16rem] p-6 text-sm text-slate-500">
          {relatedDataError
            ? (isEnglish ? 'Related data could not be loaded. Please retry above.' : '関連データを取得できませんでした。上の再読み込みをお試しください。')
            : (isEnglish ? 'Loading all insect groups...' : '全分類の関連データを読み込み中...')}
        </p>
      ) : (
        <DeferredFoodWebGraph {...graphProps} height={500} locale={locale} />
      )}
    </section>
  );
}
