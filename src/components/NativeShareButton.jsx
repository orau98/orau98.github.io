import { useState } from 'react';

const supportsNativeShare = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function';

// OS標準の共有シート（navigator.share）を開くボタンと、その代わりの共有方法（children: X・LINE・リンクのコピー）。
// スマホ幅で共有シートが使えるときは、同じことができる代わりの方法を出さず、ボタンを1つにする。
// 使えない環境、共有シートを開けなかったとき、sm以上の画面では、代わりの方法も出す。
const NativeShareButton = ({ url, title, text, isEnglish = false, children = null }) => {
  const [canShare] = useState(supportsNativeShare);
  const [hasFailed, setHasFailed] = useState(false);
  const showsButton = canShare && Boolean(url);

  const handleShare = async () => {
    try {
      await navigator.share({ url, title, text });
      setHasFailed(false);
    } catch (error) {
      // 共有シートを閉じた、または表示中にもう一度押しただけなら何もしない。開けなかったときは代わりの方法を出す
      if (!['AbortError', 'InvalidStateError'].includes(error?.name)) setHasFailed(true);
    }
  };

  return (
    <>
      {showsButton && (
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm"
          aria-label={isEnglish ? 'Share via device share sheet' : '端末の共有メニューで共有'}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4m0 0L8 6m4-4v13" />
          </svg>
          {isEnglish ? 'Share…' : '共有…'}
        </button>
      )}
      <div data-share-alternatives className={showsButton && !hasFailed ? 'hidden sm:contents' : 'contents'}>
        {children}
      </div>
      {showsButton && (
        <span role="status" className={hasFailed ? 'w-full text-xs text-slate-600 dark:text-slate-300' : 'sr-only'}>
          {hasFailed && (isEnglish
            ? 'The share menu could not be opened. Please use another method.'
            : '共有メニューを開けませんでした。ほかの方法をお使いください。')}
        </span>
      )}
    </>
  );
};

export default NativeShareButton;
