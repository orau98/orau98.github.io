import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 共有欄の「リンクをコピー」の処理と、その結果（copyFeedback: idle / success / error）。結果の表示は2秒で元に戻す。
 */
export default function useShareLinkCopy(shareUrl) {
  const [copyFeedback, setCopyFeedback] = useState('idle');
  const copyFeedbackTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyFeedbackTimeoutRef.current) {
        clearTimeout(copyFeedbackTimeoutRef.current);
        copyFeedbackTimeoutRef.current = null;
      }
    };
  }, []);

  const copyShareLink = useCallback(async () => {
    if (!shareUrl) return;

    const setFeedbackWithReset = (nextStatus) => {
      setCopyFeedback(nextStatus);
      if (copyFeedbackTimeoutRef.current) {
        clearTimeout(copyFeedbackTimeoutRef.current);
      }
      copyFeedbackTimeoutRef.current = setTimeout(() => {
        setCopyFeedback('idle');
        copyFeedbackTimeoutRef.current = null;
      }, 2000);
    };

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedbackWithReset('success');
        return;
      }

      if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        setFeedbackWithReset(copied ? 'success' : 'error');
        return;
      }

      setFeedbackWithReset('error');
    } catch {
      setFeedbackWithReset('error');
    }
  }, [shareUrl]);

  return { copyFeedback, copyShareLink };
}
