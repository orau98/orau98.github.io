import { useState } from 'react';

// 写真の代わりに出す、分類ごとのアイコン
const CategoryIcon = ({ type, className = "w-4 h-4" }) => {
  switch (type) {
    case 'moth':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C9.5 2 7 4 7 7c0 2-1 3-3 4-1 .5-2 1.5-2 3 0 2 1.5 3 3 3 1 0 2-.5 2-1 0 .5 1 2 2 3 .5.5 1 1 2 1h2c1 0 1.5-.5 2-1 1-1 2-2.5 2-3 0 .5 1 1 2 1 1.5 0 3-1 3-3 0-1.5-1-2.5-2-3-2-1-3-2-3-4 0-3-2.5-5-5-5zm-2 6c-.5 0-1-.5-1-1s.5-1 1-1 1 .5 1 1-.5 1-1 1zm4 0c-.5 0-1-.5-1-1s.5-1 1-1 1 .5 1 1-.5 1-1 1z"/>
        </svg>
      );
    case 'butterfly':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 8c-.8 0-1.5.3-2 .8V6c0-1.1-.9-2-2-2s-2 .9-2 2v2.3C4.2 9.1 3 10.4 3 12c0 2.2 1.8 4 4 4 .7 0 1.4-.2 2-.5v3.5c0 1.1.9 2 2 2h2c1.1 0 2-.9 2-2v-3.5c.6.3 1.3.5 2 .5 2.2 0 4-1.8 4-4 0-1.6-1.2-2.9-2.8-3.7V6c0-1.1-.9-2-2-2s-2 .9-2 2v2.8c-.5-.5-1.2-.8-2-.8z"/>
        </svg>
      );
    case 'beetle':
    case 'longhornbeetle':
    case 'barkbeetle':
    case 'leafbeetle':
    case 'aphid':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C9.8 2 8 3.8 8 6v1H6c-1.1 0-2 .9-2 2v2c0 .6.4 1 1 1h1v6c0 2.2 1.8 4 4 4h4c2.2 0 4-1.8 4-4v-6h1c.6 0 1-.4 1-1V9c0-1.1-.9-2-2-2h-2V6c0-2.2-1.8-4-4-4zm-1 6h2v2h-2V8z"/>
        </svg>
      );
    case 'plant':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 22c-4.97 0-9-4.03-9-9 0-4.97 4.03-9 9-9 1.73 0 3.35.49 4.72 1.34C15.25 4.47 13.68 4 12 4c-3.87 0-7 3.13-7 7 0 3.87 3.13 7 7 7 1.98 0 3.77-.83 5.04-2.16A8.96 8.96 0 0 1 12 22zM17 9c-1.1 0-2 .9-2 2v2h-2v2h2v2h2v-2h2v-2h-2v-2c0-1.1-.9-2-2-2z"/>
        </svg>
      );
    default:
      return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      );
  }
};

// 検索候補の写真。写真がない候補や、読み込めなかった候補は分類のアイコンにする
const SuggestionThumbnail = ({ src, alt, type }) => {
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || error) {
    return (
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
        type === 'plant' ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400' :
        'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400'
      }`}>
        <CategoryIcon type={type} className="w-5 h-5" />
      </div>
    );
  }

  return (
    <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-700 flex-shrink-0">
      <img
        src={src}
        alt={alt || ''}
        className={`w-full h-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
        loading="lazy"
      />
      {!loaded && !error && (
        <div className="absolute inset-0 bg-slate-200 dark:bg-slate-600 animate-pulse" />
      )}
    </div>
  );
};

export default SuggestionThumbnail;
