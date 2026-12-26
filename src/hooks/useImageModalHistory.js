import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// 画像の拡大表示を、ブラウザーの「戻る」で閉じ、「進む」で同じ画像のまま開き直せるようにする。
//
// スマホでは拡大表示を「戻る」で閉じる操作が自然なので、開いている間だけ履歴を1つ積む。
// 以前は拡大中に「戻る」を押すとページごと前の画面（一覧）へ戻ってしまっていた。
// 積む履歴は今の履歴の内容（React Router の key・idx など）をそのまま写して目印だけ足すので、
// 戻ったときも同じページ・同じ位置のまま。ボタンや Esc で閉じたときは積んだ履歴を取り消す
export default function useImageModalHistory({ isActive, image, images, currentIndex, onClose, onReopen }) {
  const location = useLocation();
  const historyRoute = location.pathname + location.search;

  // ボタンや Esc で閉じて、取り消し中の履歴の目印。取り消しが済む前に下の処理が開き直すのを防ぐ
  const closingMarkerRef = useRef(null);
  const reopenContextRef = useRef({ isActive, images, onReopen });
  useEffect(() => {
    reopenContextRef.current = { isActive, images, onReopen };
  }, [isActive, images, onReopen]);

  // A forward history entry for this same detail page restores the exact image.
  // Ignore markers from other pages and entries that lack the image identity.
  useEffect(() => {
    const restore = () => {
      const state = window.history.state;
      if (state?.imageModal !== closingMarkerRef.current) closingMarkerRef.current = null;
      const context = reopenContextRef.current;
      if (context.isActive || !context.onReopen || !state?.imageModal ||
          closingMarkerRef.current === state.imageModal ||
          state.imageModalRoute !== historyRoute ||
          window.location.pathname + window.location.search !== historyRoute) return;
      const index = state.imageModalImageId == null
        ? state.imageModalIndex
        : context.images.findIndex(item => item?.id === state.imageModalImageId);
      if (Number.isInteger(index) && index >= 0 && index < context.images.length) context.onReopen(index);
    };
    // Let the parent reset its image state on a route change before restoration.
    let restoreTimer;
    const scheduleRestore = () => {
      window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(restore, 0);
    };
    scheduleRestore();
    window.addEventListener('popstate', scheduleRestore);
    return () => {
      window.clearTimeout(restoreTimer);
      window.removeEventListener('popstate', scheduleRestore);
    };
  }, [historyRoute, images]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isActive || typeof window === 'undefined' || !window.history?.pushState) return undefined;
    const existing = window.history.state;
    // 「進む」や再読み込みで、前に積んだ履歴の上にいるときは積み増さない
    const adopted = existing?.imageModal && existing.imageModalRoute === historyRoute;
    const marker = adopted ? existing.imageModal : `image-modal:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    try {
      if (!adopted) window.history.pushState({ ...(existing || {}), imageModal: marker, imageModalRoute: historyRoute }, '');
    } catch {
      return undefined;
    }
    let closedByHistory = false;
    const handlePopState = () => {
      if (window.history.state?.imageModal === marker) return;
      closedByHistory = true;
      onCloseRef.current?.();
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (!closedByHistory && window.history.state?.imageModal === marker &&
          window.location.pathname + window.location.search === historyRoute) {
        closingMarkerRef.current = marker;
        window.history.back();
      }
    };
  }, [isActive, historyRoute]);

  // 「進む」で開き直す画像を履歴に書いておく
  useEffect(() => {
    const state = window.history.state;
    if (!isActive || !state?.imageModal || state.imageModalRoute !== historyRoute) return;
    try {
      window.history.replaceState({ ...state, imageModalIndex: currentIndex, imageModalImageId: image?.id ?? null }, '');
    } catch {}
  }, [isActive, historyRoute, currentIndex, image?.id]);
}
