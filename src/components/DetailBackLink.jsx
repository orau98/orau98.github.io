import { useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getBackTarget, isBackToPreviousPage } from '../utils/navState';

/**
 * 昆虫・植物の詳細ページ上部にある戻るリンク。
 * 一覧から来たときは検索条件付きの一覧へ、直接来たときは既定の一覧（fallback）へ進む。
 * 一覧を経ずに別の詳細から来たときは「前のページへ」とし、履歴を1つ戻して絞り込みやスクロール位置も保つ。
 * state は渡さない。今のページを from として渡すと、2つの詳細を往復し続けて一覧に出られなくなる。
 */
export default function DetailBackLink({ fallback, isEnglish = false, className, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isPrevious = isBackToPreviousPage(location);
  const lastBack = useRef({ key: '', at: 0 });
  const goBack = (event) => {
    // 新しいタブで開く操作などは通常のリンクに任せる
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.history.length < 2) return;
    event.preventDefault();
    // 履歴の移動は非同期。画面が切り替わる前に続けて押されても、2ページ以上は戻らない
    const { key, at } = lastBack.current;
    if (key === location.key && event.timeStamp - at < 3000) return;
    lastBack.current = { key: location.key, at: event.timeStamp };
    navigate(-1);
  };
  const [shortLabel, longLabel] = isPrevious
    ? (isEnglish ? ['Back', 'Previous page'] : ['前のページへ', '前のページに戻る'])
    : (isEnglish ? ['Back', 'Back to list'] : ['一覧へ', '一覧に戻る']);

  return (
    <Link to={getBackTarget(location, fallback)} onClick={isPrevious ? goBack : undefined} className={className}>
      {children}
      <span className="sm:hidden">{shortLabel}</span>
      <span className="hidden sm:inline">{longLabel}</span>
    </Link>
  );
}
