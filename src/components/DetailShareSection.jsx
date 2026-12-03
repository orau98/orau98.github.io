import { useEffect, useState } from 'react';
import NativeShareButton from './NativeShareButton';
import ReportIssueLinks from './ReportIssueLinks';

async function copyPageUrl(url) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return true;
  }

  const field = document.createElement('textarea');
  field.value = url;
  field.readOnly = true;
  field.style.position = 'absolute';
  field.style.left = '-9999px';
  document.body.appendChild(field);
  try {
    field.select();
    return document.execCommand('copy');
  } finally {
    field.remove();
  }
}

export default function DetailShareSection({ canonicalUrl, name, title, text, isEnglish }) {
  const shareUrl = canonicalUrl || globalThis.window?.location?.href || '';
  const shareXUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
  const shareLineUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}`;

  const [copyResult, setCopyResult] = useState(null);
  const copyFeedback = copyResult?.status || 'idle';

  useEffect(() => {
    if (!copyResult) return;
    const timer = setTimeout(() => setCopyResult(null), 2000);
    return () => clearTimeout(timer);
  }, [copyResult]);

  async function handleCopyShareLink() {
    if (!shareUrl) return;
    try {
      const copied = await copyPageUrl(shareUrl);
      setCopyResult({ status: copied ? 'success' : 'error' });
    } catch {
      setCopyResult({ status: 'error' });
    }
  }

  return (
    <div id="share" className="mt-8">
      <div className="rounded-card border border-line bg-surface shadow-e1 overflow-hidden">
        <div className="p-4 bg-gradient-to-r from-slate-100/70 to-slate-50/70 dark:from-slate-700/40 dark:to-slate-800/40 border-b border-slate-200/40 dark:border-slate-600/40">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            {isEnglish ? 'Share this page' : 'このページを共有'}
          </h2>
        </div>
        <div className="p-4 flex flex-wrap gap-3">
          {/* OS標準の共有シート（対応環境のみ表示） */}
          <NativeShareButton
            url={shareUrl}
            title={title}
            text={text}
            isEnglish={isEnglish}
          />

          {/* X (Twitter) シェアボタン */}
          <a
            href={shareXUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white hover:bg-gray-800 transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm"
            aria-label={isEnglish ? `Share ${name} on X` : `${name}をXで共有`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            {isEnglish ? 'Share on X' : 'Xで共有'}
          </a>

          {/* LINE シェアボタン */}
          <a
            href={shareLineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06C755] text-white hover:bg-[#05b04c] transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm"
            aria-label={isEnglish ? `Share ${name} on LINE` : `${name}をLINEで共有`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
            </svg>
            {isEnglish ? 'Share on LINE' : 'LINEで共有'}
          </a>

          {/* リンクコピーボタン */}
          <button
            type="button"
            onClick={handleCopyShareLink}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white transition-all duration-200 hover:scale-105 hover:shadow-lg font-medium text-sm ${
              copyFeedback === 'success'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : copyFeedback === 'error'
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-slate-600 hover:bg-slate-500'
            }`}
            aria-label={
              copyFeedback === 'success'
                ? isEnglish
                  ? 'Link copied'
                  : 'リンクをコピーしました'
                : isEnglish
                  ? 'Copy link to clipboard'
                  : 'リンクをクリップボードにコピー'
            }
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            </svg>
            {copyFeedback === 'success'
              ? isEnglish
                ? 'Copied!'
                : 'コピーしました！'
              : copyFeedback === 'error'
                ? isEnglish
                  ? 'Copy failed'
                  : 'コピー失敗'
                : isEnglish
                  ? 'Copy link'
                  : 'リンクをコピー'}
          </button>
          {/* コピー結果をスクリーンリーダーにも通知する（ボタン文言の変化だけでは読まれない） */}
          <span role="status" aria-live="polite" className="sr-only">
            {copyFeedback === 'success'
              ? (isEnglish ? 'Link copied to clipboard' : 'リンクをコピーしました')
              : copyFeedback === 'error'
                ? (isEnglish ? 'Failed to copy the link' : 'リンクのコピーに失敗しました')
                : ''}
          </span>
        </div>
        <ReportIssueLinks isEnglish={isEnglish} className="border-t border-slate-200/70 px-4 py-2 dark:border-slate-700/60" />
      </div>
    </div>
  );
}
