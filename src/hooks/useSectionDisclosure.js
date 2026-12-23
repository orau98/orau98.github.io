import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { readHistoryView, saveHistoryView } from '../utils/navState';
import { SECTION_JUMP_EVENT } from '../utils/sectionNavigation';

/**
 * 地図・関係図のように重い欄を閉じておき、必要なときに開く。
 * #id 付きのURLで来たとき、目次から移動したとき、開いたまま別のページへ進んで戻ったときは開いておく。
 */
export default function useSectionDisclosure(id) {
  const { hash, key } = useLocation();
  const isTarget = hash === `#${id}`;
  const historyKey = `${id}-open`;
  const [isOpen, setIsOpen] = useState(() => isTarget || Boolean(readHistoryView(historyKey)));

  // 表示中のページで #id へ移ったとき
  useEffect(() => {
    if (isTarget) {
      setIsOpen(true);
      saveHistoryView(historyKey, true);
    }
  }, [isTarget, key, historyKey]);

  useEffect(() => {
    // 移動先の位置を測る前に、開いた高さで描いておく
    const openForJump = (event) => {
      if (event.detail === id) {
        flushSync(() => setIsOpen(true));
        saveHistoryView(historyKey, true);
      }
    };
    window.addEventListener(SECTION_JUMP_EVENT, openForJump);
    return () => window.removeEventListener(SECTION_JUMP_EVENT, openForJump);
  }, [id, historyKey]);

  const toggle = () => {
    setIsOpen(!isOpen);
    saveHistoryView(historyKey, !isOpen);
  };
  return [isOpen, toggle];
}
